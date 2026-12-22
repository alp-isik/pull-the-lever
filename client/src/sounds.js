// The sound of the game, with the Web Audio that every browser has. From top to bottom: the files,
// loading, playing, the music, the volume, and the first click.
// When the scene makes which sound: components/scene/sound/sceneSounds.js.
//
// The way of a sound, from the file to the speakers:
//   MP3 file -> buffer (the sound itself, loaded once) -> source (one play of it)
//   -> gain (its volume) -> master (the volume of everything) -> speakers
import { readSaved, save } from "./browser/storage.js";

// ---------- The files ----------

// Vite gives each file a URL with a hash of its content, so browsers can keep it for a long time.
const urls = import.meta.glob("./assets/sounds/**/*.mp3", {
  eager: true,
  query: "?url",
  import: "default",
});

// The URL of each file by its name, such as "man-scared-1" or "bell".
const getFileName = (path) => path.split("/").at(-1).replace(".mp3", "");
const files = Object.fromEntries(
  Object.entries(urls).map(([path, url]) => [getFileName(path), url]),
);
const RIDE_SOUNDS = Object.keys(urls)
  .filter((path) => path.includes("/ride/"))
  .map(getFileName);

const MUSIC = "marty-gots-a-plan-loop";

// An MP3 has a moment of silence at its ends, so a loop of the whole file has a gap. The loop files
// have 0.2 seconds too much at both ends, and only the part between them repeats.
const LOOP_START = 0.2;
const LOOP_SECONDS = { "rails-loop": 3.2, [MUSIC]: 168 };

// ---------- Loading ----------

// The sample rate of the buffers and of the output. With the same one, a sound plays as it is.
const SAMPLE_RATE = 44100;

// The loaded sounds by the name of their file, and the files that load now or did. A file that fails is
// in neither: the game plays on without it, and loads it again the next time that it needs it.
const buffers = {};
const loadings = {};

async function fetchSound(file) {
  try {
    const response = await fetch(files[file], { priority: "low" });
    const bytes = await response.arrayBuffer();
    // A browser lets this kind of context work before the first click. It only unpacks the MP3.
    const unpacker = new OfflineAudioContext(1, 1, SAMPLE_RATE);
    buffers[file] = await unpacker.decodeAudioData(bytes);
  } catch {
    delete loadings[file];
  }
}

// Loads a file once, also when more than one part asks for it.
function loadSound(file) {
  loadings[file] ??= fetchSound(file);
  return loadings[file];
}

// Every file but the music and those of the ride. One at a time and with a low priority, so they are hardly in the way of
// the pictures. They do not wait for the pictures: the first pull needs its sounds, also on a slow line.
async function loadShortSounds() {
  for (const file of Object.keys(files)) {
    if (file !== MUSIC && !RIDE_SOUNDS.includes(file)) {
      await loadSound(file);
    }
  }
}

// The sounds of the ride in the tram (components/scene/ride/), when the player comes near the tram.
export function loadRideSounds() {
  if (volume > 0) {
    RIDE_SOUNDS.forEach(loadSound);
  }
}

// ---------- Playing ----------

// The master gain when the player's volume is 100: the loudest that the game gets. The files have the
// right volume next to each other. At 0.75 the loudest moment, the voices, a click, the bell, the rails
// and the music at once, stays under the limit of 1, where sound starts to crack.
const MAX_GAIN = 0.75;

// All are null until just after the first click (see wakeUp). The music goes through a gain of its own on
// its way to the master, so it can fade away while the rest plays on.
let context = null;
let master = null;
let musicGain = null;

// A hidden tab makes no sound, and a sound that it missed does not come later.
function canPlay() {
  return volume > 0 && context !== null && !document.hidden;
}

// Moves a gain softly to a new value. A jump would make a click.
function fadeTo(gain, value, seconds) {
  gain.gain.setTargetAtTime(value, context.currentTime, seconds / 5);
}

// Plays a file and returns a function that fades it out: fadeOut(seconds).
// loudness: 1 is as loud as the file. speed: 1 is as in the file, and a faster sound is also higher and
// shorter. delay: how many seconds from now it starts.
function playFile(file, { loudness = 1, speed = 1, delay = 0, fadeInSeconds = 0 } = {}) {
  // On a slow phone the lever can be due before the sound has started.
  if (isWaking) {
    startContext();
  }
  if (!canPlay()) {
    return () => {};
  }
  const buffer = buffers[file];
  if (!buffer) {
    loadSound(file);
    return () => {};
  }
  // A source plays only once, so each play gets a new one. The buffer stays the same.
  const source = new AudioBufferSourceNode(context, { buffer, playbackRate: speed });
  const gain = new GainNode(context, { gain: fadeInSeconds > 0 ? 0 : loudness });
  source.connect(gain).connect(file === MUSIC ? musicGain : master);
  if (fadeInSeconds > 0) {
    fadeTo(gain, loudness, fadeInSeconds);
  }
  if (file in LOOP_SECONDS) {
    source.loop = true;
    source.loopStart = LOOP_START;
    source.loopEnd = LOOP_START + LOOP_SECONDS[file];
    source.start(0, LOOP_START);
  } else {
    source.start(context.currentTime + delay);
  }
  return (seconds) => {
    fadeTo(gain, 0, seconds);
    source.stop(context.currentTime + seconds);
  };
}

const lastPlayed = {};

// Some sounds have more than one version: "hit" has hit-1, hit-2 and hit-3. Picks one by chance,
// but never the same one twice in a row. who: two people who share their files each have a row of
// their own.
export function pickVersion(name, who = "") {
  const row = `${who} ${name}`;
  const versions = Object.keys(files).filter((file) => file.replace(/-\d$/, "") === name);
  const others = versions.filter((file) => file !== lastPlayed[row]);
  lastPlayed[row] = others[Math.floor(Math.random() * others.length)] ?? versions[0];
  return lastPlayed[row];
}

// playSound("lever") plays a lever. options: who (see pickVersion), and those of playFile.
export function playSound(name, { who, ...options } = {}) {
  return playFile(pickVersion(name, who), options);
}

export function playLoop(name, fadeInSeconds) {
  return playFile(name, { fadeInSeconds });
}

// ---------- The music ----------

const MUSIC_FADE_IN = 3;
const MUSIC_FADE_OUT = 1;
// Around a drive. It goes fast, so the bell is heard alone, and comes back slowly.
const MUSIC_HUSH_SECONDS = 0.4;
const MUSIC_RETURN_SECONDS = 2;

// The page wants music. It can wait for the file, for the first click, or for the sound to go on.
let isMusicWanted = false;
let fadeOutMusic = null;
// Away during a drive. It runs on without a sound, so it comes back further on.
let isMusicHushed = false;

async function playMusic() {
  if (volume === 0 || !isMusicWanted || fadeOutMusic) {
    return;
  }
  await loadShortSounds();
  await loadSound(MUSIC);
  // The player can leave the page while it loads, and another call can be faster.
  if (isMusicWanted && canPlay() && !fadeOutMusic && buffers[MUSIC]) {
    fadeOutMusic = playLoop(MUSIC, MUSIC_FADE_IN);
  }
}

export function startMusic() {
  isMusicWanted = true;
  playMusic();
}

export function stopMusic() {
  isMusicWanted = false;
  fadeOutMusic?.(MUSIC_FADE_OUT);
  fadeOutMusic = null;
}

export function hushMusic() {
  isMusicHushed = true;
  if (context) {
    fadeTo(musicGain, 0, MUSIC_HUSH_SECONDS);
  }
}

export function returnMusic() {
  isMusicHushed = false;
  if (context) {
    fadeTo(musicGain, 1, MUSIC_RETURN_SECONDS);
  }
}

// ---------- The volume ----------

const VOLUME_FADE = 0.2;
const MAX_VOLUME = 100;

// From 0 to 100, like the slider. 0 is off. lastVolume is the one to go back to: from before the sound
// went off with the button, or from before the slide down to 0.
let lastVolume = readSavedVolume();
let volume = isSavedAsOff() ? 0 : lastVolume;

function isSavedAsOff() {
  return readSaved("sound") === "off";
}

// The first visit starts at 100. So does a saved value that the slider can not have, such as 500.
function readSavedVolume() {
  const saved = Number(readSaved("volume"));
  if (saved > 0 && saved <= MAX_VOLUME) {
    return saved;
  }
  return MAX_VOLUME;
}

// The ear hears half the gain as only a bit softer. With the square, the middle of the slider sounds
// like the middle.
function getMasterGain() {
  return MAX_GAIN * (volume / MAX_VOLUME) ** 2;
}

export function getVolume() {
  return volume;
}

// Runs on every step of the slider. Above 0 it also turns the sound on.
export function setVolume(newVolume) {
  volume = newVolume;
  if (volume > 0) {
    loadShortSounds();
    wakeUp();
    playMusic();
  }
  if (context) {
    fadeTo(master, getMasterGain(), VOLUME_FADE);
  }
}

// Runs before a slide, and before the button turns the sound off.
export function rememberVolume() {
  if (volume > 0) {
    lastVolume = volume;
  }
}

// Runs when the slider rests, so also after each press of an arrow key.
export function saveVolume() {
  save("sound", volume > 0 ? "on" : "off");
  save("volume", volume > 0 ? volume : lastVolume);
}

export function switchSound() {
  rememberVolume();
  setVolume(volume > 0 ? 0 : lastVolume);
  saveVolume();
}

// ---------- The first click ----------

let isWaking = false;

// A slow phone needs about 30 ms to make an AudioContext, and the page waits for it. So the first click,
// often the first vote, gets its frame first: the browser draws between these two steps. An iPhone lets
// only a click start the sound, and counts both steps as a part of the click.
function wakeUpAfterFrame() {
  if (!isWaking) {
    isWaking = true;
    requestAnimationFrame(() => setTimeout(startContext));
  }
}

function startContext() {
  // A sound that could not wait was faster (see playFile).
  if (context) {
    return;
  }
  context = new AudioContext({ sampleRate: SAMPLE_RATE });
  master = new GainNode(context, { gain: getMasterGain() });
  master.connect(context.destination);
  musicGain = new GainNode(context, { gain: isMusicHushed ? 0 : 1 });
  musicGain.connect(master);
  context.resume();
  playMusic();
}

// A browser lets a page make sound only after a click, a tap or a key. An AudioContext that starts
// before it stays silent, with a warning in the console. So it starts at the first of them.
function wakeUp() {
  // Some keys do not count for the browser, such as Escape. An old browser has no Web Audio.
  if (volume === 0 || navigator.userActivation?.isActive === false || !window.AudioContext) {
    return;
  }
  if (!context) {
    wakeUpAfterFrame();
    return;
  }
  // A phone can pause the sound, for example for a call.
  context.resume();
  // It can be silent still, when its file did not load the last time.
  playMusic();
}

function pauseInHiddenTab() {
  if (document.hidden) {
    context?.suspend();
  } else {
    context?.resume();
    // It can be loaded by now.
    playMusic();
  }
}

// Everything that sinks at a press (toy.css) clicks, but not a part that takes no press now. The very
// first tap is silent: the sound starts only after it.
function clickOnPress(event) {
  if (context && event.target.closest('.toy-press:not([aria-disabled="true"])')) {
    playSound("click");
  }
}

// main.jsx calls this once. With the sound off, no file loads.
export function startSounds() {
  // A finger counts for the browser only when it goes up, also after it moved the slider.
  for (const type of ["mousedown", "pointerup", "keydown", "click"]) {
    document.addEventListener(type, wakeUp);
  }
  // true: before React handles the click and changes the part.
  document.addEventListener("click", clickOnPress, true);
  document.addEventListener("visibilitychange", pauseInHiddenTab);
  if (volume > 0) {
    loadShortSounds();
  }
}

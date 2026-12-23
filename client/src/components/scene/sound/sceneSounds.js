// When the scene makes which sound: the voices of the people while the player points at an answer,
// the lever, the bell, the rails and the hits of a drive, and the silence of the music around them. The
// times come from timing.js, like those of the motion. How a sound plays: sounds.js.
import { hushMusic, playLoop, playSound, returnMusic } from "../../../sounds.js";
import { getLineup, isDerailed } from "../cast/lineup.js";
import { getArrivalSeconds, getHitTimes } from "../motion/drive.js";
import {
  DERAIL_FLIGHT_SECONDS,
  getDriveSeconds,
  getLeaveRailsSeconds,
  getStartDelaySeconds,
  prefersReducedMotion,
} from "../motion/timing.js";
import { NEXT_VOICE_MS } from "./voices.js";

// ---------- The people ----------

// One touch gives one fright and one release gives one "phew", each as one unbroken sound. Only the
// start of a voice belongs to the scared face: it speaks to its end, also when the face is there before.
// The next fright comes at least this long after the last one, so a fast mouse over both answers does
// not make a stutter. A touch that ends before its turn gets no fright.
const FEAR_GAP_MS = 200;
// The "phew" comes when the mouse is away from the answers for this long. A mouse that sweeps over them
// touches the next answer sooner, also at the turn past the end of the cards, so a sweep gets its
// frights and no "phew" between them. A finger that taps also goes up just before the click.
const SETTLE_MS = 300;
// A "phew" starts at least this long after the fright: the longest fright file is about half a second,
// and a fright with a "phew" right after it sounds like one rude word.
const HEARD_FEAR_MS = 500;
// A voice that still speaks when the next one starts goes softly into it.
const VOICE_FADE_SECONDS = 0.12;
// Nobody says a thing twice in the same way: the pitch changes by chance, at most this much.
const PITCH_CHANGE = 0.015;

let waitingVoices = null;
// The voices start with a frame: the first one with the new face, also on a slow computer.
let waitingFrame = null;
let lastFearTime = -FEAR_GAP_MS;
let fadeOutVoices = () => {};
// Who was heard in fear last and is not relieved yet, as { side, voices, canBeRelieved, at }, or null. at:
// when the fright started.
let scared = null;
// The answer that the player pointed at last, or null.
let pointedSide = null;

// Everybody on a track speaks at once, each with the own voice.
// The more people, the softer each of them, so a row is not louder than one person.
// mood: "scared" or "relieved". Returns a function that fades them all out.
function playTogether(voices, mood) {
  const loudness = voices.length ** -0.6;
  const fadeOuts = voices.map(({ name, file, pitch }, index) =>
    playSound(`${file}-${mood}`, {
      who: name,
      loudness,
      speed: pitch * (1 + PITCH_CHANGE * (2 * Math.random() - 1)),
      delay: (index * NEXT_VOICE_MS) / 1000,
    }),
  );
  return (seconds) => fadeOuts.forEach((fadeOut) => fadeOut(seconds));
}

function playVoices(voices, mood) {
  fadeOutVoices(VOICE_FADE_SECONDS);
  fadeOutVoices = playTogether(voices, mood);
}

function stopWaiting() {
  clearTimeout(waitingVoices);
  cancelAnimationFrame(waitingFrame);
}

// The people on this side get scared. voices: see getVoices in voices.js, empty for a thing.
// canBeRelieved: false for a person who begs or shouts until the vote (acts.js), who never says "phew".
export function scarePeople(side, voices, canBeRelieved = true) {
  // Also on a thing the mouse is still on the answers, so the "phew" of the others waits.
  stopWaiting();
  // The mouse comes back from away to the people still in fear: their relief was not heard. From the
  // other answer it gives a new fright.
  const isBackInFear = side === pointedSide && scared?.side === side;
  pointedSide = side;
  if (voices.length === 0 || isBackInFear) {
    return;
  }
  // The people heard in fear before stay in fear until this fright comes: when the mouse leaves before
  // it, they say the "phew".
  waitingVoices = setTimeout(
    () => {
      waitingFrame = requestAnimationFrame(() => {
        const now = performance.now();
        playVoices(voices, "scared");
        scared = { side, voices, canBeRelieved, at: now };
        lastFearTime = now;
      });
    },
    lastFearTime + FEAR_GAP_MS - performance.now(),
  );
}

// The player points away. When the mouse settles there, the people heard in fear last say "phew", and
// onRelief gets their side: their faces breathe out only with the sound (DollPictures.jsx). With no
// "phew", onRelief gets null.
export function relievePeople(onRelief) {
  stopWaiting();
  const waitMs = scared
    ? Math.max(SETTLE_MS, scared.at + HEARD_FEAR_MS - performance.now())
    : SETTLE_MS;
  waitingVoices = setTimeout(() => {
    const relieved = scared?.canBeRelieved ? scared : null;
    scared = null;
    if (relieved) {
      waitingFrame = requestAnimationFrame(() => playVoices(relieved.voices, "relieved"));
    }
    onRelief(relieved?.side ?? null);
  }, waitMs);
}

// After an answer nobody is relieved.
export function forgetVoices() {
  stopWaiting();
  scared = null;
  pointedSide = null;
}

// ---------- The tram ----------

// The hand has the grip of the lever, and the lever starts to move: the fourth of its frames
// (Player.jsx). The clank comes when it is over.
const LEVER_SECONDS = 0.18;
// In a row of people, the first hit is the loud one.
const NEXT_HIT_VOLUME = 0.35;
// About as long as the tram speeds up and brakes.
export const RAILS_FADE_SECONDS = 0.5;
// A tram that derails leaves the rails at full speed.
const RAILS_CUT_SECONDS = 0.1;
// The hit is heard alone: the music comes back this long after the last one. A crash rings longer.
const MUSIC_WAIT_SECONDS = 0.8;
const MUSIC_WAIT_AFTER_CRASH_SECONDS = 1.6;
// A short rewind ends before its sound.
const REWIND_FADE_SECONDS = 0.1;

let fadeOutRails = () => {};

export function startRails() {
  fadeOutRails = playLoop("rails-loop", RAILS_FADE_SECONDS);
}

export function stopRails(seconds) {
  fadeOutRails(seconds);
}

// moments: a list of { at, play }, at in seconds from the start of motion, an animation. A slow computer draws the
// first frame late, so they count from there. Returns a function that stops them.
function playMoments(moments, motion) {
  let timers = [];
  let isStopped = false;
  const start = () => {
    if (!isStopped) {
      const lateMs = prefersReducedMotion() ? 0 : performance.now() - motion.startTime;
      timers = moments.map(({ at, play }) => setTimeout(play, at * 1000 - lateMs));
    }
  };
  // It fails when the motion stops before its first frame.
  motion.ready.then(start, () => {});
  return () => {
    isStopped = true;
    timers.forEach(clearTimeout);
    stopRails(RAILS_FADE_SECONDS);
  };
}

// From the first second on the rails to the last one. The sound fades out in the last part.
function getRailsMoments(from, to, fadeSeconds) {
  return [
    { at: from, play: startRails },
    { at: to - fadeSeconds, play: () => stopRails(fadeSeconds) },
  ];
}

// The sounds of the drive after a vote (drive.js: startDrive). The music is away from the vote until after
// the last hit. With reduced motion there is no drive, so only the lever and the hit sound, and the music
// plays on. motion: one of its animations. boardingSounds: those of the player who gets on the tram first, as
// { at, play }, or null. Returns a function that stops them.
export function playDriveSounds(side, stakes, motion, boardingSounds = null) {
  forgetVoices();
  const isBoarding = boardingSounds !== null;
  const hitTimes = getHitTimes(side, getLineup(side, stakes[side]), isBoarding).map(
    (ms) => ms / 1000,
  );
  const startsAt = getStartDelaySeconds(side, isBoarding);
  const hasCrash = isDerailed(stakes, side);
  const moments = [...(boardingSounds ?? [])];
  if (side === "bottom") {
    moments.push({
      at: prefersReducedMotion() ? 0 : LEVER_SECONDS,
      play: () => playSound("lever"),
    });
  }
  if (!prefersReducedMotion()) {
    const onRailsSeconds = hasCrash ? getLeaveRailsSeconds() : getDriveSeconds(side);
    const fadeSeconds = hasCrash ? RAILS_CUT_SECONDS : RAILS_FADE_SECONDS;
    moments.push({ at: startsAt, play: () => playSound("bell") });
    moments.push(...getRailsMoments(startsAt, startsAt + onRailsSeconds, fadeSeconds));
    const musicWait = hasCrash ? MUSIC_WAIT_AFTER_CRASH_SECONDS : MUSIC_WAIT_SECONDS;
    hushMusic();
    moments.push({ at: Math.max(...hitTimes) + musicWait, play: returnMusic });
  }
  if (hasCrash) {
    // The sound starts when the tram leaves the rails, and has its crash when the tram lands.
    moments.push({ at: hitTimes[0] - DERAIL_FLIGHT_SECONDS, play: () => playSound("derail") });
  } else {
    hitTimes.forEach((at, index) => {
      moments.push({
        at,
        play: () => playSound("hit", { loudness: index === 0 ? 1 : NEXT_HIT_VOLUME }),
      });
    });
  }
  const stopMoments = playMoments(moments, motion);
  return () => {
    stopMoments();
    returnMusic();
  };
}

// The drive goes back (drive.js: rewindDrive), with one sound and no music. Returns a function that stops it.
export function playRewindSound() {
  hushMusic();
  const fadeOutRewind = playSound("rewind");
  return () => {
    fadeOutRewind(REWIND_FADE_SECONDS);
    returnMusic();
  };
}

// The tram drives on from the round before (drive.js: startArrival). motion: one of its animations.
export function playArrivalSounds(roundBefore, motion) {
  if (prefersReducedMotion()) {
    return () => {};
  }
  const moments = getRailsMoments(0, getArrivalSeconds(roundBefore), RAILS_FADE_SECONDS);
  return playMoments(moments, motion);
}

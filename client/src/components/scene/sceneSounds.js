// When the scene makes which sound: the voices of the people while the player points at an answer,
// and the lever, the bell, the rails and the hits of a drive. The times come from timing.js, like
// those of the motion. How a sound plays: sounds.js.
import { playLoop, playSound } from "../../sounds.js";
import { getArrivalSeconds, isDerailed } from "./drive.js";
import { getLineup } from "./lineup.js";
import {
  DERAIL_FLIGHT_SECONDS,
  getDriveSeconds,
  getLeaveRailsSeconds,
  getSecondsUntilHit,
  getStartDelaySeconds,
  prefersReducedMotion,
} from "./timing.js";

// ---------- The people ----------

// One touch gives one fright and one release gives one "phew", each as one unbroken sound. Only the
// start of a voice belongs to the hands: it speaks to its end, also when the hands are there before.
// The next fright comes at least this long after the last one, so a fast mouse over both answers does
// not make a row of sounds.
const FEAR_GAP_MS = 200;
// Relief waits a moment: a mouse on its way to the other answer is not away yet, and a finger that
// taps goes up just before the click.
const RELIEF_WAIT_MS = 50;
// A voice that still speaks when the next one starts goes softly into it.
const VOICE_FADE_SECONDS = 0.12;
// In a row, each person starts this much after the one before. More than this sounds like a stutter.
const NEXT_VOICE_SECONDS = 0.015;
// Nobody says a thing twice in the same way: the pitch changes by chance, at most this much.
const PITCH_CHANGE = 0.015;

let waitingVoices = null;
let lastFearTime = -FEAR_GAP_MS;
let fadeOutVoices = () => {};
// Who was heard in fear and is not relieved yet, as { side, voices }, or null.
let scared = null;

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
      delay: index * NEXT_VOICE_SECONDS,
    }),
  );
  return (seconds) => fadeOuts.forEach((fadeOut) => fadeOut(seconds));
}

function playVoices(voices, mood) {
  fadeOutVoices(VOICE_FADE_SECONDS);
  fadeOutVoices = playTogether(voices, mood);
}

// The hands on this side go up. voices: see getVoices in voices.js, empty for a thing.
export function scarePeople(side, voices) {
  if (voices.length === 0) {
    return;
  }
  if (scared?.side === side) {
    // They are back in fear before their relief was heard.
    clearTimeout(waitingVoices);
    return;
  }
  clearTimeout(waitingVoices);
  waitingVoices = setTimeout(
    () => {
      playVoices(voices, "scared");
      lastFearTime = performance.now();
      scared = { side, voices };
    },
    lastFearTime + FEAR_GAP_MS - performance.now(),
  );
}

// The hands go down.
export function relievePeople() {
  clearTimeout(waitingVoices);
  if (!scared) {
    return;
  }
  waitingVoices = setTimeout(() => {
    playVoices(scared.voices, "relieved");
    scared = null;
  }, RELIEF_WAIT_MS);
}

// After an answer nobody is relieved.
function forgetVoices() {
  clearTimeout(waitingVoices);
  scared = null;
}

// ---------- The tram ----------

// The hand has the grip of the lever, and the lever starts to move: the fourth of its frames
// (Player.jsx). The clank comes when it is over.
const LEVER_SECONDS = 0.18;
// In a row of people, the first hit is the loud one.
const NEXT_HIT_VOLUME = 0.35;
// About as long as the tram speeds up and brakes.
const RAILS_FADE_SECONDS = 0.5;
// A tram that derails leaves the rails at full speed.
const RAILS_CUT_SECONDS = 0.1;

let fadeOutRails = () => {};

function startRails() {
  fadeOutRails = playLoop("rails-loop", RAILS_FADE_SECONDS);
}

function stopRails(seconds) {
  fadeOutRails(seconds);
}

// moments: a list of { at, play }, at in seconds from now. Returns a function that stops them.
function playMoments(moments) {
  const timers = moments.map(({ at, play }) => setTimeout(play, at * 1000));
  return () => {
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

// The sounds of the drive after a vote (drive.js: startDrive). With reduced motion there is no
// drive, so only the lever and the hit sound. Returns a function that stops them.
export function playDriveSounds(side, stakes) {
  forgetVoices();
  const { place, items } = getLineup(side, stakes[side]);
  const hitTimes = items.map((item) => getSecondsUntilHit(side, place, item));
  const startsAt = getStartDelaySeconds(side);
  const hasCrash = isDerailed(stakes, side);
  const moments = [];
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
  return playMoments(moments);
}

// The tram drives on from the round before (drive.js: startArrival).
export function playArrivalSounds(roundBefore) {
  if (prefersReducedMotion()) {
    return () => {};
  }
  return playMoments(getRailsMoments(0, getArrivalSeconds(roundBefore), RAILS_FADE_SECONDS));
}

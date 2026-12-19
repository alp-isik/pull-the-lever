// When the scene makes which sound: the voices of the people while the player points at an answer,
// and the lever, the bell, the rails and the hits of a drive. The times come from timing.js, like
// those of the motion. How a sound plays: sounds.js.
import { playLoop, playSound } from "../../sounds.js";
import { getArrivalSeconds, isDerailed } from "./drive.js";
import { getLineup } from "./lineup.js";
import {
  getDriveSeconds,
  getLeaveRailsSeconds,
  getSecondsUntilHit,
  getStartDelaySeconds,
  prefersReducedMotion,
} from "./timing.js";

// ---------- The people ----------

// The next voice comes at least this long after the last one, so a fast mouse over both answers
// does not make a row of sounds. Only the last one that waits plays.
const VOICE_GAP_MS = 400;
// Relief waits a moment: a mouse on its way to the other answer is not away yet, and a finger that
// taps goes up just before the click.
const RELIEF_WAIT_MS = 150;
const VOICE_FADE_SECONDS = 0.1;

let waitingVoice = null;
let lastVoiceTime = -VOICE_GAP_MS;
let fadeOutVoice = () => {};
// Who was heard in fear and is not relieved yet, as { side, voice }, or null.
let scared = null;

function playVoice(name, waitMs, nextScared) {
  const gapLeft = lastVoiceTime + VOICE_GAP_MS - performance.now();
  clearTimeout(waitingVoice);
  waitingVoice = setTimeout(
    () => {
      fadeOutVoice(VOICE_FADE_SECONDS);
      fadeOutVoice = playSound(name);
      lastVoiceTime = performance.now();
      scared = nextScared;
    },
    Math.max(waitMs, gapLeft),
  );
}

// The hands on this side go up. voice: see getVoice in cast.js, null for a thing.
export function scarePeople(side, voice) {
  if (!voice) {
    return;
  }
  if (scared?.side === side) {
    // They are back in fear before their relief was heard.
    clearTimeout(waitingVoice);
    return;
  }
  playVoice(`${voice}-scared`, 0, { side, voice });
}

// The hands go down.
export function relievePeople() {
  clearTimeout(waitingVoice);
  if (scared) {
    playVoice(`${scared.voice}-relieved`, RELIEF_WAIT_MS, null);
  }
}

// After an answer nobody is relieved.
function forgetVoices() {
  clearTimeout(waitingVoice);
  scared = null;
}

// ---------- The tram ----------

// The hand has the grip of the lever, and the lever starts to move (Player.jsx). Its clank comes
// when it is over.
const LEVER_SECONDS = 0.16;
// The tram first hops off the rails in this sound, and lands this long after.
const DERAIL_LANDS_SECONDS = 0.2;
// In a row of people, the first hit is the loud one.
const NEXT_HIT_VOLUME = 0.35;
// About as long as the tram speeds up and brakes.
const RAILS_FADE_SECONDS = 0.5;

let fadeOutRails = () => {};

function startRails() {
  fadeOutRails = playLoop("rails-loop", RAILS_FADE_SECONDS);
}

function stopRails() {
  fadeOutRails(RAILS_FADE_SECONDS);
}

// moments: a list of { at, play }, at in seconds from now. Returns a function that stops them.
function playMoments(moments) {
  const timers = moments.map(({ at, play }) => setTimeout(play, at * 1000));
  return () => {
    timers.forEach(clearTimeout);
    stopRails();
  };
}

// From the first second of a drive to its last one.
function getRailsMoments(from, to) {
  return [
    { at: from, play: startRails },
    { at: to - RAILS_FADE_SECONDS, play: stopRails },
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
    moments.push({ at: startsAt, play: () => playSound("bell") });
    moments.push(...getRailsMoments(startsAt, startsAt + onRailsSeconds));
  }
  if (hasCrash) {
    moments.push({ at: hitTimes[0] - DERAIL_LANDS_SECONDS, play: () => playSound("derail") });
  } else {
    hitTimes.forEach((at, index) => {
      moments.push({ at, play: () => playSound("hit", index === 0 ? 1 : NEXT_HIT_VOLUME) });
    });
  }
  return playMoments(moments);
}

// The tram drives on from the round before (drive.js: startArrival).
export function playArrivalSounds(roundBefore) {
  if (prefersReducedMotion()) {
    return () => {};
  }
  return playMoments(getRailsMoments(0, getArrivalSeconds(roundBefore)));
}

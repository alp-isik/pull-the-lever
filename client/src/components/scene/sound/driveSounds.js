// The sounds of a drive: the lever, the bell, the rails and the hits, and the silence of the music around them. The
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

// The lever is on its way over (Lever.jsx, and the fourth frame of Player.jsx). The clank comes when it is over.
const LEVER_SECONDS = 0.18;
// In a row of people, the first hit is the loud one.
const NEXT_HIT_VOLUME = 0.35;
// About as long as the tram speeds up and brakes.
const RAILS_FADE_SECONDS = 0.5;
// A tram that derails leaves the rails at full speed.
const RAILS_CUT_SECONDS = 0.1;
// The hit is heard alone: the music comes back this long after the last one. A crash rings longer.
const MUSIC_WAIT_SECONDS = 0.8;
const MUSIC_WAIT_AFTER_CRASH_SECONDS = 1.6;
// A short rewind ends before its sound.
const REWIND_FADE_SECONDS = 0.1;
// The tape of a rewind goes faster and faster until its top speed, and at the end it drops to a stop. These numbers
// belong to the two files: when the top comes, and how long the drop takes for what the climb wins in a second.
const TAPE_TOP_SECONDS = 1.8;
const TAPE_DROP_SECONDS = 0.465;
const TAPE_JOIN_SECONDS = 0.03;

let fadeOutRails = () => {};

function startRails() {
  fadeOutRails = playLoop("rails-loop", RAILS_FADE_SECONDS);
}

function stopRails(seconds) {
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
// plays on. motion: one of its animations. Returns a function that stops them.
export function playDriveSounds(side, stakes, motion) {
  const hitTimes = getHitTimes(side, getLineup(side, stakes[side])).map((ms) => ms / 1000);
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

// Where the sound of the stop starts, in seconds. It drops from the top speed, and a short rewind does not get there.
// So it starts further on, where it is as fast as the tape is then.
export function getTapeStopOffset(rewindSeconds) {
  return Math.max(0, TAPE_TOP_SECONDS - rewindSeconds) * TAPE_DROP_SECONDS;
}

// The drive goes back (drive.js: rewindDrive), with the sound of a tape and no music. Returns a function that stops it.
// Its rewindSeconds: how long the rewind took, when it is over. Then the tape drops to a stop. Without it the player
// left in the middle, and the sound only fades out.
export function playRewindSound() {
  hushMusic();
  const fadeOutRewind = playSound("rewind");
  return (rewindSeconds) => {
    fadeOutRewind(REWIND_FADE_SECONDS);
    if (rewindSeconds !== undefined) {
      const offset = getTapeStopOffset(rewindSeconds);
      playSound("rewind-stop", { offset, fadeInSeconds: TAPE_JOIN_SECONDS });
    }
    returnMusic();
  };
}

// The tram drives on from the round before (drive.js: startArrival). motion: one of its animations.
export function playArrivalSounds(previousRound, motion) {
  if (prefersReducedMotion()) {
    return () => {};
  }
  const moments = getRailsMoments(0, getArrivalSeconds(previousRound), RAILS_FADE_SECONDS);
  return playMoments(moments, motion);
}

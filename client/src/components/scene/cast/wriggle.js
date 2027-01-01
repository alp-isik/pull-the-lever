// How a tied doll wriggles to get out of its rope. scene-people.css plays it: while the doll is calm it tries
// again and again, with a rest after each try, and while it is scared, begs or shouts it never rests. From the vote until
// the tram hits it, animateStruggle makes it harder and faster. While the doll is scared, two parts of the
// motion, a lean and a twist, have their own length, so it never looks like a loop.
import { getMiddleY } from "../motion/flight.js";

// Each doll has its own rhythm, so a row never moves as one: how much slower it is than the fastest one.
const RHYTHMS = [1, 1.28, 1.12, 1.36, 1.2];
// A calm doll needs this long for one try and the rest after it.
const TRY_SECONDS = 2.9;
const LEAN_SECONDS = 1;
const TWIST_SECONDS = 0.64;

// In the struggle: how far a doll leans and twists to each side in the first and in the last turn, in
// degrees, how high it hops, and how long a turn takes for the fastest doll.
const LEAN = { first: 10, last: 16 };
const TWIST = { first: 6, last: 9 };
const HOP = { first: 5, last: 11 };
const LEAN_MS = 100;
const TWIST_MS = 72;
// The last turns are faster: over 1.
const HURRY = 1.8;
// The last try of the calm doll goes over into the struggle in this time.
const STOP_TRY_MS = 200;

// The dolls on the lower track start with another rhythm than the ones above them.
function getRhythm({ side, index }) {
  return RHYTHMS[(index + (side === "top" ? 0 : 2)) % RHYTHMS.length];
}

// The doll next to it starts to the other side.
function getWay({ index }) {
  return index % 2 === 0 ? 1 : -1;
}

// For the class scene-try in scene-people.css. item: see lineup.js. A doll turns around its middle.
export function getWriggleStyle(item) {
  const rhythm = getRhythm(item);
  return {
    "--middle": `${getMiddleY(item.folder)}px`,
    "--way": getWay(item),
    "--try-time": `${TRY_SECONDS * rhythm}s`,
    "--try-delay": `${-TRY_SECONDS * rhythm * ((item.index * 0.37) % 1)}s`,
    "--lean-time": `${LEAN_SECONDS * rhythm}s`,
    "--twist-time": `${TWIST_SECONDS * rhythm}s`,
  };
}

// Turns from side to side until the hit, each one further and shorter than the one before.
// getTransform(side, share): the pose at the end of a turn. side: 1 or -1. share: from 0 in the first
// turn to 1 in the last one.
function getTurns(count, way, getTransform) {
  // The first keyframe has no pose, so the doll goes on from where it is.
  const keyframes = [{ offset: 0, easing: "ease-in-out" }];
  for (let turn = 1; turn < count; turn++) {
    keyframes.push({
      transform: getTransform(turn % 2 === 0 ? -way : way, turn / (count - 1)),
      offset: (turn / count) ** (1 / HURRY),
      easing: "ease-in-out",
    });
  }
  return [...keyframes, { transform: "none", offset: 1 }];
}

function mix({ first, last }, share) {
  return first + (last - first) * share;
}

// From the vote until the hit. The doll then lies as it did at the start, so it flies off from where the
// tram touches it. element: the group around the doll.
export function animateStruggle(element, item, hitMs) {
  const rhythm = getRhythm(item);
  const way = getWay(item);
  const countTurns = (turnMs) => Math.max(2, Math.round(hitMs / (turnMs * rhythm)));
  const leans = getTurns(countTurns(LEAN_MS), way, (side, share) => {
    const hop = side === way ? mix(HOP, share) : 0;
    return `translate(${side * 2.5}px, ${-hop}px) rotate(${side * mix(LEAN, share)}deg)`;
  });
  const twists = getTurns(
    countTurns(TWIST_MS),
    way,
    (side, share) => `skewX(${side * mix(TWIST, share)}deg)`,
  );
  const timing = { duration: hitMs, fill: "forwards" };
  return [
    // With one keyframe it goes on from where it is.
    element.querySelector(".scene-try").animate([{ transform: "none" }], {
      duration: Math.min(STOP_TRY_MS, hitMs),
      fill: "forwards",
    }),
    element.querySelector(".scene-lean").animate(leans, timing),
    element.querySelector(".scene-twist").animate(twists, timing),
  ];
}

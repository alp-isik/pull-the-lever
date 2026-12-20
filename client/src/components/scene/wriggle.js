// How a tied doll wriggles to get out of its rope. scene.css plays it: a tiny bit now and then while the
// doll is calm, and a lot while it is scared. From the vote until the tram hits it, animateStruggle
// makes it harder and faster. Two parts of the motion, a lean and a twist, have their own length, so
// it never looks like a loop.
import { getMiddleY } from "./flight.js";

// Each doll has its own rhythm, so a row never moves as one: how much slower it is than the fastest one.
const RHYTHMS = [1, 1.28, 1.12, 1.36, 1.2];
const FIDGET_SECONDS = 5.5;
const LEAN_SECONDS = 1.5;
const TWIST_SECONDS = 0.93;

// In the struggle: how far a doll leans and twists to each side in the first and in the last turn, in
// degrees, how high it hops, and how long a turn takes for the fastest doll.
const LEAN = { first: 5, last: 9 };
const TWIST = { first: 3.5, last: 6 };
const HOP = { first: 3, last: 7 };
const LEAN_MS = 170;
const TWIST_MS = 115;
// The last turns are faster: over 1.
const HURRY = 1.35;

// The dolls on the lower track start with another rhythm than the ones above them.
function getRhythm({ side, index }) {
  return RHYTHMS[(index + (side === "top" ? 0 : 2)) % RHYTHMS.length];
}

// The doll next to it starts to the other side.
function getWay({ index }) {
  return index % 2 === 0 ? 1 : -1;
}

// For the class scene-fidget in scene.css. item: see lineup.js. A doll turns around its middle.
export function getWriggleStyle(item) {
  const rhythm = getRhythm(item);
  return {
    "--middle": `${getMiddleY(item.folder)}px`,
    "--way": getWay(item),
    "--fidget-time": `${FIDGET_SECONDS * rhythm}s`,
    "--fidget-delay": `${-FIDGET_SECONDS * rhythm * ((item.index * 0.37) % 1)}s`,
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
    return `translate(${side * 1.5}px, ${-hop}px) rotate(${side * mix(LEAN, share)}deg)`;
  });
  const twists = getTurns(
    countTurns(TWIST_MS),
    way,
    (side, share) => `skewX(${side * mix(TWIST, share)}deg)`,
  );
  const timing = { duration: hitMs, fill: "forwards" };
  return [
    element.querySelector(".scene-fidget").animate([{ transform: "none" }, { transform: "none" }], {
      delay: hitMs,
      duration: 1,
      fill: "forwards",
    }),
    element.querySelector(".scene-lean").animate(leans, timing),
    element.querySelector(".scene-twist").animate(twists, timing),
  ];
}

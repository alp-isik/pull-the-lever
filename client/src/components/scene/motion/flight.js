// How the things that the tram hits fly. A doll flies off in an arc around its middle, touches the
// grass, makes a small hop, and comes to rest exactly where and how its dead doll lies. Everything
// else (the car, the money) is thrown in one arc.
import { FLIGHT_HEIGHT, SPRITE_MARGIN } from "../geometry.js";
import { getSprite } from "../pictures/sprites.js";

// A flight is sampled this many times. The browser draws straight steps between them.
const SAMPLES = 12;
// The doll touches the grass after this share of the flight. The hop after it is this high, as a
// share of the first arc.
const TOUCHDOWN = 0.75;
const HOP_HEIGHT = 0.12;
// A doll has its full size after this share of the flight.
const GROWN = 0.4;
// From head up in the picture to its head toward the tram's way.
const LYING_TURN = 90;

// The middle of a doll before the hit, from its soles. folder: its pictures (sprites.js).
export function getMiddleY(folder) {
  return SPRITE_MARGIN - getSprite(`${folder}/scared`).height / 2;
}

// An arc from 0 up to 1 and back to 0, while share goes from 0 to 1.
export function getArc(share) {
  return 4 * share * (1 - share);
}

function getHeight(share) {
  if (share <= TOUCHDOWN) {
    return getArc(share / TOUCHDOWN);
  }
  return HOP_HEIGHT * getArc((share - TOUCHDOWN) / (1 - TOUCHDOWN));
}

// The keyframes of one doll, from its spot (item: lineup.js). The doll turns around its middle, so
// its element needs that as its transform-origin (getMiddleY). A tied doll lies with its feet toward the
// viewer, so it looks shorter than it is: on the way it gets as long as its dead doll.
export function getFlightKeyframes({
  folder,
  deadFolder,
  side,
  x,
  y: solesY,
  lying,
  startScale = 1,
}) {
  const dx = lying.x - x;
  const dy = lying.y - solesY - getMiddleY(folder);
  const endScale = getSprite(`${deadFolder}/dead`).width / getSprite(`${folder}/scared`).height;
  return Array.from({ length: SAMPLES + 1 }, (_, step) => {
    const offset = step / SAMPLES;
    // Fast at the hit, then slower. It lies flat when it touches the grass.
    const way = 1 - (1 - offset) ** 2.5;
    const turn = Math.sin((Math.min(1, offset / TOUCHDOWN) * Math.PI) / 2);
    const y = dy * way - FLIGHT_HEIGHT[side] * getHeight(offset);
    const angle = (LYING_TURN + lying.tilt) * turn;
    const scale = startScale + (endScale - startScale) * Math.min(1, offset / GROWN);
    const transform = `translate(${dx * way}px, ${y}px) rotate(${angle}deg) scale(${scale})`;
    return { transform, offset };
  });
}

// The keyframes of a throw that ends on the element's own spot. from: where it starts, from that
// spot. height: how high the arc goes above the straight way. turn: how far it turns on the way,
// in degrees.
export function getThrowKeyframes({ from, height, turn = 0 }) {
  return Array.from({ length: SAMPLES + 1 }, (_, step) => {
    const offset = step / SAMPLES;
    // Fast at the hit, then slower.
    const left = (1 - offset) ** 2;
    const y = from.y * left - height * getArc(offset);
    return {
      transform: `translate(${from.x * left}px, ${y}px) rotate(${-turn * left}deg)`,
      offset,
    };
  });
}

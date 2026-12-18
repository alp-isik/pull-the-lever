// The flight of a doll the tram hits: it flies off in an arc around its middle, touches the grass,
// makes a small hop, and comes to rest exactly where and how its dead doll lies.
import { FLIGHT_HEIGHT, getDollX, getFeetY, getLyingSpot, SPRITE_MARGIN } from "./geometry.js";
import { getSprite } from "./sprites.js";

// The flight is sampled this many times. The browser draws straight steps between them.
const SAMPLES = 12;
// The doll touches the grass after this share of the flight. The hop after it is this high, as a
// share of the first arc.
const TOUCHDOWN = 0.75;
const HOP_HEIGHT = 0.12;
// From standing to lying on its side, its head toward the tram's way.
const LYING_TURN = 90;

// The middle of a standing doll, from its feet.
export function getMiddleY(name) {
  return SPRITE_MARGIN - getSprite(`${name}-worried`).height / 2;
}

// An arc from 0 up to 1 and back to 0, while share goes from 0 to 1.
function getArc(share) {
  return 4 * share * (1 - share);
}

function getHeight(share) {
  if (share <= TOUCHDOWN) {
    return getArc(share / TOUCHDOWN);
  }
  return HOP_HEIGHT * getArc((share - TOUCHDOWN) / (1 - TOUCHDOWN));
}

// The keyframes of one doll, from its spot on the track. The doll turns around its middle, so its
// element needs that as its transform-origin (getMiddleY).
export function getFlightKeyframes(side, name, count, index) {
  const lying = getLyingSpot(side, count, index);
  const dx = lying.x - getDollX(count, index);
  const dy = lying.y - getFeetY(side) - getMiddleY(name);
  return Array.from({ length: SAMPLES + 1 }, (_, step) => {
    const offset = step / SAMPLES;
    // Fast at the hit, then slower. It lies flat when it touches the grass.
    const way = 1 - (1 - offset) ** 2.5;
    const turn = Math.sin((Math.min(1, offset / TOUCHDOWN) * Math.PI) / 2);
    const y = dy * way - FLIGHT_HEIGHT[side] * getHeight(offset);
    const angle = (LYING_TURN + lying.tilt) * turn;
    return { transform: `translate(${dx * way}px, ${y}px) rotate(${angle}deg)`, offset };
  });
}

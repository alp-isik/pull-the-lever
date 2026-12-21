// A bag of money on a track: how it looks, and what happens when the tram hits it. It bursts, the
// notes fly up, and all of it stays on the grass next to the track.
import { showGrass, swapOpacity } from "./effects.js";
import { getThrowKeyframes } from "./flight.js";
import GrassFringe from "./GrassFringe.jsx";
import { GroundShadow, StandingSprite } from "./Sprite.jsx";
import { HIDDEN } from "./sprites.js";

const THROW_MS = 550;
const THROW_HEIGHT = { top: 12, bottom: 50 };
// The burst picture shows this long after the touch.
const BURST_MS = 60;
// The grass in front of the burst bag, from its base.
const GRASS = { x: 13, width: 110 };

// The loose notes: where each lies at the end, from the bag's rest place, how long it flies, how
// high, and how far it turns. On the main track there is less room above, so they fly lower.
const NOTES = [
  { name: "things/note-1", x: -150, y: -14, ms: 900, height: 190, turn: -260 },
  { name: "things/note-2", x: 118, y: -30, ms: 1050, height: 230, turn: 320 },
  { name: "things/note-3", x: 176, y: 0, ms: 950, height: 170, turn: 200 },
  { name: "things/note-2", x: -104, y: 5, ms: 800, height: 140, turn: -180 },
  { name: "things/note-1", x: 236, y: -22, ms: 1100, height: 210, turn: 280 },
  { name: "things/note-3", x: -206, y: -34, ms: 1000, height: 160, turn: -300 },
];
const NOTE_HEIGHT_SHARE = { top: 0.1, bottom: 1 };
// The notes start at the bag's neck.
const NECK_Y = -90;

// item: see lineup.js. state: "waiting", or the end of a round: "left" (whole) or "dead" (burst).
// The groups put everything on its rest place, and the throw starts from the spot on the track.
export default function MoneyBag({ item, state, shadowFill }) {
  const { x, y, rest, side } = item;
  const isBurst = state === "dead";
  const shadow = <GroundShadow rx={54} ry={12} fill={shadowFill} />;
  if (state === "left") {
    return (
      <g transform={`translate(${x} ${y})`}>
        {shadow}
        <StandingSprite name="things/bag" />
      </g>
    );
  }
  return (
    <g transform={`translate(${rest.x} ${rest.y})`}>
      <g
        className="scene-thing-move"
        style={{ transform: isBurst ? "none" : `translate(${x - rest.x}px, ${y - rest.y}px)` }}
      >
        {shadow}
        {!isBurst && <StandingSprite name="things/bag" className="scene-thing-whole" />}
        <StandingSprite
          name="things/bag-burst"
          isHidden={!isBurst}
          className="scene-thing-broken"
          style={{ opacity: isBurst ? 1 : HIDDEN }}
        />
      </g>
      {/* In front of the lower track the burst bag lies in the grass, which shows when it lies still.
          Behind the main track a city can have its quay and its water. */}
      {side === "bottom" && (
        <g transform={`translate(${GRASS.x} 0)`}>
          <GrassFringe
            width={GRASS.width}
            variant={2}
            isHidden={!isBurst}
            isAfterHit
            className="scene-thing-grass"
            style={{ opacity: isBurst ? 1 : HIDDEN }}
          />
        </g>
      )}
      {NOTES.map((note) => (
        <g key={note.x} transform={`translate(${note.x} ${note.y})`}>
          <g className="scene-note" style={{ opacity: isBurst ? 1 : HIDDEN }}>
            <StandingSprite name={note.name} isHidden={!isBurst} />
          </g>
        </g>
      ))}
    </g>
  );
}

// element: the group around the bag. hitMs: when the tram touches it.
export function animateBagHit(element, { side, x, y, rest }, hitMs) {
  const find = (part) => element.querySelector(`.${part}`);
  const start = { x: x - rest.x, y: y - rest.y };
  const bagThrow = getThrowKeyframes({ from: start, height: THROW_HEIGHT[side] });
  const animations = [
    find("scene-thing-move").animate(bagThrow, {
      delay: hitMs,
      duration: THROW_MS,
      fill: "both",
    }),
    swapOpacity(find("scene-thing-whole"), HIDDEN, hitMs + BURST_MS),
    swapOpacity(find("scene-thing-broken"), 1, hitMs + BURST_MS),
    ...showGrass(element, hitMs + THROW_MS),
  ];
  element.querySelectorAll(".scene-note").forEach((element, index) => {
    const note = NOTES[index];
    const noteThrow = getThrowKeyframes({
      from: { x: start.x - note.x, y: start.y + NECK_Y - note.y },
      height: note.height * NOTE_HEIGHT_SHARE[side],
      turn: note.turn,
    });
    const timing = { delay: hitMs + BURST_MS, duration: note.ms, fill: "both" };
    animations.push(element.animate(noteThrow, timing), swapOpacity(element, 1, hitMs + BURST_MS));
  });
  return animations;
}

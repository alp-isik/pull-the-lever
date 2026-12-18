// A doll on a track: how it looks, and what happens when the tram hits it. It stands calm, gets
// worried when the player points at its answer, flies off at the hit, and lies dead in its blood.
import { swapOpacity } from "./effects.js";
import Faces from "./Faces.jsx";
import { getFlightKeyframes, getMiddleY } from "./flight.js";
import { GroundShadow, StandingSprite } from "./Sprite.jsx";
import { getSprite, HIDDEN } from "./sprites.js";

const FLIGHT_MS = 650;
// When a hit doll lies still, its dead doll shows on top of it this fast, and then it is gone.
const SWAP_MS = 80;
const BLOOD_MS = 260;

// The blood pieces, one under each dead doll. A big doll gets a bigger one: the dead doll's width
// times this.
const BLOOD_PIECES = ["blood-splash", "blood-smear", "blood-splat"];
const BLOOD_SCALE = 0.0039;
// How big the blood piece of these dolls is. Children and animals get no blood: they lie there
// like a toy that fell over.
const BLOOD_SHARES = { pregnant: 0.5, child: 0, baby: 0, dog: 0 };

// item: see lineup.js. state: "waiting" in the current round, or the end of a round: "left"
// (standing) or "dead". leftFace: the one face a doll shows when it is left.
// The outer groups place the doll and knock it off. The inner group trembles it while it is
// worried. The blood and the dead doll lie hidden where it comes to rest, until the hit shows them.
export default function Doll({ item, state, leftFace, shadowFill }) {
  const { name, side, index, lying, isHiddenUntilHit } = item;
  if (state === "left" && isHiddenUntilHit) {
    return null;
  }
  const data = { "data-side": side, "data-index": index };
  const isDead = state === "dead";
  const blood = getSprite(BLOOD_PIECES[index % BLOOD_PIECES.length]);
  const bloodShare = BLOOD_SHARES[name] ?? 1;
  const dead = getSprite(`${name}-dead`);
  return (
    <>
      {/* The body lies along the top edge of the dead doll's picture, so it is as thick as two
          times middleY. The blood lies at its lower edge. */}
      {bloodShare > 0 && (
        <g transform={`translate(${lying.x} ${lying.y + dead.middleY})`}>
          <g transform={`scale(${dead.width * BLOOD_SCALE * bloodShare})`}>
            <image
              className="scene-sprite scene-blood"
              href={blood.href}
              x={-blood.width / 2}
              y={-blood.height / 2}
              width={blood.width}
              height={blood.height}
              style={{ opacity: isDead ? 1 : HIDDEN }}
              {...data}
            />
          </g>
        </g>
      )}
      {!isDead && (
        <g
          className="scene-doll-spot"
          transform={`translate(${item.x} ${item.y})`}
          style={isHiddenUntilHit ? { opacity: HIDDEN } : undefined}
        >
          <GroundShadow className="scene-doll-shadow" rx={36} ry={10} fill={shadowFill} {...data} />
          <g
            className="scene-doll-knock"
            data-name={name}
            style={{ transformOrigin: `0px ${getMiddleY(name)}px` }}
            {...data}
          >
            <g className="scene-doll" style={{ animationDelay: `${-index * 0.23}s` }} {...data}>
              {/* Something else shows a hidden doll before the hit, so it needs only the face for
                  its flight. */}
              {isHiddenUntilHit ? (
                <StandingSprite name={`${name}-worried`} face="worried" />
              ) : (
                <Faces name={name} onlyFace={state === "left" ? leftFace : null} />
              )}
            </g>
          </g>
        </g>
      )}
      {/* The picture has the head on the left. The mirror puts it toward the tram's way, as the
          flight turns it. */}
      <g transform={`translate(${lying.x} ${lying.y}) rotate(${lying.tilt}) scale(-1 1)`}>
        <image
          className="scene-sprite scene-dead"
          href={dead.href}
          x={-dead.middleX}
          y={-dead.middleY}
          width={dead.width}
          height={dead.height}
          style={{ opacity: isDead ? 1 : HIDDEN }}
          {...data}
        />
      </g>
    </>
  );
}

// The tram hits the doll: it flies off in an arc (flight.js), and where it lies still it is dead,
// and its blood spreads under it. element: the group around the doll. hitMs: when the tram touches
// it.
export function animateDollHit(element, item, hitMs) {
  const find = (part) => element.querySelector(`.${part}`);
  const landedMs = hitMs + FLIGHT_MS;
  const animations = [
    find("scene-doll-knock").animate(getFlightKeyframes(item), {
      delay: hitMs,
      duration: FLIGHT_MS,
      fill: "both",
    }),
    // It stops to tremble (index.css), so it ends exactly on its dead doll.
    find("scene-doll").animate([{ rotate: "0deg" }, { rotate: "0deg" }], {
      delay: hitMs,
      duration: 1,
      fill: "forwards",
    }),
    find("scene-doll-knock").animate([{ opacity: 1 }, { opacity: 0 }], {
      delay: landedMs + SWAP_MS,
      duration: SWAP_MS,
      fill: "both",
    }),
    find("scene-doll-shadow").animate([{ opacity: 1 }, { opacity: 0 }], {
      delay: hitMs,
      duration: 150,
      fill: "both",
    }),
    find("scene-dead").animate([{ opacity: HIDDEN }, { opacity: 1 }], {
      delay: landedMs,
      duration: SWAP_MS,
      fill: "both",
    }),
  ];
  if (item.isHiddenUntilHit) {
    animations.push(swapOpacity(find("scene-doll-spot"), 1, hitMs));
  }
  const blood = find("scene-blood");
  if (blood) {
    animations.push(
      blood.animate(
        [
          { opacity: HIDDEN, transform: "scale(0.2)" },
          { opacity: 1, transform: "scale(1)" },
        ],
        {
          delay: landedMs,
          duration: BLOOD_MS,
          easing: "cubic-bezier(0.2, 1.6, 0.4, 1)",
          fill: "both",
        },
      ),
    );
  }
  return animations;
}

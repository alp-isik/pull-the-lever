// A doll that the tram can hit: how it looks, and what happens at the hit. On a track it lies tied up
// across the rails, wriggles in its rope (wriggle.js) and gets scared when the player points at its
// answer. It flies off at the hit, and where it lands the rope tears: it lies dead in its blood in the
// grass, with its arms and hands free and pieces of the rope around it. The player on the track and a
// passenger are not tied, and show only from the hit on.
import DollPictures from "./DollPictures.jsx";
import { swapOpacity } from "./effects.js";
import { getFlightKeyframes, getMiddleY } from "./flight.js";
import GrassFringe from "./GrassFringe.jsx";
import { Picture } from "./Sprite.jsx";
import { getSprite, HIDDEN } from "./sprites.js";
import { prefersReducedMotion } from "./timing.js";
import { animateStruggle, getWriggleStyle } from "./wriggle.js";

const FLIGHT_MS = 650;
// When a hit doll lies still, its dead doll shows on top of it this fast, and then it is gone.
const SWAP_MS = 80;
const BLOOD_MS = 260;

// The blood pieces, one under each dead doll. A big doll gets a bigger one: the dead doll's width
// times this.
const BLOOD_PIECES = ["effects/blood-splash", "effects/blood-smear", "effects/blood-splat"];
const BLOOD_SCALE = 0.0039;
// How big the blood piece of these dolls is. Children and animals get no blood: they lie there
// like a toy that fell over.
const BLOOD_SHARES = { pregnant: 0.5, child: 0, baby: 0, dog: 0 };
// The grass in front of a dead doll is this share of its width.
const GRASS_SHARE = 0.85;

// item: see lineup.js. state: "waiting" in the current round, or the end of a round: "left"
// (not hit) or "dead". leftFace: how the dolls that are left look.
// The outer groups place the doll and knock it off. The inner ones wriggle it. The blood and the dead
// doll lie hidden where it comes to rest, until the hit shows them.
export default function Doll({ item, state, leftFace }) {
  const { name, folder, side, index, voice, lying, isTied, isHiddenUntilHit } = item;
  if (state === "left" && isHiddenUntilHit) {
    return null;
  }
  // A doll of the round before changes no more. Something else shows a hidden doll before the hit, so
  // it needs only the picture for its flight.
  const onlyPicture = isHiddenUntilHit ? "scared" : { left: leftFace }[state];
  const data = { "data-side": side, "data-index": index };
  const isDead = state === "dead";
  const bloodName = BLOOD_PIECES[index % BLOOD_PIECES.length];
  const blood = getSprite(bloodName);
  const bloodShare = BLOOD_SHARES[name] ?? 1;
  const pictures = (
    <DollPictures folder={folder} voice={voice} index={index} onlyPicture={onlyPicture} />
  );
  const dead = getSprite(`${folder}/dead`);
  return (
    <>
      {/* The body lies along the top edge of the dead doll's picture, so it is as thick as two
          times middleY. The blood lies at its lower edge. */}
      {bloodShare > 0 && (
        <g transform={`translate(${lying.x} ${lying.y + dead.middleY})`}>
          <g transform={`scale(${dead.width * BLOOD_SCALE * bloodShare})`}>
            <Picture
              name={bloodName}
              isHidden={!isDead}
              isAfterHit
              className="scene-blood"
              x={-blood.width / 2}
              y={-blood.height / 2}
              style={{ opacity: isDead ? 1 : HIDDEN }}
              {...data}
            />
          </g>
        </g>
      )}
      {!isDead && (
        <g
          className={isTied ? "scene-doll-spot scene-tied" : "scene-doll-spot"}
          transform={`translate(${item.x} ${item.y})`}
          style={isHiddenUntilHit ? { opacity: HIDDEN } : undefined}
        >
          <g
            className="scene-doll-knock"
            data-name={name}
            style={{ transformOrigin: `0px ${getMiddleY(folder)}px` }}
            {...data}
          >
            {isTied && state === "waiting" ? (
              <g className="scene-try" style={getWriggleStyle(item)}>
                <g className="scene-lean">
                  <g className="scene-twist">{pictures}</g>
                </g>
              </g>
            ) : (
              pictures
            )}
          </g>
        </g>
      )}
      {/* The picture has the head on the left. The mirror puts it toward the tram's way, as the
          flight turns it. */}
      <g transform={`translate(${lying.x} ${lying.y}) rotate(${lying.tilt}) scale(-1 1)`}>
        <Picture
          name={`${folder}/dead`}
          isHidden={!isDead}
          isAfterHit
          className="scene-dead"
          x={-dead.middleX}
          y={-dead.middleY}
          style={{ opacity: isDead ? 1 : HIDDEN }}
          {...data}
        />
      </g>
      {/* In front of the lower track, the grass hides the lower side of the body. It turns with the
          body, but is not mirrored. It shows only when the doll lies still, so a doll in the air never
          flies behind it. Behind the main track a city can have its quay and its water. */}
      {side === "bottom" && (
        <g transform={`translate(${lying.x} ${lying.y}) rotate(${lying.tilt})`}>
          <GrassFringe
            width={dead.width * GRASS_SHARE}
            variant={index}
            isHidden={!isDead}
            isAfterHit
            className="scene-dead-grass"
            transform={`translate(${dead.middleX - dead.width / 2} ${dead.middleY})`}
            style={{ opacity: isDead ? 1 : HIDDEN }}
          />
        </g>
      )}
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
    find("scene-doll-knock").animate([{ opacity: 1 }, { opacity: 0 }], {
      delay: landedMs + SWAP_MS,
      duration: SWAP_MS,
      fill: "both",
    }),
    ...[...element.querySelectorAll(".scene-dead, .scene-dead-grass")].map((part) =>
      part.animate([{ opacity: HIDDEN }, { opacity: 1 }], {
        delay: landedMs,
        duration: SWAP_MS,
        fill: "both",
      }),
    ),
  ];
  if (item.isTied && !prefersReducedMotion()) {
    animations.push(...animateStruggle(element, item, hitMs));
  }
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

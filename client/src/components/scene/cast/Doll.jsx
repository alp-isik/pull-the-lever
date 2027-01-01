// A doll that the tram can hit: how it looks, and what happens at the hit. On a track it lies tied up
// across the rails, wriggles in its rope (wriggle.js) and gets scared when the player points at its
// answer. It flies off at the hit, and where it lands it lies dead in its blood in the grass, still in
// its rope. The player on the track and a passenger are not tied, and show only from the hit on.
import { swapOpacity } from "../motion/effects.js";
import { getFlightKeyframes, getMiddleY } from "../motion/flight.js";
import { prefersReducedMotion } from "../motion/timing.js";
import { Picture } from "../pictures/Sprite.jsx";
import { getSprite, HIDDEN } from "../pictures/sprites.js";
import { isRobot, LOOKS_LIKE } from "./cast.js";
import DollPictures from "./DollPictures.jsx";
import RobotNight from "./RobotNight.jsx";
import { animateStruggle, getWriggleStyle } from "./wriggle.js";

const FLIGHT_MS = 650;
// When a hit doll lies still, its dead doll shows on top of it this fast, and then it is gone.
const SWAP_MS = 80;
const BLOOD_MS = 260;

// The blood pieces, one under each dead doll. A big doll gets a bigger one: the dead doll's width
// times this. A dead doll gets no grass blades in front of it, so its blood shows in full. The style
// scene-oil turns the blood of a robot into dark oil.
const BLOOD_PIECES = ["effects/blood-splash", "effects/blood-smear", "effects/blood-splat"];
const BLOOD_SCALE = 0.0039;
// How big the blood piece of these dolls is. Children and animals get no blood: they lie there
// like a toy that fell over.
const BLOOD_SHARES = { pregnant: 0.5, child: 0, baby: 0, dog: 0 };

// The one picture that a doll needs, or null when its face still changes. Something else shows a hidden doll before the
// hit, so it needs only the picture for its flight. A doll of the round before changes no more.
function getOnlyPicture({ isHiddenUntilHit }, state, leftFace) {
  if (isHiddenUntilHit) {
    return "scared";
  }
  return state === "left" ? leftFace : null;
}

// item: see lineup.js. state: "waiting" in the current round, or the end of a round: "left"
// (not hit) or "dead". firstFace: how it looks at the start of the round. leftFace: how the dolls that are
// left look.
// The outer groups place the doll and knock it off. The inner ones wriggle it. The blood and the dead
// doll lie hidden where it comes to rest, until the hit shows them.
export default function Doll({ item, state, firstFace, leftFace }) {
  const { name, folder, deadFolder, side, index, isTearless, lying, isTied, isHiddenUntilHit } =
    item;
  if (state === "left" && isHiddenUntilHit) {
    return null;
  }
  const data = { "data-side": side, "data-index": index };
  const isDead = state === "dead";
  // A robot that looks like a person has no light in its face.
  const hasLitFace = isRobot(name) && !(name in LOOKS_LIKE);
  const bloodName = BLOOD_PIECES[index % BLOOD_PIECES.length];
  const blood = getSprite(bloodName);
  const bloodShare = BLOOD_SHARES[name] ?? 1;
  const pictures = (
    <DollPictures
      folder={folder}
      index={index}
      isTearless={isTearless}
      firstFace={firstFace}
      onlyPicture={getOnlyPicture(item, state, leftFace)}
    />
  );
  const dead = getSprite(`${deadFolder}/dead`);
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
              className={isRobot(name) ? "scene-blood scene-oil" : "scene-blood"}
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
            className={hasLitFace ? "scene-doll-knock scene-robot" : "scene-doll-knock"}
            data-name={name}
            style={{ transformOrigin: `0px ${getMiddleY(folder)}px` }}
            {...data}
          >
            {hasLitFace && <RobotNight />}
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
          name={`${deadFolder}/dead`}
          isHidden={!isDead}
          isAfterHit
          className="scene-dead"
          x={-dead.middleX}
          y={-dead.middleY}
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
    find("scene-doll-knock").animate([{ opacity: 1 }, { opacity: 0 }], {
      delay: landedMs + SWAP_MS,
      duration: SWAP_MS,
      fill: "both",
    }),
    ...[...element.querySelectorAll(".scene-dead")].map((part) =>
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

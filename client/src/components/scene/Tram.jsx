// The tram: the 4 painted views on top of each other, and only the one that fits the direction
// shows (drive.js changes their opacity on the way). Passengers look out of its windows: the same
// dolls as on the tracks, cut to the shape of a window.
import { Fragment, useId } from "react";
import { getTramTransform } from "./drive.js";
import { GroundShadow } from "./Sprite.jsx";
import { getSprite } from "./sprites.js";
import StandingDoll from "./StandingDoll.jsx";
import { PASSENGER_SCALE } from "./geometry.js";
import { getViewLayout, getViewWindows, TRAM_VIEWS } from "./tram-pose.js";

// The middle of a passenger's face is this share of the doll's height below the top of its head.
const FACE_SHARE = 0.29;
const WINDOW_CORNER = 4;

// The shape of a window with round corners, around its middle. drop: how much lower its right side
// is.
function getWindowPath({ width, height, drop }) {
  const x = width / 2;
  const y = height / 2;
  const r = WINDOW_CORNER;
  const slope = drop / width;
  const at = (px, py) => `${px} ${py + px * slope}`;
  return [
    `M${at(-x + r, -y)} L${at(x - r, -y)} Q${at(x, -y)} ${at(x, -y + r)}`,
    `L${at(x, y - r)} Q${at(x, y)} ${at(x - r, y)}`,
    `L${at(-x + r, y)} Q${at(-x, y)} ${at(-x, y - r)}`,
    `L${at(-x, -y + r)} Q${at(-x, -y)} ${at(-x + r, -y)} Z`,
  ].join(" ");
}

// seat: the place in the row, from 0.
function Passenger({ name, seat, window, clipId }) {
  const { height } = getSprite(`dolls/${name}/calm`);
  const path = getWindowPath(window);
  const faceY = height * (1 - FACE_SHARE) * PASSENGER_SCALE;
  return (
    <g transform={`translate(${window.x} ${window.y})`}>
      <clipPath id={clipId}>
        <path d={path} />
      </clipPath>
      <g clipPath={`url(#${clipId})`}>
        <g transform={`translate(0 ${faceY}) scale(${PASSENGER_SCALE})`}>
          <StandingDoll name={name} index={seat} />
        </g>
      </g>
      <path d={path} className="scene-window-glass" />
    </g>
  );
}

// pose: where the tram stands when the scene shows (tram-pose.js).
// isWaiting: the tram rocks a little ("trolley-wait" in index.css), after waitDelaySeconds.
// passengers: the dolls in the tram, as items of a lineup (lineup.js). face: the face they show.
export default function Tram({
  pose,
  isWaiting,
  waitDelaySeconds,
  passengers = [],
  face,
  shadowFill,
}) {
  const clipId = useId();
  return (
    <g
      className={isWaiting ? "trolley-wait" : undefined}
      style={{ animationDelay: `${waitDelaySeconds}s` }}
    >
      <g className="scene-tram-move" style={{ transform: getTramTransform(pose) }}>
        <GroundShadow cy={-6} rx={118} ry={17} fill={shadowFill} />
        {TRAM_VIEWS.map((view, index) => {
          const layout = getViewLayout(view);
          const windows = getViewWindows(view);
          const style = { opacity: pose.opacities[index] };
          return (
            <Fragment key={view.name}>
              <image
                className="scene-sprite scene-tram-view"
                data-view={index}
                href={getSprite(view.name).href}
                x={layout.imageX}
                y={layout.imageY}
                width={layout.imageWidth}
                height={layout.imageHeight}
                style={style}
              />
              {passengers.length > 0 && (
                <g className="scene-tram-view" data-view={index} style={style}>
                  <g className="scene-dolls" data-side="bottom" data-face={face}>
                    {passengers.map(({ name }, seat) => (
                      <Passenger
                        key={seat}
                        name={name}
                        seat={seat}
                        window={windows[seat]}
                        clipId={`${clipId}-${index}-${seat}`}
                      />
                    ))}
                  </g>
                </g>
              )}
            </Fragment>
          );
        })}
      </g>
    </g>
  );
}

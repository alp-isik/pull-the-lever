// The tram: the 4 painted views on top of each other, and only the one that fits the direction
// shows (drive.js changes them on the way). Passengers look out of its windows: plain
// people who are not tied, cut to the shape of a window.
import { useId } from "react";
import DollPictures from "../cast/DollPictures.jsx";
import { PASSENGER_SCALE } from "../geometry.js";
import { GroundShadow, Picture } from "../pictures/Sprite.jsx";
import { getSprite } from "../pictures/sprites.js";
import { getTramTransform, getViewStyle } from "./tramPose.js";
import { getViewLayout, getViewWindows, TRAM_VIEWS } from "./tramViews.js";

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
function Passenger({ folder, voice, seat, window, clipId }) {
  const { height } = getSprite(`${folder}/calm`);
  const path = getWindowPath(window);
  const faceY = height * (1 - FACE_SHARE) * PASSENGER_SCALE;
  return (
    <g transform={`translate(${window.x} ${window.y})`}>
      <clipPath id={clipId}>
        <path d={path} />
      </clipPath>
      <g clipPath={`url(#${clipId})`}>
        <g className="scene-passenger">
          <g transform={`translate(0 ${faceY}) scale(${PASSENGER_SCALE})`}>
            <DollPictures folder={folder} voice={voice} index={seat} />
          </g>
        </g>
      </g>
      <path d={path} className="scene-window-glass" />
    </g>
  );
}

// The passengers in the windows of one view, with one face. firstSeat: those before it do not show.
function Passengers({ passengers, firstSeat = 0, face, windows, clipId, ...group }) {
  return (
    <g data-face={face} {...group}>
      {passengers.slice(firstSeat).map(({ folder, voice }, index) => {
        const seat = firstSeat + index;
        return (
          <Passenger
            key={seat}
            folder={folder}
            voice={voice}
            seat={seat}
            window={windows[seat]}
            clipId={`${clipId}-${seat}`}
          />
        );
      })}
    </g>
  );
}

// tram: the city whose colors it has (trams.js).
// pose: where the tram stands when the scene shows (tramPose.js).
// isWaiting: the tram rocks a little ("tram-wait" in scene.css), after waitDelaySeconds.
// passengers: the dolls in the tram, as items of a lineup (lineup.js). face: the face they show.
// passengersBefore, faceBefore: those of the round before, who sit down when the tram drives on (drive.js). The tram
// drives straight then, so they are only in that view. Passengers are always the same people, so the ones of this
// round are there already.
// rider: the parts of ride/ride.js while the player rides along, at the first window that has no passenger, or null.
export default function Tram({
  tram,
  pose,
  isWaiting,
  waitDelaySeconds,
  passengers = [],
  face,
  passengersBefore = [],
  faceBefore,
  rider = null,
  shadowFill,
}) {
  const clipId = useId();
  return (
    <g
      className={isWaiting ? "tram-wait" : undefined}
      style={{ animationDelay: `${waitDelaySeconds}s` }}
    >
      <g className="scene-tram-move" style={{ transform: getTramTransform(pose) }}>
        {TRAM_VIEWS.map((view, index) => {
          const layout = getViewLayout(view);
          const windows = getViewWindows(view);
          const style = getViewStyle(pose.views[index]);
          const picture = `tram/${tram}/${view.name}`;
          const riderWindow = windows[Math.max(passengers.length, passengersBefore.length)];
          return (
            <g key={view.name} className="scene-tram-view" data-view={index} style={style}>
              <GroundShadow
                cy={-8}
                rx={layout.imageWidth * 0.52}
                ry={24}
                transform={`rotate(${view.slope})`}
                fill={shadowFill}
              />
              <Picture
                name={picture}
                isHidden={index !== 0}
                className="scene-tram-picture"
                x={layout.imageX}
                y={layout.imageY}
                width={layout.imageWidth}
                height={layout.imageHeight}
              />
              {passengers.length > 0 && (
                <Passengers
                  className="scene-dolls"
                  data-side="bottom"
                  passengers={passengers}
                  face={face}
                  windows={windows}
                  clipId={`${clipId}-${index}`}
                />
              )}
              {index === 0 && passengersBefore.length > 0 && (
                <Passengers
                  className="scene-passengers-before"
                  passengers={passengersBefore}
                  firstSeat={passengers.length}
                  face={faceBefore}
                  windows={windows}
                  clipId={`${clipId}-before`}
                />
              )}
              {index === 0 && rider && (
                <>
                  <rider.RiderAtDoor picture={picture} layout={layout} clipId={`${clipId}-door`} />
                  <rider.RiderAtWindow
                    window={riderWindow}
                    path={getWindowPath(riderWindow)}
                    clipId={`${clipId}-rider`}
                  />
                </>
              )}
            </g>
          );
        })}
      </g>
    </g>
  );
}

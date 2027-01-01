// The tram: the 4 painted views on top of each other, and only the one that fits the direction
// shows (drive.js changes them on the way). Passengers look out of its windows: plain
// people who are not tied, cut to the shape of a window. The front window stays empty.
import { useId, useLayoutEffect, useRef } from "react";
import DollPictures from "../cast/DollPictures.jsx";
import { PASSENGER_SCALE } from "../geometry.js";
import { prefersReducedMotion } from "../motion/timing.js";
import { GroundShadow, Picture } from "../pictures/Sprite.jsx";
import { getSprite } from "../pictures/sprites.js";
import { getTramTransform, getViewStyle, WAITING_POSE } from "./tramPose.js";
import { getViewLayout, getViewWindows, TRAM_VIEWS } from "./tramViews.js";

// The middle of a passenger's face is this share of the doll's height below the top of its head.
const FACE_SHARE = 0.29;
const WINDOW_CORNER = 4;
// The waiting tram rocks this far forward and back, in units, so often, and then stands still.
const ROCK = { way: 14, ms: 1600, times: 3 };
const GLIDE_MS = 150;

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
function Passenger({ folder, seat, window, clipId }) {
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
            <DollPictures folder={folder} index={seat} />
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
      {passengers.slice(firstSeat).map(({ folder }, index) => {
        const seat = firstSeat + index;
        return (
          <Passenger
            key={seat}
            folder={folder}
            seat={seat}
            window={windows[seat + 1]}
            clipId={`${clipId}-${seat}`}
          />
        );
      })}
    </g>
  );
}

// The waiting tram rocks a little. Returns a function that ends it: the tram glides to its place, as a vote can come in
// the middle of a rock. The glide is no part of the drive, so a rewind does not play it back.
function rock(group, delay) {
  const keyframes = [0, ROCK.way, 0].map((x) => ({
    transform: `translateX(${x}px)`,
    easing: "ease-in-out",
  }));
  const rocking = group.animate(keyframes, { delay, duration: ROCK.ms, iterations: ROCK.times });
  return () => {
    const { transform } = getComputedStyle(group);
    rocking.cancel();
    group.animate([{ transform }, { transform: "none" }], {
      duration: GLIDE_MS,
      easing: "ease-out",
    });
  };
}

// trams: the city whose colors it has (trams.js). While it fades in, the old one stands before it (PaintedScene.jsx).
// isWaiting: the tram rocks a little, after waitDelaySeconds.
// passengers: the dolls in the tram, as items of a lineup (lineup.js). face: the face they show.
// passengersBefore, faceBefore: those of the round before, who sit down when the tram drives on (drive.js). The tram
// drives straight then, so they are only in that view. Passengers are always the same people, so the ones of this
// round are there already.
export default function Tram({
  trams,
  isWaiting,
  waitDelaySeconds,
  passengers,
  face,
  passengersBefore,
  faceBefore,
  shadowFill,
}) {
  const clipId = useId();
  const groupRef = useRef(null);
  useLayoutEffect(() => {
    if (isWaiting && !prefersReducedMotion()) {
      return rock(groupRef.current, waitDelaySeconds * 1000);
    }
  }, [isWaiting, waitDelaySeconds]);
  return (
    <g ref={groupRef} className="tram-wait">
      <g className="scene-tram-move" style={{ transform: getTramTransform(WAITING_POSE) }}>
        {TRAM_VIEWS.map((view, index) => {
          const layout = getViewLayout(view);
          const windows = getViewWindows(view);
          const style = getViewStyle(WAITING_POSE.views[index]);
          return (
            <g key={view.name} className="scene-tram-view" data-view={index} style={style}>
              <GroundShadow
                cy={-8}
                rx={layout.imageWidth * 0.52}
                ry={24}
                transform={`rotate(${view.slope})`}
                fill={shadowFill}
              />
              <g className={trams.length > 1 ? "is-fading" : undefined}>
                {trams.map((tram) => (
                  <Picture
                    key={tram}
                    name={`tram/${tram}/${view.name}`}
                    isHidden={index !== 0}
                    className="scene-tram-picture"
                    x={layout.imageX}
                    y={layout.imageY}
                    width={layout.imageWidth}
                    height={layout.imageHeight}
                  />
                ))}
              </g>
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
            </g>
          );
        })}
      </g>
    </g>
  );
}

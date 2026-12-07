// The train: the trolley and its wagon, waiting before the vote and driving after it.
import { useLayoutEffect, useRef } from "react";
import { CURVE, ROUTE_END_X, START_X } from "./constants.js";
import { getDriveSeconds, getStartDelaySeconds } from "./timing.js";

// The rest of each route, from wherever a car starts on the main track.
const ROUTE_AFTER_START = {
  top: `L${ROUTE_END_X} 50`,
  bottom: `L170 50 ${CURVE} L${ROUTE_END_X} 150`,
};

// The cars of the train, front first. backOffset: how far behind the trolley's center a car's
// center is. Each car follows the same route from further back, at the same speed, so it passes
// every point a moment after the trolley.
const TRAIN_CARS = [
  { kind: "trolley", backOffset: 0 },
  { kind: "wagon", backOffset: 45 },
];

function getRoute(side, backOffset) {
  return `M${START_X - backOffset} 50 ${ROUTE_AFTER_START[side]}`;
}

// The trolley faces right and is drawn around (0, 0). Its front window is on the right side.
function Trolley() {
  return (
    <>
      {/* Wheels */}
      <rect x="-15" y="-21" width="10" height="6" rx="2" fill="var(--color-ink)" />
      <rect x="7" y="-21" width="10" height="6" rx="2" fill="var(--color-ink)" />
      <rect x="-15" y="15" width="10" height="6" rx="2" fill="var(--color-ink)" />
      <rect x="7" y="15" width="10" height="6" rx="2" fill="var(--color-ink)" />
      {/* Body and front window */}
      <rect
        x="-23"
        y="-16"
        width="46"
        height="32"
        rx="7"
        fill="var(--color-accent)"
        stroke="var(--color-ink)"
        strokeWidth="3"
      />
      <rect
        x="7"
        y="-10"
        width="10"
        height="20"
        rx="3"
        fill="var(--color-paper)"
        stroke="var(--color-ink)"
        strokeWidth="2.5"
      />
    </>
  );
}

// A wagon behind the trolley, facing right and drawn around (0, 0). It is a little shorter than
// the trolley, with a roof panel instead of a window. The coupler on its front joins it to the
// car in front.
function Wagon() {
  return (
    <>
      {/* Wheels */}
      <rect x="-13" y="-20" width="9" height="6" rx="2" fill="var(--color-ink)" />
      <rect x="4" y="-20" width="9" height="6" rx="2" fill="var(--color-ink)" />
      <rect x="-13" y="14" width="9" height="6" rx="2" fill="var(--color-ink)" />
      <rect x="4" y="14" width="9" height="6" rx="2" fill="var(--color-ink)" />
      {/* Coupler */}
      <rect x="17" y="-2" width="7" height="4" fill="var(--color-ink)" />
      {/* Body and roof panel */}
      <rect
        x="-18"
        y="-15"
        width="36"
        height="30"
        rx="6"
        fill="var(--color-accent)"
        stroke="var(--color-ink)"
        strokeWidth="3"
      />
      <rect
        x="-11"
        y="-8"
        width="22"
        height="16"
        rx="3"
        fill="none"
        stroke="var(--color-ink)"
        strokeOpacity="0.4"
        strokeWidth="2"
      />
    </>
  );
}

function TrainCar({ kind }) {
  if (kind === "trolley") {
    return <Trolley />;
  }
  return <Wagon />;
}

// The timing of one car's drive for <animateMotion>. The car stays at the start of its route
// (keyPoints 0) for the start delay, then drives to the end (keyPoints 1) at one steady speed.
// keyTimes says when each key point is reached, as a share of the whole time.
function getMotionTiming(side, backOffset) {
  const delaySeconds = getStartDelaySeconds(side);
  const totalSeconds = delaySeconds + getDriveSeconds(side, backOffset);
  if (delaySeconds === 0) {
    return { dur: `${totalSeconds}s`, keyPoints: "0;1", keyTimes: "0;1" };
  }
  const delayShare = delaySeconds / totalSeconds;
  return { dur: `${totalSeconds}s`, keyPoints: "0;0;1", keyTimes: `0;${delayShare};1` };
}

// <animateMotion> is built into SVG. It moves its parent along a path, and rotate="auto"
// turns the car to follow the curve. begin="indefinite" waits until beginElement() starts it.
// calcMode="linear" moves the car at one steady speed between the key points, so the splash
// times from getSecondsUntilHit() match where the trolley is.
function DrivingCar({ side, car }) {
  const motionRef = useRef(null);

  // useLayoutEffect runs before the browser paints, so the car never shows at the wrong place.
  // All cars start in the same render, so they start moving together.
  useLayoutEffect(() => {
    motionRef.current.beginElement();
  }, []);

  return (
    <g>
      <animateMotion
        ref={motionRef}
        path={getRoute(side, car.backOffset)}
        begin="indefinite"
        fill="freeze"
        rotate="auto"
        calcMode="linear"
        {...getMotionTiming(side, car.backOffset)}
      />
      <TrainCar kind={car.kind} />
    </g>
  );
}

// The cars are drawn back to front, so the trolley stays on top where they touch.
const TRAIN_CARS_BACK_TO_FRONT = [...TRAIN_CARS].reverse();

export function DrivingTrain({ side }) {
  return TRAIN_CARS_BACK_TO_FRONT.map((car) => (
    <DrivingCar key={car.backOffset} side={side} car={car} />
  ));
}

// The train before the vote. "trolley-wait" (index.css) rocks it a little forward and back.
export function WaitingTrain() {
  return (
    <g className="trolley-wait">
      {TRAIN_CARS_BACK_TO_FRONT.map((car) => (
        <g key={car.backOffset} transform={`translate(${START_X - car.backOffset} 50)`}>
          <TrainCar kind={car.kind} />
        </g>
      ))}
    </g>
  );
}

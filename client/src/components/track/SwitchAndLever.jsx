// The switch at the fork and the operator at the lever. They move together when the player pulls.
import { useLayoutEffect, useRef } from "react";
import { CURVE_POINTS, LIMB, SKIN, SLEEPER_DASHES } from "./constants.js";
import { getSwitchSeconds } from "./timing.js";

// The switch: a short piece of track at the fork. Before the pull it runs straight on, toward
// the top track. When the lever is pulled, it bends until it lies on the first part of the
// bottom track's curve (SWITCH_CURVE_SHARE of the curve).
const SWITCH_PIVOT = CURVE_POINTS[0];
const SWITCH_CURVE_SHARE = 0.22;
// The straight switch has about the same length as that part of the curve.
const SWITCH_STRAIGHT_LENGTH = 29;

// The first part of a curve, up to share (0 to 1) of the way, as its four Bézier points.
// This is de Casteljau's method: take the point that is share of the way along each line between
// the control points, then along the lines between those points, and so on, down to one point.
function getCurveStart(points, share) {
  const between = (a, b) => ({ x: a.x + (b.x - a.x) * share, y: a.y + (b.y - a.y) * share });
  const [p0, p1, p2, p3] = points;
  const p01 = between(p0, p1);
  const p12 = between(p1, p2);
  const p23 = between(p2, p3);
  const p012 = between(p01, p12);
  const p123 = between(p12, p23);
  return [p0, p01, p012, between(p012, p123)];
}

function toCurvePath([start, control1, control2, end]) {
  const format = (point) => `${point.x.toFixed(1)} ${point.y.toFixed(1)}`;
  return `M${format(start)} C${format(control1)} ${format(control2)} ${format(end)}`;
}

// The bent switch: the first part of the curve.
const SWITCH_BENT = toCurvePath(getCurveStart(CURVE_POINTS, SWITCH_CURVE_SHARE));
// The straight switch. It is written as a curve too, because an <animate> can
// only morph one path into another when both use the same commands.
const SWITCH_STRAIGHT = toCurvePath([
  SWITCH_PIVOT,
  { x: SWITCH_PIVOT.x + SWITCH_STRAIGHT_LENGTH / 3, y: SWITCH_PIVOT.y },
  { x: SWITCH_PIVOT.x + (SWITCH_STRAIGHT_LENGTH * 2) / 3, y: SWITCH_PIVOT.y },
  { x: SWITCH_PIVOT.x + SWITCH_STRAIGHT_LENGTH, y: SWITCH_PIVOT.y },
]);
// Red rails on the switch, drawn like the tracks: a wide line, a thinner one on top, and the
// sleepers in the middle. Both shapes start at the fork, like the tracks, so the sleepers line up.
const SWITCH_LAYERS = [
  { color: "var(--color-accent)", width: 14, dashes: "none" },
  { color: "var(--color-paper)", width: 9, dashes: "none" },
  { color: "var(--color-wood)", width: 9, dashes: SLEEPER_DASHES.strokeDasharray },
];
// The operator and the lever stand below the main track, low enough that the waiting train does
// not cover them. The operator is seen from the side, facing the lever.
// Lever angles are in degrees from straight up: it leans away from the operator before the pull,
// and toward them after it. Pulled, the knob still leaves a small gap in front of their chest.
const OPERATOR_HEAD = { x: 121, y: 86 };
const OPERATOR_SHOULDER = { x: OPERATOR_HEAD.x, y: OPERATOR_HEAD.y + 11 };
// Before the pull, the operator leans forward to reach the lever: they are turned around their
// feet by this many degrees, toward the lever. They stand up straight as they pull.
const OPERATOR_FEET = { x: OPERATOR_HEAD.x, y: OPERATOR_HEAD.y + 39 };
const OPERATOR_START_LEAN = 7;
const LEVER_PIVOT = { x: 136, y: 119 };
const LEVER_START_ANGLE = 24;
const LEVER_PULLED_ANGLE = -6;
// The operator holds the lever this far up from its pivot. The knob is at the top end.
const LEVER_HAND_HEIGHT = 17;
const LEVER_LENGTH = 23;
// The arm on the lever bends at the elbow, so it keeps its length while the lever moves.
// Together the two parts are just long enough to reach the lever before the pull.
const UPPER_ARM_LENGTH = 10;
const FOREARM_LENGTH = 10;

// A point on the lever, distance up from its pivot, when the lever leans at angleDegrees.
function getLeverPoint(distance, angleDegrees) {
  const angle = (angleDegrees * Math.PI) / 180;
  return {
    x: LEVER_PIVOT.x + Math.sin(angle) * distance,
    y: LEVER_PIVOT.y - Math.cos(angle) * distance,
  };
}

// How far the pull has gone (0 to 1) at a few steps from start to end.
function getPullShares() {
  const steps = 6;
  const shares = [];
  for (let step = 0; step <= steps; step += 1) {
    shares.push(step / steps);
  }
  return shares;
}

// Where the operator's hand is when the pull has gone share (0 to 1) of the way.
function getHandPoint(share) {
  const angle = LEVER_START_ANGLE + (LEVER_PULLED_ANGLE - LEVER_START_ANGLE) * share;
  return getLeverPoint(LEVER_HAND_HEIGHT, angle);
}

// point turned around center by angleDegrees, the same way as SVG's rotate(): a positive angle
// turns clockwise on the screen.
function rotatePoint(point, center, angleDegrees) {
  const angle = (angleDegrees * Math.PI) / 180;
  const fromCenter = { x: point.x - center.x, y: point.y - center.y };
  return {
    x: center.x + fromCenter.x * Math.cos(angle) - fromCenter.y * Math.sin(angle),
    y: center.y + fromCenter.x * Math.sin(angle) + fromCenter.y * Math.cos(angle),
  };
}

// How far the operator leans forward when the pull has gone share (0 to 1) of the way.
function getLean(share) {
  return OPERATOR_START_LEAN * (1 - share);
}

// Where the operator's shoulder is when the pull has gone share (0 to 1) of the way.
// It moves with the lean.
function getShoulderPoint(share) {
  return rotatePoint(OPERATOR_SHOULDER, OPERATOR_FEET, getLean(share));
}

// The elbow, for the shoulder and the hand. The elbow is where a circle around the shoulder (as
// wide as the upper arm) meets a circle around the hand (as wide as the forearm). Of the two
// points where they meet, this takes the one behind the line from the shoulder to the hand, so
// the elbow points back, as in a real pull.
function getElbowPoint(shoulder, hand) {
  const toHand = { x: hand.x - shoulder.x, y: hand.y - shoulder.y };
  const handDistance = Math.hypot(toHand.x, toHand.y);
  const direction = { x: toHand.x / handDistance, y: toHand.y / handDistance };
  // How far the elbow is along the line from the shoulder to the hand, and how far out from it.
  const along =
    (UPPER_ARM_LENGTH ** 2 - FOREARM_LENGTH ** 2 + handDistance ** 2) / (2 * handDistance);
  const out = Math.sqrt(UPPER_ARM_LENGTH ** 2 - along ** 2);
  // (-direction.y, direction.x) is the direction turned a quarter turn, back from the line.
  return {
    x: shoulder.x + direction.x * along - direction.y * out,
    y: shoulder.y + direction.y * along + direction.x * out,
  };
}

// The arm as the "points" of a <polyline>: shoulder, elbow, hand, when the pull has gone share
// (0 to 1) of the way.
function getArmPoints(share) {
  const shoulder = getShoulderPoint(share);
  const hand = getHandPoint(share);
  return [shoulder, getElbowPoint(shoulder, hand), hand]
    .map((point) => `${point.x.toFixed(1)},${point.y.toFixed(1)}`)
    .join(" ");
}

// The "values" list of an <animate> for the hand during the pull, so it stays on the lever.
function getHandPathValues(coordinate) {
  return getPullShares()
    .map((share) => getHandPoint(share)[coordinate].toFixed(1))
    .join(";");
}

// The "values" list of an <animate> for the arm's points during the pull.
function getArmPathValues() {
  return getPullShares().map(getArmPoints).join(";");
}

// A railway worker in a red cap, standing next to the lever, drawn where they stand.
// They are seen from the side, facing right, toward the lever: one eye, a narrow body, and the
// cap's brim in front. The other arm is hidden behind the body.
// The arm that holds the lever is in SwitchAndLever, because it moves with the lever.
// The operator is drawn around the center of their head, and OPERATOR_HEAD places them.
function Operator({ stickerFilter }) {
  return (
    <g transform={`translate(${OPERATOR_HEAD.x} ${OPERATOR_HEAD.y})`} filter={stickerFilter}>
      {/* Legs, one a little in front of the other */}
      <line x1="-1" y1="26" x2="-4" y2="39" strokeWidth="4" {...LIMB} />
      <line x1="1.5" y1="26" x2="4" y2="39" strokeWidth="4" {...LIMB} />
      {/* Body and head, with one eye and the mouth on the side that faces the lever */}
      <rect x="-5.5" y="8" width="11" height="19" rx="5" strokeWidth="2" {...SKIN} />
      <circle r="7" strokeWidth="2" {...SKIN} />
      <circle cx="3.3" cy="0.5" r="1.2" fill="var(--color-figure-line)" />
      <line x1="3" y1="4" x2="5" y2="4" strokeWidth="1.3" {...LIMB} />
      {/* Cap */}
      <path
        d="M-7 -2 A7 7 0 0 1 7 -2 Z"
        fill="var(--color-accent)"
        stroke="var(--color-figure-line)"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <line x1="5" y1="-2" x2="11" y2="-2" strokeWidth="2" {...LIMB} />
    </g>
  );
}

// The switch blade, the lever with its rod, and the operator's arm.
// When isPulled turns true, every <animate> and <animateTransform> in here starts together:
// the lever turns toward the operator, the operator stands up straight, the arm follows the
// lever, and the switch blade turns down.
// "fill=freeze" keeps them in the pulled position afterwards.
export default function SwitchAndLever({ isPulled, stickerFilter }) {
  const groupRef = useRef(null);

  useLayoutEffect(() => {
    if (!isPulled) {
      return;
    }
    const animations = groupRef.current.querySelectorAll("animate, animateTransform");
    animations.forEach((animation) => animation.beginElement());
  }, [isPulled]);

  const timing = { dur: `${getSwitchSeconds()}s`, begin: "indefinite", fill: "freeze" };
  const handStart = getHandPoint(0);

  return (
    <g ref={groupRef}>
      {/* Switch: a piece of track with red rails that bends from straight into the curve. */}
      {SWITCH_LAYERS.map((layer) => (
        <path
          key={layer.color}
          d={SWITCH_STRAIGHT}
          fill="none"
          stroke={layer.color}
          strokeWidth={layer.width}
          strokeDasharray={layer.dashes}
          strokeLinecap="butt"
        >
          <animate attributeName="d" from={SWITCH_STRAIGHT} to={SWITCH_BENT} {...timing} />
        </path>
      ))}
      <circle cx={SWITCH_PIVOT.x} cy={SWITCH_PIVOT.y} r="3" fill="var(--color-ink)" />

      {/* Rod from the lever to the switch */}
      <line
        x1={LEVER_PIVOT.x + 4}
        y1={LEVER_PIVOT.y}
        x2={SWITCH_PIVOT.x + 2}
        y2={SWITCH_PIVOT.y + 14}
        stroke="var(--color-muted)"
        strokeWidth="1.5"
      />

      {/* The operator leans forward to reach the lever, and stands up straight as they pull */}
      <g transform={`rotate(${getLean(0)} ${OPERATOR_FEET.x} ${OPERATOR_FEET.y})`}>
        <animateTransform
          attributeName="transform"
          type="rotate"
          from={`${getLean(0)} ${OPERATOR_FEET.x} ${OPERATOR_FEET.y}`}
          to={`${getLean(1)} ${OPERATOR_FEET.x} ${OPERATOR_FEET.y}`}
          {...timing}
        />
        <Operator stickerFilter={stickerFilter} />
      </g>

      {/* Lever: a stick with a red knob, turning around its pivot */}
      <rect
        x={LEVER_PIVOT.x - 7}
        y={LEVER_PIVOT.y - 3}
        width="14"
        height="6"
        rx="2"
        fill="var(--color-ink)"
      />
      <g transform={`rotate(${LEVER_START_ANGLE} ${LEVER_PIVOT.x} ${LEVER_PIVOT.y})`}>
        <animateTransform
          attributeName="transform"
          type="rotate"
          from={`${LEVER_START_ANGLE} ${LEVER_PIVOT.x} ${LEVER_PIVOT.y}`}
          to={`${LEVER_PULLED_ANGLE} ${LEVER_PIVOT.x} ${LEVER_PIVOT.y}`}
          {...timing}
        />
        <line
          x1={LEVER_PIVOT.x}
          y1={LEVER_PIVOT.y}
          x2={LEVER_PIVOT.x}
          y2={LEVER_PIVOT.y - LEVER_LENGTH}
          stroke="var(--color-ink)"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <circle
          cx={LEVER_PIVOT.x}
          cy={LEVER_PIVOT.y - LEVER_LENGTH}
          r="3.6"
          fill="var(--color-accent)"
          stroke="var(--color-ink)"
          strokeWidth="1.5"
        />
      </g>

      {/* The operator's arm and hand on the lever */}
      <g filter={stickerFilter}>
        <polyline
          points={getArmPoints(0)}
          fill="none"
          strokeWidth="3.5"
          strokeLinejoin="round"
          {...LIMB}
        >
          <animate attributeName="points" values={getArmPathValues()} {...timing} />
        </polyline>
        <circle cx={handStart.x} cy={handStart.y} r="2.4" strokeWidth="1.8" {...SKIN}>
          <animate attributeName="cx" values={getHandPathValues("x")} {...timing} />
          <animate attributeName="cy" values={getHandPathValues("y")} {...timing} />
        </circle>
      </g>
    </g>
  );
}

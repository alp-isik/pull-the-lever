// The night of the robots: the moonlight filter (moonlight.js), but the light in the face keeps its glow. The style
// .scene-robot in scene-people.css uses it.
import { MOONLIGHT_MATRIX } from "../pictures/moonlight.js";

// Where the light of the face is, as shares of the picture: the brows with the eyes, and the mouth. The glass around
// them is black, so nobody sees where the filter ends.
const LIT_PARTS = [
  { x: 0.2, y: 0.195, width: 0.6, height: 0.145 },
  { x: 0.33, y: 0.34, width: 0.34, height: 0.09 },
];

export default function RobotNight() {
  return (
    <filter
      id="robot-night"
      primitiveUnits="objectBoundingBox"
      colorInterpolationFilters="sRGB"
      x="0"
      y="0"
      width="1"
      height="1"
    >
      <feColorMatrix values={MOONLIGHT_MATRIX.flat().join(" ")} result="dark" />
      {LIT_PARTS.map((part, index) => (
        <feOffset key={part.y} in="SourceGraphic" {...part} result={`light-${index}`} />
      ))}
      <feMerge>
        <feMergeNode in="dark" />
        {LIT_PARTS.map((part, index) => (
          <feMergeNode key={part.y} in={`light-${index}`} />
        ))}
      </feMerge>
    </filter>
  );
}

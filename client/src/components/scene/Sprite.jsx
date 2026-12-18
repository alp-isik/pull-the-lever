// The painted sprites of the scene that stand on the ground.
import { SPRITE_MARGIN } from "./geometry.js";
import { getSprite } from "./sprites.js";

// A sprite stands on (0, 0): its bottom middle, or its middleX when it has one (sprites.js).
export function StandingSprite({ name, className = "", face, opacity }) {
  const { href, width, height, middleX } = getSprite(name);
  return (
    <image
      className={`scene-sprite ${className}`}
      data-face={face}
      href={href}
      x={-(middleX || width / 2)}
      y={SPRITE_MARGIN - height}
      width={width}
      height={height}
      style={opacity === undefined ? undefined : { opacity }}
    />
  );
}

// A soft shadow on the ground around (0, 0). fill: the gradient of the scene. rest: more
// attributes.
export function GroundShadow({ rx, ry, fill, ...rest }) {
  return <ellipse cy={-3} rx={rx} ry={ry} fill={fill} {...rest} />;
}

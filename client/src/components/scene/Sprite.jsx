// The painted sprites of the scene that stand on the ground.
import { useContext } from "react";
import { SPRITE_MARGIN } from "./geometry.js";
import { getSprite, MayLoadHidden } from "./sprites.js";

// One picture. isHidden: nobody sees it yet, so on the Play page it loads after the pictures that show
// (usePictureOrder.js). rest: more attributes.
export function Picture({ name, isHidden = false, className = "", ...rest }) {
  const mayLoad = useContext(MayLoadHidden) || !isHidden;
  const { href, width, height } = getSprite(name);
  return (
    <image
      className={`scene-sprite ${className}`}
      href={mayLoad ? href : undefined}
      width={width}
      height={height}
      {...rest}
    />
  );
}

// A sprite stands on (0, 0): its bottom middle, or its middleX when it has one (sprites.js).
// rest: more for the Picture.
export function StandingSprite({ name, ...rest }) {
  const { width, height, middleX } = getSprite(name);
  return <Picture name={name} x={-(middleX || width / 2)} y={SPRITE_MARGIN - height} {...rest} />;
}

// A soft shadow on the ground around (0, 0). fill: the gradient of the scene. rest: more
// attributes.
export function GroundShadow({ rx, ry, fill, ...rest }) {
  return <ellipse cy={-3} rx={rx} ry={ry} fill={fill} {...rest} />;
}

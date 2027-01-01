// Whom or what an answer hit, side by side with X eyes, as in the group photo of the end screen.
import { getHits } from "../photo/hits.js";
import { getHitPicture } from "../photo/photoPictures.js";
import { getSprite } from "../scene/pictures/sprites.js";

// In scene units: room for five dolls, so everybody has the same size in each picture.
const WIDTH = 330;
const HEIGHT = 146;
const DOLL_GAP = 60;

// option: of the dilemma. The words next to it say the same, so a screen reader skips it.
export default function HitPicture({ option }) {
  const hits = getHits([{ ...option, key: null, pickedPosition: option.position }]);
  return (
    <svg
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      aria-hidden="true"
      className="photo-moonlit mx-auto w-full max-w-64"
    >
      {hits.map((hit, index) => {
        const { href, width, height } = getSprite(getHitPicture(hit));
        const middle = WIDTH / 2 + (index - (hits.length - 1) / 2) * DOLL_GAP;
        return (
          <image
            key={index}
            href={href}
            x={middle - width / 2}
            y={HEIGHT - height}
            width={width}
            height={height}
          />
        );
      })}
    </svg>
  );
}

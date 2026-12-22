// The filter that turns the painted toys of a page into the night. A part with the class photo-moonlit (photo.css) uses
// it, so a page with such a part needs this once.
import { MOONLIGHT_MATRIX } from "../scene/pictures/moonlight.js";

export default function PhotoMoonlight() {
  return (
    <svg className="absolute size-0" aria-hidden="true">
      <filter
        id="photo-moonlight"
        colorInterpolationFilters="sRGB"
        x="0"
        y="0"
        width="1"
        height="1"
      >
        <feColorMatrix values={MOONLIGHT_MATRIX.flat().join(" ")} />
      </filter>
    </svg>
  );
}

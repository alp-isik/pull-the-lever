// The speech bubble of a person who shouts before the vote (acts.js), next to the head on the right, or on the
// left in a narrow window, which ends too soon on the right (scene-people.css). There it lies over the grass and the
// rails and never over another doll: the people on the main track lie above it. It pops in when the tram has
// arrived, and goes at the vote.
import { SCENE_HEIGHT, STAGE } from "../geometry.js";
import { getSprite } from "../pictures/sprites.js";

// The mouth is at about this share of the height of the doll, from the soles.
const MOUTH_SHARE = 0.62;
// The bubble comes this long after the tram. An answer that waited for the tram counts at once then, so no
// bubble flashes up before it.
const WAIT_SECONDS = 0.15;

// The oval of a comic bubble with a curved tail on its left, as one line, so its rim has no seam. The
// place of the tip is in toy.css too.
const BUBBLE_SHAPE = "M14.1 27.5 A46 24 0 1 1 19 36.9 Q11 38.5 1.5 35 Q10 33 14.1 27.5 Z";

// item: the person who shouts (lineup.js). delaySeconds: until the tram has arrived. isOver: after the vote.
export default function Shout({ item, text, delaySeconds, isOver }) {
  const mouthY = item.y - getSprite(`${item.folder}/scared`).height * MOUTH_SHARE;
  const place = {
    left: `${((item.x - STAGE.left) / STAGE.width) * 100}%`,
    top: `${(mouthY / SCENE_HEIGHT) * 100}%`,
  };
  return (
    <div className={`scene-shout ${isOver ? "is-over" : ""}`} style={place}>
      <p className="toy-bubble" style={{ animationDelay: `${delaySeconds + WAIT_SECONDS}s` }}>
        <svg viewBox="0 0 108 52">
          <path d={BUBBLE_SHAPE} />
        </svg>
        <span>{text}</span>
      </p>
    </div>
  );
}

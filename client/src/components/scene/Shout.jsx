// The speech bubble of a person who shouts before the vote (acts.js), next to the head on the left. There it
// lies over the grass and the rails and never over another doll: the people on the main track lie above it.
// It pops in when the tram has arrived, and goes at the vote (scene.css).
import { SCENE_HEIGHT, STAGE } from "./geometry.js";
import { getSprite } from "./sprites.js";

// The tip points at the mouth from this far left of the middle of the doll: past the hair, also while the doll
// wriggles. And the mouth is at this share of the height of the doll, from the soles.
const TIP_LEFT = 56;
const MOUTH_SHARE = 0.68;
// The bubble comes this long after the tram. An answer that waited for the tram counts at once then, so no
// bubble flashes up before it.
const WAIT_SECONDS = 0.15;

// item: the person who shouts (lineup.js). delaySeconds: until the tram has arrived. isOver: after the vote.
export default function Shout({ item, text, delaySeconds, isOver }) {
  const mouthY = item.y - getSprite(`${item.folder}/scared`).height * MOUTH_SHARE;
  const place = {
    left: `${((item.x - TIP_LEFT - STAGE.left) / STAGE.width) * 100}%`,
    top: `${(mouthY / SCENE_HEIGHT) * 100}%`,
  };
  return (
    <div className={`scene-shout ${isOver ? "is-over" : ""}`} style={place}>
      <p className="toy-bubble" style={{ animationDelay: `${delaySeconds + WAIT_SECONDS}s` }}>
        {text}
      </p>
    </div>
  );
}

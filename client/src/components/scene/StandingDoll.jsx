// A standing doll, on a track or in a tram window: full pictures of the doll on top of each other,
// calm, the steps of its hands, worried and crying. data-face on a group around the doll says how it
// looks, and scene.css shows the pictures on the way there one by one.
import { StandingSprite } from "./Sprite.jsx";
import { hasSprite, HIDDEN } from "./sprites.js";
import { getReliefSeconds, NEXT_VOICE_MS, RELIEF_WAIT_MS } from "./voices.js";

const PICTURES = ["calm", "quarter", "half", "threequarter", "worried", "crying"];
// Each step of the hands shows this long, and each doll starts this much after the one before it: before
// the vote in scene.css, which gets these times from getHandsStyle, and at the hit in animateHandsUp.
const STEP_MS = 60;
const NEXT_DOLL_MS = 35;

// The dog has no steps: it has no hands to raise.
function getPictures(name) {
  return PICTURES.filter((picture) => hasSprite(`dolls/${name}/${picture}`));
}

// For the class scene-hands in scene.css. voice: of the doll (voices.js). index: its place in its
// row, from 0.
// --hands-time, --hands-delay: how long the hands need from calm to worried, and when they start.
// --relief-picture: the number of the picture with a small open mouth, for as long as the doll
// breathes out. The dog has only its worried one.
// --relief, --relief-delay: how long its "phew" is heard, and when it starts after the hands.
export function getHandsStyle(voice, index) {
  const pictures = getPictures(voice.name);
  return {
    "--pictures": pictures.length,
    "--hands-time": `${(pictures.length - 2) * STEP_MS}ms`,
    "--hands-delay": `${index * NEXT_DOLL_MS}ms`,
    "--relief-picture": pictures.indexOf(pictures.includes("half") ? "half" : "worried"),
    "--relief": `${getReliefSeconds(voice).toFixed(2)}s`,
    "--relief-delay": `${RELIEF_WAIT_MS + index * NEXT_VOICE_MS}ms`,
  };
}

// voice: see voices.js. onlyPicture: the one picture it needs when it never changes, or null for all of them.
export default function StandingDoll({ voice, index, onlyPicture = null }) {
  const { name } = voice;
  if (onlyPicture) {
    return (
      <StandingSprite
        name={`dolls/${name}/${onlyPicture}`}
        data-face={onlyPicture}
        isHidden={onlyPicture !== "calm"}
      />
    );
  }
  return (
    <g
      className="scene-standing scene-hands"
      style={getHandsStyle(voice, index)}
      data-index={index}
    >
      {getPictures(name).map((picture, number) => (
        <StandingSprite
          key={picture}
          name={`dolls/${name}/${picture}`}
          className="scene-picture"
          style={{ "--number": number }}
          data-face={picture}
          isHidden={picture !== "calm"}
        />
      ))}
    </g>
  );
}

// The hands of a calm doll go up step by step from startMs on, and it ends worried or crying (face):
// both have the hands at the same height. doll: its group (scene-standing).
export function animateHandsUp(doll, face, startMs) {
  const pictures = [...doll.children];
  const steps = pictures.filter(({ dataset }) => {
    return dataset.face === face || !["calm", "worried", "crying"].includes(dataset.face);
  });
  const timing = {
    delay: startMs + doll.dataset.index * NEXT_DOLL_MS,
    duration: steps.length * STEP_MS,
    fill: "forwards",
  };
  return pictures.map((picture) => {
    const opacity = steps.map((step) => (step === picture ? 1 : HIDDEN));
    // The last one again: a step lasts from its keyframe to the next one.
    return picture.animate({ opacity: [...opacity, opacity.at(-1)], easing: "step-end" }, timing);
  });
}

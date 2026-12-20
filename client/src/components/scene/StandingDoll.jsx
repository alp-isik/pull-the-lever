// A standing doll, on a track or in a tram window: full pictures of the doll on top of each other,
// calm, the steps of its hands, worried and crying. data-face on a group around the doll says how it
// looks, and index.css shows the pictures on the way there one by one.
import { StandingSprite } from "./Sprite.jsx";
import { hasSprite, HIDDEN } from "./sprites.js";

const PICTURES = ["calm", "quarter", "half", "threequarter", "worried", "crying"];
// At the hit, each step of the hands shows this long, and each doll starts this much after the one
// before it. index.css has the same times for the steps before the vote.
const STEP_MS = 60;
export const NEXT_DOLL_MS = 35;

// The dog has no steps: it has no hands to raise.
function getPictures(name) {
  return PICTURES.filter((picture) => hasSprite(`dolls/${name}/${picture}`));
}

// For the class scene-hands in index.css. index: the place of the doll in its row, from 0.
export function getHandsStyle(name, index) {
  return { "--pictures": getPictures(name).length, "--index": index };
}

// onlyPicture: the one picture it needs when it never changes, or null for all of them.
export default function StandingDoll({ name, index, onlyPicture = null }) {
  if (onlyPicture) {
    return <StandingSprite name={`dolls/${name}/${onlyPicture}`} data-face={onlyPicture} />;
  }
  return (
    <g className="scene-standing scene-hands" style={getHandsStyle(name, index)} data-index={index}>
      {getPictures(name).map((picture, number) => (
        <StandingSprite
          key={picture}
          name={`dolls/${name}/${picture}`}
          className="scene-picture"
          style={{ "--number": number }}
          data-face={picture}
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

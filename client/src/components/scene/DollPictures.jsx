// The pictures of a doll before the hit, on top of each other: on a track, in a tram window, or for the
// player on the track. A tied doll has a calm, a worried and a crying one. An untied doll also has the
// steps of its hands on their way up. data-face on a group around the doll says how it looks, and
// scene.css shows the pictures on the way there one by one.
import { StandingSprite } from "./Sprite.jsx";
import { hasSprite, HIDDEN } from "./sprites.js";
import { getReliefSeconds, NEXT_VOICE_MS, RELIEF_WAIT_MS } from "./voices.js";

const PICTURES = ["calm", "quarter", "half", "threequarter", "worried", "crying"];
// Each step on the way to a worried face shows this long, and each doll starts this much after the one
// before it: before the vote in scene.css, which gets these times from getStepsStyle, and at the hit in
// animateFace.
const STEP_MS = 60;
const NEXT_DOLL_MS = 35;

function getPictures(folder) {
  return PICTURES.filter((picture) => hasSprite(`${folder}/${picture}`));
}

// For the class scene-steps in scene.css. folder: the pictures of the doll (sprites.js). voice: of the
// doll (voices.js). index: its place in its row, from 0.
// --steps-time, --steps-delay: how long the way from calm to worried takes, and when it starts.
// --relief-picture: the number of the picture with an open mouth, for as long as the doll breathes
// out. A tied doll has only its worried one.
// --relief, --relief-delay: how long its "phew" is heard, and when it starts after the steps.
export function getStepsStyle(folder, voice, index) {
  const pictures = getPictures(folder);
  return {
    "--pictures": pictures.length,
    "--steps-time": `${(pictures.length - 2) * STEP_MS}ms`,
    "--steps-delay": `${index * NEXT_DOLL_MS}ms`,
    "--relief-picture": pictures.indexOf(pictures.includes("half") ? "half" : "worried"),
    "--relief": `${getReliefSeconds(voice).toFixed(2)}s`,
    "--relief-delay": `${RELIEF_WAIT_MS + index * NEXT_VOICE_MS}ms`,
  };
}

// onlyPicture: the one picture it needs when it never changes, or null for all of them.
export default function DollPictures({ folder, voice, index, onlyPicture = null }) {
  if (onlyPicture) {
    return (
      <StandingSprite
        name={`${folder}/${onlyPicture}`}
        data-face={onlyPicture}
        isHidden={onlyPicture !== "calm"}
      />
    );
  }
  return (
    <g
      className="scene-doll-pictures scene-steps"
      style={getStepsStyle(folder, voice, index)}
      data-index={index}
    >
      {getPictures(folder).map((picture, number) => (
        <StandingSprite
          key={picture}
          name={`${folder}/${picture}`}
          className="scene-picture"
          style={{ "--number": number }}
          data-face={picture}
          isHidden={picture !== "calm"}
        />
      ))}
    </g>
  );
}

// A calm doll gets worried or cries (face), step by step from startMs on. doll: its group
// (scene-doll-pictures).
export function animateFace(doll, face, startMs) {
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

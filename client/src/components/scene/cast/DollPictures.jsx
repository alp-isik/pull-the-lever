// The pictures of a doll before the hit, on top of each other: on a track, in a tram window, or for the
// player on the track. Every doll looks at the player, and only a tied one that sees the tram come looks to
// the left (watching). An untied doll has the steps of its hands on their way up instead of the pictures
// watching and relieved. data-face on a group around the doll says how it looks, and scene-people.css shows the
// pictures on the way there one by one.
import { StandingSprite } from "../pictures/Sprite.jsx";
import { hasSprite, HIDDEN } from "../pictures/sprites.js";
import { getReliefSeconds, NEXT_VOICE_MS } from "../sound/voices.js";

const HAND_STEPS = ["quarter", "half", "threequarter"];
const PICTURES = ["calm", ...HAND_STEPS, "scared", "watching", "crying", "relieved"];
// Each step on the way to a scared face shows this long, and each doll starts this much after the one
// before it: before the vote in scene-people.css, which gets these times from getStepsStyle, and at the hit in
// animateFace.
const STEP_MS = 60;
const NEXT_DOLL_MS = 35;

// True for the faces of a doll in danger.
export function isInFear(face) {
  return face === "scared" || face === "watching";
}

function getPictures(folder) {
  return PICTURES.filter((picture) => hasSprite(`${folder}/${picture}`));
}

// For the class scene-steps in scene-people.css. folder: the pictures of the doll (sprites.js). voice: of the
// doll (voices.js). index: its place in its row, from 0.
// --scared, --watching, --looking, --crying: the number of the picture of each face. A tied doll looks after the
// player on a ride with the picture that also watches the tram. An untied one in the tram stays calm.
// --steps-time, --steps-delay: how long the way from calm to scared takes, and when it starts. A tied doll
// takes it in one step.
// --relief-picture: the number of the picture with the mouth of the "phew", for as long as the doll
// breathes out. --relief-end: the number of the one after it.
// --relief, --relief-delay: how long its "phew" is heard, and how much later it starts than the first one
// in the row.
export function getStepsStyle(folder, voice, index) {
  const pictures = getPictures(folder);
  const isTied = pictures.includes("watching");
  return {
    "--scared": pictures.indexOf("scared"),
    "--watching": pictures.indexOf(isTied ? "watching" : "scared"),
    "--looking": pictures.indexOf(isTied ? "watching" : "calm"),
    "--crying": pictures.indexOf("crying"),
    "--steps-time": `${(isTied ? 1 : HAND_STEPS.length + 1) * STEP_MS}ms`,
    "--steps-delay": `${index * NEXT_DOLL_MS}ms`,
    "--relief-picture": pictures.indexOf(isTied ? "relieved" : "half"),
    "--relief-end": pictures.indexOf(isTied ? "calm" : "quarter"),
    "--relief": `${getReliefSeconds(voice).toFixed(2)}s`,
    "--relief-delay": `${index * NEXT_VOICE_MS}ms`,
  };
}

// firstFace: the one it has at the start of the round, whose picture loads first.
// onlyPicture: the one picture it needs when it never changes, or null for all of them.
export default function DollPictures({
  folder,
  voice,
  index,
  firstFace = "calm",
  onlyPicture = null,
}) {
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
          isHidden={picture !== firstFace}
          isAfterHit={picture === "crying"}
        />
      ))}
    </g>
  );
}

// A calm doll gets scared or cries (face), step by step from startMs on. doll: its group
// (scene-doll-pictures).
export function animateFace(doll, face, startMs) {
  const pictures = [...doll.children];
  const steps = pictures.filter(({ dataset }) => {
    return dataset.face === face || HAND_STEPS.includes(dataset.face);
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

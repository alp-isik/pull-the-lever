// The pictures of a doll before the hit, on top of each other: on a track, in a tram window, or for the
// player on the track. Every doll looks at the player, and only a tied one that sees the tram come looks to
// the left (watching). An untied doll has the steps of its hands on their way up instead of the pictures
// watching. data-face on a group around the doll says how it looks, and scene-people.css shows the pictures on the
// way there one by one.
import { StandingSprite } from "../pictures/Sprite.jsx";
import { hasSprite, HIDDEN } from "../pictures/sprites.js";

const HAND_STEPS = ["quarter", "half", "threequarter"];
const PICTURES = ["calm", ...HAND_STEPS, "scared", "watching", "crying"];
// Each step on the way to a scared face shows this long, and each doll starts this much after the one
// before it: before the vote in scene-people.css, which gets these times from getStepsStyle, and at the hit in
// animateFace.
const STEP_MS = 60;
const NEXT_DOLL_MS = 35;

// True for the faces of a doll in danger.
export function isInFear(face) {
  return face === "scared" || face === "watching";
}

// A doll without tears (LOOKS_LIKE in cast.js) has no crying picture: it shows the scared one in its place.
function getPictures(folder, isTearless) {
  return PICTURES.filter(
    (picture) => hasSprite(`${folder}/${picture}`) && !(isTearless && picture === "crying"),
  );
}

function getPictureOf(face, pictures) {
  return face === "crying" && !pictures.includes("crying") ? "scared" : face;
}

// For the class scene-steps in scene-people.css. folder: the pictures of the doll (sprites.js). index: its place
// in its row, from 0.
// --scared, --watching, --crying: the number of the picture of each face.
// --steps-time, --steps-delay: how long the way from calm to scared takes, and when it starts. A tied doll
// takes it in one step.
export function getStepsStyle(folder, index, isTearless = false) {
  const pictures = getPictures(folder, isTearless);
  const isTied = pictures.includes("watching");
  return {
    "--scared": pictures.indexOf("scared"),
    "--watching": pictures.indexOf(isTied ? "watching" : "scared"),
    "--crying": pictures.indexOf(getPictureOf("crying", pictures)),
    "--steps-time": `${(isTied ? 1 : HAND_STEPS.length + 1) * STEP_MS}ms`,
    "--steps-delay": `${index * NEXT_DOLL_MS}ms`,
  };
}

// isTearless: see lineup.js.
// firstFace: the one it has at the start of the round, whose picture loads first.
// onlyPicture: the one picture it needs when it never changes, or null for all of them.
export default function DollPictures({
  folder,
  index,
  isTearless = false,
  firstFace = "calm",
  onlyPicture = null,
}) {
  const pictures = getPictures(folder, isTearless);
  if (onlyPicture) {
    const picture = getPictureOf(onlyPicture, pictures);
    return (
      <StandingSprite
        name={`${folder}/${picture}`}
        data-face={picture}
        isHidden={picture !== "calm"}
      />
    );
  }
  return (
    <g
      className="scene-doll-pictures scene-steps"
      style={getStepsStyle(folder, index, isTearless)}
      data-index={index}
    >
      {pictures.map((picture, number) => (
        <StandingSprite
          key={picture}
          name={`${folder}/${picture}`}
          className="scene-picture"
          style={{ "--number": number }}
          data-face={picture}
          isHidden={picture !== getPictureOf(firstFace, pictures)}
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
  const shown = getPictureOf(
    face,
    pictures.map(({ dataset }) => dataset.face),
  );
  const steps = pictures.filter(({ dataset }) => {
    return dataset.face === shown || HAND_STEPS.includes(dataset.face);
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

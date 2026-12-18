// The faces of a doll, on a track or in a tram window: full pictures of the doll on top of each
// other. data-face on the group around the dolls (scene-dolls) says which one shows, and index.css
// shows it. So a new face needs its pictures, its name here and its rule in index.css.
import { StandingSprite } from "./Sprite.jsx";

const FACES = ["calm", "worried", "crying"];

// onlyFace: the one face a doll of the round before still needs, or null for all of them.
export default function Faces({ name, onlyFace = null }) {
  const faces = onlyFace ? [onlyFace] : FACES;
  return faces.map((face) => (
    <StandingSprite key={face} name={`${name}-${face}`} className="scene-face" face={face} />
  ));
}

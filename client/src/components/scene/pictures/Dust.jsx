// A painted puff of dust at a crash. It hides the moment when a whole picture becomes a wreck.
import { StandingSprite } from "./Sprite.jsx";
import { HIDDEN } from "./sprites.js";

const PUFF_MS = 800;

// It stands on (0, 0). scale: its size.
export default function Dust({ scale }) {
  return (
    <g transform={`scale(${scale})`}>
      <g className="scene-dust" style={{ opacity: HIDDEN }}>
        <StandingSprite name="effects/dust" isHidden isAfterHit />
      </g>
    </g>
  );
}

// element: a group around the dust. startMs: when the crash starts.
export function animateDust(element, startMs) {
  return element.querySelector(".scene-dust").animate(
    [
      { opacity: 0.9, transform: "scale(0.6)" },
      { opacity: 1, transform: "scale(0.9)", offset: 0.25, easing: "ease-out" },
      { opacity: 0, transform: "scale(1.15)" },
    ],
    { delay: startMs, duration: PUFF_MS, fill: "forwards" },
  );
}

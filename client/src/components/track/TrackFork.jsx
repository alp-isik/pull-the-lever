import { useId } from "react";
import Stake from "./Stake.jsx";
import SwitchAndLever from "./SwitchAndLever.jsx";
import Tracks from "./Tracks.jsx";
import { DrivingTrain, WaitingTrain } from "./Train.jsx";

// A railway switch, seen from above. The main track runs left to right.
// At the switch, the top track goes straight on and the bottom track curves down, then runs parallel.
// What is at stake stands at the end of each track: people tied across the rails and a short label.
// When the player points at an option, the people on its track grow a little.
// When the player picks a side, the train (the trolley and a wagon) runs over the people on that
// track and drives off the drawing. Each person gets a blood splash and X eyes at the moment the
// trolley reaches them.

const VIEW_WIDTH = 500;
const VIEW_HEIGHT = 200;

// stakes: what stands on each track, as { top: { label, people }, bottom: { label, people } }.
// Without stakes, both tracks are empty.
// atRiskSide: the side the player points at before the vote, or null.
export default function TrackFork({ pickedSide = null, stakes = null, atRiskSide = null }) {
  // The clip path hides everything outside the drawing, so the train really drives off it.
  // The drawing can be narrower than the space around it, and without the clip that space shows.
  // useId gives an ID that no other element on the page has.
  const baseId = useId();
  const clipId = `${baseId}-clip`;
  const stickerId = `${baseId}-sticker`;

  return (
    <svg
      viewBox={`0 0 ${VIEW_WIDTH} ${VIEW_HEIGHT}`}
      className="mx-auto block h-full w-full max-w-3xl"
      aria-hidden="true"
    >
      <defs>
        <clipPath id={clipId}>
          <rect width={VIEW_WIDTH} height={VIEW_HEIGHT} />
        </clipPath>
        {/* The sticker border: grow the shape's outline a little (dilate), fill that grown
            shape with the light figure color, and draw the person on top of it. */}
        <filter id={stickerId}>
          <feMorphology in="SourceAlpha" operator="dilate" radius="1.3" result="grown" />
          <feFlood floodColor="var(--color-figure-fill)" />
          <feComposite in2="grown" operator="in" />
          <feMerge>
            <feMergeNode />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>
      <g clipPath={`url(#${clipId})`}>
        <Drawing
          pickedSide={pickedSide}
          stakes={stakes}
          atRiskSide={atRiskSide}
          stickerFilter={`url(#${stickerId})`}
        />
      </g>
    </svg>
  );
}

function Drawing({ pickedSide, stakes, atRiskSide, stickerFilter }) {
  return (
    <>
      <Tracks pickedSide={pickedSide} />

      {/* key: if a vote fails, the pick goes back to null. A new key then draws the lever and
          the switch fresh in their start position. */}
      <SwitchAndLever
        key={pickedSide === "bottom" ? "pulled" : "waiting"}
        isPulled={pickedSide === "bottom"}
        stickerFilter={stickerFilter}
      />

      {stakes && (
        <>
          <Stake
            side="top"
            stake={stakes.top}
            isHit={pickedSide === "top"}
            isAtRisk={atRiskSide === "top"}
            stickerFilter={stickerFilter}
          />
          <Stake
            side="bottom"
            stake={stakes.bottom}
            isHit={pickedSide === "bottom"}
            isAtRisk={atRiskSide === "bottom"}
            stickerFilter={stickerFilter}
          />
        </>
      )}

      {pickedSide ? <DrivingTrain side={pickedSide} /> : <WaitingTrain />}
    </>
  );
}

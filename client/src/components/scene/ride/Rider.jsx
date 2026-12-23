// The player on the ride (rideTimes.js): on the grass between the lever and the tram, and in the tram, at its
// door and at a window. All of it is on the page only while he is away from the lever. playRide.js and playAlong.js move
// it and pick the picture that shows: each picture starts hidden.
import { useId } from "react";
import { LEVER_OFFSET_X, PASSENGER_SCALE } from "../geometry.js";
import { GroundShadow, Picture, StandingSprite } from "../pictures/Sprite.jsx";
import { loadPictures } from "../pictures/loading.js";
import { getSprite, HIDDEN } from "../pictures/sprites.js";
import { getStaging } from "../useStaging.js";
import { DOOR } from "./door.js";
import { FRAMES_PER_STEP, getLeverSpot } from "./rideTimes.js";

// The look at the tram, the start of the sprint, two running steps to the tram and two back, the slide to a stop, the
// stand after it, and the hops.
const RUN_FRAMES = Array.from({ length: 2 * FRAMES_PER_STEP }, (_, index) => index + 1);
const OUTSIDE_PICTURES = [
  "look",
  "wind-up",
  ...["away", "back"].flatMap((way) => RUN_FRAMES.map((frame) => `${way}-${frame}`)),
  "brake",
  "stand",
  "hop-in",
  "hop-out",
];
// At the window on the ride to the next city, and on a drive with people on the tracks.
const WAVE_PICTURES = ["smile", "laugh"];
const HIT_PICTURES = ["worried", "gasp", "shocked"];

// The size of the hand next to the face: a big one, so a player sees the wave on a phone.
const ARM_SCALE = 0.95;
// The bust stands this far left in the window, so the arm has room at its right side.
const BUST_LEFT = 4;
// The middle of his face is this share of the height of the bust below its top.
const FACE_SHARE = 0.46;

// He stands as he does at the lever, so the end of the ride is no jump. On a drive his faces are those of his doll.
const DOLL_PICTURES = {
  stand: "dolls/untied/you/calm",
  worried: "dolls/untied/you/calm",
  gasp: "dolls/untied/you/threequarter",
  shocked: "dolls/untied/you/scared",
};
const getName = (picture) => DOLL_PICTURES[picture] ?? `player/ride/${picture}`;

const ALL_PICTURES = [
  ...new Set([
    ...[...OUTSIDE_PICTURES, ...WAVE_PICTURES, ...HIT_PICTURES, "arm"].map(getName),
    "player/lever-left",
    "player/lever-pulled",
    "effects/dust",
  ]),
];

// Loads all of it, so the ride starts with every picture. One that fails does not hold it up.
export function loadRidePictures() {
  return loadPictures(ALL_PICTURES);
}

// picture: the name of its file.
function RidePicture({ picture }) {
  return (
    <StandingSprite
      name={getName(picture)}
      className="scene-ride-picture"
      style={{ opacity: 0 }}
      data-picture={picture}
    />
  );
}

// Every picture has paint here, and his body covers it: from the middle of his shoes.
const BEHIND_HIM = { x: -12, y: -60, width: 24, height: 50 };

// All pictures of the ride, where the player stands at the lever, before he leaves. They are too weak to see. The
// browser prepares a picture when it is on the page for the first time, and without this he would be gone for the
// first moment of the ride. The scene draws them behind him, and only a small piece of each: together they would show
// as a ghost around him.
export function RiderInWaiting() {
  const clipId = useId();
  const { player } = getStaging();
  const { x, y } = getLeverSpot(player);
  return (
    <g transform={`translate(${x} ${y}) scale(${player.scale})`}>
      <clipPath id={clipId}>
        <rect {...BEHIND_HIM} />
      </clipPath>
      <g className="scene-rider-waiting" clipPath={`url(#${clipId})`}>
        {ALL_PICTURES.map((name) => (
          <StandingSprite key={name} name={name} style={{ opacity: HIDDEN }} />
        ))}
      </g>
    </g>
  );
}

// The two clouds of a puff of dust go this far to both sides of the shoe, in units of the picture.
const PUFF_SIDES = [-120, 120];

// The dust that his shoes throw up, each puff on its own spot. way: "away" or "back". puffs: see rideTimes.js.
function Dust({ way, puffs = [] }) {
  return puffs.map(({ x, y, scale }, index) => (
    <g key={index} transform={`translate(${x} ${y}) scale(${scale})`}>
      <g className="scene-rider-dust" data-puff={`${way}-${index}`} style={{ opacity: 0 }}>
        {PUFF_SIDES.map((side) => (
          <g key={side} transform={`translate(${side} 0)`}>
            <StandingSprite name="effects/dust" />
          </g>
        ))}
      </g>
    </g>
  ));
}

// On the grass, and the lever that stays alone. They stand where the player stands with the lever, behind him
// in the order of the scene, so he comes back from behind the lever.
// runs: { away, back }, his run to the tram and the one back (rideTimes.js). A drive with him has only one of them.
// isPulled: he has pulled the lever.
export function RiderOnGrass({ runs, isPulled, shadowFill }) {
  const { x, y, scale } = getStaging().player;
  return (
    <>
      <Dust way="back" puffs={runs.back?.dust} />
      <g className="scene-rider">
        <g className="scene-rider-shadow">
          <GroundShadow rx={40} ry={10} fill={shadowFill} />
        </g>
        <g className="scene-rider-body">
          {OUTSIDE_PICTURES.map((picture) => (
            <RidePicture key={picture} picture={picture} />
          ))}
        </g>
      </g>
      {/* He throws this one at us, so it lies in front of him. */}
      <Dust way="away" puffs={runs.away?.dust} />
      <g
        className="scene-ride-lever"
        transform={`translate(${x} ${y}) scale(${scale})`}
        style={{ opacity: HIDDEN }}
      >
        <g transform={`translate(${LEVER_OFFSET_X} 0)`}>
          <GroundShadow rx={64} ry={12} fill={shadowFill} />
          <StandingSprite name={isPulled ? "player/lever-pulled" : "player/lever-left"} />
        </g>
      </g>
    </>
  );
}

// One half of the folding door: a piece of the picture of the tram, which folds to its outer side.
function DoorLeaf({ picture, layout, side, clipId }) {
  const { x, y, width, height } = DOOR;
  const left = side === "left" ? x : x + width / 2;
  return (
    <g
      className="scene-door-leaf"
      style={{ transformOrigin: `${side === "left" ? x : x + width}px 0px` }}
    >
      <clipPath id={clipId}>
        <rect x={left} y={y} width={width / 2} height={height} />
      </clipPath>
      <g clipPath={`url(#${clipId})`}>
        <Picture
          name={picture}
          x={layout.imageX}
          y={layout.imageY}
          width={layout.imageWidth}
          height={layout.imageHeight}
        />
      </g>
    </g>
  );
}

// The open front door, with the player behind its frame. picture, layout: the view of the tram (tramViews.js).
export function RiderAtDoor({ picture, layout, clipId }) {
  const { x, y, width, height } = DOOR;
  return (
    <g className="scene-door" style={{ opacity: HIDDEN }}>
      <clipPath id={clipId}>
        <rect x={x} y={y} width={width} height={height} />
      </clipPath>
      <rect x={x} y={y} width={width} height={height} className="scene-door-inside" />
      <rect x={x} y={y + height - 5} width={width} height={5} className="scene-door-step" />
      <g clipPath={`url(#${clipId})`}>
        <g transform={`translate(${x + width / 2} ${y + height})`}>
          <g className="scene-rider-inside">
            <RidePicture picture="hop-in" />
            <RidePicture picture="hop-out" />
          </g>
        </g>
      </g>
      <DoorLeaf picture={picture} layout={layout} side="left" clipId={`${clipId}-left`} />
      <DoorLeaf picture={picture} layout={layout} side="right" clipId={`${clipId}-right`} />
    </g>
  );
}

// His face in an open window, and his arm that waves out of it. window: see getViewWindows (tramViews.js).
// path: its shape. The arm comes out over the lower edge of the window, and nothing else cuts it.
export function RiderAtWindow({ window, path, clipId }) {
  const { x, y, width, height } = window;
  const bust = getSprite(getName("smile"));
  const sill = height / 2;
  const bustY = bust.height * (1 - FACE_SHARE) * PASSENGER_SCALE;
  // The top of his doll is where the top of the bust is.
  const getDollY = (picture) => getSprite(getName(picture)).height - bust.height;
  return (
    <g transform={`translate(${x} ${y})`}>
      <clipPath id={clipId}>
        <path d={path} />
      </clipPath>
      <clipPath id={`${clipId}-arm`}>
        <rect x={-200} y={-200} width={400} height={200 + sill} />
      </clipPath>
      <g clipPath={`url(#${clipId})`}>
        <g className="scene-rider-face">
          <g transform={`translate(${-BUST_LEFT} ${bustY}) scale(${PASSENGER_SCALE})`}>
            {WAVE_PICTURES.map((picture) => (
              <RidePicture key={picture} picture={picture} />
            ))}
            {HIT_PICTURES.map((picture) => (
              <g key={picture} transform={`translate(0 ${getDollY(picture)})`}>
                <RidePicture picture={picture} />
              </g>
            ))}
          </g>
        </g>
      </g>
      <g clipPath={`url(#${clipId}-arm)`}>
        <g transform={`translate(${width / 2 - 7} ${sill + 3})`}>
          <g className="scene-rider-arm">
            <g transform={`scale(${ARM_SCALE})`}>
              <RidePicture picture="arm" />
            </g>
          </g>
        </g>
      </g>
    </g>
  );
}

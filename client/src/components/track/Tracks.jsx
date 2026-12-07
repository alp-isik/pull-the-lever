import { CURVE, SLEEPER_DASHES } from "./constants.js";

// The rails: the main track, the top track straight on, and the bottom track through the curve.
const MAIN_TRACK = "M0 50 L170 50";
const TOP_TRACK = "M170 50 L500 50";
const BOTTOM_TRACK = `M170 50 ${CURVE} L500 150`;

// The track the trolley did not take fades out.
function isFadedTrack(side, pickedSide) {
  if (pickedSide && pickedSide !== side) {
    return true;
  }
  return false;
}

function getSleeperStyle(isFaded) {
  return { stroke: "var(--color-wood)", opacity: isFaded ? 0.4 : 1 };
}

// A track is drawn in four layers: wide wooden sleepers, a thick dark line, a thinner
// paper-colored line on top, and the sleepers again in that paper-colored middle.
// The dark line that shows on each side looks like two rails, and the sleepers run under both.
// The second set of sleepers uses the same path and dashes, so they line up with the first.
const TRACK_LAYERS = [
  {
    attributes: { strokeWidth: 26, ...SLEEPER_DASHES },
    getStyle: getSleeperStyle,
  },
  {
    attributes: { strokeWidth: 14, strokeLinecap: "round" },
    getStyle: (isFaded) => ({ stroke: isFaded ? "var(--color-line)" : "var(--color-ink)" }),
  },
  {
    attributes: { strokeWidth: 9, strokeLinecap: "round" },
    getStyle: () => ({ stroke: "var(--color-paper)" }),
  },
  {
    attributes: { strokeWidth: 9, ...SLEEPER_DASHES },
    getStyle: getSleeperStyle,
  },
];

// The faded track comes first, with all its layers. Then the other tracks draw over it where they
// touch at the switch, so the chosen track's rails have no gap.
// Within each group, one layer goes on for every track before the next layer starts. Then the rails
// join cleanly at the switch, and no track end draws over another track.
// All pieces share one parent and keep their keys, so React moves them instead of making new ones.
// That keeps the fade animation (the CSS transition) of the track that was not taken.
export default function Tracks({ pickedSide }) {
  const tracks = [
    { path: MAIN_TRACK, isFaded: false },
    { path: TOP_TRACK, isFaded: isFadedTrack("top", pickedSide) },
    { path: BOTTOM_TRACK, isFaded: isFadedTrack("bottom", pickedSide) },
  ];
  const groups = [
    tracks.filter((track) => track.isFaded),
    tracks.filter((track) => !track.isFaded),
  ];
  const pieces = groups.flatMap((group) =>
    TRACK_LAYERS.flatMap((layer, layerIndex) =>
      group.map((track) => ({ track, layer, layerIndex })),
    ),
  );

  return (
    <g fill="none">
      {pieces.map(({ track, layer, layerIndex }) => (
        <path
          key={`${track.path} ${layerIndex}`}
          d={track.path}
          className="transition-[stroke,opacity] duration-700"
          style={layer.getStyle(track.isFaded)}
          {...layer.attributes}
        />
      ))}
    </g>
  );
}

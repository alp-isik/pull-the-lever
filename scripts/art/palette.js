// The colors of the painted pictures. The source art keeps the colors it was painted in, and the cut
// scripts paint each part over with its color here (paint-tools.js), so a new color is a
// change in this file and a new cut. The colors of the page are in client/src/styles/index.css, and the
// night light on the sprites is in client/src/components/scene/pictures/moonlight.js.
//
// A paint turns the color "from", as it is in the source art, into the color "to". A lighter or
// darker spot of the part stays as much lighter or darker, so the light and the grain stay.
// It takes the pixels with these OKLCH values (lightness 0 to 1, chroma, hue in degrees):
// - hues: [a, b, c, d], all of the paint from hue b to c, and less and less out to a and d.
//   Without it: every hue.
// - colorful: [a, b], how colorful a pixel is for its lightness (chroma / lightness): nothing at a,
//   all of the paint from b on. So gray, cream and brown wood stay.
// - pale: [a, b], the other way round: all of the paint at a or less colorful, nothing from b on.
// - light: [a, b], as colorful, for the lightness.
// - glossy: other hues and colorful values from a lightness on, as a glossy light spot of the part
//   has another color.
// - keepHue: how much of the difference in hue stays, from 0 (one hue) to 1.

// The red of the source art: the lever and its lamp.
const RED = {
  hues: [-40, -20, 34, 39],
  colorful: [0.2, 0.26],
  glossy: { from: 0.6, hues: [-40, -20, 46, 56], colorful: [0.04, 0.1] },
};

// The red body of the tram. Its brown glass and wheels are almost as colorful, but less red.
const TRAM_RED = {
  hues: [-40, -20, 33, 37],
  colorful: [0.24, 0.32],
  glossy: { from: 0.6, hues: [-40, -20, 36, 46], colorful: [0.07, 0.13] },
  from: "#c71d14",
  keepHue: 0.2,
};

// The white band around its windows. The yellow sign stays.
const BAND = { light: [0.6, 0.72], pale: [0.07, 0.13], from: "#fde8d3" };

function getTramPaints(body, band) {
  return [
    { ...TRAM_RED, to: body },
    { ...BAND, to: band },
  ];
}

// The trams by city, each in the colors of a real one: the paint of the body, and the light band
// around its windows. All of them have one shape, a toy version of the SL79 of Oslo with a cab at both
// ends.
// - istanbul: the red and white nostalgic tram on Istiklal street.
// - oslo: the light blue and white trams of the city.
// - lisbon: the yellow and white Remodelado of line 28.
// - melbourne: the dark green and cream W-class.
// - countryside: dark blue and cream, a country line through the green hills. No city tram has it.
export const TRAM_PAINTS = {
  istanbul: getTramPaints("#cf2320", "#f4f4f2"),
  oslo: getTramPaints("#58aee6", "#f4f4f2"),
  lisbon: getTramPaints("#f2b51c", "#f4f4f2"),
  melbourne: getTramPaints("#0b5a45", "#f4e4b8"),
  countryside: getTramPaints("#1f3f7a", "#f4e4b8"),
};

// Purple, because no tram has it. Its bow stays red.
export const CAR_PAINTS = [
  {
    hues: [235, 248, 275, 290],
    colorful: [0.12, 0.22],
    glossy: { from: 0.6, hues: [235, 248, 275, 290], colorful: [0.04, 0.1] },
    from: "#003fa5",
    to: "#7d4bb8",
    keepHue: 0.2,
  },
];

// The notes in the bag and in the air: a cool green like a dollar, darker than the grass they land on.
export const MONEY_PAINTS = [
  {
    hues: [130, 165, 250, 270],
    colorful: [0.01, 0.035],
    from: "#7a959d",
    to: "#3f7d58",
    keepHue: 0.1,
  },
];

// The far hills, the trees and the grass.
export const LAND_PAINTS = [
  {
    hues: [93, 103, 150, 165],
    colorful: [0.08, 0.14],
    from: "#bac320",
    to: "#85af42",
    keepHue: 0.6,
  },
];

// The average color of the grass of the ground by day, as red, green and blue: the grass of the
// hills after the land paints, so the ground runs on into them.
export const GROUND_COLOR = [133, 175, 65];

// The grass of the land near the tracks, which gets the grass of the ground (growGrass in
// backdrops/far-land.js): its hues (OKLCH degrees, fully between the middle two), how colorful and how light
// it is, each from none to fully. A tree in the shade is darker, and the water and the stone have other
// hues.
export const LAND_GRASS = {
  hues: [118, 123, 131, 136],
  colorful: [0.09, 0.12],
  light: [0.55, 0.62],
};

// The clouds of the sky: white, with a cool gray shade, so they go with the white page and with the black one. At
// night they are darker than the land, so a text in front of them stays easy to read.
export const CLOUD_PAINTS = [{ from: "#f0e2cd", to: "#f3f5f7", keepHue: 0 }];

// White walls and sails of a city that were painted cream, such as the marble of the Opera House.
export const WHITE_PAINTS = [
  {
    hues: [30, 45, 100, 115],
    colorful: [0, 0.001],
    pale: [0.06, 0.1],
    light: [0.6, 0.7],
    from: "#efe3d3",
    to: "#f0efec",
  },
];

// The houses of a city that stand far away: they go a little into this color.
export const HAZE = { day: "#dcebd9", night: "#27331f" };

// Everything behind the tracks is far away, so the air makes it paler and softer than the toys on the
// tracks, as CSS filters: the whole backdrop, and half as much the border in front of it.
export const FAR_AIR = {
  day: "saturate(0.62) contrast(0.72) brightness(1.2)",
  night: "saturate(0.8) brightness(0.85)",
};
export const BORDER_AIR = {
  day: "saturate(0.8) contrast(0.86) brightness(1.1)",
  night: "saturate(0.9) brightness(0.92)",
};

// The windows of the houses are painted with the light on. By day they are dark glass, and only at night
// the light is on.
export const WINDOW_PAINTS = [
  {
    hues: [84, 92, 112, 122],
    colorful: [0.075, 0.105],
    light: [0.86, 0.92],
    from: "#fff0a0",
    to: "#56646e",
    keepHue: 0,
  },
];

// The soft shadow on the grass under each toy of a city. cast: the shadow of a toy in the countryside, which falls to
// the right, away from the sun: how far it leans over, how flat it lies, both as a share of the height of the toy.
export const TOY_SHADOW = {
  color: "rgb(20 45 10 / 0.45)",
  blur: 4,
  cast: { lean: 0.5, flat: 0.12, blur: 1, color: "rgb(20 45 10 / 0.34)" },
};

// The fields and the paths of the countryside (backdrops/paint-fields.js), sizes in scene units at the front of the
// land. rowWidth: of one row of a crop. edge: how far the edge of a field runs off a straight line. shade: how
// dark the grass right under a field is. pathEdge: how far the darker edge of a path reaches past it.
export const FIELD_LOOK = {
  rowWidth: 13,
  edge: 1.2,
  shade: 0.35,
  pathColor: "#ecd3a0",
  pathGrain: 0.35,
  pathEdge: 1.1,
  pathEdgeColor: "rgb(120 110 45 / 0.75)",
};

// The land at night is the land by day with the light off: the same hues, this much darker. The trams,
// the dolls and the tracks stay a bit lighter (moonlight.js), so they stand out.
// - colorful: how colorful it stays for its new lightness.
// - greenTurn: a dark yellow-green looks brown to the eye, so the greens turn by this many degrees.
export const NIGHT_LAND = { light: 0.5, colorful: 1.05, greenTurn: 6 };

// The clouds at night.
export const NIGHT_CLOUD = { ...NIGHT_LAND, light: 0.33, colorful: 4 };

// The flowers and the wild plants keep more light than the grass, or nobody sees them there at night.
export const NIGHT_PLANTS = { ...NIGHT_LAND, light: 0.66 };

// The wooden faces and hands of the dolls: less yellow than painted.
export const SKIN_PAINTS = [
  {
    hues: [44, 52, 82, 90],
    light: [0.6, 0.68],
    colorful: [0.08, 0.12],
    from: "#faa64e",
    to: "#f2a96b",
    keepHue: 1,
  },
];

// The lever, as a real railway lever that moves a turnout: a black arm and a grip of polished steel.
// The arm has white stripes, because an all-black one gets lost in the dark green of the night.
// Its lamp keeps its red, and its green gets lighter, so it shows at night.
export const LEVER_COLORS = {
  red: { ...RED, glossy: { from: 0.6, hues: [-40, -20, 38, 47], colorful: [0.01, 0.04] } },
  redStripe: { from: "#dc2018", to: "#26292d" },
  creamStripe: { from: "#fbdcb0", to: "#e2e0da" },
  greenLamp: { from: "#0f4a30", to: "#23a055" },
  grip: { from: "#dc2018", to: "#b9c0c7" },
  frame: { from: "#4b2a22", to: "#6a7077" },
};

// The wooden signs around the scene (cut-toy-parts.js): the face of the sign, and a rim for each use.
// The night is the mirror of the day, and no part has a hue. The rim says what a part is: black (white
// at night) is a part to press, gray is a sign to read, and a wide black one is the player's pick.
// client/src/styles/index.css has the same colors, for the moment before a picture loads.
export const SIGN_COLORS = {
  day: { face: "#ffffff", main: "#2b2b2b", quiet: "#bdbdbd" },
  night: { face: "#1f1f1f", main: "#f2f2f2", quiet: "#4a4a4a" },
};

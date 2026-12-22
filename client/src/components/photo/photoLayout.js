// Where everything stands in the group photo of the end screen: everyone the player hit in rows, like a
// class, with the tram that hit them, the lever, and the broken things around them. The page shows it
// (GroupPhoto.jsx), and photoFile.js draws the same places into the picture to share.
// The places are in scene units (geometry.js): x from the middle of the photo, y up from the feet of the
// row in front. The result is in CSS px, from the top left corner of the photo.
import { isThing } from "../scene/cast/cast.js";
import {
  BORDER_FOOT,
  BORDER_ROWS,
  GROUND_SIZES,
  HORIZON,
  SHADE_ROOM,
  TILE_WIDTH,
  TRACK_PIECE_WIDTH,
} from "../scene/geometry.js";
import { getBorderPicture, getTilePicture } from "../scene/land/backdrops.js";
import { getDollFolder, getSprite } from "../scene/pictures/sprites.js";
import { getKind, isExCar } from "./hits.js";

// From this width on, the tram and the lever stand next to the group. On a phone the group fills the
// photo, and the broken things lie in front of it.
const WIDE = 700;
// How much of the width the group may take.
const GROUP_SHARE = { wide: 0.62, narrow: 0.92 };
const DOLL_GAP = 60;
const ROW_STEP = 58;
const MOST_ROWS = 8;
// The tracks and the land lie behind the row in the back, and at least this far behind the row in front.
const LEAST_DEPTH = 74;
// From there up to the middle of the rails, and to the foot of the border.
const RAILS = 24;
const BORDER = 82;
// How much of the land shows over the foot of the border.
const LAND_ROWS = 242;
// The sun, or the moon, stands in the sky over the tram: the share of the photo where its middle is, and the row of
// the land where it starts. The color of the sky reaches down behind the land to the row SKY_END.
const LIGHT = { left: 0.13, row: 43 };
const SKY_END = 210;
// The land is this tile of the hills, the one with the sheep. HOUSE: the middle of its white house, and how much room
// that and its barn need to the edge of the photo.
const LAND_TILE = 0;
const HOUSE = { x: 1236, room: 210 };
// How much of the photo fades out at each side (photo.css), as a share of its width.
const FADE = 0.045;
// The free room under the board, and between the board and the feet of the group, in px.
export const BOARD_BOTTOM = 12;
const BOARD_GAP = 14;
const BOARD_GAP_WITH_THINGS = 50;

const TRAM = "tram/countryside/view-0";
const PLAYER = "player/rest";
const LEVER_ALONE = "player/lever-pulled";
const THINGS = { car: "things/car-wreck", bag: "things/bag-burst" };

// These stand in front, from the middle out: the player, whom the player knows, and the small ones.
const FRONT_KINDS = [
  ...["you", "mother", "dog", "baby", "grandma", "boss", "teenager", "child", "old", "beggar"],
  ...["ceo", "homeless", "dad"],
];

function getStandingPicture({ name, isTied }) {
  return `${getDollFolder(name, isTied)}/standing`;
}

// The picture of somebody or something after the hit. hit: from getHits.
export function getHitPicture(hit) {
  return THINGS[hit.name] ?? getStandingPicture(hit);
}

// Every picture that the photo needs, on the page and as a file. mode: "day" or "night".
export function getPhotoPictures(hits, mode) {
  const names = hits.map(getHitPicture);
  const hasYou = hits.some(({ name }) => name === "you");
  return [
    ...Object.values(getLandPictures(mode)),
    TRAM,
    hasYou ? LEVER_ALONE : PLAYER,
    ...new Set(names),
  ];
}

// The pictures of the parts that placeLand places. mode: "day" or "night". light, waves and blades: the grass,
// from the top one down.
export function getLandPictures(mode) {
  const theme = mode === "night" ? "dark" : "light";
  return {
    light: "ground/light",
    waves: `ground/waves/${mode}`,
    blades: `ground/blades/${mode}`,
    hills: getTilePicture("hills", LAND_TILE, theme),
    border: getBorderPicture("hills", theme),
    skyLight: mode === "night" ? "sky/moon" : "sky/sun",
    trackShade: "ground/shade/straight",
    track: "tracks/straight",
    trackGrass: `grass-blades/tracks/straight/${mode}`,
  };
}

// How many rows show the dolls the biggest, and how many px one unit gets then.
function fitRows(count, room) {
  let best = { unit: 0 };
  for (let rowCount = 1; rowCount <= MOST_ROWS; rowCount++) {
    const across = (Math.ceil(count / rowCount) + 0.75) * DOLL_GAP;
    const up = getDepth(rowCount) + BORDER + LAND_ROWS;
    const unit = Math.min(room.width / across, room.height / up, 1);
    if (unit > best.unit) {
      best = { rowCount, unit };
    }
  }
  return best;
}

function getDepth(rowCount) {
  return Math.max((rowCount - 1) * ROW_STEP, LEAST_DEPTH);
}

// Puts the dolls in rows, the one in front first. A doll never stands next to or right behind the same
// doll while another one is left, so five strangers of a kind do not look like a mistake.
function makeRows(dolls, rowCount) {
  const rest = [...dolls];
  const take = (doll) => rest.splice(rest.indexOf(doll), 1)[0];
  const countLeft = (name) => rest.filter((doll) => doll.name === name).length;
  const rows = [];
  for (let row = 0; row < rowCount; row++) {
    const length = Math.ceil(rest.length / (rowCount - row));
    const places = Array(length).fill(null);
    if (row === 0) {
      const middle = (length - 1) / 2;
      const fromMiddle = [...places.keys()].sort(
        (a, b) => Math.abs(a - middle) - Math.abs(b - middle),
      );
      FRONT_KINDS.map((kind) => rest.find((doll) => getKind(doll) === kind))
        .filter(Boolean)
        .slice(0, length)
        .forEach((doll, index) => (places[fromMiddle[index]] = take(doll)));
    }
    for (const place of places.keys()) {
      if (places[place]) {
        continue;
      }
      const inFront = rows[row - 1] ?? [];
      const near = [
        ...[places[place - 1], places[place - 2], places[place + 1]],
        ...[inFront[place - 1], inFront[place], inFront[place + 1]],
      ].map((doll) => doll?.name);
      // The doll with the most copies left goes first, or they would all end up in the last row.
      const rate = ({ name }) => countLeft(name) - (near.includes(name) ? 100 : 0);
      const best = rest.reduce((first, doll) => (rate(doll) > rate(first) ? doll : first));
      places[place] = take(best);
    }
    rows.push(places);
  }
  return rows;
}

// The dolls with their places, each row half a doll to the side of the next one.
function placeDolls(rows) {
  return rows.flatMap((dolls, row) => {
    const shift = rows.length === 1 ? 0 : (row % 2 === 0 ? -0.25 : 0.25) * DOLL_GAP;
    return dolls.map((doll, index) => ({
      name: getStandingPicture(doll),
      isDoll: true,
      isYou: doll.name === "you",
      x: (index - (dolls.length - 1) / 2) * DOLL_GAP + shift,
      y: row * ROW_STEP,
    }));
  });
}

// The car and the money. More than one of a kind stand one behind the other.
// half: half the width of the group. side: the free room next to it. boardHalf: half the width of the board.
function placeThings(hits, { isWide, half, side, boardHalf }) {
  const hasDolls = half > 0;
  // The money lies as low as the board, so it stays next to it.
  const besideX = Math.max(half + Math.min(300, side - 95), boardHalf + 80);
  const spots = isWide
    ? {
        car: { x: hasDolls ? half + Math.min(175, side - 160) : 0, y: 6 },
        bag: { x: hasDolls ? besideX : 190, y: hasDolls ? -58 : -20 },
      }
    : {
        car: { x: hasDolls ? 125 - half : -70, y: hasDolls ? -58 : 0 },
        bag: { x: hasDolls ? half - 95 : 130, y: hasDolls ? -58 : -20 },
      };
  const exCar = hits.find(isExCar);
  const things = hits.filter((hit) => !isExCar(hit) || hit === exCar);
  return Object.keys(THINGS).flatMap((thing) => {
    const count = things.filter(({ name }) => name === thing).length;
    return Array.from({ length: count }, (_, index) => ({
      name: THINGS[thing],
      x: spots[thing].x - index * 30,
      y: spots[thing].y + index * 34,
    }));
  });
}

// hits: from getHits. width, height: of the photo. boardWidth, boardHeight: of the board in front.
// Returns, all in px:
// - toys: { name, x, y, width, height, isDoll, shadow } from the back to the front. name: the picture.
//   shadow: { x, y, width, height } of the soft shadow at its feet.
// - sky: how far down its color goes, and the place of the sun or the moon.
// - land: the picture of the hills and its border. Its copies on both sides are mirrored, so the land runs on and no other tile loads.
// - ground: the top of the grass, and the size of each of its pictures.
// - tracks: the same for the rails, with the shade under them and the grass blades along them, from the back.
// - tag: where the name of the player lies on the player's feet, or null.
export function getPhotoLayout({ hits, width, height, boardWidth, boardHeight }) {
  const isWide = width >= WIDE;
  const dolls = hits.filter(({ name }) => !isThing(name));
  const hasThings = dolls.length < hits.length;
  const boardGap = !isWide && hasThings ? BOARD_GAP_WITH_THINGS : BOARD_GAP;
  const feetY = height - BOARD_BOTTOM - boardHeight - boardGap;
  const { rowCount, unit } = fitRows(dolls.length, {
    width: width * (isWide ? GROUP_SHARE.wide : GROUP_SHARE.narrow),
    height: feetY,
  });

  const rows = makeRows(dolls, dolls.length === 0 ? 0 : rowCount);
  const half = (Math.max(0, ...rows.map((row) => row.length)) * DOLL_GAP) / 2;
  const side = (width * (0.5 - FADE)) / unit - half;
  const depth = getDepth(rowCount);

  const boardHalf = boardWidth / 2 / unit;
  const tramX = -half - Math.min(215, Math.max(side - 195, 150));

  const toys = [...placeDolls(rows), ...placeThings(hits, { isWide, half, side, boardHalf })];
  if (isWide) {
    const hasYou = dolls.some(({ name }) => name === "you");
    const leverX = Math.min(-half - Math.min(170, side / 2), -boardHalf - 105);
    toys.push({ name: hasYou ? LEVER_ALONE : PLAYER, x: leverX, y: -34 });
  }
  toys.sort((a, b) => b.y - a.y);
  if (isWide) {
    // Behind everyone, also where a big group reaches it.
    toys.unshift({ name: TRAM, x: tramX, y: depth + RAILS - 26 });
  }

  const toX = (x) => width / 2 + x * unit;
  const toY = (y) => feetY - y * unit;
  const you = toys.findLast(({ isYou }) => isYou);
  return {
    toys: toys.map((toy) => placeToy(toy, { toX, toY, unit })),
    ...placeLand({ tramX, depth, width, toX, toY, unit }),
    tag: you ? { x: toX(you.x), y: toY(you.y) + 13 * unit } : null,
  };
}

function placeToy({ name, x, y, isDoll = false }, { toX, toY, unit }) {
  const sprite = getSprite(name);
  const width = sprite.width * unit;
  const height = sprite.height * unit;
  // The shadow of a doll is wider than its feet. The other pictures are as wide as what stands there.
  const shadowWidth = width * (isDoll ? 1.24 : 0.96);
  const shadowHeight = 22 * unit;
  return {
    name,
    isDoll,
    x: toX(x) - width / 2,
    y: toY(y) - height,
    width,
    height,
    shadow: {
      x: toX(x) - shadowWidth / 2,
      y: toY(y) + 7 * unit - shadowHeight,
      width: shadowWidth,
      height: shadowHeight,
    },
  };
}

function placeLand({ tramX, depth, width, toX, toY, unit }) {
  const [, landRows] = HORIZON;
  const [borderTop, borderBottom] = BORDER_ROWS;
  const footY = depth + BORDER;
  // The tile starts behind the middle of the tram, or further left, so the whole house shows.
  const tileX = Math.min(tramX, width / 2 / unit - HOUSE.room - HOUSE.x);
  const tileWidth = TILE_WIDTH * unit;
  const rowY = (row) => toY(footY + BORDER_FOOT - row);
  const landHeight = landRows * unit;
  const track = getSprite("tracks/straight");
  // The moon is a little smaller. Both get the same place.
  const light = getSprite("sky/sun");
  return {
    sky: {
      height: rowY(SKY_END),
      light: {
        x: width * LIGHT.left - (light.width * unit) / 2,
        y: rowY(LIGHT.row),
        width: light.width * unit,
        height: light.height * unit,
      },
    },
    land: {
      // The copies go 1 px over the tile, or a thin line shows where they meet.
      xs: [-1, 0, 1].map((place) => ({
        x: toX(tileX + place * TILE_WIDTH) - place,
        isMirrored: place !== 0,
      })),
      width: tileWidth,
      y: rowY(0),
      height: landHeight,
      borderY: rowY(borderTop),
      borderHeight: (borderBottom - borderTop) * unit,
    },
    ground: {
      y: toY(footY + 40),
      layers: Object.entries(GROUND_SIZES).map(([name, size]) => ({
        name,
        width: size.width * unit,
        height: size.height * unit,
      })),
    },
    tracks: [
      { name: "trackShade", width: TRACK_PIECE_WIDTH, room: SHADE_ROOM },
      { name: "track", width: TRACK_PIECE_WIDTH, room: 0 },
      { name: "trackGrass", width: TILE_WIDTH, room: 0 },
    ].map(({ name, width, room }) => ({
      name,
      y: toY(depth + RAILS) - (track.railsY + room) * unit,
      width: width * unit,
      height: (track.height + 2 * room) * unit,
    })),
  };
}

// Where everything stands in the group photo of the end screen: everyone the player hit in rows, like a
// class, with the tram that hit them, the lever, and the broken things around them. photoDrawing.js draws it.
// The places are in scene units (geometry.js): x from the middle of the photo, y up from the feet of the
// row in front. The result is in CSS px, from the top left corner of the photo.
import { isThing } from "../scene/cast/cast.js";
import {
  GROUND_SIZES,
  MEADOW_FADE,
  PAINTING_HEIGHT,
  PAINTING_OVERLAP,
  SHADE_ROOM,
  TILE_WIDTH,
  TRACK_PIECE_WIDTH,
} from "../scene/geometry.js";
import { getSprite } from "../scene/pictures/sprites.js";
import { isExCar } from "./hits.js";
import {
  getDollScale,
  getStandingPicture,
  LEVER_ALONE,
  PLAYER,
  THINGS,
  TRAM,
} from "./photoPictures.js";
import { makeRows } from "./photoRows.js";

// From this width on, the tram and the lever stand next to the group. On a phone the group fills the
// photo, and the broken things lie in front of it.
const WIDE = 700;
// How much of the width of a phone the group may take.
const GROUP_SHARE = 0.92;
const DOLL_GAP = 60;
const ROW_STEP = 58;
const MOST_ROWS = 8;
// The tracks and the land lie behind the row in the back, and at least this far behind the row in front.
const LEAST_DEPTH = 74;
// From there up to the middle of the rails, and to the lowest row of the land.
const RAILS = 24;
const LAND = 92;
// The far grass of the scene (.scene-far-grass in scene.css), in units over the middle of the rails. The town is nearer
// to the rails here, so it goes back in less room. haze: where it is the palest, and where that ends.
const FAR_GRASS = {
  haze: [83, 53],
  layers: [
    { bladeSize: 0.5, haze: 0.4, fade: [68, 45] },
    { bladeSize: 0.25, haze: 0.8, fade: [79, 62] },
  ],
};
// How many rows of the land the photo has room for: up to a bit over the roofs.
const LAND_ROWS = 232;
// The sun, or the moon, stands in the sky over the tram: the share of the photo where its middle is, and the row of
// the land where it starts. On a phone a small tower of the land can come under it there, so it is at least as far
// right as townX, over the low roofs next to that tower. The color of the sky reaches down behind the land to the row
// SKY_END.
const LIGHT = { left: 0.13, row: 43, townX: 710 };
const SKY_END = 210;
// The middle of the church with the pointed tower in the land, and how much room it needs to the edge of the photo.
const CHURCH = { x: 1126, room: 210 };
// How much of the photo fades out at each side (photo.css), as a share of its width.
const FADE = 0.045;
// The free room under the board, and between the board and the feet of the group, in px.
export const BOARD_BOTTOM = 12;
const BOARD_GAP = 14;
// The room that the wreck of the car needs next to the group. On a wide photo the tram has the same room on the other
// side, and what is too much of it stands behind the group.
const SIDE_ROOM = 270;
// On a phone they lie in front of the group. They need this much of the grass, so they are clear of its feet and of
// the name of the player.
const FRONT_ROOM = { car: 150, bag: 100 };

// How many rows show the dolls the biggest, and how many px one unit gets then. side, front: the free room that the
// group needs on both sides and before its feet, in units.
function fitRows(count, room, { side = 0, front = 0 }) {
  let best = { unit: 0 };
  for (let rowCount = 1; rowCount <= MOST_ROWS; rowCount++) {
    const across = (Math.ceil(count / rowCount) + 0.75) * DOLL_GAP + 2 * side;
    const up = getDepth(rowCount) + LAND + LAND_ROWS + front;
    const unit = Math.min(room.width / across, room.height / up, 1);
    if (unit > best.unit) {
      best = { rowCount, unit };
    }
  }
  return best;
}

// The room before the feet of the group, for the things that lie there on a phone.
function getFrontRoom(hits) {
  if (hits.every(({ name }) => isThing(name))) {
    return 0;
  }
  return Math.max(0, ...hits.map(({ name }) => FRONT_ROOM[name] ?? 0));
}

function getDepth(rowCount) {
  return Math.max((rowCount - 1) * ROW_STEP, LEAST_DEPTH);
}

// The dolls with their places, each row half a doll to the side of the next one.
function placeDolls(rows) {
  return rows.flatMap((dolls, row) => {
    const shift = rows.length === 1 ? 0 : (row % 2 === 0 ? -0.25 : 0.25) * DOLL_GAP;
    return dolls.map((doll, index) => ({
      name: getStandingPicture(doll),
      scale: getDollScale(doll),
      isDoll: true,
      isYou: doll.name === "you",
      x: (index - (dolls.length - 1) / 2) * DOLL_GAP + shift,
      y: row * ROW_STEP,
    }));
  });
}

// Where the car and the money lie.
// half: half the width of the group. side: the free room next to it. boardHalf: half the width of the board.
function getThingSpots({ isWide, half, side, boardHalf }) {
  if (half === 0) {
    return isWide
      ? { car: { x: 0, y: 6 }, bag: { x: 190, y: -20 } }
      : { car: { x: -70, y: 0 }, bag: { x: 130, y: -20 } };
  }
  if (isWide) {
    // The money lies as low as the board, so it stays next to it.
    const besideBoard = Math.max(half + Math.min(300, side - 95), boardHalf + 80);
    return {
      car: { x: half + Math.min(175, side - 125), y: 6 },
      bag: { x: besideBoard, y: -58 },
    };
  }
  const reach = Math.max(half, 205);
  return {
    car: { x: 125 - reach, y: -FRONT_ROOM.car },
    bag: { x: reach - 77, y: -FRONT_ROOM.bag },
  };
}

// The things on their spots. More than one of a kind stand one behind the other.
function placeThings(hits, spots) {
  const exCar = hits.find(isExCar);
  const things = hits.filter((hit) => !isExCar(hit) || hit === exCar);
  return Object.keys(THINGS).flatMap((thing) => {
    const count = things.filter(({ name }) => name === thing).length;
    return Array.from({ length: count }, (_, index) => ({
      name: THINGS[thing],
      x: spots[thing].x,
      y: spots[thing].y + index * 34,
    }));
  });
}

// hits: from getHits. width, height: of the photo. boardWidth, boardHeight: of the board in front.
// Returns null when the board leaves no room for a photo, with very big text on a small phone. Else, all in px:
// - toys: { name, x, y, width, height, isDoll, shadow } from the back to the front. name: the picture.
//   shadow: { x, y, width, height } of the soft shadow at its feet.
// - sky: how far down its color goes, and the place of the sun or the moon.
// - land: the picture of the land, and from where to where its meadow fades out. Its copies on both sides are
//   mirrored, so the land runs on and no other tile loads.
// - ground: the top of the grass, and the size of each of its pictures.
// - farGrass: the same grass with smaller blades over it, and from where to where each one and its haze fade out.
// - tracks: the same for the rails, with the shade under them and the grass blades along them, from the back.
// - tag: where the name of the player lies on the player's feet, or null.
export function getPhotoLayout({ hits, width, height, boardWidth, boardHeight }) {
  const isWide = width >= WIDE;
  const dolls = hits.filter(({ name }) => !isThing(name));
  const bottomY = height - BOARD_BOTTOM - boardHeight - BOARD_GAP;
  const front = isWide ? 0 : getFrontRoom(hits);
  const { rowCount, unit } = fitRows(
    dolls.length,
    { width: width * (isWide ? 1 - 2 * FADE : GROUP_SHARE), height: bottomY },
    { side: isWide ? SIDE_ROOM : 0, front },
  );
  if (unit <= 0) {
    return null;
  }
  const feetY = bottomY - front * unit;

  const rows = makeRows(dolls, dolls.length === 0 ? 0 : rowCount);
  const half = (Math.max(0, ...rows.map((row) => row.length)) * DOLL_GAP) / 2;
  const side = (width * (0.5 - FADE)) / unit - half;
  const depth = getDepth(rowCount);

  const boardHalf = boardWidth / 2 / unit;
  const tramX = -half - Math.min(215, side - getSprite(TRAM).width / 2);

  const spots = getThingSpots({ isWide, half, side, boardHalf });
  const toys = [...placeDolls(rows), ...placeThings(hits, spots)];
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
    ...placeLand({ isWide, tramX, depth, width, toX, toY, unit }),
    tag: you ? { x: toX(you.x), y: toY(you.y) + 13 * unit } : null,
  };
}

function placeToy({ name, x, y, isDoll = false, scale = 1 }, { toX, toY, unit }) {
  const sprite = getSprite(name);
  const width = sprite.width * scale * unit;
  const height = sprite.height * scale * unit;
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

function placeLand({ isWide, tramX, depth, width, toX, toY, unit }) {
  // The tile starts behind the middle of the tram, or further left, so the whole church shows.
  const tileX = Math.min(tramX, width / 2 / unit - CHURCH.room - CHURCH.x);
  // The picture also has the start of the next tile.
  const landWidth = (TILE_WIDTH + PAINTING_OVERLAP) * unit;
  const rowY = (row) => toY(depth + LAND + PAINTING_HEIGHT - row);
  const toFarY = (up) => toY(depth + RAILS + up);
  const track = getSprite("tracks/straight");
  // The moon is a little smaller. Both get the same place.
  const light = getSprite("sky/sun");
  const lightX = Math.max(width * LIGHT.left, isWide ? 0 : toX(tileX + LIGHT.townX));
  return {
    sky: {
      height: rowY(SKY_END),
      light: {
        x: lightX - (light.width * unit) / 2,
        y: rowY(LIGHT.row),
        width: light.width * unit,
        height: light.height * unit,
      },
    },
    land: {
      // The copies go 1 px over the tile, or a thin line shows where they meet.
      xs: [-1, 0, 1].map((place) => ({
        x: toX(tileX) + place * (landWidth - 1),
        isMirrored: place !== 0,
      })),
      width: landWidth,
      y: rowY(0),
      height: PAINTING_HEIGHT * unit,
      fade: MEADOW_FADE.map(rowY),
    },
    ground: {
      y: toY(depth + LAND + 30),
      layers: Object.entries(GROUND_SIZES).map(([name, size]) => ({
        name,
        width: size.width * unit,
        height: size.height * unit,
      })),
    },
    farGrass: {
      haze: FAR_GRASS.haze.map(toFarY),
      layers: FAR_GRASS.layers.map((layer) => ({ ...layer, fade: layer.fade.map(toFarY) })),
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

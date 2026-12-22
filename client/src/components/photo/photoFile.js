// Draws the group photo as a picture of 1200 x 630 to share, with the title of the verdict over it. It is
// always the day, with the same places as on the page (photoLayout.js). The board and the title speak as
// the player: "I hit 39 people".
import { getPictureUrl } from "../scene/pictures/sprites.js";
import { BOARD_BOTTOM, getLandPictures, getPhotoLayout, getPhotoPictures } from "./photoLayout.js";

const WIDTH = 1200;
const HEIGHT = 630;
// The photo starts here, under the title.
const PHOTO_TOP = 96;
const PHOTO_HEIGHT = HEIGHT - PHOTO_TOP;
const EDGE = 44;
const FONT = '"Bricolage Grotesque Variable", system-ui, sans-serif';
const LOGO = "/logo.webp";
const FILE_NAME = "pull-the-lever.jpg";
const JPEG_QUALITY = 0.92;
// The colors of the day in index.css. At night the page has other ones.
const COLORS = {
  paper: "#f6f6f6",
  ink: "#1c1c1c",
  muted: "#595959",
  main: "#2b2b2b",
  onMain: "#ffffff",
  face: "#ffffff",
  quiet: "#bdbdbd",
  quietEdge: "#8e8e8e",
  middle: "#757575",
};
const BOARD = { padding: 36, lines: [40, 25], height: 106, posts: 16, radius: 18 };
const MOST_BOARD_WIDTH = 1040;

// Not image.decode(): Chrome sometimes never answers it when the page draws the same pictures again.
function loadImage(url) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = reject;
    image.src = url;
  });
}

async function loadImages(names) {
  const images = await Promise.all(names.map((name) => loadImage(getPictureUrl(name))));
  return new Map(names.map((name, index) => [name, images[index]]));
}

function setFont(context, size, weight) {
  context.font = `${weight} ${size}px ${FONT}`;
  context.letterSpacing = weight === 800 ? `${-0.025 * size}px` : "0px";
}

// Makes the text smaller when it is wider than this.
function fitFont(context, text, size, weight, width) {
  setFont(context, size, weight);
  const textWidth = context.measureText(text).width;
  if (textWidth > width) {
    setFont(context, (size * width) / textWidth, weight);
  }
  return Math.min(textWidth, width);
}

function fillBox(context, color, x, y, width, height, radius) {
  context.fillStyle = color;
  context.beginPath();
  context.roundRect(x, y, width, height, radius);
  context.fill();
}

// Repeats a picture of this size across the photo, from y down to the bottom.
function fillPattern(context, image, { y, width, height, bottom }) {
  const pattern = context.createPattern(image, "repeat");
  const scale = new DOMMatrix().scale(width / image.width, height / image.height);
  pattern.setTransform(new DOMMatrix().translate(0, y).multiply(scale));
  context.fillStyle = pattern;
  context.fillRect(0, y, WIDTH, bottom - y);
}

function drawLand(context, images, { land, ground, tracks }) {
  const pictures = getLandPictures("day");
  // From the blades up: the light and the waves only make them darker.
  for (const { name, width, height } of ground.layers.toReversed()) {
    context.globalCompositeOperation = name === "blades" ? "source-over" : "multiply";
    const place = { y: ground.y, width, height, bottom: PHOTO_HEIGHT };
    fillPattern(context, images.get(pictures[name]), place);
  }
  context.globalCompositeOperation = "source-over";
  const clip = new Path2D(land.clip);
  for (const { x, isMirrored } of land.xs) {
    context.save();
    context.translate(isMirrored ? x + land.width : x, 0);
    context.scale(isMirrored ? -1 : 1, 1);
    context.save();
    context.translate(0, land.y);
    context.clip(clip, "evenodd");
    context.drawImage(images.get(pictures.hills), 0, 0, land.width, land.height);
    context.restore();
    const border = images.get(pictures.border);
    context.drawImage(border, 0, land.borderY, land.width, land.borderHeight);
    context.restore();
  }
  for (const { name, ...place } of tracks) {
    fillPattern(context, images.get(pictures[name]), { ...place, bottom: place.y + place.height });
  }
}

function drawShadow(context, { x, y, width, height }) {
  context.save();
  context.translate(x + width / 2, y + height / 2);
  context.scale(width / 2, height / 2);
  const shade = context.createRadialGradient(0, 0, 0, 0, 0, 1);
  shade.addColorStop(0, "rgb(0 0 0 / 0.5)");
  shade.addColorStop(0.55, "rgb(0 0 0 / 0.28)");
  shade.addColorStop(1, "rgb(0 0 0 / 0)");
  context.fillStyle = shade;
  context.fillRect(-1, -1, 2, 2);
  context.restore();
}

function drawToys(context, images, toys) {
  for (const { name, isDoll, x, y, width, height, shadow } of toys) {
    drawShadow(context, shadow);
    context.save();
    if (isDoll) {
      context.shadowColor = "rgb(0 0 0 / 0.45)";
      context.shadowBlur = 5;
      context.shadowOffsetY = 1;
    }
    context.drawImage(images.get(name), x, y, width, height);
    context.restore();
  }
}

function drawTag(context, { x, y }) {
  setFont(context, 17, 700);
  context.letterSpacing = "1.4px";
  const width = context.measureText("ME").width + 20;
  fillBox(context, COLORS.main, x - width / 2, y - 26, width, 26, 13);
  context.fillStyle = COLORS.onMain;
  context.textAlign = "center";
  context.fillText("ME", x + 0.7, y - 7);
}

// The two lines and the width of the board.
function measureBoard(context, { main, more }) {
  const most = MOST_BOARD_WIDTH - 2 * BOARD.padding;
  const widths = [
    fitFont(context, main, BOARD.lines[0], 800, most),
    more ? fitFont(context, more, BOARD.lines[1], 400, most) : 0,
  ];
  return Math.max(...widths) + 2 * BOARD.padding;
}

function drawBoard(context, { main, more }, width) {
  const x = (WIDTH - width) / 2;
  const y = PHOTO_HEIGHT - BOARD_BOTTOM - BOARD.posts - BOARD.height;
  const { height, radius } = BOARD;
  context.fillStyle = COLORS.middle;
  for (const postX of [x + width * 0.22, x + width * 0.78 - 9]) {
    context.fillRect(postX, y + height / 2, 9, height / 2 + BOARD.posts);
  }
  fillBox(context, COLORS.quietEdge, x, y, width, height, radius);
  fillBox(context, COLORS.quiet, x, y, width, height - 6, radius);
  fillBox(context, COLORS.face, x + 4, y + 4, width - 8, height - 14, radius - 4);

  context.textAlign = "center";
  context.fillStyle = COLORS.ink;
  fitFont(context, main, BOARD.lines[0], 800, width - 2 * BOARD.padding);
  context.fillText(main, WIDTH / 2, y + (more ? 48 : 64));
  if (more) {
    context.fillStyle = COLORS.muted;
    fitFont(context, more, BOARD.lines[1], 400, width - 2 * BOARD.padding);
    context.fillText(more, WIDTH / 2, y + 82);
  }
}

function drawHeader(context, title, logo) {
  const name = "Pull the Lever";
  context.fillStyle = COLORS.ink;
  context.textAlign = "right";
  setFont(context, 28, 800);
  context.fillText(name, WIDTH - EDGE, 69);
  const logoX = WIDTH - EDGE - context.measureText(name).width - 10 - 44;
  context.drawImage(logo, logoX, 37, 44, 44);

  context.textAlign = "left";
  fitFont(context, title, 64, 800, logoX - 2 * EDGE);
  context.fillText(title, EDGE, 83);
}

// The land comes out of the paper at its top, as on the page.
function fadeTop(context) {
  const fade = context.createLinearGradient(0, 0, 0, 32);
  fade.addColorStop(0, "rgb(0 0 0 / 1)");
  fade.addColorStop(1, "rgb(0 0 0 / 0)");
  context.globalCompositeOperation = "destination-out";
  context.fillStyle = fade;
  context.fillRect(0, 0, WIDTH, 32);
  context.globalCompositeOperation = "source-over";
}

function createCanvas(height) {
  const canvas = document.createElement("canvas");
  canvas.width = WIDTH;
  canvas.height = height;
  return canvas;
}

// hits: from getHits. title: a short sentence. board: { main, more } from getBoardText with the voice
// "me". Returns the picture as a File. It fails when a picture of it does not load.
export async function drawPhotoFile({ hits, title, board }) {
  const [images, logo] = await Promise.all([
    loadImages(getPhotoPictures(hits, "day")),
    loadImage(LOGO),
    document.fonts.load(`800 64px ${FONT}`),
  ]);

  const photo = createCanvas(PHOTO_HEIGHT);
  const context = photo.getContext("2d");
  const boardWidth = measureBoard(context, board);
  const layout = getPhotoLayout({
    hits,
    width: WIDTH,
    height: PHOTO_HEIGHT,
    boardWidth,
    boardHeight: BOARD.height + BOARD.posts,
  });
  drawLand(context, images, layout);
  fadeTop(context);
  drawToys(context, images, layout.toys);
  drawBoard(context, board, boardWidth);
  if (layout.tag) {
    drawTag(context, layout.tag);
  }

  const canvas = createCanvas(HEIGHT);
  const page = canvas.getContext("2d");
  page.fillStyle = COLORS.paper;
  page.fillRect(0, 0, WIDTH, HEIGHT);
  page.drawImage(photo, 0, PHOTO_TOP);
  drawHeader(page, title, logo);
  const blob = await new Promise((resolve) => {
    canvas.toBlob(resolve, "image/jpeg", JPEG_QUALITY);
  });
  return new File([blob], FILE_NAME, { type: "image/jpeg" });
}

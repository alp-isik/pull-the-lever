// Draws the group photo on a canvas, without its words: the sky, the land, the rails and everyone on their places
// (photoLayout.js). The page (GroupPhoto.jsx) and the picture to share (photoFile.js) both show this drawing.
import { MOONLIGHT_MATRIX } from "../scene/pictures/moonlight.js";
import { getLandPictures } from "./photoPictures.js";

// The sky of sky.css, from the clear top down. A clear black on top would make it gray on its way.
export const SKY_COLORS = {
  day: ["rgb(126 190 232 / 0)", "rgb(126 190 232 / 0.55)"],
  night: ["rgb(46 74 126 / 0)", "rgb(46 74 126 / 0.55)"],
};

// The color at the top of the far grass, as pale as the meadow of the land (.scene-far-grass in scene.css).
export const GRASS_HAZE = { day: "166 191 124", night: "62 86 75" };

export function createCanvas(width, height) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

// By image, so a new size of the photo does not work them out again.
const moonlitImages = new WeakMap();

// The image in the light of the moon. Not with context.filter: Safari does not know it.
function addMoonlight(image) {
  if (!moonlitImages.has(image)) {
    const canvas = createCanvas(image.naturalWidth, image.naturalHeight);
    const context = canvas.getContext("2d", { willReadFrequently: true });
    context.drawImage(image, 0, 0);
    const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
    const { data } = pixels;
    const [[rr, rg, rb], [gr, gg, gb], [br, bg, bb]] = MOONLIGHT_MATRIX;
    for (let i = 0; i < data.length; i += 4) {
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      data[i] = rr * r + rg * g + rb * b;
      data[i + 1] = gr * r + gg * g + gb * b;
      data[i + 2] = br * r + bg * g + bb * b;
    }
    context.putImageData(pixels, 0, 0);
    moonlitImages.set(image, canvas);
  }
  return moonlitImages.get(image);
}

function drawSky(context, image, { height, light }, { width, mode }) {
  const color = context.createLinearGradient(0, 0, 0, height);
  const [top, sky] = SKY_COLORS[mode];
  color.addColorStop(0, top);
  color.addColorStop(0.5, sky);
  context.fillStyle = color;
  context.fillRect(0, 0, width, height);
  if (image) {
    // The moon is slimmer than the sun, and stands in the middle of the same place.
    const scale = Math.min(light.width / image.width, light.height / image.height);
    const [lightWidth, lightHeight] = [image.width * scale, image.height * scale];
    const x = light.x + (light.width - lightWidth) / 2;
    const y = light.y + (light.height - lightHeight) / 2;
    context.drawImage(image, x, y, lightWidth, lightHeight);
  }
}

// Repeats a picture of this size across the photo, from y down to the bottom.
function fillPattern(context, image, { y, width, height, bottom }, photoWidth) {
  if (!image) {
    return;
  }
  const pattern = context.createPattern(image, "repeat");
  const scale = new DOMMatrix().scale(width / image.width, height / image.height);
  pattern.setTransform(new DOMMatrix().translate(0, y).multiply(scale));
  context.fillStyle = pattern;
  context.fillRect(0, y, photoWidth, bottom - y);
}

// Draws a part that starts at y and fades out from one row to another, on a clear canvas of its own, only as high as
// the part shows: a slow phone takes long for each full one.
function drawFading(context, { y, fade: [from, to] }, { width, scale }, drawPart) {
  // On a whole pixel, or the part gets blurry.
  const top = Math.max(0, Math.floor(y * scale)) / scale;
  const canvas = createCanvas(Math.round(width * scale), Math.ceil((to - top) * scale));
  const part = canvas.getContext("2d");
  part.setTransform(scale, 0, 0, scale, 0, -top * scale);
  part.imageSmoothingQuality = "high";
  drawPart(part);
  const fade = part.createLinearGradient(0, from, 0, to);
  fade.addColorStop(0, "#000");
  fade.addColorStop(1, "transparent");
  part.globalCompositeOperation = "destination-in";
  part.fillStyle = fade;
  part.fillRect(0, top, width, to - top + 1);
  context.drawImage(canvas, 0, top, canvas.width / scale, canvas.height / scale);
}

function drawTown(context, image, land) {
  for (const { x, isMirrored } of land.xs) {
    context.save();
    context.translate(isMirrored ? x + land.width : x, 0);
    context.scale(isMirrored ? -1 : 1, 1);
    context.drawImage(image, 0, land.y, land.width, land.height);
    context.restore();
  }
}

// bladeSize: 1 for the painted size.
function drawGrass(context, getImage, { y, layers }, photo, bladeSize = 1) {
  const pictures = getLandPictures(photo.mode);
  // From the blades up: the light and the waves only make them darker.
  for (const { name, width, height } of layers.toReversed()) {
    const isBlades = name === "blades";
    const size = isBlades ? bladeSize : 1;
    context.globalCompositeOperation = isBlades ? "source-over" : "multiply";
    const place = { y, width: width * size, height: height * size, bottom: photo.height };
    fillPattern(context, getImage(pictures[name]), place, photo.width);
  }
  context.globalCompositeOperation = "source-over";
}

// The grass gets smaller, finer and paler to the town, as in the scene.
function drawFarGrass(context, getImage, { ground, farGrass }, photo) {
  const [from, to] = farGrass.haze;
  for (const { bladeSize, fade, haze } of farGrass.layers) {
    drawFading(context, { y: ground.y, fade }, photo, (part) => {
      drawGrass(part, getImage, ground, photo, bladeSize);
      const color = part.createLinearGradient(0, from, 0, to);
      color.addColorStop(0, `rgb(${GRASS_HAZE[photo.mode]} / ${haze})`);
      color.addColorStop(1, `rgb(${GRASS_HAZE[photo.mode]} / 0)`);
      part.fillStyle = color;
      part.fillRect(0, ground.y, photo.width, photo.height - ground.y);
    });
  }
}

function drawLand(context, getImage, layout, photo) {
  const { land, ground, tracks } = layout;
  const pictures = getLandPictures(photo.mode);
  drawGrass(context, getImage, ground, photo);
  drawFarGrass(context, getImage, layout, photo);
  const town = getImage(pictures.land);
  if (town) {
    drawFading(context, land, photo, (part) => drawTown(part, town, land));
  }
  for (const { name, ...place } of tracks) {
    // The grass has a night picture of its own.
    const image = getImage(pictures[name], { isMoonlit: name === "track" });
    fillPattern(context, image, { ...place, bottom: place.y + place.height }, photo.width);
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

function drawToys(context, getImage, toys, scale) {
  for (const { name, isDoll, x, y, width, height, shadow } of toys) {
    const image = getImage(name, { isMoonlit: true });
    drawShadow(context, shadow);
    if (!image) {
      continue;
    }
    context.save();
    if (isDoll) {
      // A thin shadow around each doll, so the ones in front stand out from the ones behind them. The scale of the
      // canvas does not count for it.
      context.shadowColor = "rgb(0 0 0 / 0.45)";
      context.shadowBlur = 5 * scale;
      context.shadowOffsetY = scale;
    }
    context.drawImage(image, x, y, width, height);
    context.restore();
  }
}

// images: a Map from the name of a picture (getPhotoPictures) to its image. One that is not in it leaves its place
// empty. layout: from getPhotoLayout for this width and height. mode: "day" or "night".
// scale: how many pixels of the canvas one px of the photo gets.
export function drawPhoto(canvas, { images, layout, width, height, mode, scale = 1 }) {
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  const context = canvas.getContext("2d");
  context.scale(scale, scale);
  context.imageSmoothingQuality = "high";
  const getImage = (name, { isMoonlit = false } = {}) => {
    const image = images.get(name);
    return image && isMoonlit && mode === "night" ? addMoonlight(image) : image;
  };
  const photo = { width, height, mode, scale };
  drawSky(context, getImage(getLandPictures(mode).skyLight), layout.sky, photo);
  drawLand(context, getImage, layout, photo);
  drawToys(context, getImage, layout.toys, scale);
}

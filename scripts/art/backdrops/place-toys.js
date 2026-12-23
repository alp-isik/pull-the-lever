// Runs in the browser. Builds a city, or the countryside, on a land tile: fades the land out at the horizon,
// and draws each toy on both versions of it, from far to near. urls: the picture of each toy by its name.
export async function placeToys(
  tile,
  { toys, urls, horizon, landPaints, whitePaints, windowPaints, nightLand, haze, shadow, helpers },
) {
  const { load, resize, ramp, repaint, turnLightOff } = new Function(`return (${helpers})()`)();

  // Only the windows are this light and this yellow. The walls are darker or more orange.
  const getGlow = ({ light, chroma, hue }) =>
    ramp(light, [0.88, 0.94]) * ramp(chroma, [0.07, 0.1]) * ramp(hue, [90, 96]);

  // Makes one end of a toy round: the left or the right.
  function roundEnd(context, side, width, height) {
    const radius = height / 2;
    context.globalCompositeOperation = "destination-in";
    context.beginPath();
    context.roundRect(
      0,
      0,
      width,
      height,
      side === "left" ? [radius, 0, 0, radius] : [0, radius, radius, 0],
    );
    context.fill();
  }

  // Fades a toy out toward its sides. fades: how far for top, left or right, as a share of the toy.
  function fadeSides(context, fades, width, height) {
    const getLines = {
      top: (share) => [
        [0, 0, 0, height * share],
        [0, 0, width, height * share],
      ],
      left: (share) => [
        [0, 0, width * share, 0],
        [0, 0, width * share, height],
      ],
      right: (share) => [
        [width, 0, width * (1 - share), 0],
        [width * (1 - share), 0, width * share, height],
      ],
    };
    context.globalCompositeOperation = "destination-out";
    for (const [side, share] of Object.entries(fades)) {
      const [line, box] = getLines[side](share);
      const fade = context.createLinearGradient(...line);
      fade.addColorStop(0, "rgb(0 0 0)");
      fade.addColorStop(1, "rgb(0 0 0 / 0)");
      context.fillStyle = fade;
      context.fillRect(...box);
    }
  }

  // Clears the painted water on one side of a toy, so the water under it shows. Only water is this
  // much more green and blue than red.
  function clearWater({ canvas, pixels, width, height }, { side, share }) {
    const [from, to] = side === "left" ? [0, width * share] : [width * (1 - share), width];
    for (let y = 0; y < height; y++) {
      for (let x = Math.floor(from); x < to; x++) {
        const i = (y * width + x) * 4;
        const blueness = Math.min(pixels[i + 1], pixels[i + 2]) - pixels[i];
        pixels[i + 3] *= 1 - ramp(blueness, [30, 70]);
      }
    }
    canvas.getContext("2d").putImageData(new ImageData(pixels, width, height), 0, 0);
  }

  // The toy at its size, by day and by night. round: its round end. windowsFrom:
  // its windows lie below this share of its height, or null when it has none. fades: the sides that fade into
  // what is around it. clearWater: the side where its own water is cleared.
  function getPictures(
    image,
    {
      name,
      left,
      right,
      top,
      base,
      far,
      white,
      crop,
      flip,
      round,
      stretch,
      fades = {},
      clearWater: water,
      isPlant = /^(nature|shore)/.test(name),
      windowsFrom = 0,
    },
  ) {
    const [width, height] = [right - left, stretch?.painted ?? base - top];
    const [cropLeft, cropRight, cropTop, cropBottom] = crop;
    const source = new OffscreenCanvas(
      Math.round(image.width * (cropRight - cropLeft)),
      Math.round(image.height * (cropBottom - cropTop)),
    );
    const context = source.getContext("2d");
    if (flip) {
      context.translate(source.width, 0);
      context.scale(-1, 1);
    }
    context.drawImage(image, -cropLeft * image.width, -cropTop * image.height);
    const day = resize(source, width, height);
    const { data } = day.getContext("2d").getImageData(0, 0, width, height);
    const sheet = { canvas: day, pixels: data, width, height };
    if (isPlant) repaint(sheet, landPaints);
    if (white) repaint(sheet, whitePaints);
    if (water) clearWater(sheet, water);
    const night = new OffscreenCanvas(width, height);
    // Straw is as light and as yellow as a window with its light on.
    const isWindowRow = (row) => windowsFrom !== null && row >= windowsFrom * height;
    turnLightOff(
      { canvas: night, pixels: data.slice(), width, height },
      nightLand,
      [],
      (color, row) => (isWindowRow(row) ? getGlow(color) : 0),
    );
    if (windowsFrom !== null && !isPlant) {
      const windows = { left: 0, top: windowsFrom * height, right: width, bottom: height };
      repaint(sheet, windowPaints, [windows]);
    }
    for (const [canvas, color] of [
      [day, haze.day],
      [night, haze.night],
    ]) {
      const context = canvas.getContext("2d");
      context.globalCompositeOperation = "source-atop";
      context.globalAlpha = far;
      context.fillStyle = color;
      context.fillRect(0, 0, width, height);
      context.globalAlpha = 1;
      if (round) roundEnd(context, round, width, height);
      fadeSides(context, fades, width, height);
    }
    return { day, night };
  }

  // Draws a toy on the tile. The part of a stretched one below stretch.from reaches down to its base.
  function drawToy(context, picture, { left, top, base, stretch }) {
    if (!stretch) {
      context.drawImage(picture, left, top);
      return;
    }
    const { width, height } = picture;
    const { from } = stretch;
    if (from > 0) context.drawImage(picture, 0, 0, width, from, left, top, width, from);
    context.drawImage(
      ...[picture, 0, from, width, height - from],
      ...[left, top + from, width, base - top - from],
    );
  }

  // The sun stands on the left (scene/sky/), so a toy throws its shadow on the grass to its right: its own outline,
  // laid down flat from its foot. The tile keeps only what falls on the land.
  function drawCastShadow(context, picture, { left, base }, { lean, flat, blur, color }) {
    const { width, height } = picture;
    const outline = new OffscreenCanvas(width, height);
    const outlineContext = outline.getContext("2d");
    outlineContext.drawImage(picture, 0, 0);
    outlineContext.globalCompositeOperation = "source-in";
    outlineContext.fillStyle = color;
    outlineContext.fillRect(0, 0, width, height);
    context.save();
    context.globalCompositeOperation = "source-atop";
    context.filter = `blur(${blur}px)`;
    // The foot stays, and the top falls to the right and a little toward us.
    context.setTransform(1, 0, -lean, -flat, left + lean * height, base + flat * height - 1);
    context.drawImage(outline, 0, 0);
    context.restore();
  }

  // The land fades out at the horizon before the toys come. Only the water and what is on it reach
  // that low, and they stay whole down to the border: so the river shows whole, and where two tiles
  // overlap at a join, no water shows twice as thick.
  for (const canvas of [tile.day, tile.night]) {
    const context = canvas.getContext("2d");
    const fade = context.createLinearGradient(0, horizon[0], 0, horizon[1]);
    fade.addColorStop(0, "rgb(0 0 0 / 0)");
    fade.addColorStop(1, "rgb(0 0 0)");
    context.globalCompositeOperation = "destination-out";
    context.fillStyle = fade;
    context.fillRect(0, horizon[0], canvas.width, horizon[1] - horizon[0]);
    context.globalCompositeOperation = "source-over";
  }

  const images = {};
  for (const [name, url] of Object.entries(urls)) images[name] = await load(url);
  for (const toy of toys) {
    const pictures = getPictures(images[toy.name], toy);
    for (const mode of ["day", "night"]) {
      const context = tile[mode].getContext("2d");
      if (toy.castsShadow) {
        drawCastShadow(context, pictures[mode], toy, shadow.cast);
      }
      if (toy.kind === "land") {
        context.save();
        context.filter = `blur(${shadow.blur}px)`;
        context.fillStyle = shadow.color;
        context.fillRect(toy.left + 4, toy.base - 5, toy.right - toy.left - 8, 7);
        context.restore();
      }
      drawToy(context, pictures[mode], toy);
    }
  }
}

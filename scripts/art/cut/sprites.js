// Runs in the browser. Keys out the green, finds the rows of sprites as runs of rows with paint
// in them, then the sprites in each row as runs of columns, and returns each sprite as WebP.
export async function cutSprites({
  urls,
  unitsPerPixel,
  pxPerUnit,
  margin,
  alignBase,
  sameHeight,
  despillAll,
  lampBox,
  middles,
  edgeSide,
  edgeBand,
  paints,
  levers,
  leverSize,
  leverColors,
  quality,
  helpers,
}) {
  const { load, resize, toWebp, keyGreen, findBoxes, getEdge, cleanEdges, repaint, repaintLever } =
    new Function(`return (${helpers})()`)();
  const images = await Promise.all(urls.map(load));
  const keyed = images.map((image) => keyGreen(image, despillAll));
  for (const sheet of keyed) {
    if (paints.length > 0 || levers.length > 0) {
      cleanEdges(sheet);
    }
    repaint(sheet, paints);
    levers.forEach((lever) => repaintLever(sheet, lever, leverSize, leverColors));
  }
  const { width, height } = keyed[0];
  // The two sprites swap the pixels in lampBox, then each is mirrored left to right.
  function swapLampsAndMirror(sprites) {
    const { x, y, width: boxWidth, height: boxHeight } = lampBox;
    const contexts = sprites.map((sprite) => sprite.getContext("2d"));
    const lamps = contexts.map((context) => context.getImageData(x, y, boxWidth, boxHeight));
    contexts[0].putImageData(lamps[1], x, y);
    contexts[1].putImageData(lamps[0], x, y);
    sprites.forEach((sprite, index) => {
      const mirrored = new OffscreenCanvas(sprite.width, sprite.height);
      const context = mirrored.getContext("2d");
      context.scale(-1, 1);
      context.drawImage(sprite, -sprite.width, 0);
      sprites[index] = mirrored;
    });
  }
  // A pixel has paint when any sheet has a solid pixel there. Each box gets a margin around it.
  const isSolid = (x, y) => keyed.some((sheet) => sheet.pixels[(y * width + x) * 4 + 3] > 40);
  // paintX0 and paintX1 stay: a lined up box can reach into the next sprite on the sheet.
  const boxes = findBoxes(width, height, isSolid).map(({ x0, x1, y0, y1 }) => ({
    x0: x0 - margin,
    x1: x1 + margin,
    paintX0: x0 - margin,
    paintX1: x1 + margin,
    y0: y0 - margin,
    y1: y1 + margin,
  }));

  if (alignBase) {
    // Line the boxes up on the middle of each sprite's base: its widest row near the bottom.
    for (const box of boxes) {
      let left = width;
      let right = 0;
      for (let y = box.y1 - 60; y < box.y1; y++) {
        for (let x = box.x0; x <= box.x1; x++) {
          if (isSolid(x, y)) {
            left = Math.min(left, x);
            right = Math.max(right, x);
          }
        }
      }
      box.baseMiddle = (left + right) / 2;
    }
    const halfWidth = Math.max(
      ...boxes.map((box) => Math.max(box.baseMiddle - box.x0, box.x1 - box.baseMiddle)),
    );
    const top = Math.min(...boxes.map((box) => box.y0));
    const bottom = Math.max(...boxes.map((box) => box.y1));
    for (const box of boxes) {
      box.x0 = Math.round(box.baseMiddle - halfWidth);
      box.x1 = Math.round(box.baseMiddle + halfWidth);
      box.y0 = top;
      box.y1 = bottom;
    }
  }

  if (sameHeight) {
    const top = Math.min(...boxes.map((box) => box.y0));
    const bottom = Math.max(...boxes.map((box) => box.y1));
    for (const box of boxes) {
      box.y0 = top;
      box.y1 = bottom;
    }
  }

  const scale = unitsPerPixel * pxPerUnit;
  const sheets = [];
  for (const sheet of keyed) {
    const smalls = boxes.map((box) => {
      const boxWidth = box.x1 - box.x0;
      const boxHeight = box.y1 - box.y0;
      const paintWidth = box.paintX1 - box.paintX0;
      const cut = new OffscreenCanvas(boxWidth, boxHeight);
      cut
        .getContext("2d")
        .drawImage(
          sheet.canvas,
          box.paintX0,
          box.y0,
          paintWidth,
          boxHeight,
          box.paintX0 - box.x0,
          0,
          paintWidth,
          boxHeight,
        );
      return resize(cut, Math.round(boxWidth * scale), Math.round(boxHeight * scale));
    });
    if (lampBox) {
      swapLampsAndMirror(smalls);
    }
    const sprites = [];
    for (const [index, small] of smalls.entries()) {
      const size = { width: small.width, height: small.height };
      if (middles) {
        const { x0, x1 } = boxes[index];
        const middle = ((middles[index] ?? (x0 + x1) / 2) - x0) * scale;
        size.middleX = Math.round(middle * 10) / 10;
      }
      if (edgeSide) {
        size.edge = getEdge(small, edgeSide, edgeBand);
      }
      sprites.push({ base64: await toWebp(small, quality), size });
    }
    sheets.push(sprites);
  }
  return sheets;
}

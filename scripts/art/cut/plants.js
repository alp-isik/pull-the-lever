// Runs in the browser. Cuts the plants off a sheet: keys out the green, cuts each cell to its paint, so the
// foot of a plant is the bottom edge, and gives them all the scale of the sheet. The night picture is the
// day one with the light off, like the grass it stands on. Returns WebP for each mode, and the size, for each
// plant. footLeft, footRight: where it touches the ground, for its shadow.
export async function cutPlants({ url, sheet, pxPerUnit, quality, helpers }) {
  const { load, resize, toWebp, keyGreen, turnLightOff } = new Function(`return (${helpers})()`)();
  const { plants, columnEnds, rowEnds, unitsPerPixel, night } = sheet;
  const { canvas, pixels, width, height } = keyGreen(await load(url), false);
  // The box of the paint in a part of a picture. from: how much paint a pixel needs.
  const findPaint = (data, across, from, box) => {
    let [left, top, right, bottom] = [box.right, box.bottom, box.left, box.top];
    for (let y = box.top; y < box.bottom; y++) {
      for (let x = box.left; x < box.right; x++) {
        if (data[(y * across + x) * 4 + 3] > from) {
          [left, top] = [Math.min(left, x), Math.min(top, y)];
          [right, bottom] = [Math.max(right, x + 1), Math.max(bottom, y + 1)];
        }
      }
    }
    return { left, top, right, bottom };
  };
  const results = [];
  for (const [index, name] of plants.entries()) {
    if (name === null) continue;
    const column = index % columnEnds.length;
    const row = Math.floor(index / columnEnds.length);
    const { left, top, right, bottom } = findPaint(pixels, width, 10, {
      left: columnEnds[column - 1] ?? 0,
      top: rowEnds[row - 1] ?? 0,
      right: Math.min(columnEnds[column], width),
      bottom: Math.min(rowEnds[row], height),
    });
    const cut = new OffscreenCanvas(right - left, bottom - top);
    cut.getContext("2d").drawImage(canvas, -left, -top);
    const scale = unitsPerPixel * pxPerUnit;
    const small = resize(cut, Math.round(cut.width * scale), Math.round(cut.height * scale));
    const size = { width: small.width, height: small.height };
    const day = await toWebp(small, quality);
    const { data } = small.getContext("2d").getImageData(0, 0, size.width, size.height);
    // Its lowest rows of paint.
    const foot = findPaint(data, size.width, 100, {
      left: 0,
      top: Math.floor(size.height * 0.85),
      right: size.width,
      bottom: size.height,
    });
    turnLightOff({ canvas: small, pixels: data, ...size }, night);
    results.push({
      name,
      size: { ...size, footLeft: foot.left, footRight: foot.right },
      day,
      night: await toWebp(small, quality),
    });
  }
  return results;
}

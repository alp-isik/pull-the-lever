// Makes the pictures for the group photo of the end screen: each dead doll of a sheet, cut out without
// its blood and turned upright, so it stands with its X eyes.

// Runs in the browser. The painted dead dolls lie with the head on the left, and their blood covers the
// lower side of the body. A doll looks the same on both sides, so the outer part of that side is a mirror
// of the clean upper side.
// url: the sheet. first: where the group starts on it. gap: see DOLL_GROUPS. dolls: for each doll its
// length in scene units, and if it has blood.
// Returns for each doll { base64, width, height }, with the size in scene units.
export async function standUpDolls({
  url,
  first,
  gap,
  dolls,
  paints,
  pxPerUnit,
  quality,
  helpers,
}) {
  const { load, halve, toWebp, keyGreen, findBoxes, repaint } = new Function(
    `return (${helpers})()`,
  )();
  // The free edge around a doll, in sheet pixels.
  const MARGIN = 6;
  // How far from the middle line of the body the mirror starts, as a share of the way to its side, and
  // how soft the change is. The blood never reaches further in.
  const MIRROR_FROM = 0.66;
  const MIRROR_SOFT = 0.1;
  // As in cutDolls: more than the light green of the clothes.
  const CLOTHES_LEAD = 110;

  // The row of the middle line: where the two sides of the doll look the most alike.
  function findMiddle({ data, width, height }) {
    let best = { difference: Infinity, middle: 0 };
    for (let sum = Math.round(height * 0.7); sum < height * 1.1; sum++) {
      let difference = 0;
      let count = 0;
      for (let x = Math.round(width * 0.06); x < width * 0.96; x += 2) {
        for (let distance = 4; distance < height * 0.3; distance += 2) {
          const above = Math.round(sum / 2 - distance);
          const below = sum - above;
          if (above < 0 || below >= height) continue;
          for (let channel = 0; channel < 4; channel++) {
            difference += Math.abs(
              data[(above * width + x) * 4 + channel] - data[(below * width + x) * 4 + channel],
            );
          }
          count++;
        }
      }
      if (difference / count < best.difference) {
        best = { difference: difference / count, middle: sum / 2 };
      }
    }
    return best.middle;
  }

  // Puts the mirror of the upper side in the place of the blood.
  function coverBlood(image) {
    const { data, width, height } = image;
    const middle = findMiddle(image);
    const painted = data.slice();
    for (let x = 0; x < width; x++) {
      let top = 0;
      while (top < middle && painted[(top * width + x) * 4 + 3] < 128) top++;
      const reach = middle - top;
      for (let y = Math.ceil(middle); y < height; y++) {
        const here = (y * width + x) * 4;
        const mirrorRow = Math.round(2 * middle - y);
        if (mirrorRow < 0) {
          data[here + 3] = 0;
          continue;
        }
        const mirror = (mirrorRow * width + x) * 4;
        const isWhole = painted[here + 3] > 200 && reach >= 4;
        const way = isWhole ? ((y - middle) / reach - MIRROR_FROM) / MIRROR_SOFT : 1;
        const share = Math.min(1, Math.max(0, way));
        for (let channel = 0; channel < 3; channel++) {
          data[here + channel] =
            painted[here + channel] * (1 - share) + painted[mirror + channel] * share;
        }
        data[here + 3] = painted[mirror + 3];
      }
    }
  }

  // The first and the last row with paint.
  function findRows({ data, width, height }) {
    const hasPaint = (y) => {
      for (let x = 0; x < width; x++) {
        if (data[(y * width + x) * 4 + 3] > 40) return true;
      }
      return false;
    };
    let top = 0;
    let bottom = height - 1;
    while (!hasPaint(top)) top++;
    while (!hasPaint(bottom)) bottom--;
    return { top, bottom };
  }

  const sheet = keyGreen(await load(url), false, CLOTHES_LEAD);
  repaint(sheet, paints);
  const isSolid = (x, y) => sheet.pixels[(y * sheet.width + x) * 4 + 3] > 40;
  const boxes = findBoxes(sheet.width, sheet.height, isSolid, gap).slice(first);
  const results = [];
  for (const [index, { length, hasBlood }] of dolls.entries()) {
    const { x0, x1, y0, y1 } = boxes[index];
    const lying = sheet.canvas.getContext("2d").getImageData(x0, y0, x1 - x0 + 1, y1 - y0 + 1);
    if (hasBlood) {
      coverBlood(lying);
    }
    const { top, bottom } = findRows(lying);
    const flat = new OffscreenCanvas(lying.width, lying.height);
    flat.getContext("2d").putImageData(lying, 0, 0);

    const upright = new OffscreenCanvas(bottom - top + 1 + 2 * MARGIN, lying.width + 2 * MARGIN);
    const turned = upright.getContext("2d");
    turned.translate(upright.width - MARGIN, MARGIN);
    turned.rotate(Math.PI / 2);
    turned.drawImage(flat, 0, -top);

    const unitsPerPixel = length / lying.width;
    const width = Math.round(upright.width * unitsPerPixel * pxPerUnit);
    const height = Math.round(upright.height * unitsPerPixel * pxPerUnit);
    const result = new OffscreenCanvas(width, height);
    const context = result.getContext("2d");
    context.imageSmoothingQuality = "high";
    context.drawImage(halve(upright, width), 0, 0, width, height);
    results.push({
      base64: await toWebp(result, quality),
      width: width / pxPerUnit,
      height: height / pxPerUnit,
    });
  }
  return results;
}

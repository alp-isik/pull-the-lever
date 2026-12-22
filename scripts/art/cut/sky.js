// Runs in the browser. Cuts the toys of the sky off their green sheet: the sun, the moon, the clouds and the stars.
// The clouds lose the cream of the wood (cloudPaints), and get a night picture: the day one with the light off.
// Returns WebP in base64 and the size of each toy, by its name.
export async function cutSky({ url, toys, pxPerUnit, quality, cloudPaints, nightCloud, helpers }) {
  const { load, resize, toWebp, keyGreen, findBoxes, repaint, turnLightOff } = new Function(
    `return (${helpers})()`,
  )();
  const { canvas, pixels, width, height } = keyGreen(await load(url), true);
  const boxes = findBoxes(width, height, (x, y) => pixels[(y * width + x) * 4 + 3] > 128);
  if (boxes.length !== toys.length) {
    throw new Error(`${boxes.length} toys on a sheet of the sky, expected ${toys.length}.`);
  }
  const pictures = [];
  for (const [index, toy] of toys.entries()) {
    if (toy === null) continue;
    const { x0, x1, y0, y1 } = boxes[index];
    const part = new OffscreenCanvas(x1 - x0 + 1, y1 - y0 + 1);
    part.getContext("2d").drawImage(canvas, -x0, -y0);
    const across = Math.round(toy.width * pxPerUnit);
    const small = resize(part, across, Math.round((across * part.height) / part.width));
    const size = { width: small.width, height: small.height };
    if (!toy.isCloud) {
      pictures.push({ name: toy.name, base64: await toWebp(small, quality), size });
      continue;
    }
    const { data } = small.getContext("2d").getImageData(0, 0, size.width, size.height);
    const sheet = { canvas: small, pixels: data, ...size };
    repaint(sheet, cloudPaints);
    pictures.push({ name: `${toy.name}/day`, base64: await toWebp(small, quality), size });
    turnLightOff(sheet, nightCloud);
    pictures.push({ name: `${toy.name}/night`, base64: await toWebp(small, quality), size });
  }
  return pictures;
}

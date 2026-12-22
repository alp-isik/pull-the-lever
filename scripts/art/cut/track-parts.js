// Runs in the browser. Cuts the track parts off the track sheet, each at its width in the scene
// (or the sheet's own scale), with how far below its top edge its rails' middle line is.
export async function cutTrackParts({
  url,
  parts,
  widths,
  unitsPerPixel,
  pxPerUnit,
  quality,
  helpers,
}) {
  const { load, resize, toWebp, keyGreen } = new Function(`return (${helpers})()`)();
  const sheet = keyGreen(await load(url), true);
  const results = [];
  for (const part of parts) {
    const sheetWidth = part.right - part.left;
    const sheetHeight = part.bottom - part.top;
    const unitsAcross = widths[part.name] ?? sheetWidth * unitsPerPixel;
    const cut = new OffscreenCanvas(Math.ceil(sheetWidth), sheetHeight);
    cut
      .getContext("2d")
      .drawImage(
        sheet.canvas,
        part.left,
        part.top,
        sheetWidth,
        sheetHeight,
        0,
        0,
        sheetWidth,
        sheetHeight,
      );
    for (const { from, to, y } of part.gravelEnds ?? []) {
      cut.getContext("2d").clearRect(from - part.left, y - part.top, to - from, part.bottom - y);
    }
    const small = resize(
      cut,
      Math.round(unitsAcross * pxPerUnit),
      Math.round(sheetHeight * unitsPerPixel * pxPerUnit),
    );
    results.push({
      name: part.name,
      base64: await toWebp(small, quality),
      width: small.width,
      height: small.height,
      railsY: Math.round((part.railsY - part.top) * unitsPerPixel * pxPerUnit * 10) / 10,
    });
  }
  return results;
}

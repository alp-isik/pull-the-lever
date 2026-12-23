// Cuts the two switch blades out of the painted turnout, so the scene can turn them on their heel
// (Tracks.jsx), and paints the turnout again without them: the rails and the ground that the blades
// covered. cut-sprites.js runs paintTurnout in the browser. What lies where: TURNOUT_ART in
// sheet-map/tracks.js.

// Runs in the browser. url: the track sheet. groundUrl: the turnout painted without rails. band: the
// main track from the stock rail down to the straight blade, copied from a place further right on the
// same track, so the sleepers line up. bed: under the straight blade the ground shows. stockHead:
// the top of the rail that the straight blade hid. blades: the outline of each blade. heelX, jointWidth: the
// end of each blade, and how wide its dark joint is.
// All in sheet pixels. Returns the turnout without its blades, and a picture
// of each blade alone, all as big as the sheet.
export async function paintTurnout({
  url,
  groundUrl,
  band,
  bed,
  stockHead,
  blades,
  heelX,
  jointWidth,
  helpers,
}) {
  const { load, toPng } = new Function(`return (${helpers})()`)();
  const [painting, ground] = await Promise.all([url, groundUrl].map(load));
  const { width, height } = painting;

  // Paints a picture into a shape with a soft edge. shift: the picture comes from this far to the
  // right.
  function paintInShape(context, shape, picture, shift = 0) {
    const patch = new OffscreenCanvas(width, height);
    const patchContext = patch.getContext("2d");
    patchContext.filter = "blur(0.7px)";
    patchContext.beginPath();
    shape.forEach(([x, y]) => patchContext.lineTo(x, y));
    patchContext.fill();
    patchContext.filter = "none";
    patchContext.globalCompositeOperation = "source-in";
    patchContext.drawImage(picture, -shift, 0);
    context.drawImage(patch, 0, 0);
  }

  // The head of the rail, one column at a time, at the row of its top there: the row between two
  // known tops is on the straight line between them.
  function paintStockHead(context) {
    const { tops, sourceTop, height: headHeight, shift } = stockHead;
    for (let index = 1; index < tops.length; index++) {
      const [[x0, y0], [x1, y1]] = [tops[index - 1], tops[index]];
      for (let x = x0; x < x1; x++) {
        const top = y0 + ((y1 - y0) * (x - x0)) / (x1 - x0);
        context.drawImage(painting, x + shift, sourceTop, 1, headHeight, x, top, 1, headHeight);
      }
    }
  }

  const fixed = new OffscreenCanvas(width, height);
  const fixedContext = fixed.getContext("2d");
  fixedContext.drawImage(painting, 0, 0);
  paintInShape(fixedContext, bed, ground);
  paintStockHead(fixedContext);
  paintInShape(fixedContext, band.area, painting, band.shift);

  const bladePictures = blades.map((outline) => {
    const canvas = new OffscreenCanvas(width, height);
    const context = canvas.getContext("2d");
    paintInShape(context, outline, painting);
    context.globalCompositeOperation = "source-atop";
    context.fillStyle = "rgb(40 20 10 / 0.55)";
    context.fillRect(heelX - jointWidth, 0, jointWidth, height);
    return canvas;
  });

  const toUrl = async (canvas) => `data:image/png;base64,${await toPng(canvas)}`;
  return {
    fixed: await toUrl(fixed),
    blades: await Promise.all(bladePictures.map(toUrl)),
  };
}

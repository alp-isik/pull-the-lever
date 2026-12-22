// Runs in the browser. Cuts the pictures of each doll of a group. The living ones share one box, with
// the doll's middle line (the middle of its head) in the middle and its soles at the bottom, and all of
// them are equally long from top to soles, so they swap in place.
// urls: the sheet of each state. first: where the group starts on it. count: how many dolls it has.
// deadUnitsPerPixel: the scale of the dead sheet, or null when the dead doll is as long as the living one.
// Returns for each doll its pictures by state, each as { base64, size }. A size has the width, the
// height, and:
// - edge (scared): the outline of its left side (EDGE_BAND).
// - middleX, middleY (dead): the middle of the lying body, without the blood.
export async function cutDolls({
  urls,
  first,
  gap,
  count,
  unitsPerPixel,
  deadUnitsPerPixel,
  pxPerUnit,
  edgeBand,
  paints,
  quality,
  helpers,
}) {
  const { load, halve, toWebp, keyGreen, findBoxes, getEdge, repaint } = new Function(
    `return (${helpers})()`,
  )();
  // The free edge around each sprite, in image pixels, and how much of a doll's length is
  // surely its head.
  const MARGIN = 2;
  const HEAD_SHARE = 0.3;
  // The light spots on the green clothes have a green lead of up to about 100 (keyGreen).
  const CLOTHES_LEAD = 110;

  // Where the head starts and ends across the doll: in columns for a living doll, in rows for a dead
  // one, whose head is on the left.
  function findHead(sheet, box, isDead) {
    const [top, soles] = isDead ? [box.x0, box.x1] : [box.y0, box.y1];
    const headEnd = top + (soles - top) * HEAD_SHARE;
    const isHead = (across) => {
      let count = 0;
      for (let along = top; along < headEnd; along++) {
        const [x, y] = isDead ? [along, across] : [across, along];
        if (sheet.pixels[(y * sheet.width + x) * 4 + 3] > 128) count++;
      }
      // Less than this can also be a hand.
      return count >= (headEnd - top) * 0.25;
    };
    let [first, last] = isDead ? [box.y0, box.y1] : [box.x0, box.x1];
    while (!isHead(first)) first++;
    while (!isHead(last)) last--;
    return { first, last };
  }

  // Draws a doll at this scale, with the top left corner of its box at (left, top).
  function draw(sheet, box, scale, width, height, left, top) {
    // A few pixels more, for the soft edge.
    const edge = 4;
    const cut = new OffscreenCanvas(box.x1 - box.x0 + 2 * edge, box.y1 - box.y0 + 2 * edge);
    cut.getContext("2d").drawImage(sheet.canvas, edge - box.x0, edge - box.y0);
    const result = new OffscreenCanvas(width, height);
    const context = result.getContext("2d");
    context.imageSmoothingQuality = "high";
    context.drawImage(
      halve(cut, cut.width * scale),
      left - edge * scale,
      top - edge * scale,
      cut.width * scale,
      cut.height * scale,
    );
    return result;
  }

  const sheets = {};
  for (const [state, url] of Object.entries(urls)) {
    const sheet = keyGreen(await load(url), false, CLOTHES_LEAD);
    repaint(sheet, paints);
    const isSolid = (x, y) => sheet.pixels[(y * sheet.width + x) * 4 + 3] > 40;
    const start = first[state] ?? 0;
    const boxes = findBoxes(sheet.width, sheet.height, isSolid, gap).slice(start, start + count);
    if (boxes.length !== count) {
      throw new Error(`${state}: found ${boxes.length} dolls, expected ${count}.`);
    }
    sheets[state] = { sheet, boxes };
  }

  // The living doll at index on the sheet of a state. middle: its middle line on the sheet.
  function findLivingDoll(state, index) {
    const { sheet, boxes } = sheets[state];
    const box = boxes[index];
    const head = findHead(sheet, box, false);
    const headWidth = head.last - head.first;
    return {
      sheet,
      box,
      length: box.y1 - box.y0,
      headWidth,
      middle: head.first + headWidth / 2,
    };
  }

  // The living pictures of a doll by state. finalLength: how long the doll is in image pixels.
  function makeLiving(index, finalLength) {
    const placed = Object.keys(sheets)
      .filter((state) => state !== "dead")
      .map((state) => {
        const doll = findLivingDoll(state, index);
        const scale = finalLength / doll.length;
        const reachLeft = (doll.middle - doll.box.x0) * scale;
        const reachRight = (doll.box.x1 - doll.middle) * scale;
        return { ...doll, state, scale, reachLeft, reachRight };
      });
    // The furthest any picture of the doll reaches from its middle line.
    const reaches = placed.flatMap(({ reachLeft, reachRight }) => [reachLeft, reachRight]);
    const halfWidth = Math.ceil(Math.max(...reaches)) + MARGIN;
    const width = 2 * halfWidth;
    const height = Math.ceil(finalLength) + 2 * MARGIN;
    const top = height - MARGIN - finalLength;
    const pictures = placed.map(({ state, sheet, box, scale, reachLeft }) => {
      const canvas = draw(sheet, box, scale, width, height, halfWidth - reachLeft, top);
      const more = state === "scared" ? { edge: getEdge(canvas, "left", edgeBand) } : {};
      return [state, { canvas, size: { width, height, ...more } }];
    });
    return Object.fromEntries(pictures);
  }

  function makeDead(index, scared, livingLength) {
    const { sheet, boxes } = sheets.dead;
    const box = boxes[index];
    const length = box.x1 - box.x0;
    const scale = deadUnitsPerPixel ? deadUnitsPerPixel * pxPerUnit : livingLength / length;
    const finalLength = length * scale;
    const head = findHead(sheet, box, true);
    // The blood hides where the dead head ends, so it is as wide as the living one.
    const headWidth = (scared.headWidth * livingLength) / scared.length / scale;
    const middle = head.first + headWidth / 2;
    const width = Math.ceil(finalLength) + 2 * MARGIN;
    const height = Math.ceil((box.y1 - box.y0) * scale) + 2 * MARGIN;
    return {
      canvas: draw(sheet, box, scale, width, height, MARGIN, MARGIN),
      size: {
        width,
        height,
        middleX: round(MARGIN + finalLength / 2),
        middleY: round(MARGIN + (middle - box.y0) * scale),
      },
    };
  }

  const round = (value) => Math.round(value * 10) / 10;
  const results = [];
  for (let index = 0; index < count; index++) {
    const scared = findLivingDoll("scared", index);
    const finalLength = scared.length * unitsPerPixel * pxPerUnit;
    const doll = {
      ...makeLiving(index, finalLength),
      dead: makeDead(index, scared, finalLength),
    };
    for (const [state, { canvas, size }] of Object.entries(doll)) {
      doll[state] = { base64: await toWebp(canvas, quality), size };
    }
    results.push(doll);
  }
  return results;
}

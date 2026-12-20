// The short piece of track that swings from the main track to the lower one at a pull. Its ground is
// the turnout painted without rails (SWING in sheet-map.js), and its rails are the straight painted
// rails, bent along the tram's way. cut-sprites.js runs paintSwing in the browser.

// The line of the piece for each picture, as points [x, y] on the sheet, all of the same length. The
// last picture lies on the curve of the turnout, and the first one on the main track: the same curve,
// pressed flat. railsY: the main track's line. The rest: see SWING in sheet-map.js.
export function getSwingLines({ from, length, way, curveShare, railsY, pictures }) {
  return Array.from({ length: pictures }, (_, picture) => {
    const share = (curveShare * picture) / (pictures - 1);
    const line = [[from, railsY], ...way.map(([x, y]) => [x, railsY + (y - railsY) * share])];
    return cutLine(line, length);
  });
}

function cutLine(line, length) {
  const cut = [line[0]];
  let left = length;
  for (const [x, y] of line.slice(1)) {
    const [x0, y0] = cut.at(-1);
    const step = Math.hypot(x - x0, y - y0);
    if (step >= left) {
      return [...cut, [x0 + ((x - x0) * left) / step, y0 + ((y - y0) * left) / step]];
    }
    cut.push([x, y]);
    left -= step;
  }
  return cut;
}

// Runs in the browser. Returns the sheet with the bare ground inside the area of the swing, and a
// picture of the rails for each line. All of it as big as the sheet. area, fixed, rail: see SWING.
export async function paintSwing({ url, groundUrl, lines, area, fixed, rail, railsY, helpers }) {
  const { load, toPng } = new Function(`return (${helpers})()`)();
  const [painting, ground] = await Promise.all([url, groundUrl].map(load));
  const { width, height } = painting;

  function getPixels(image) {
    const context = new OffscreenCanvas(width, height).getContext("2d");
    context.drawImage(image, 0, 0);
    return context.getImageData(0, 0, width, height).data;
  }
  const painted = getPixels(painting);

  function paintGround() {
    const patch = new OffscreenCanvas(width, height);
    const patchContext = patch.getContext("2d");
    // A soft edge, so no seam shows.
    patchContext.filter = "blur(1px)";
    patchContext.beginPath();
    area.forEach(([x, y]) => patchContext.lineTo(x, y));
    patchContext.fill();
    patchContext.filter = "none";
    patchContext.globalCompositeOperation = "source-in";
    patchContext.drawImage(ground, 0, 0);
    const canvas = new OffscreenCanvas(width, height);
    const context = canvas.getContext("2d");
    context.drawImage(painting, 0, 0);
    context.drawImage(patch, 0, 0);
    context.drawImage(paintRails(fixed, false), 0, 0);
    return canvas;
  }

  // The colors down the side of a rail, from a place without a sleeper behind it.
  function getSideColor(y) {
    const color = [0, 0, 0];
    for (let x = rail.sideFrom; x < rail.sideTo; x++) {
      for (let channel = 0; channel < 3; channel++) {
        color[channel] += painted[(y * width + x) * 4 + channel] / (rail.sideTo - rail.sideFrom);
      }
    }
    return color;
  }
  const sideColors = new Map();
  for (const { top, bottom } of rail.rows) {
    for (let y = top - 1; y <= bottom + 1; y++) {
      sideColors.set(y, getSideColor(y));
    }
  }

  // The color of the straight rail at a spot along it, in a row of the sheet. The head shines a little
  // more here and there.
  function getRowColor(along, y, top) {
    if (y - top >= rail.headHeight) {
      return sideColors.get(y);
    }
    const i = (y * width + rail.headFrom + (Math.round(along) % rail.headLength)) * 4;
    return painted.subarray(i, i + 3);
  }

  // The color between two rows.
  function getRailColor(along, y, top) {
    const row = Math.floor(y);
    const [upper, lower] = [row, row + 1].map((each) => getRowColor(along, each, top));
    return [0, 1, 2].map(
      (channel) => upper[channel] + (lower[channel] - upper[channel]) * (y - row),
    );
  }

  // Where a spot this far below the line is on the straight painted rails: the rail it is on, and the
  // row. slant: 1 on a straight track, less where the line goes down. The camera looks at the side of a
  // rail from in front, so the side gets narrower there, and the head does not.
  function findRow(below, slant) {
    for (const { top, bottom } of rail.rows) {
      const depth = railsY + below - top;
      const y =
        top +
        (depth < rail.headHeight ? depth : rail.headHeight + (depth - rail.headHeight) / slant);
      if (y > top - 0.5 && y < bottom + 0.5) {
        return { top, bottom, y };
      }
    }
    return null;
  }

  // The nearest spot on a line: how far along it is, and how far below the line (px, py) lies.
  function findSpot(line, px, py) {
    let best = null;
    let along = 0;
    for (let index = 1; index < line.length; index++) {
      const [x0, y0] = line[index - 1];
      const [x1, y1] = line[index];
      const length = Math.hypot(x1 - x0, y1 - y0);
      const [dx, dy] = [(x1 - x0) / length, (y1 - y0) / length];
      const share = (px - x0) * dx + (py - y0) * dy;
      const inside = Math.min(Math.max(share, 0), length);
      const distance = Math.hypot(px - x0 - dx * inside, py - y0 - dy * inside);
      if (best === null || distance < best.distance) {
        const below = (py - y0) * dx - (px - x0) * dy;
        best = { distance, along: along + share, below, slant: dx };
      }
      along += length;
    }
    return { ...best, length: along };
  }

  // hasJoints: the cut ends of the rails are dark, so the joint shows.
  function paintRails(line, hasJoints) {
    const canvas = new OffscreenCanvas(width, height);
    const context = canvas.getContext("2d");
    const data = context.createImageData(width, height);
    const ys = line.map(([, y]) => y);
    for (let y = Math.floor(Math.min(...ys)) - 60; y < Math.max(...ys) + 60; y++) {
      for (let x = Math.floor(line[0][0]) - 40; x < line.at(-1)[0] + 40; x++) {
        const { along, below, slant, length } = findSpot(line, x, y);
        const row = findRow(below, slant);
        if (!row || along < -0.5 || along > length + 0.5) {
          continue;
        }
        const edge = Math.min(row.y - row.top, row.bottom - row.y, along, length - along);
        const color = getRailColor(Math.max(along, 0), row.y, row.top);
        const isJoint = along < rail.jointWidth || along > length - rail.jointWidth;
        const light = hasJoints && isJoint ? 0.45 : 1;
        const i = (y * width + x) * 4;
        for (let channel = 0; channel < 3; channel++) {
          data.data[i + channel] = color[channel] * light;
        }
        data.data[i + 3] = 255 * Math.min(edge + 0.5, 1);
      }
    }
    context.putImageData(data, 0, 0);
    const shaded = new OffscreenCanvas(width, height);
    const shadedContext = shaded.getContext("2d");
    shadedContext.filter = "drop-shadow(0 2px 1.5px rgb(40 20 10 / 0.55))";
    shadedContext.drawImage(canvas, 0, 0);
    return shaded;
  }

  const toUrl = async (canvas) => `data:image/png;base64,${await toPng(canvas)}`;
  return {
    ground: await toUrl(paintGround()),
    rails: await Promise.all(lines.map((line) => toUrl(paintRails(line, true)))),
  };
}

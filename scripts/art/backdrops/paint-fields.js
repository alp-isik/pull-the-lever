// Runs in the browser. Paints what lies flat on the land of the countryside: the fields and the paths of
// trodden sand, on an empty picture of one tile. It returns the picture as a data URL, and place-toys.js puts
// it under the toys. fields, paths: from country-layout.js. haze: the color of what is far away. lines: the
// rows where the front hills (ridge) and the hills behind (skyline) start, for each column. The line of a
// field: the row it lies along. samples: a painted square of each crop from straight above, with its rows from
// top to bottom. sand: a painted picture of sand.
export async function paintFields({
  size,
  lines,
  fields,
  paths,
  samples,
  sand,
  look,
  haze,
  pathWidth,
  flatness,
  seed,
  helpers,
}) {
  const { load, resize, ramp, makeRandom } = new Function(`return (${helpers})()`)();
  const { width, height } = size;
  const random = makeRandom(seed);
  const tile = new OffscreenCanvas(width, height);
  const context = tile.getContext("2d");
  const newLayer = () => new OffscreenCanvas(width, height);
  // A slow random wave from -1 to 1, so an edge is not drawn with a ruler.
  const phases = Array.from({ length: 6 }, () => random() * 7);
  const wobble = (value, index) =>
    0.6 * Math.sin(value * 0.11 + phases[index]) + 0.4 * Math.sin(value * 0.29 + phases[index + 1]);

  // Is a pixel on the hill of a field or a path? A soft edge at the line where the front hills start.
  function getHillShare(x, y, isFront) {
    if (isFront) return ramp(y, [lines.ridge[x], lines.ridge[x] + 1.5]);
    return (
      ramp(y, [lines.skyline[x], lines.skyline[x] + 1.5]) *
      ramp(-y, [-lines.ridge[x], -lines.ridge[x] + 1])
    );
  }

  async function readSample(url, across) {
    const image = await load(url);
    const canvas = new OffscreenCanvas(image.width, image.height);
    canvas.getContext("2d").drawImage(image, 0, 0);
    const small = resize(canvas, across, Math.round((across * image.height) / image.width));
    return small.getContext("2d").getImageData(0, 0, small.width, small.height);
  }

  // Each pixel of the field asks where it lies on the painted square: across the rows and along them.
  async function paintField({ crop, far, near, line, isFront, size: fieldSize, haze: share }) {
    const sample = await readSample(samples[crop], 128);
    const picture = new ImageData(width, height);
    const rowCount = Math.max(5, Math.round((near[1] - near[0]) / (look.rowWidth * fieldSize)));
    const cellHeight = look.rowWidth * fieldSize * flatness;
    const STEPS = 3;
    const left = Math.floor(Math.min(far[0], near[0]));
    const right = Math.ceil(Math.max(far[1], near[1]));
    for (let x = left; x <= right; x++) {
      const top = line[x] + far[2];
      const bottom = line[x] + near[2];
      for (let y = Math.floor(top) - 1; y <= bottom + 1; y++) {
        const sum = [0, 0, 0];
        let count = 0;
        for (let step = 0; step < STEPS * STEPS; step++) {
          const atX = x + ((step % STEPS) + 0.5) / STEPS;
          const atY = y + (Math.floor(step / STEPS) + 0.5) / STEPS;
          const along = (atY - top) / (bottom - top);
          const from = far[0] + (near[0] - far[0]) * along;
          const to = far[1] + (near[1] - far[1]) * along;
          const [aside, below] = [wobble(atY * 2, 0) * look.edge, wobble(atX, 2) * look.edge * 0.4];
          if (atX < from + aside || atX > to + aside) continue;
          if (atY < top + below || atY > bottom + below) continue;
          const across = ((atX - from) / (to - from)) * (rowCount / 8) + 1;
          const down = (atY - top) / (cellHeight * 8);
          const sampleX = Math.floor((across % 1) * sample.width);
          const sampleY = Math.floor((((down % 1) + 1) % 1) * sample.height);
          const i = (sampleY * sample.width + sampleX) * 4;
          for (let channel = 0; channel < 3; channel++) sum[channel] += sample.data[i + channel];
          count++;
        }
        if (count === 0 || x < 0 || x >= width || y < 0 || y >= height) continue;
        const i = (y * width + x) * 4;
        for (let channel = 0; channel < 3; channel++)
          picture.data[i + channel] = sum[channel] / count;
        picture.data[i + 3] = (count / (STEPS * STEPS)) * 255 * getHillShare(x, y, isFront);
      }
    }
    const layer = newLayer();
    const layerContext = layer.getContext("2d");
    layerContext.putImageData(picture, 0, 0);
    layerContext.globalCompositeOperation = "source-atop";
    layerContext.globalAlpha = share;
    layerContext.fillStyle = haze;
    layerContext.fillRect(0, 0, width, height);
    // The crop is a little higher than the grass, so its lower edge is dark.
    context.save();
    context.filter = `brightness(0) blur(${1.2 * fieldSize}px)`;
    context.globalAlpha = look.shade;
    context.drawImage(layer, 1.5 * fieldSize, 2.2 * fieldSize);
    context.restore();
    context.drawImage(layer, 0, 0);
  }

  // A smooth line through the points of a path (Catmull-Rom), as close steps of [x, y, size].
  function followPath(points) {
    const steps = [];
    for (let index = 0; index < points.length - 1; index++) {
      const around = [-1, 0, 1, 2].map(
        (offset) => points[Math.min(points.length - 1, Math.max(0, index + offset))],
      );
      for (let step = 0; step < 60; step++) {
        const t = step / 60;
        steps.push(
          [0, 1, 2].map((axis) => {
            const [a, b, c, d] = around.map((point) => point[axis]);
            return (
              0.5 *
              (2 * b +
                (c - a) * t +
                (2 * a - 5 * b + 4 * c - d) * t * t +
                (3 * b - a - 3 * c + d) * t ** 3)
            );
          }),
        );
      }
    }
    return [...steps, points.at(-1)];
  }

  async function paintPaths() {
    if (paths.length === 0) return;
    const image = await load(sand);
    const inner = newLayer();
    const edge = newLayer();
    for (const { points, isFront } of paths) {
      const steps = followPath(points);
      for (const [layer, more] of [
        [edge, look.pathEdge],
        [inner, 0],
      ]) {
        const own = newLayer();
        const brush = own.getContext("2d");
        for (const [index, [x, y, stepSize]] of steps.entries()) {
          const half = (pathWidth * stepSize * (1 + 0.1 * wobble(index, 4))) / 2 + more;
          brush.beginPath();
          brush.ellipse(x, y, half, half * flatness, 0, 0, 2 * Math.PI);
          brush.fill();
        }
        const data = brush.getImageData(0, 0, width, height);
        for (let i = 0; i < width * height; i++) {
          if (data.data[i * 4 + 3] === 0) continue;
          data.data[i * 4 + 3] *= getHillShare(i % width, Math.floor(i / width), isFront);
        }
        brush.putImageData(data, 0, 0);
        layer.getContext("2d").drawImage(own, 0, 0);
      }
    }
    const tint = (layer, paint) => {
      const layerContext = layer.getContext("2d");
      layerContext.globalCompositeOperation = "source-in";
      layerContext.fillStyle = paint;
      layerContext.fillRect(0, 0, width, height);
    };
    tint(edge, look.pathEdgeColor);
    const pattern = context.createPattern(image, "repeat");
    pattern.setTransform(new DOMMatrix().scale(0.2, 0.1));
    tint(inner, look.pathColor);
    const grain = inner.getContext("2d");
    grain.globalCompositeOperation = "source-atop";
    grain.globalAlpha = look.pathGrain;
    grain.fillStyle = pattern;
    grain.fillRect(0, 0, width, height);
    context.save();
    context.filter = "blur(0.8px)";
    context.drawImage(edge, 0, 0);
    context.filter = "blur(0.4px)";
    context.drawImage(inner, 0, 0);
    context.restore();
  }

  for (const field of fields) await paintField(field);
  await paintPaths();
  const blob = await tile.convertToBlob({ type: "image/png" });
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.readAsDataURL(blob);
  });
}

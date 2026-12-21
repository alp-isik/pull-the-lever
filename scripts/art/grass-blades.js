// Paints short grass blades that stand in front of the bottom edge of what lies on the grass, so the grass
// hides a little of it, like real grass hides feet. Each blade gets a color of the felt grass of the ground
// (makeGround in cut-sprites.js), so the blades look like the same grass. Two kinds of picture:
// - a strip of blades in front of a thing that stands on the grass (GrassFringe.jsx), a few of each size,
//   so two of them do not look copied;
// - a picture to lay over a track part, as big as it is, with blades along the edges of its gravel
//   (Tracks.jsx). Along the edge the grass grows in clumps, with thin spots between them, and some
//   short blades grow into the gravel, so the edge is soft and has no straight top. The straight
//   piece repeats along every track, so its picture is as wide as a tile: its clumps never repeat
//   in sight.
// The night pictures are the day ones with the light off, like the ground. cut-sprites.js runs it.

// Runs in the browser. feltUrl: the felt grass of the ground by day, 1 pixel a unit. strips: { name,
// width, seed } for each strip, width in units. tracks: { name, url, repeats, seed } for each track
// part: its picture, and for the straight piece how many of it lie side by side in its picture,
// which then repeats too. blades: see GRASS_BLADES in
// sheet-map.js. Returns WebP for each mode and the size in pixels, for the strips also baseY: the row of
// the base line, where the bottom edge of the thing goes.
export async function paintGrassBlades({
  feltUrl,
  strips,
  tracks,
  blades,
  nightLand,
  pxPerUnit,
  helpers,
}) {
  const { quality } = blades;
  const { load, resize, toWebp, turnLightOff, ramp } = new Function(`return (${helpers})()`)();
  // The blades are painted this many times bigger, and then made smaller, so their edges are soft.
  const SUPER = 4;
  const scale = pxPerUnit * SUPER;

  // A random number from 0 to 1 that is the same in each run for the same seed (mulberry32).
  function makeRandom(seed) {
    let state = seed >>> 0;
    return () => {
      state = (state + 0x6d2b79f5) >>> 0;
      let mixed = Math.imul(state ^ (state >>> 15), state | 1);
      mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
      return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
    };
  }

  const felt = await load(feltUrl);
  const feltCanvas = new OffscreenCanvas(felt.width, felt.height);
  feltCanvas.getContext("2d").drawImage(felt, 0, 0);
  const feltPixels = feltCanvas.getContext("2d").getImageData(0, 0, felt.width, felt.height).data;
  // The color of one pixel of the felt, at random, so the blades have the same colors as its blades.
  function pickColor(random) {
    const at = Math.floor(random() * felt.width * felt.height) * 4;
    return [feltPixels[at], feltPixels[at + 1], feltPixels[at + 2]];
  }

  // One blade, in units from its root: a thin leaf that bends a little and narrows to its tip. It is
  // darker at the root and lighter at the tip, and its root fades out, so it grows out of the felt.
  function paintBlade(context, { x, y, length, width, lean, color }) {
    const [rootShade, tipShade] = blades.shade;
    const angle = (lean * Math.PI) / 180;
    const [rootX, rootY] = [x * scale, y * scale];
    const tip = [
      rootX + Math.sin(angle) * length * scale,
      rootY - Math.cos(angle) * length * scale,
    ];
    const bend = [rootX + Math.sin(angle) * length * scale * 0.3, rootY - length * scale * 0.55];
    const half = (width * scale) / 2;
    const toCss = (shade, alpha) =>
      `rgb(${color.map((value) => Math.min(255, value * shade)).join(" ")} / ${alpha})`;
    const gradient = context.createLinearGradient(rootX, rootY, ...tip);
    gradient.addColorStop(0, toCss(rootShade, 0));
    gradient.addColorStop(blades.rootFade, toCss(rootShade, 1));
    gradient.addColorStop(1, toCss(tipShade, 1));
    context.fillStyle = gradient;
    context.beginPath();
    context.moveTo(rootX - half, rootY);
    context.quadraticCurveTo(bend[0] - half / 2, bend[1], ...tip);
    context.quadraticCurveTo(bend[0] + half / 2, bend[1], rootX + half, rootY);
    context.closePath();
    context.fill();
  }

  // How thick the grass is along an edge, from 0 (a thin spot) to 1 (a clump): a few soft waves of
  // different lengths on top of each other. Each fits the width a whole number of times, so a picture
  // that repeats has no seam.
  function makeClumps(random, width) {
    const waves = blades.clumps.waves.map(([length, weight]) => ({
      cycles: Math.max(1, Math.round(width / length)),
      phase: random() * 2 * Math.PI,
      weight,
    }));
    const total = waves.reduce((sum, { weight }) => sum + weight, 0);
    return (x) => {
      const sum = waves.reduce(
        (all, { cycles, phase, weight }) =>
          all + weight * Math.sin((2 * Math.PI * cycles * x) / width + phase),
        0,
      );
      return ramp(sum / total, [-0.6, 0.6]);
    };
  }

  // A blade with a random width, lean and color. length: how long it is.
  function makeBlade(random, x, y, length) {
    const [thinnest, widest] = blades.width;
    // The sum of three random numbers: most blades lean a little, few lean far.
    const lean = (random() + random() + random() - 1.5) * blades.lean;
    const width = thinnest + (widest - thinnest) * random();
    return { x, y, length, width, lean, color: pickColor(random) };
  }

  // The blades from back to front, on a canvas of this size in units. repeatWidth: the blades also go
  // this far to the left and the right, for a picture that repeats side by side.
  function paintCanvas(list, width, height, repeatWidth = 0) {
    const canvas = new OffscreenCanvas(Math.round(width * scale), Math.round(height * scale));
    const context = canvas.getContext("2d");
    list.sort((a, b) => a.y - b.y);
    const shifts = repeatWidth ? [-repeatWidth, 0, repeatWidth] : [0];
    for (const blade of list) {
      for (const shift of shifts) paintBlade(context, { ...blade, x: blade.x + shift });
    }
    return canvas;
  }

  // The day and the night picture of a canvas, at its size in pixels.
  // The see-through edges of the blades get only blades.alphaSteps steps, so the file is much
  // smaller. At the blades' size the edges look the same.
  async function save(canvas, size) {
    const small = resize(canvas, size.width, size.height);
    const context = small.getContext("2d");
    const { data } = context.getImageData(0, 0, size.width, size.height);
    const step = 255 / (blades.alphaSteps - 1);
    for (let i = 3; i < data.length; i += 4) data[i] = Math.round(data[i] / step) * step;
    context.putImageData(new ImageData(data, size.width, size.height), 0, 0);
    const day = await toWebp(small, quality);
    turnLightOff(
      { canvas: small, pixels: data, width: size.width, height: size.height },
      nightLand,
    );
    return { day, night: await toWebp(small, quality), size };
  }

  // A strip: the blades stand along the base line, with their roots a little in front of it, so they
  // hide the bottom edge. Near its ends they get fewer and shorter, so the strip has no hard end.
  async function paintStrip({ name, width, seed }) {
    const random = makeRandom(seed);
    const { height, rootBand, margin, density } = blades;
    const baseY = height + 1;
    const [canvasWidth, canvasHeight] = [width + 2 * margin, baseY + rootBand + 1];
    const list = [];
    for (let count = 0; count < width * density; count++) {
      const along = random() * width;
      const end = ramp(Math.min(along, width - along), [0, width * blades.endShare]);
      if (random() > 0.35 + 0.65 * end) continue;
      const y = baseY + 1 + random() * (rootBand - 1);
      const above = height * (0.35 + 0.65 * random()) * (0.4 + 0.6 * end);
      list.push(makeBlade(random, margin + along, y, above + y - baseY));
    }
    const canvas = paintCanvas(list, canvasWidth, canvasHeight);
    const size = {
      width: Math.round(canvasWidth * pxPerUnit),
      height: Math.round(canvasHeight * pxPerUnit),
    };
    const pictures = await save(canvas, size);
    return { name, ...pictures, size: { ...size, baseY: Math.round(baseY * pxPerUnit * 10) / 10 } };
  }

  // Blades along the edges of the gravel of a track part. At the near edge, the blades grow in the grass
  // in front of it and hide its bottom. At the far edge, a few short ones grow in the gravel itself, never
  // on a sleeper or a rail. At a side, short ones grow next to it. At the near edge and the sides, some
  // short ones also creep into the gravel. All of them grow in clumps.
  async function paintTrackEdges({ name, url, repeats = 1, seed }) {
    const random = makeRandom(seed);
    const track = await load(url);
    const isRepeated = repeats > 1;
    const [width, height] = [track.width * repeats, track.height];
    const canvas = new OffscreenCanvas(width, height);
    for (let piece = 0; piece < repeats; piece++) {
      canvas.getContext("2d").drawImage(track, piece * track.width, 0);
    }
    const pixels = canvas.getContext("2d").getImageData(0, 0, width, height).data;
    // Past the left and right edges the track goes on: a repeated piece goes on with its other end.
    const toColumn = (x) =>
      isRepeated ? (x + width) % width : Math.min(width - 1, Math.max(0, x));
    const at = (x, y) => (y * width + toColumn(x)) * 4;
    const isTrack = (x, y) => y >= 0 && y < height && pixels[at(x, y) + 3] > 128;
    // Gravel is gray-brown: much less colorful than the wood of a sleeper.
    const isGravel = (x, y) => {
      const color = [0, 1, 2].map((channel) => pixels[at(x, y) + channel]);
      return isTrack(x, y) && Math.max(...color) - Math.min(...color) < Math.max(...color) * 0.3;
    };
    const { height: longest, density, clumps } = blades;
    const toUnits = (px) => px / pxPerUnit;
    const clumpAt = makeClumps(random, width);
    const list = [];
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        if (!isTrack(x, y)) continue;
        // The way to the grass: the sum of the neighbors without track.
        let [towardX, towardY] = [0, 0];
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            if (!isTrack(x + dx, y + dy)) [towardX, towardY] = [towardX + dx, towardY + dy];
          }
        }
        const reach = Math.hypot(towardX, towardY);
        if (reach === 0) continue;
        const [wayX, wayY] = [towardX / reach, towardY / reach];
        const side = wayY > 0.5 ? "near" : wayY < -0.5 ? "far" : "side";
        const clump = clumpAt(x);
        const kinds = side === "far" ? [side] : [side, "creep"];
        for (const kind of kinds) {
          // How many blades for each pixel of the edge, and how far from it their roots are, in units:
          // out into the grass, or in toward the track.
          const { share, out, lengths } = blades.trackEdges[kind];
          const thickness = clumps.thin + (clumps.thick - clumps.thin) * clump ** 1.5;
          const rate = (density * share * thickness) / pxPerUnit;
          const count = Math.floor(rate) + (random() < rate % 1 ? 1 : 0);
          for (let blade = 0; blade < count; blade++) {
            const away = out[0] + (out[1] - out[0]) * random();
            const rootX = toUnits(x + random()) + wayX * away;
            const rootY = toUnits(y + random()) + wayY * away;
            const [px, py] = [Math.floor(rootX * pxPerUnit), Math.floor(rootY * pxPerUnit)];
            if ((kind === "far" || kind === "creep") && !isGravel(px, py)) continue;
            const length = longest * (lengths[0] + (lengths[1] - lengths[0]) * random());
            const height = clumps.shortest + (1 - clumps.shortest) * clump;
            list.push(makeBlade(random, rootX, rootY, length * height));
          }
        }
      }
    }
    const picture = paintCanvas(
      list,
      toUnits(width),
      toUnits(height),
      isRepeated ? toUnits(width) : 0,
    );
    return { name, ...(await save(picture, { width, height })) };
  }

  const results = { strips: [], tracks: [] };
  for (const strip of strips) results.strips.push(await paintStrip(strip));
  for (const track of tracks) results.tracks.push(await paintTrackEdges(track));
  return results;
}

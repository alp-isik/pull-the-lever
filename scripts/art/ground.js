// Makes the grass of the ground, a summer meadow, as three pictures that lie on top of each other
// (scene.css: .scene-ground). Each one only makes the one below it darker, and repeats without a seam:
// - blades: the grass itself, small, because it repeats often: painted lawn with some finer painted blades in
//   it, and single slim blades that stand out;
// - waves: broad waves of sun and shade across a tile. Their edges are ragged, because a light blade stands
//   in the sun of its root;
// - light: a soft light over the whole stage, so no two tiles look the same.
// Also the same grass seen from far away for the land behind the tracks, and the soft shade that the gravel
// of the tracks lies in. GROUND in sheet-map.js has the numbers. cut-sprites.js runs it.
//
// By day and by night it is the same grass, blade by blade: the night has the light off (NIGHT_LAND in
// palette.js), but the tips of the blades stay lighter than the ground, or nobody sees blades in the dark.

// Runs in the browser. urls: the painted sheets { lawn, fine, waves }. ground: see GROUND. sizes: GROUND_SIZES
// in geometry.js. color: the average color of the grass by day. Returns WebP by mode for blades and waves, and
// one for light. And as PNG:
// - far: the grass at the scale of the far land, by mode;
// - middle: the blades by day in the middle light, for the colors of single blades (grass-blades.js).
export async function paintGround({ urls, ground, sizes, color, nightLand, helpers }) {
  const { load, resize, toWebp, toPng, turnLightOff, ramp, makeRandom, paintBlade } = new Function(
    `return (${helpers})()`,
  )();
  const { blades, waves, light, farScale } = ground;
  const [bladesSize, wavesSize, lightSize] = [sizes.blades, sizes.waves, sizes.light].map(
    ({ width, height }) => [width, height],
  );
  const MODES = ["day", "night"];

  const getLight = (pixels, at) =>
    pixels[at * 4] * 0.3 + pixels[at * 4 + 1] * 0.59 + pixels[at * 4 + 2] * 0.11;
  const read = (canvas) => canvas.getContext("2d").getImageData(0, 0, canvas.width, canvas.height);
  const wrap = (value, size) => ((value % size) + size) % size;

  // A canvas with the colors that getColor(at) gives, for each pixel.
  function draw(width, height, getColor) {
    const data = new ImageData(width, height);
    for (let at = 0; at < width * height; at++) {
      data.data.set(getColor(at), at * 4);
      data.data[at * 4 + 3] = 255;
    }
    const canvas = new OffscreenCanvas(width, height);
    canvas.getContext("2d").putImageData(data, 0, 0);
    return canvas;
  }

  // Changes the size of a picture that repeats: as 3 by 3 pieces, of which the middle one stays, so its
  // edges still meet.
  function resizePiece(piece, width, height) {
    const { width: from, height: down } = piece;
    const tiled = new OffscreenCanvas(from * 3, down * 3);
    const small = new OffscreenCanvas(width, height);
    for (let index = 0; index < 9; index++) {
      tiled.getContext("2d").drawImage(piece, (index % 3) * from, Math.floor(index / 3) * down);
    }
    small.getContext("2d").drawImage(resize(tiled, width * 3, height * 3), -width, -height);
    return small;
  }

  // A soft blur of single values that wraps around the edges, first across, then down.
  function blur(values, width, height, across, down = across) {
    const blurLine = (source, count, length, step, lineStep, sigma) => {
      const reach = Math.ceil(sigma * 3);
      const weights = Array.from({ length: 2 * reach + 1 }, (_, i) =>
        Math.exp(-((i - reach) ** 2) / (2 * sigma ** 2)),
      );
      const total = weights.reduce((sum, weight) => sum + weight, 0);
      const result = new Float32Array(source.length);
      for (let line = 0; line < count; line++) {
        for (let i = 0; i < length; i++) {
          let sum = 0;
          for (let j = 0; j < weights.length; j++) {
            sum += weights[j] * source[line * lineStep + wrap(i + j - reach, length) * step];
          }
          result[line * lineStep + i * step] = sum / total;
        }
      }
      return result;
    };
    return blurLine(
      blurLine(values, height, width, 1, width, across),
      width,
      height,
      width,
      1,
      down,
    );
  }

  // A piece of a painted sheet that repeats, from its top left corner, at this size. Its first columns and rows
  // blend into the ones past its end. Where two parts mix, the blades would get paler, so they get their contrast back.
  async function cutPiece(url, { width, height, blend }, size) {
    const sheet = new OffscreenCanvas(width + blend, height + blend);
    sheet.getContext("2d").drawImage(await load(url), 0, 0);
    const { data } = read(sheet);
    const mean = [0, 1, 2].map(
      (channel) =>
        data.reduce((sum, value, i) => (i % 4 === channel ? sum + value : sum), 0) /
        (sheet.width * sheet.height),
    );
    const smooth = (share) => share * share * (3 - 2 * share);
    const mix = (first, second, share, channel) => {
      const middle = first * share + second * (1 - share) - mean[channel];
      return mean[channel] + middle / Math.hypot(share, 1 - share) ** 0.6;
    };
    const at = (x, y, channel) => data[(y * sheet.width + x) * 4 + channel];
    const readRow = (x, y, channel) =>
      x < blend
        ? mix(at(x, y, channel), at(x + width, y, channel), smooth(x / blend), channel)
        : at(x, y, channel);
    const piece = draw(width, height, (i) => {
      const [x, y] = [i % width, Math.floor(i / width)];
      return [0, 1, 2].map((channel) =>
        y < blend
          ? mix(readRow(x, y, channel), readRow(x, y + height, channel), smooth(y / blend), channel)
          : readRow(x, y, channel),
      );
    });
    return resizePiece(piece, ...size);
  }

  // The blades of a painted sheet: how much lighter each pixel is than the soft light around it, so its own
  // lighter and darker areas go, and how much its color differs from the average.
  async function readBlades({ sheet, share, scale, blend, flatten }) {
    const [width, height] = bladesSize;
    const piece = await cutPiece(
      urls[sheet],
      { width: Math.round(width * scale), height: Math.round(height * scale), blend },
      bladesSize,
    );
    const { data } = read(piece);
    const lights = Float32Array.from({ length: width * height }, (_, at) => getLight(data, at));
    const around = blur(lights, width, height, flatten);
    const tints = [0, 1, 2].map((channel) => {
      const values = lights.map((value, at) => data[at * 4 + channel] / value);
      const mean = values.reduce((sum, value) => sum + value, 0) / values.length;
      return values.map((value) => value / mean);
    });
    return { share, stands: lights.map((value, at) => value / around[at] - 1), tints };
  }

  // Single slim blades on the blades, in all directions around upright. They go over the edges, as the
  // picture repeats.
  function strewBlades(canvas) {
    const [width, height] = bladesSize;
    const SUPER = 4;
    const layer = new OffscreenCanvas(width * SUPER, height * SUPER);
    const context = layer.getContext("2d");
    const random = makeRandom(blades.seed);
    const between = ([from, to], share) => from + (to - from) * share;
    for (const { count, length, width: widths, lean, alpha, colors } of blades.single) {
      context.globalAlpha = alpha;
      for (let index = 0; index < count; index++) {
        const [x, y] = [random() * width, random() * height];
        const blade = {
          length: between(length, random() ** 1.5),
          width: between(widths, random()),
          lean: (random() + random() + random() - 1.5) * lean,
          color: colors[Math.floor(random() * colors.length)],
        };
        for (const left of [x - width, x, x + width]) {
          for (const root of [y, y + height]) {
            paintBlade(context, { ...blade, x: left, y: root }, SUPER, blades);
          }
        }
      }
    }
    canvas.getContext("2d").drawImage(resize(layer, width, height), 0, 0);
  }

  // The painted blades around the color of the grass, by day. The dark gaps between them are a cooler, deeper
  // green, and the light tips a warmer one.
  async function paintBlades() {
    const [width, height] = bladesSize;
    const layers = await Promise.all(blades.layers.map(readBlades));
    const canvas = draw(width, height, (at) => {
      const stand = layers.reduce((sum, { share, stands }) => sum + share * stands[at], 0);
      const warm = Math.min(0.8, Math.max(-0.6, stand));
      return color.map((value, channel) => {
        const tint = layers.reduce(
          (sum, { share, tints }) => sum + share * blades.ownColor * (tints[channel][at] - 1),
          1,
        );
        return value * (1 + stand) * tint * (1 + warm * blades.warm[channel]);
      });
    });
    strewBlades(canvas);
    return canvas;
  }

  // The same picture with the light off. Before that, the blades stand out more: tips says how much more a
  // light tip does, and gaps a dark gap.
  function turnBladesOff(day) {
    const { width, height } = day;
    const { data: pixels } = read(day);
    const middle = getLight(color.concat(255), 0);
    const night = draw(width, height, (at) => {
      const share = getLight(pixels, at) / middle;
      const { tips, gaps } = blades.night;
      const stands = 1 + (share - 1) * (share > 1 ? tips : gaps);
      return [0, 1, 2].map((channel) => (pixels[at * 4 + channel] * stands) / share);
    });
    turnLightOff({ canvas: night, pixels: read(night).data, width, height }, nightLand);
    return night;
  }

  // How much sun each spot of a tile gets, from 0 (shade) to 1: the painted waves without their blades. A light
  // blade gets the sun of its root, which lies lower in the picture, so the waves have ragged edges.
  async function readSun(bladesByDay) {
    const [width, height] = wavesSize;
    const piece = await cutPiece(urls.waves, waves.piece, wavesSize);
    const { data } = read(piece);
    const lights = Float32Array.from({ length: width * height }, (_, at) => getLight(data, at));
    const soft = blur(lights, width, height, waves.soft[0], waves.soft[1]);
    const sorted = soft.slice().sort();
    const [darkest, lightest] = [0.03, 0.97].map(
      (share) => sorted[Math.floor(share * sorted.length)],
    );
    const sun = soft.map((value) => ramp(value, [darkest, lightest]));

    const grass = read(bladesByDay);
    const bladeLights = Float32Array.from({ length: grass.width * grass.height }, (_, at) =>
      getLight(grass.data, at),
    );
    const mean = bladeLights.reduce((sum, value) => sum + value, 0) / bladeLights.length;
    const tall = blur(bladeLights, grass.width, grass.height, 0.8, 2.2);
    const { from, gain, most } = waves.rags;
    return sun.map((_, at) => {
      const [x, y] = [at % width, Math.floor(at / width)];
      const blade = tall[(y % grass.height) * grass.width + (x % grass.width)] / mean;
      const down = Math.floor(Math.min(most, Math.max(0, (blade - from) * gain)));
      return sun[wrap(y + down, height) * width + x];
    });
  }

  // The soft light over the whole stage, from 0 to 1: wide, flat areas of different sizes.
  function makeLight() {
    const [width, height] = lightSize.map((size) => Math.round(size * light.pxPerUnit));
    const random = makeRandom(light.seed);
    const total = new Float32Array(width * height);
    for (const { across, down, weight } of light.areas) {
      const noise = total.map(() => random() + random() + random() - 1.5);
      const areas = blur(noise, width, height, across * light.pxPerUnit, down * light.pxPerUnit);
      const spread = Math.sqrt(areas.reduce((sum, value) => sum + value ** 2, 0) / areas.length);
      areas.forEach((value, at) => (total[at] += (weight * value) / spread));
    }
    const spread = Math.sqrt(total.reduce((sum, value) => sum + value ** 2, 0) / total.length);
    return {
      width,
      height,
      shares: total.map((value) => 1 / (1 + Math.exp((-1.6 * value) / spread))),
    };
  }

  const mixColor = (from, to, share) => from.map((value, i) => value + (to[i] - value) * share);
  const getMean = (shares) => shares.reduce((sum, value) => sum + value, 0) / shares.length;

  const day = await paintBlades();
  const sun = await readSun(day);
  const soft = makeLight();
  const softMean = mixColor(light.shade, [1, 1, 1], getMean(soft.shares));
  const [width, height] = wavesSize;
  const pictures = {
    day,
    night: turnBladesOff(day),
  };
  const results = { blades: {}, waves: {}, far: {} };
  for (const mode of MODES) {
    // The shade and the sun as shares of the brightest, because a picture on top can only make darker. So the
    // blades get lighter by as much as the waves and the soft light take on the average.
    const { shade, sun: bright } = waves[mode];
    const shares = shade.map((value, channel) => value / bright[channel]);
    const takes = mixColor(shares, [1, 1, 1], getMean(sun)).map(
      (value, channel) => value * softMean[channel],
    );
    const { data } = read(pictures[mode]);
    const lit = draw(...bladesSize, (at) => takes.map((take, i) => data[at * 4 + i] / take));
    const wave = draw(width, height, (at) =>
      mixColor(shares, [1, 1, 1], sun[at]).map((share) => share * 255),
    );
    const smallWave = resizePiece(wave, ...wavesSize.map((size) => size * waves.pxPerUnit));
    results.blades[mode] = await toWebp(lit, blades.quality);
    results.waves[mode] = await toWebp(smallWave, waves.quality);

    const far = resizePiece(wave, ...wavesSize.map((size) => size * farScale));
    const farBlades = resizePiece(lit, ...bladesSize.map((size) => size * farScale));
    const context = far.getContext("2d");
    context.globalCompositeOperation = "multiply";
    context.fillStyle = context.createPattern(farBlades, "repeat");
    context.fillRect(0, 0, far.width, far.height);
    results.far[mode] = await toPng(far);
  }
  results.light = await toWebp(
    draw(soft.width, soft.height, (at) =>
      mixColor(light.shade, [1, 1, 1], soft.shares[at]).map((share) => share * 255),
    ),
    light.quality,
  );
  // The dark gaps between the blades are no color of a blade: they get the darkest color of one.
  const { data } = read(day);
  const middle = getLight(color.concat(255), 0);
  results.middle = await toPng(
    draw(...bladesSize, (at) => {
      const lift = Math.max(1, (blades.darkestBlade * middle) / getLight(data, at));
      return [0, 1, 2].map((channel) => data[at * 4 + channel] * lift);
    }),
  );
  return results;
}

// Runs in the browser. The soft shade on the grass around each part of the tracks, so the gravel lies in the
// grass and not on it. It is only soft, so its picture is small. parts: { name, url, isRepeated, hasEnd }: the
// straight piece repeats, and the buffer stop has an end, with shade past it. shade: see TRACK_SHADE in
// sheet-map.js. Returns WebP by name.
export async function paintTrackShades({ parts, shade, room, pxPerUnit, helpers }) {
  const { load, resize, toWebp } = new Function(`return (${helpers})()`)();
  const { reach, strength, color, fade, pxPerUnit: smallPxPerUnit } = shade;
  const roomPx = Math.round(room * pxPerUnit);
  const shades = {};
  for (const { name, url, isRepeated, hasEnd } of parts) {
    const track = await load(url);
    const width = track.width + (hasEnd ? roomPx : 0);
    const height = track.height + 2 * roomPx;
    // The track goes on past the picture on both sides, or the blur gets lighter there.
    const long = new OffscreenCanvas(width + 2 * roomPx, height);
    const context = long.getContext("2d");
    const middle = [0, 0, track.width, track.height];
    const drawPart = (from, x, partWidth) =>
      context.drawImage(track, ...from, x, roomPx, partWidth, track.height);
    drawPart(middle, roomPx, track.width);
    if (isRepeated) {
      drawPart(middle, roomPx - track.width, track.width);
      drawPart(middle, roomPx + track.width, track.width);
    } else {
      drawPart([0, 0, 1, track.height], 0, roomPx);
      if (!hasEnd) {
        drawPart([track.width - 1, 0, 1, track.height], roomPx + track.width, roomPx);
      }
    }
    const blurred = new OffscreenCanvas(width, height);
    const blurredContext = blurred.getContext("2d");
    blurredContext.filter = `blur(${reach * pxPerUnit}px)`;
    blurredContext.drawImage(long, -roomPx, 0);
    const picture = blurredContext.getImageData(0, 0, width, height);
    const fadePx = fade * pxPerUnit;
    picture.data.forEach((value, i, data) => {
      if (i % 4 < 3) {
        data[i] = color[i % 4];
        return;
      }
      const [x, y] = [((i - 3) / 4) % width, Math.floor((i - 3) / 4 / width)];
      const edges = [y, height - 1 - y, hasEnd ? width - 1 - x : fadePx];
      const share = Math.min(1, ...edges.map((edge) => edge / fadePx));
      data[i] = 255 * strength * share * (1 - Math.exp((-2.2 * value) / 255));
    });
    blurredContext.putImageData(picture, 0, 0);
    const size = [width, height].map((px) => Math.round((px / pxPerUnit) * smallPxPerUnit));
    shades[name] = await toWebp(resize(blurred, ...size), shade.quality);
  }
  return shades;
}

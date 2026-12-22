// The paint helpers of the scripts that cut the painted sheets: they give the parts of a sheet the
// colors of palette.js. The browser runs them (sheet-tools.js).

export function paintHelpers() {
  const limit = (value) => Math.min(1, Math.max(0, value));
  // 0 up to start, 1 from end on, and in a line between them.
  const ramp = (value, [start, end]) => limit((value - start) / (end - start));

  // sRGB (0 to 255) to OKLCH, a color system where the same lightness looks equally light in every
  // hue, and back. The numbers are from its author, Björn Ottosson.
  function toOklch([red, green, blue]) {
    const [r, g, b] = [red, green, blue].map((value) => {
      const share = value / 255;
      return share <= 0.04045 ? share / 12.92 : ((share + 0.055) / 1.055) ** 2.4;
    });
    const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
    const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
    const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    const greenRed = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
    const blueYellow = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
    return {
      light: 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
      chroma: Math.hypot(greenRed, blueYellow),
      hue: (Math.atan2(blueYellow, greenRed) * 180) / Math.PI,
    };
  }

  function fromOklch({ light, chroma, hue }) {
    const angle = (hue * Math.PI) / 180;
    const greenRed = chroma * Math.cos(angle);
    const blueYellow = chroma * Math.sin(angle);
    const l = (light + 0.3963377774 * greenRed + 0.2158037573 * blueYellow) ** 3;
    const m = (light - 0.1055613458 * greenRed - 0.0638541728 * blueYellow) ** 3;
    const s = (light - 0.0894841775 * greenRed - 1.291485548 * blueYellow) ** 3;
    return [
      4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
      -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
      -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
    ].map((value) => {
      const share = limit(value);
      return 255 * (share <= 0.0031308 ? share * 12.92 : 1.055 * share ** (1 / 2.4) - 0.055);
    });
  }

  // "#rrggbb" as [red, green, blue], each from 0 to 255.
  const readHex = (hex) => [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16));

  // The difference between two hues, from -180 to 180 degrees.
  const getTurn = (hue, from) => ((((hue - from + 180) % 360) + 360) % 360) - 180;

  function getHueShare(hue, hues) {
    const middle = (hues[1] + hues[2]) / 2;
    const [start, first, last, end] = hues.map((edge) => edge - middle);
    const turn = getTurn(hue, middle);
    return ramp(turn, [start, first]) * ramp(-turn, [-end, -last]);
  }

  // How much of a paint a color takes, from 0 to 1.
  function getPaintShare({ light, chroma, hue }, paint) {
    const { colorful = [0, 0.001], pale, light: lights, glossy } = paint;
    const isGlossy = glossy !== undefined && light > glossy.from;
    const hues = isGlossy ? glossy.hues : paint.hues;
    const hueShare = hues ? getHueShare(hue, hues) : 1;
    const colorShare = ramp(chroma / light, isGlossy ? glossy.colorful : colorful);
    const paleShare = pale ? 1 - ramp(chroma / light, pale) : 1;
    return hueShare * colorShare * paleShare * (lights ? ramp(light, lights) : 1);
  }

  // The color after a full coat of paint: as much lighter, darker and more colorful than "to" as it
  // was next to "from".
  function getPainted({ light, chroma, hue }, { from, to, keepHue = 0 }) {
    const [source, target] = [getHexColor(from), getHexColor(to)];
    return fromOklch({
      light: Math.min(1, (target.light * light) / source.light),
      chroma: source.chroma === 0 ? target.chroma : (target.chroma * chroma) / source.chroma,
      hue: target.hue + keepHue * getTurn(hue, source.hue),
    });
  }

  const hexColors = new Map();
  function getHexColor(hex) {
    if (!hexColors.has(hex)) hexColors.set(hex, toOklch(readHex(hex)));
    return hexColors.get(hex);
  }

  // The edge of a sprite is a mix with the green of the sheet. A new color would show that mix as a
  // thin line around it, so each edge pixel first takes the color of the nearest pixel inside. Its
  // transparency stays. skip: boxes that stay as they are.
  function cleanEdges({ pixels, width, height }, skip = []) {
    const EDGE = 3;
    const REACH = 6;
    const isInside = new Uint8Array(width * height).fill(1);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        if (pixels[(y * width + x) * 4 + 3] === 255) continue;
        for (let yy = Math.max(0, y - EDGE); yy <= Math.min(height - 1, y + EDGE); yy++) {
          isInside.fill(
            0,
            yy * width + Math.max(0, x - EDGE),
            yy * width + Math.min(width, x + EDGE + 1),
          );
        }
      }
    }
    const steps = [];
    for (let dy = -REACH; dy <= REACH; dy++) {
      for (let dx = -REACH; dx <= REACH; dx++) steps.push([dx, dy]);
    }
    steps.sort((a, b) => Math.hypot(...a) - Math.hypot(...b));
    const source = pixels.slice();
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const i = y * width + x;
        if (isInside[i] || pixels[i * 4 + 3] === 0 || isInBoxes(skip, x, y)) continue;
        const step = steps.find(([dx, dy]) => {
          const [xx, yy] = [x + dx, y + dy];
          return xx >= 0 && yy >= 0 && xx < width && yy < height && isInside[yy * width + xx];
        });
        if (!step) continue;
        const from = ((y + step[1]) * width + x + step[0]) * 4;
        pixels.set(source.subarray(from, from + 3), i * 4);
      }
    }
  }

  // Changes the color of each pixel of a sheet in place. getCoats(color, x, y): the coats of paint it
  // gets, each as { paint, share }.
  function paintPixels(sheet, getCoats) {
    const { canvas, pixels, width } = sheet;
    for (let i = 0; i < pixels.length; i += 4) {
      if (pixels[i + 3] === 0) continue;
      const rgb = [pixels[i], pixels[i + 1], pixels[i + 2]];
      const color = toOklch(rgb);
      const at = i / 4;
      const coats = getCoats(color, at % width, Math.floor(at / width));
      for (const { paint, share } of coats) {
        if (share === 0) continue;
        const painted = getPainted(color, paint);
        for (let channel = 0; channel < 3; channel++) {
          rgb[channel] += (painted[channel] - rgb[channel]) * share;
        }
      }
      pixels.set(rgb, i);
    }
    const context = canvas.getContext("2d");
    const data = context.getImageData(0, 0, width, canvas.height);
    data.data.set(pixels);
    context.putImageData(data, 0, 0);
  }

  function isInBoxes(boxes, x, y) {
    return boxes.some(
      ({ left, top, right, bottom }) => x >= left && x < right && y >= top && y < bottom,
    );
  }

  // Paints every part of a sheet that has the color of one of the paints. boxes: only inside these
  // boxes, each as { left, top, right, bottom }, or null for the whole sheet. skip: not inside these.
  function repaint(sheet, paints, boxes = null, skip = []) {
    const isInside = (x, y) => (boxes === null || isInBoxes(boxes, x, y)) && !isInBoxes(skip, x, y);
    paintPixels(sheet, (color, x, y) =>
      isInside(x, y) ? paints.map((paint) => ({ paint, share: getPaintShare(color, paint) })) : [],
    );
  }

  // Turns the light off in a sheet (NIGHT_LAND in palette.js): light says how light it stays, from 0
  // to 1, and every color but green keeps its hue. windows: boxes around the windows of the
  // houses, where the light stays on. getGlow(color, y): how much light a color keeps outside these
  // boxes, from 0 to 1.
  function turnLightOff(sheet, { light, colorful, greenTurn }, windows = [], getGlow = () => 0) {
    const { canvas, pixels, width, height } = sheet;
    for (let i = 0; i < pixels.length; i += 4) {
      if (pixels[i + 3] === 0) continue;
      const color = toOklch([pixels[i], pixels[i + 1], pixels[i + 2]]);
      const at = i / 4;
      const isWindow = isInBoxes(windows, at % width, Math.floor(at / width));
      const lit = isWindow
        ? ramp(color.light, [0.82, 0.92])
        : getGlow(color, Math.floor(at / width));
      const stays = light + (1 - light) * lit;
      const chroma = color.chroma * stays * (colorful + (1 - colorful) * lit);
      const greenShare = ramp(color.hue, [95, 110]) * ramp(-color.hue, [-165, -150]);
      const hue = color.hue + greenTurn * greenShare;
      pixels.set(fromOklch({ light: color.light * stays, chroma, hue }), i);
    }
    canvas.getContext("2d").putImageData(new ImageData(pixels, width, height), 0, 0);
  }

  // The lever is thin and has several colors, and the hand of the player lies over it. So its place on
  // the sheet says what is arm, grip and frame. place: the sheet points { pivot, grip, top }: where the
  // arm turns, where the grip starts, and the end of the grip. size: how wide the arm is, how far the
  // brass bolt reaches from the pivot (hub), and the box of the frame around the pivot.
  function repaintLever(sheet, { pivot, grip, top }, { armWidth, hub, frame }, colors) {
    const length = Math.hypot(top[0] - pivot[0], top[1] - pivot[1]);
    const way = [(top[0] - pivot[0]) / length, (top[1] - pivot[1]) / length];
    const gripStart = Math.hypot(grip[0] - pivot[0], grip[1] - pivot[1]);
    paintPixels(sheet, (color, x, y) => {
      const [dx, dy] = [x - pivot[0], y - pivot[1]];
      const along = dx * way[0] + dy * way[1];
      const aside = Math.abs(dy * way[0] - dx * way[1]);
      const redShare = getPaintShare(color, colors.red);
      if (along > gripStart && along < length + armWidth && aside < armWidth * 1.6) {
        return [{ paint: colors.grip, share: redShare }];
      }
      const isInFrame = dx > frame.left && dx < frame.right && dy > frame.top && dy < frame.bottom;
      const isGreenLamp = Math.abs(getTurn(color.hue, 160)) < 40 && color.chroma > 0.03;
      if (isInFrame && isGreenLamp) {
        return [{ paint: colors.greenLamp, share: 1 }];
      }
      const frameShare = isInFrame ? ramp(-color.light, [-0.5, -0.42]) : 0;
      // Not the gray sleeve next to the arm.
      const creamShare = ramp(color.light, [0.55, 0.66]) * ramp(color.chroma, [0.015, 0.035]);
      const isAtArm = along > 0 && along <= gripStart && aside < armWidth;
      if (isAtArm && Math.hypot(dx, dy) > hub) {
        return [
          { paint: colors.redStripe, share: redShare },
          { paint: colors.creamStripe, share: (1 - redShare) * creamShare },
          { paint: colors.frame, share: (1 - redShare) * frameShare },
        ];
      }
      return [{ paint: colors.frame, share: frameShare }];
    });
  }

  // The picture as seen through this much air (FAR_AIR in palette.js), a CSS filter.
  function drawInAir(picture, air) {
    const canvas = new OffscreenCanvas(picture.width, picture.height);
    const context = canvas.getContext("2d");
    context.filter = air;
    context.drawImage(picture, 0, 0);
    return canvas;
  }

  return {
    drawInAir,
    limit,
    readHex,
    toOklch,
    ramp,
    isInBoxes,
    cleanEdges,
    repaint,
    repaintLever,
    turnLightOff,
  };
}

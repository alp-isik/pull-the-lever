// Runs in the browser. Cuts the plants off their sheet, and stands each one in the grass: its shadow falls to the
// right, its foot goes into the ground, and a few blades of the grass of the ground stand in front of the foot
// (ground: PLANT_GROUND in sheet-map/plants.js). grassUrl: that grass by day. The night picture is the day one with
// the light off: the plant keeps more light than the blades (night, nightLand).
// Returns WebP for each mode, and the size of each picture in its pixels. footX, footY: where the plant stands in it.
// body: the box of the plant without its shadow, as left, top, right.
export async function cutPlants({
  url,
  sheet,
  ground,
  grassUrl,
  nightLand,
  pxPerUnit,
  quality,
  helpers,
}) {
  const { load, resize, toWebp, turnLightOff, makeRandom, paintBlade } = new Function(
    `return (${helpers})()`,
  )();
  const { plants, solids, columnEnds, rowEnds, unitsPerPixel, foot, night } = sheet;
  // Painted this many times bigger first, so every edge is soft.
  const SUPER = 3;
  const scale = pxPerUnit * SUPER;

  const toCanvas = (image) => {
    const canvas = new OffscreenCanvas(image.width, image.height);
    canvas.getContext("2d").drawImage(image, 0, 0);
    return canvas;
  };
  const getPixels = (canvas) =>
    canvas.getContext("2d").getImageData(0, 0, canvas.width, canvas.height).data;
  const paper = toCanvas(await load(url));
  const paint = getPixels(paper);
  const grass = toCanvas(await load(grassUrl));
  const grassPixels = getPixels(grass);

  // The box of the paint in a part of the sheet.
  function findPaint(box) {
    let [left, top, right, bottom] = [box.right, box.bottom, box.left, box.top];
    for (let y = box.top; y < box.bottom; y++) {
      for (let x = box.left; x < box.right; x++) {
        if (paint[(y * paper.width + x) * 4 + 3] > 60) {
          [left, top] = [Math.min(left, x), Math.min(top, y)];
          [right, bottom] = [Math.max(right, x + 1), Math.max(bottom, y + 1)];
        }
      }
    }
    return { left, top, right, bottom };
  }

  function getCell(index) {
    const column = index % columnEnds.length;
    const row = Math.floor(index / columnEnds.length);
    return {
      left: columnEnds[column - 1] ?? 0,
      top: rowEnds[row - 1] ?? 0,
      right: columnEnds[column],
      bottom: rowEnds[row],
    };
  }

  const between = ([from, to], share) => from + (to - from) * share;

  function makeBlades(random, width) {
    const { perUnit, more, height, width: thick, lean } = ground.blades;
    return Array.from({ length: Math.round(width * perUnit + more) }, () => {
      const at = Math.floor(random() * grass.width * grass.height) * 4;
      const deep = 1 + random() * 1.5;
      return {
        x: (random() - 0.5) * (width + 5),
        y: deep,
        length: deep + between(height, random()),
        width: between(thick, random()),
        lean: (random() + random() - 1) * lean,
        color: [grassPixels[at], grassPixels[at + 1], grassPixels[at + 2]],
      };
    });
  }

  const results = [];
  for (const [index, name] of plants.entries()) {
    if (name === null) continue;
    const box = findPaint(getCell(index));
    const [width, height] = [box.right - box.left, box.bottom - box.top].map(
      (pixels) => pixels * unitsPerPixel,
    );
    const isSolid = solids.includes(name);
    const deep = isSolid ? foot.solid : foot.flower;
    // The middle of its lowest rows, and how wide it is there.
    const base = findPaint({ ...box, top: Math.round(box.bottom - 5 / unitsPerPixel) });
    const footWidth = (base.right - base.left) * unitsPerPixel;
    const footX = ((base.left + base.right) / 2 - box.left) * unitsPerPixel;
    const { shadow, contact } = ground;
    // The picture has room for the shadow at the right and in front. All sizes from here on are in units.
    const room = { left: 6, right: 6 + shadow.lean * height, bottom: 4 + shadow.flat * height };
    const size = {
      width: Math.round((width + room.left + room.right) * pxPerUnit),
      height: Math.round((height - deep + room.bottom) * pxPerUnit),
    };
    const place = { x: room.left + footX, y: height - deep };

    // The part of the plant above the ground.
    const plant = new OffscreenCanvas(size.width * SUPER, size.height * SUPER);
    const plantContext = plant.getContext("2d");
    plantContext.save();
    plantContext.beginPath();
    // The ground goes around a round foot, so its edge there is an arc.
    if (isSolid) {
      plantContext.rect(0, 0, plant.width, (place.y - deep) * scale);
      const middle = [place.x * scale, (place.y - deep) * scale];
      plantContext.ellipse(...middle, (footWidth / 2 + 6) * scale, deep * scale, 0, 0, Math.PI);
    } else {
      plantContext.rect(0, 0, plant.width, place.y * scale);
    }
    plantContext.clip();
    plantContext.drawImage(
      paper,
      ...[box.left, box.top, box.right - box.left, box.bottom - box.top],
      ...[room.left * scale, 0, width * scale, height * scale],
    );
    plantContext.restore();

    const blades = new OffscreenCanvas(plant.width, plant.height);
    const random = makeRandom(index * 7 + 3);
    makeBlades(random, footWidth)
      .sort((a, b) => a.y - b.y)
      .forEach((blade) => {
        const at = { ...blade, x: blade.x + place.x, y: blade.y + place.y };
        paintBlade(blades.getContext("2d"), at, scale, ground);
      });

    function darken(canvas, light) {
      const small = resize(canvas, size.width, size.height);
      if (light) {
        turnLightOff({ canvas: small, pixels: getPixels(small), ...size }, light);
      }
      return small;
    }

    const pictures = {};
    for (const mode of ["day", "night"]) {
      const picture = new OffscreenCanvas(size.width, size.height);
      const context = picture.getContext("2d");
      const getColor = (solid) => `rgb(${shadow.color.join(" ")} / ${solid})`;
      // The shadow of the plant: its own outline, laid down flat from its foot.
      const outline = new OffscreenCanvas(plant.width, plant.height);
      const outlineContext = outline.getContext("2d");
      outlineContext.drawImage(plant, 0, 0);
      outlineContext.globalCompositeOperation = "source-in";
      outlineContext.fillStyle = getColor(ground[mode].shadow);
      outlineContext.fillRect(0, 0, outline.width, outline.height);
      context.save();
      context.filter = `blur(${shadow.blur * pxPerUnit}px)`;
      const footRow = place.y * pxPerUnit;
      context.setTransform(
        1,
        0,
        -shadow.lean,
        -shadow.flat,
        shadow.lean * footRow,
        footRow * (1 + shadow.flat),
      );
      context.drawImage(outline, 0, 0, size.width, size.height);
      context.setTransform(pxPerUnit, 0, 0, pxPerUnit, 0, 0);
      context.fillStyle = getColor(ground[mode].contact);
      context.beginPath();
      context.ellipse(
        place.x + 1,
        place.y,
        footWidth / 2 + contact.past,
        contact.height / 2,
        0,
        0,
        7,
      );
      context.fill();
      context.restore();
      const isNight = mode === "night";
      context.drawImage(darken(plant, isNight && night), 0, 0);
      context.drawImage(darken(blades, isNight && nightLand), 0, 0);
      pictures[mode] = await toWebp(picture, quality);
    }
    const toPixels = (units) => Math.round(units * pxPerUnit * 10) / 10;
    results.push({
      name,
      ...pictures,
      size: {
        ...size,
        footX: toPixels(place.x),
        footY: toPixels(place.y),
        bodyLeft: toPixels(room.left),
        bodyRight: toPixels(room.left + width),
      },
    });
  }
  return results;
}

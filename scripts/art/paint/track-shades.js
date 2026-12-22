// Runs in the browser. The soft shade on the grass around each part of the tracks, so the gravel lies in the
// grass and not on it. It is only soft, so its picture is small. parts: { name, url, isRepeated, hasEnd }: the
// straight piece repeats, and the buffer stop has an end, with shade past it. shade: see TRACK_SHADE in
// sheet-map/grass.js. Returns WebP by name.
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

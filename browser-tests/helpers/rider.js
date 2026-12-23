// Where the player is on a ride (client/src/components/scene/ride/), frame by frame.

// Notes in each frame where a player can be seen, in window.frames: "lever", "grass", "door" or "window". And the
// box of the one on the grass, and of the window of the scene, and how far the tram is.
export async function recordRider(page) {
  await page.evaluate(() => {
    const isClear = (element) => Number(getComputedStyle(element).opacity) > 0.5;
    // On a ride the whole group of the painted player hides, and in the tram the view that does not fit its way.
    const isShown = (picture) => {
      const group = picture.closest(".scene-hands-down, .scene-tram-view");
      return isClear(picture) && (group === null || isClear(group));
    };
    const findShown = (selector) => [...document.querySelectorAll(selector)].filter(isShown);
    const view = document.querySelector(".scene-window").getBoundingClientRect();
    window.frames = [];
    window.isRecording = true;
    (function look() {
      const onGrass = findShown(".scene-rider .scene-ride-picture");
      const places = [
        ...findShown(".scene-round .scene-player-frame").map(() => "lever"),
        ...onGrass.map(() => "grass"),
        ...findShown(".scene-rider-inside .scene-ride-picture").map(() => "door"),
        ...findShown(".scene-rider-face .scene-ride-picture").map(() => "window"),
      ];
      const box = onGrass[0]?.getBoundingClientRect().toJSON();
      const { transform } = getComputedStyle(document.querySelector(".scene-tram-move"));
      const tramX = new DOMMatrix(transform).e;
      window.frames.push({ time: performance.now(), places, box, view: view.toJSON(), tramX });
      if (window.isRecording) requestAnimationFrame(look);
    })();
  });
}

export function stopRecord(page) {
  return page.evaluate(() => {
    window.isRecording = false;
    return window.frames;
  });
}

// The places in their order, each one once.
export function getStations(frames) {
  return frames
    .flatMap(({ places }) => places)
    .filter((place, index, all) => place !== all[index - 1]);
}

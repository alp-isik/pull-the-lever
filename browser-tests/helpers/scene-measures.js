// The measuring functions of the tests of the scene: where the dolls, the things and the tram are in the scene, how
// the body in a picture lies, and what lies on the plants in the grass. They run in the page, as
// window.scene. All sizes are scene units.
import { SCENE_HEIGHT } from "../../client/src/components/scene/geometry.js";

export function addMeasures(page) {
  return page.evaluate(addMeasuresInPage, SCENE_HEIGHT);
}

function addMeasuresInPage(sceneHeight) {
  const stage = document.querySelector(".scene-stage");
  const unit = stage.getBoundingClientRect().height / sceneHeight;

  // A box on the screen in scene units, from the top left corner of the scene's window.
  function getBox(element) {
    const origin = document.querySelector(".scene-window").getBoundingClientRect();
    const box = element.getBoundingClientRect();
    return {
      left: (box.left - origin.left) / unit,
      right: (box.right - origin.left) / unit,
      top: (box.top - origin.top) / unit,
      bottom: (box.bottom - origin.top) / unit,
    };
  }

  // The painted body in a doll's picture, in the units of the picture: its middle, its length from
  // the top of its head or hat to its soles, and how thick it is. The middle line runs through the
  // middle of the head. isDead: the head is on the left and there is blood at the lower edge, so
  // the head is as wide as the one of the living doll.
  const bodies = new Map();
  function findPaintedBody(image, isDead) {
    const href = image.href.baseVal;
    if (!bodies.has(href)) {
      bodies.set(href, measurePaintedBody(image, isDead));
    }
    return bodies.get(href);
  }

  function measurePaintedBody(image, isDead) {
    const { width, height } = getSize(image);
    const scale = 2;
    const canvas = document.createElement("canvas");
    canvas.width = Math.ceil(width * scale);
    canvas.height = Math.ceil(height * scale);
    const context = canvas.getContext("2d");
    context.scale(scale, scale);
    context.drawImage(image, 0, 0, width, height);
    const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
    const range = (from, to) => Array.from({ length: to - from }, (_, index) => from + index);
    // Along the body from the head, and across it.
    const along = range(0, isDead ? canvas.width : canvas.height);
    const across = range(0, isDead ? canvas.height : canvas.width);
    const hasPaint = (atAlong, atAcross) => {
      const [x, y] = isDead ? [atAlong, atAcross] : [atAcross, atAlong];
      return data[(y * canvas.width + x) * 4 + 3] > 128;
    };
    const body = along.filter((a) => across.some((b) => hasPaint(a, b)));
    const [head, soles] = [body[0], body.at(-1)];
    const headPart = range(head, Math.round(head + (soles - head) * 0.3));
    const headLines = across.filter(
      (b) => headPart.filter((a) => hasPaint(a, b)).length > headPart.length * 0.25,
    );
    const headWidth = isDead
      ? findPaintedBody(findLivingImage(image), false).headWidth
      : (headLines.at(-1) - headLines[0]) / scale;
    const middleAlong = (head + soles) / 2 / scale;
    const middleAcross = headLines[0] / scale + headWidth / 2;
    const sides = across.filter((b) => along.some((a) => hasPaint(a, b)));
    const above = middleAcross - sides[0] / scale;
    const below = sides.at(-1) / scale - middleAcross;
    return {
      middle: isDead ? { x: middleAlong, y: middleAcross } : { x: middleAcross, y: middleAlong },
      length: (soles - head) / scale,
      headWidth,
      // The blood does not count.
      thickness: 2 * (isDead ? above : Math.max(above, below)),
    };
  }

  // The doll a picture shows, such as "tied/robber" for "dolls/tied/robber/dead-B1x2.webp".
  function getPictureName(image) {
    return image.href.baseVal.match(/\/dolls\/([^/]+\/[^/]+)\//)[1];
  }

  // A picture of the same doll before the hit.
  function findLivingImage(deadImage) {
    const name = getPictureName(deadImage);
    const faces = [...document.querySelectorAll(".scene-doll-knock image")];
    return faces.find((face) => getPictureName(face) === name);
  }

  // Where a doll's body is: its middle, the angle from its feet to its head, its length and its box.
  // middle: the body's middle in the picture. up: the way to the head in the picture, 1 unit long.
  // paintedLength, paintedWidth: the size of the body in the picture.
  function getBody(image, middle, up, paintedLength, paintedWidth) {
    const origin = document.querySelector(".scene-window").getBoundingClientRect();
    const toScreen = image.getScreenCTM();
    const at = new DOMPoint(middle.x, middle.y).matrixTransform(toScreen);
    const head = new DOMPoint(middle.x + up.x, middle.y + up.y).matrixTransform(toScreen);
    const turn = Math.atan2(head.y - at.y, head.x - at.x);
    // A doll that flies changes its size.
    const scale = Math.hypot(head.x - at.x, head.y - at.y) / unit;
    const [length, width] = [paintedLength * scale, paintedWidth * scale];
    const x = (at.x - origin.left) / unit;
    const y = (at.y - origin.top) / unit;
    // A doll is about a round bar: a line through its middle, half its width thick.
    const reachX = Math.abs(Math.cos(turn)) * ((length - width) / 2) + width / 2;
    const reachY = Math.abs(Math.sin(turn)) * ((length - width) / 2) + width / 2;
    return {
      x,
      y,
      degrees: (turn * 180) / Math.PI,
      length,
      box: { left: x - reachX, right: x + reachX, top: y - reachY, bottom: y + reachY },
    };
  }

  // Draws a picture as it is on the ground now, with 1 pixel for each unit. left, top: the corner of
  // the drawing, in units from the corner of the stage.
  function drawOnGround(context, image, { left, top }) {
    const corner = stage.getBoundingClientRect();
    const { x, y, width, height } = getSize(image);
    context.setTransform(
      new DOMMatrix()
        .translate(-left, -top)
        .scale(1 / unit)
        .translate(-corner.left, -corner.top)
        .multiply(image.getScreenCTM()),
    );
    context.drawImage(image, x, y, width, height);
  }

  // How far the tram still has to drive until a person sees it touch a doll or a thing, from the
  // time it flies off (ms), in units. Negative: it flies off too late. In the curve the tram comes
  // down from above, so this compares the solid pixels of the pictures, not their boxes.
  function getTouchGap(side, index, ms) {
    const image = document.querySelector(
      [".scene-doll-knock [data-face='scared']", ".scene-thing-whole"]
        .map((part) => `.scene-round [data-side="${side}"][data-index="${index}"] ${part}`)
        .join(", "),
    );
    window.scene.showTime(ms);
    const ground = stage.getBoundingClientRect();
    const box = image.getBoundingClientRect();
    const area = { left: (box.left - ground.left) / unit, top: (box.top - ground.top) / unit };
    const makeCanvas = () => {
      const canvas = document.createElement("canvas");
      canvas.width = Math.ceil(box.width / unit);
      canvas.height = Math.ceil(box.height / unit);
      return canvas;
    };
    const target = makeCanvas();
    drawOnGround(target.getContext("2d"), image, area);

    const touches = (time) => {
      window.scene.showTime(time);
      const canvas = makeCanvas();
      const context = canvas.getContext("2d");
      drawOnGround(context, getShownTram(), area);
      context.resetTransform();
      context.globalCompositeOperation = "destination-in";
      context.drawImage(target, 0, 0);
      const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
      return data.some((value, at) => at % 4 === 3 && value > 128);
    };
    const getTramSpot = (time) => {
      window.scene.showTime(time);
      const { left, top } = stage.getBoundingClientRect();
      const { e, f } = document.querySelector(".scene-tram-move").getScreenCTM();
      return { x: (e - left) / unit, y: (f - top) / unit };
    };

    let before = ms - 300;
    let after = ms + 300;
    while (after - before > 1) {
      const middle = (before + after) / 2;
      if (touches(middle)) {
        after = middle;
      } else {
        before = middle;
      }
    }
    const [start, touch] = [getTramSpot(ms), getTramSpot(after)];
    window.scene.showTime(ms);
    return Math.sign(after - ms) * Math.hypot(touch.x - start.x, touch.y - start.y);
  }

  function getSize(image) {
    const [x, y, width, height] = ["x", "y", "width", "height"].map((name) =>
      Number(image.getAttribute(name)),
    );
    return { x, y, width, height };
  }

  function findAll(selector) {
    const items = [...document.querySelectorAll(selector)];
    return items.sort((a, b) => a.dataset.index - b.dataset.index);
  }

  // Each doll of a round on one track that lies there tied up or flies, left to right.
  function getDolls(side, round = "scene-round") {
    return findAll(`.${round} .scene-doll-knock[data-side="${side}"]`).map((doll) => {
      const image = doll.querySelector('[data-face="scared"], [data-face="crying"]');
      const { x, y } = getSize(image);
      const { middle, length, thickness } = findPaintedBody(image, false);
      const at = { x: x + middle.x, y: y + middle.y };
      return {
        ...getBody(image, at, { x: 0, y: -1 }, length, thickness),
        name: getPictureName(image),
        opacity: Number(getComputedStyle(doll).opacity),
      };
    });
  }

  // Each dead doll of a round on one track. In its picture the head is on the left.
  function getDeadDolls(side, round = "scene-round") {
    return findAll(`.${round} .scene-dead[data-side="${side}"]`).map((image) => {
      const { x, y } = getSize(image);
      const { middle, length, thickness } = findPaintedBody(image, true);
      const at = { x: x + middle.x, y: y + middle.y };
      return {
        ...getBody(image, at, { x: -1, y: 0 }, length, thickness),
        name: getPictureName(image),
        opacity: Number(getComputedStyle(image).opacity),
      };
    });
  }

  function getShownTram() {
    const views = [...document.querySelectorAll(".scene-tram-view")];
    const shown = views.reduce((best, view) =>
      getComputedStyle(view).opacity >= getComputedStyle(best).opacity ? view : best,
    );
    return shown.querySelector(".scene-tram-picture");
  }

  // True when a person can see it: its own opacity and the one of every group around it.
  function isShown(element) {
    let opacity = 1;
    for (let node = element; !node.matches(".scene-stage"); node = node.parentElement) {
      opacity *= getComputedStyle(node).opacity;
    }
    return opacity > 0.01;
  }

  // The boxes of everything that shows and matches the selector.
  function getShownBoxes(selector) {
    return [...document.querySelectorAll(selector)].filter(isShown).map(getBox);
  }

  // The spot of the first doll of a round on one track. It stays there while the doll wriggles.
  function getFirstSpot(side, round) {
    const item = `.${round} .scene-item[data-side="${side}"][data-index="0"]`;
    const { e, f } = document.querySelector(`${item} .scene-doll-spot`).getScreenCTM();
    const origin = document.querySelector(".scene-window").getBoundingClientRect();
    return { x: (e - origin.left) / unit, y: (f - origin.top) / unit };
  }

  function getWindowSize() {
    const { right, bottom } = getBox(document.querySelector(".scene-window"));
    return { width: right, height: bottom };
  }

  function areOverlapping(a, b) {
    return a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
  }

  // True when the picture has paint in the box on the screen, as it shows now.
  function hasPaintIn(image, box) {
    const canvas = document.createElement("canvas");
    canvas.width = Math.ceil(box.width);
    canvas.height = Math.ceil(box.height);
    const context = canvas.getContext("2d");
    context.setTransform(
      new DOMMatrix().translate(-box.left, -box.top).multiply(image.getScreenCTM()),
    );
    const { x, y, width, height } = getSize(image);
    context.drawImage(image, x, y, width, height);
    const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
    return data.some((value, at) => at % 4 === 3 && value > 64);
  }

  // True when paint of a picture that shows is in the window. Its box can reach further, with a clear edge.
  function isInWindow(selector) {
    const view = document.querySelector(".scene-window").getBoundingClientRect();
    return [...document.querySelectorAll(selector)]
      .filter(isShown)
      .some((image) => hasPaintIn(image, view));
  }

  // The plants in the grass that a part of the scene that shows lies on now: a picture with paint over
  // the plant, or a straight track. A tram whose wheels are nearer than the foot of a plant only passes in front
  // of it, as a real one does. A picture without its href yet counts by its box. One with a href must be
  // decoded first, or it draws nothing.
  // Each as "the plant under the part", such as "poppy under view-0-B1x2.webp".
  function getCoveredPlants() {
    const parts = [...stage.querySelectorAll("image, .scene-near rect")]
      .filter(isShown)
      .map((part) => ({ part, partBox: part.getBoundingClientRect() }));
    const covered = [];
    for (const plant of stage.querySelectorAll(".scene-plant")) {
      const box = plant.getBoundingClientRect();
      // This window has no room for the plant (scene.css).
      if (box.height === 0) {
        continue;
      }
      for (const { part, partBox } of parts) {
        if (!areOverlapping(box, partBox)) {
          continue;
        }
        if (part.closest(".scene-tram") && box.bottom < partBox.bottom) {
          continue;
        }
        // The soft shade of the tracks may reach a plant, but it lies under it.
        const isUnder = plant.compareDocumentPosition(part) & Node.DOCUMENT_POSITION_PRECEDING;
        if (part.closest(".scene-track-shades") && isUnder) {
          continue;
        }
        const href = part.getAttribute("href");
        if (href && !hasPaintIn(part, box)) {
          continue;
        }
        covered.push(`${plant.dataset.plant} under ${href?.split("/").at(-1) ?? part.tagName}`);
      }
    }
    return covered;
  }

  // The rows of the straight part of a track: the highest rows are the main track, the next ones
  // the lower track, and after a pull the lower track of the next dilemma comes below them.
  function getTrackRows(side) {
    // Not the soft shade under it, which reaches further.
    const boxes = [...document.querySelectorAll(".scene-near rect.scene-sprite")].map(getBox);
    const main = Math.min(...boxes.map(({ top }) => top));
    const below = boxes.filter(({ top }) => top > main + 1).map(({ top }) => top);
    const top = side === "top" ? main : Math.min(...below);
    return boxes.find((box) => box.top === top);
  }

  window.scene = {
    getBox,
    getDolls,
    getDeadDolls,
    getShownTram,
    getTouchGap,
    getShownBoxes,
    isInWindow,
    getFirstSpot,
    getWindowSize,
    getTrackRows,
    getCoveredPlants,
    // The plants that a part of the scene lies on in any frame of the drive, one frame each frameMs.
    findCoveredPlantsInDrive(frameMs) {
      const ends = window.scene.drive.map(
        (animation) => animation.effect.getComputedTiming().endTime,
      );
      const end = Math.max(...ends.filter(Number.isFinite));
      const covered = new Set();
      for (let ms = 0; ms <= end + frameMs; ms += frameMs) {
        window.scene.showTime(ms);
        getCoveredPlants().forEach((plant) => covered.add(plant));
      }
      return [...covered];
    },
    // Puts each motion of the drive that ends at its end for good, so the next pause gets only the
    // motions that start after it.
    endDrive() {
      for (const animation of window.scene.drive) {
        if (Number.isFinite(animation.effect.getComputedTiming().endTime)) {
          animation.finish();
          animation.commitStyles();
          animation.cancel();
        }
      }
    },
    // Stops the drive, so showTime can move it.
    pause() {
      window.scene.drive = document.getAnimations().filter((animation) => {
        const isFromCss = animation instanceof CSSAnimation || animation instanceof CSSTransition;
        return !isFromCss && stage.contains(animation.effect.target);
      });
      window.scene.drive.forEach((animation) => animation.pause());
    },
    showTime(ms) {
      window.scene.drive.forEach((animation) => {
        animation.currentTime = ms;
      });
    },
    // When an element starts to move and when it lies still.
    getMoveTimes(element) {
      const move = window.scene.drive.find(
        (animation) =>
          animation.effect.target === element &&
          animation.effect.getKeyframes().some((keyframe) => keyframe.transform),
      );
      const { delay, duration } = move.effect.getTiming();
      return { start: delay, end: delay + duration };
    },
    // When each doll flies off and when its flight ends.
    getFlightTimes(side) {
      const dolls = findAll(`.scene-round .scene-doll-knock[data-side="${side}"]`);
      return dolls.map(window.scene.getMoveTimes);
    },
  };
}

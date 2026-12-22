// The 4 painted views of the tram: which direction each one fits, where its wheels and windows are, and
// where its painted front is.
import { SPRITE_MARGIN } from "../geometry.js";
import { getEdge, getSprite, TRAM_VIEW_NAMES } from "../pictures/sprites.js";
import { TRAMS } from "./trams.js";

// The 4 painted views, from the side to turned about 45 degrees toward the viewer. They are the same
// for the tram of every city. All places and sizes are shares of the image's width and height.
// slope: the angle of the line under the wheels in the picture, in degrees (the camera looks from
// above, so a 45 degree turn looks like 25). anchor: the middle of that line, which sits on the track.
// windows: the 6 side windows from the front to the back, each as [x, y, width, height, drop]: its
// top left corner, its size, and how much lower its right side is.
export const TRAM_VIEWS = [
  {
    name: TRAM_VIEW_NAMES[0],
    slope: 0,
    anchor: [0.5, 0.985],
    windows: [
      [0.755, 0.31, 0.092, 0.227, 0],
      [0.649, 0.31, 0.092, 0.227, 0],
      [0.547, 0.31, 0.088, 0.227, 0],
      [0.358, 0.31, 0.088, 0.227, 0],
      [0.252, 0.31, 0.09, 0.227, 0],
      [0.151, 0.31, 0.088, 0.227, 0],
    ],
  },
  {
    name: TRAM_VIEW_NAMES[1],
    slope: 8,
    anchor: [0.411, 0.901],
    windows: [
      [0.616, 0.342, 0.087, 0.21, 0.017],
      [0.518, 0.321, 0.084, 0.208, 0.021],
      [0.427, 0.311, 0.078, 0.2, 0.013],
      [0.267, 0.29, 0.073, 0.191, 0.013],
      [0.184, 0.273, 0.071, 0.191, 0.013],
      [0.107, 0.261, 0.067, 0.187, 0.013],
    ],
  },
  {
    name: TRAM_VIEW_NAMES[2],
    slope: 16,
    anchor: [0.375, 0.855],
    windows: [
      [0.553, 0.368, 0.085, 0.195, 0.03],
      [0.459, 0.338, 0.08, 0.19, 0.026],
      [0.374, 0.312, 0.073, 0.186, 0.026],
      [0.226, 0.273, 0.068, 0.173, 0.023],
      [0.153, 0.25, 0.064, 0.171, 0.019],
      [0.087, 0.227, 0.059, 0.165, 0.023],
    ],
  },
  {
    name: TRAM_VIEW_NAMES[3],
    slope: 25,
    anchor: [0.338, 0.812],
    windows: [
      [0.485, 0.39, 0.079, 0.179, 0.04],
      [0.401, 0.349, 0.074, 0.171, 0.037],
      [0.325, 0.312, 0.067, 0.166, 0.033],
      [0.195, 0.254, 0.057, 0.154, 0.03],
      [0.135, 0.231, 0.052, 0.15, 0.024],
      [0.076, 0.199, 0.052, 0.146, 0.024],
    ],
  },
];

// The tram of every city has the same shape, so any of them gives the sizes.
function getViewSprite(view) {
  return `tram/${TRAMS[0]}/${view.name}`;
}

// Where a view's image is, in scene units from the anchor.
export function getViewLayout(view) {
  const { width, height } = getSprite(getViewSprite(view));
  return {
    imageX: -view.anchor[0] * width,
    imageY: -view.anchor[1] * height,
    imageWidth: width,
    imageHeight: height,
  };
}

// The middle (x, y) and the size of each window of a view, in scene units from the anchor.
export function getViewWindows(view) {
  const { imageX, imageY, imageWidth, imageHeight } = getViewLayout(view);
  return view.windows.map((shares) => {
    const [x, width] = [shares[0], shares[2]].map((share) => share * imageWidth);
    const [y, height, drop] = [shares[1], shares[3], shares[4]].map((share) => share * imageHeight);
    return { x: imageX + x + width / 2, y: imageY + y + (height + drop) / 2, width, height, drop };
  });
}

// How far the painted front of a view is from the anchor.
export function getFrontReach(view) {
  const { imageX, imageWidth } = getViewLayout(view);
  return imageX + imageWidth - SPRITE_MARGIN;
}

// The painted outline of the front of a view, as points from the anchor.
export function getFrontOutline(view) {
  const { imageX, imageY } = getViewLayout(view);
  return getEdge(getViewSprite(view)).map(({ x, y }) => ({ x: imageX + x, y: imageY + y }));
}

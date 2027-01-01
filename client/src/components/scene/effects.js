// Small Web Animations that more than one part of the scene uses.

// A change at once, after a delay.
export function swapOpacity(element, opacity, delay) {
  return element.animate([{ opacity }, { opacity }], { delay, duration: 1, fill: "forwards" });
}

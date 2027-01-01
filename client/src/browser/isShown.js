// True when the browser gives this element a box, so neither it nor a part around it has "display: none".
// visibilityProperty: true asks also that it is not "visibility: hidden".
export function isShown(element, { visibilityProperty = false } = {}) {
  if (element.checkVisibility) {
    return element.checkVisibility({ visibilityProperty });
  }
  // Safari before 17.4 has no checkVisibility().
  const isInvisible = visibilityProperty && getComputedStyle(element).visibility !== "visible";
  return element.getClientRects().length > 0 && !isInvisible;
}

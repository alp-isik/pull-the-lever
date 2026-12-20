// Where the keyboard focus and the scroll bar go when another page shows. Each page has one <h1>,
// and a page that still loads has none: then <main> (Layout.jsx) holds the focus until it is there.

export function focusHeading() {
  const main = document.querySelector("main");
  const heading = main.querySelector("h1") ?? main;
  heading.focus({ preventScroll: true });
}

// For a page that has loaded now. It does nothing when the player came by the address, or pressed
// something in the meantime.
export function passFocusToHeading() {
  if (document.activeElement === document.querySelector("main")) {
    focusHeading();
  }
}

// <main> is the part that scrolls, and it stays when the page in it changes.
export function showPageTop() {
  document.querySelector("main").scrollTop = 0;
  focusHeading();
}

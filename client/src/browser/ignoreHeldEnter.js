// A held Enter sends its key again and again, and the browser presses a button each time. When the page moves the focus
// on, such as to "Next dilemma" at the hit, the same press would go on there. So one press of Enter is one press of a
// button. It also sends a form once: in a field of one line, each Enter sends the form. Space needs nothing: it presses
// only when it comes up.
export function ignoreHeldEnter() {
  document.addEventListener("keydown", (event) => {
    if (event.key === "Enter" && event.repeat && event.target.closest("button, input")) {
      event.preventDefault();
    }
  });
}

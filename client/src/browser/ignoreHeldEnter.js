// A held Enter presses the button with the focus again and again, also the next one when the focus moves on, and it
// sends a form each time. This makes it one press. Space needs nothing: it presses only when it comes up.
export function ignoreHeldEnter() {
  document.addEventListener("keydown", (event) => {
    if (event.key === "Enter" && event.repeat && event.target.closest("button, input")) {
      event.preventDefault();
    }
  });
}

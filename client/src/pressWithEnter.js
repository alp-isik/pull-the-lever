// A button sinks while it is pressed (toy-press in toy.css). The browser marks a press with the
// mouse, a finger or Space as :active, but not one with Enter. So this marks it with data-pressed.
export function sinkOnEnter() {
  let pressed = null;

  function release() {
    pressed?.removeAttribute("data-pressed");
    pressed = null;
  }

  document.addEventListener("keydown", (event) => {
    if (event.key !== "Enter") {
      return;
    }
    release();
    pressed = event.target.closest(".toy-press");
    pressed?.setAttribute("data-pressed", "");
  });
  document.addEventListener("keyup", release);
  // The key can come up in another window.
  window.addEventListener("blur", release);
}

import { sameSpot } from "../styles/classes.js";

// A button that starts something on the server, such as "Send it". While that runs, it shows
// busyLabel and takes no press. It is then aria-disabled, not disabled: a disabled button loses the
// keyboard focus. It always has the width of the longer text, so it does not change while it runs.
export default function ActionButton({ isBusy, label, busyLabel, onClick, ...buttonProps }) {
  function handleClick(event) {
    if (isBusy) {
      // Also stops the form: Enter in a field clicks its submit button.
      event.preventDefault();
      return;
    }
    onClick?.(event);
  }

  return (
    <button {...buttonProps} aria-disabled={isBusy} onClick={handleClick}>
      <span className={sameSpot}>
        {/* A label can start with an icon. */}
        <span
          className={`inline-flex items-center justify-center gap-2 ${isBusy ? "invisible" : ""}`}
        >
          {label}
        </span>
        <span className={isBusy ? "" : "invisible"}>{busyLabel}</span>
      </span>
    </button>
  );
}

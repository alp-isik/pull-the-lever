// A button that starts something on the server, such as "Send it". While that runs, it shows
// busyLabel and takes no press. It is then aria-disabled, not disabled: a disabled button loses the
// keyboard focus.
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
      {isBusy ? busyLabel : label}
    </button>
  );
}

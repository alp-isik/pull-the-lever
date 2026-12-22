import { useId } from "react";
import { rowQuestion, smallDangerButton, smallSecondaryButton } from "../../styles/classes.js";
import ActionButton from "../ActionButton.jsx";

// Asks before a delete, in the place of the button that was pressed: the question, the red button that
// says yes, and Cancel. Escape is Cancel too.
export default function DeleteQuestion({
  question,
  confirmLabel,
  isDeleting,
  onConfirm,
  onCancel,
  className = rowQuestion,
}) {
  const questionId = useId();

  function handleKeyDown(event) {
    // A running delete cannot be stopped, so Escape must not look like it did.
    if (event.key !== "Escape" || isDeleting) {
      return;
    }
    onCancel();
  }

  return (
    <div role="group" aria-labelledby={questionId} className={className} onKeyDown={handleKeyDown}>
      <p id={questionId} className="text-sm font-semibold text-balance">
        {question}
      </p>
      <ActionButton
        type="button"
        className={smallDangerButton}
        isBusy={isDeleting}
        label={confirmLabel}
        busyLabel="Deleting…"
        onClick={onConfirm}
      />
      {/* Cancel takes the focus, so a stray Enter does not delete. */}
      <button
        type="button"
        autoFocus
        className={smallSecondaryButton}
        disabled={isDeleting}
        onClick={onCancel}
      >
        Cancel
      </button>
    </div>
  );
}

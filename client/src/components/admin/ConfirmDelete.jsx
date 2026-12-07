import { useId, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { smallDangerButton, smallSecondaryButton } from "../styles.js";

// A Delete button at the end of a list row. It asks first, in the same place.
// onConfirm runs the delete. It handles its own errors.
export default function ConfirmDelete({ question, onConfirm }) {
  const [isAsking, setIsAsking] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const deleteButton = useRef(null);
  const questionId = useId();

  function handleCancel() {
    // Draw the Delete button again now, so it can take the focus back.
    flushSync(() => setIsAsking(false));
    deleteButton.current.focus();
  }

  async function handleConfirm() {
    setIsDeleting(true);
    await onConfirm();
    // After a delete the row is gone. If the delete failed, the row stays with its Delete button.
    setIsDeleting(false);
    setIsAsking(false);
  }

  function handleKeyDown(event) {
    if (event.key === "Escape") {
      handleCancel();
    }
  }

  if (!isAsking) {
    return (
      <button
        ref={deleteButton}
        type="button"
        className={`${smallSecondaryButton} shrink-0 self-end sm:self-start`}
        onClick={() => setIsAsking(true)}
      >
        Delete
      </button>
    );
  }

  return (
    <div
      role="group"
      aria-labelledby={questionId}
      className="flex shrink-0 flex-wrap items-center justify-end gap-2 self-end sm:self-start"
      onKeyDown={handleKeyDown}
    >
      <p id={questionId} className="text-sm font-semibold">
        {question}
      </p>
      <button
        type="button"
        className={smallDangerButton}
        disabled={isDeleting}
        onClick={handleConfirm}
      >
        {isDeleting ? "Deleting…" : "Yes, delete"}
      </button>
      {/* Cancel takes the focus, so a stray Enter does not delete. */}
      <button
        type="button"
        autoFocus
        className={smallSecondaryButton}
        disabled={isDeleting}
        onClick={handleCancel}
      >
        Cancel
      </button>
    </div>
  );
}

import { useId, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { smallDangerButton, smallSecondaryButton } from "../styles.js";

// After a delete, the focus goes to the Delete button of the next row, or of the row before
// if this was the last one. In an empty list it goes to the tab of the list's panel.
function findFocusAfterDelete(row) {
  const nearRow = row.nextElementSibling ?? row.previousElementSibling;
  if (nearRow) {
    // The last button is Delete, or Cancel if that row asks too.
    const buttons = nearRow.querySelectorAll("button");
    return buttons[buttons.length - 1];
  }
  const panel = row.closest('[role="tabpanel"]');
  return document.getElementById(panel.getAttribute("aria-labelledby"));
}

// A Delete button at the end of a list row (<li>) in a tab panel. It asks first, in the same place.
// onConfirm runs the delete and returns true if it worked. It handles its own errors.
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

  async function handleConfirm(event) {
    // Find the next focus now, while this row is still in the list.
    const nextFocus = findFocusAfterDelete(event.currentTarget.closest("li"));
    setIsDeleting(true);
    const isDeleted = await onConfirm();
    if (isDeleted) {
      nextFocus.focus();
      return;
    }
    // The delete failed, so the row stays with its Delete button.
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

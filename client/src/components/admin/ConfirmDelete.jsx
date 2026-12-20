import { useId, useRef, useState } from "react";
import { flushSync } from "react-dom";
import ActionButton from "../ActionButton.jsx";
import { TrashIcon } from "../icons.jsx";
import { iconButton, rowQuestion, smallDangerButton, smallSecondaryButton } from "../styles.js";

// The rows that can take the focus after this row's delete: first the rows after it, nearest first,
// then the rows before it, nearest first. Read them before the delete, while the row is in the list.
function nearRowsInFocusOrder(row) {
  const rows = [...row.parentElement.children];
  const index = rows.indexOf(row);
  return [...rows.slice(index + 1), ...rows.slice(0, index).reverse()];
}

// Run after the delete, because other rows can change while it runs.
// The focus goes to the last button of the nearest row that can take it: Delete, or Cancel if that
// row asks too. A row is skipped if it left the page, if its own delete runs, which disables
// its Cancel, or if it is open for an edit: the Cancel of an edit form would drop the edit on Enter.
// With no such row, the focus goes to the tab of the list's panel.
function findFocusAfterDelete(nearRows, panelTab) {
  for (const row of nearRows) {
    const buttons = row.querySelectorAll("button:not(form button)");
    const lastButton = buttons[buttons.length - 1];
    if (row.isConnected && lastButton && !lastButton.disabled) {
      return lastButton;
    }
  }
  return panelTab;
}

// A Delete button (a trash can) at the end of a list row (<li>) in a tab panel. It asks first, in
// the same place, with words: the red "Delete dilemma" and Cancel.
// itemKind names what the row holds, for example "dilemma", for the confirm button, and number is
// its place in the list, so a screen reader can tell the Delete buttons apart.
// onConfirm runs the delete and returns true if it worked. It handles its own errors.
export default function ConfirmDelete({ question, itemKind, number, onConfirm }) {
  const [isAsking, setIsAsking] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const deleteButton = useRef(null);
  const questionId = useId();

  // Draw the Delete button again now, so it can take the focus back.
  function showDeleteButtonWithFocus() {
    flushSync(() => {
      setIsDeleting(false);
      setIsAsking(false);
    });
    // No button if the list left the page during the delete, for example for the login form after a 401.
    deleteButton.current?.focus();
  }

  async function handleConfirm(event) {
    // Read the rows and the tab now, while this row is still in the list.
    const row = event.currentTarget.closest("li");
    const nearRows = nearRowsInFocusOrder(row);
    const panel = row.closest('[role="tabpanel"]');
    const panelTab = document.getElementById(panel.getAttribute("aria-labelledby"));

    setIsDeleting(true);
    const isDeleted = await onConfirm();
    if (isDeleted) {
      findFocusAfterDelete(nearRows, panelTab).focus();
      return;
    }
    // The delete failed, so the row stays with its Delete button.
    showDeleteButtonWithFocus();
  }

  function handleKeyDown(event) {
    // A running delete cannot be stopped, so Escape must not look like it did.
    if (event.key !== "Escape" || isDeleting) {
      return;
    }
    showDeleteButtonWithFocus();
  }

  if (!isAsking) {
    return (
      <button
        ref={deleteButton}
        type="button"
        className={iconButton}
        aria-label={`Delete ${itemKind} ${number}`}
        title="Delete"
        onClick={() => setIsAsking(true)}
      >
        <TrashIcon />
      </button>
    );
  }

  return (
    <div
      role="group"
      aria-labelledby={questionId}
      className={rowQuestion}
      onKeyDown={handleKeyDown}
    >
      <p id={questionId} className="text-right text-sm font-semibold text-balance">
        {question}
      </p>
      <ActionButton
        type="button"
        className={smallDangerButton}
        isBusy={isDeleting}
        label={
          // Under 390px wide, there is room for only "Delete" next to Cancel.
          <span>
            Delete<span className="max-[24.375rem]:sr-only"> {itemKind}</span>
          </span>
        }
        busyLabel="Deleting…"
        onClick={handleConfirm}
      />
      {/* Cancel takes the focus, so a stray Enter does not delete. */}
      <button
        type="button"
        autoFocus
        className={smallSecondaryButton}
        disabled={isDeleting}
        onClick={showDeleteButtonWithFocus}
      >
        Cancel
      </button>
    </div>
  );
}

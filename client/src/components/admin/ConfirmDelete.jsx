import { useRef, useState } from "react";
import { flushSync } from "react-dom";
import { iconButton } from "../../styles/classes.js";
import DeleteQuestion from "../delete/DeleteQuestion.jsx";
import { TrashIcon } from "../icons.jsx";

// A Delete button (a trash can) at the end of a list row. It asks first, in the same place, with
// words: the red "Delete dilemma" and Cancel.
// itemKind names what the row holds, for example "dilemma", for the confirm button, and number is
// its place in the list, so a screen reader can tell the Delete buttons apart.
// listHeading: the ref of the heading of the list. It takes the focus after the delete.
// onConfirm runs the delete and returns true if it worked. It handles its own errors.
export default function ConfirmDelete({ question, itemKind, number, listHeading, onConfirm }) {
  const [isAsking, setIsAsking] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const deleteButton = useRef(null);

  // Draw the Delete button again now, so it can take the focus back.
  function showDeleteButtonWithFocus() {
    flushSync(() => {
      setIsDeleting(false);
      setIsAsking(false);
    });
    // No button if the list left the page during the delete, for example for the login form after a 401.
    deleteButton.current?.focus();
  }

  async function handleConfirm() {
    setIsDeleting(true);
    const isDeleted = await onConfirm();
    if (isDeleted) {
      // The admin sees the same part of the list as before. No heading after a logout during the delete.
      listHeading.current?.focus({ preventScroll: true });
      return;
    }
    // The delete failed, so the row stays with its Delete button.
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
    <DeleteQuestion
      question={question}
      confirmLabel={
        // Under 390px wide, there is room for only "Delete" next to Cancel.
        <span>
          Delete<span className="max-[24.375rem]:sr-only"> {itemKind}</span>
        </span>
      }
      isDeleting={isDeleting}
      onConfirm={handleConfirm}
      onCancel={showDeleteButtonWithFocus}
    />
  );
}

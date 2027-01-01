import { Fragment, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { announce } from "../../browser/announce.js";
import { card, iconButton, rowActions } from "../../styles/classes.js";
import { PencilIcon } from "../icons.jsx";
import Notice from "../Notice.jsx";
import ConfirmDelete from "./ConfirmDelete.jsx";
import DilemmaForm from "./DilemmaForm.jsx";

function editButtonId(dilemmaId) {
  return `edit-dilemma-${dilemmaId}`;
}

// The text and the two tracks of one dilemma, as the list shows them.
function DilemmaDetails({ dilemma, number }) {
  return (
    <div className="flex min-w-0 flex-col gap-3">
      <p className="font-semibold wrap-break-word">
        <span className="text-muted tabular-nums">{number}.</span> {dilemma.text}
      </p>
      <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1 text-sm">
        {dilemma.options.map((option) => (
          <Fragment key={option.id}>
            <dt className="text-muted">{option.text}</dt>
            <dd className="wrap-break-word">
              {option.trackLabel} <span className="text-muted">({option.peopleOnTrack} drawn)</span>
            </dd>
          </Fragment>
        ))}
      </dl>
    </div>
  );
}

// The dilemmas in play order. Edit opens the form in the dilemma's own row. While a form is open,
// the other rows' Edit buttons wait until it closes.
// onEdited(dilemma) gets the changed dilemma from the server.
// onDelete(id) deletes one, returns true if it worked and handles its own errors.
// onSessionEnded(error) runs when the session ended during an edit.
export default function DilemmaList({ dilemmas, onEdited, onDelete, onSessionEnded }) {
  // The ID of the dilemma the admin is changing, or null.
  const [editingId, setEditingId] = useState(null);
  const headingRef = useRef(null);

  // One form at a time. Else a save that returns late would close another row's form. The other Edit
  // buttons are aria-disabled, not disabled, so a keyboard can reach them and hear why.
  const canEdit = editingId === null;

  // Close the form now, so the row's Edit button is back and can take the focus.
  function closeEdit(dilemmaId) {
    flushSync(() => setEditingId(null));
    document.getElementById(editButtonId(dilemmaId))?.focus();
  }

  function handleSaved(dilemma) {
    onEdited(dilemma);
    closeEdit(dilemma.id);
    // The row shows the change, but a screen reader hears only the focus move to Edit.
    announce("Changes saved.");
  }

  // A delete can still run when Edit opens the form in the same row. When it works, the form goes
  // with its row, so the other Edit buttons do not wait for a form that is gone.
  async function handleDelete(dilemmaId) {
    const isDeleted = await onDelete(dilemmaId);
    if (isDeleted) {
      setEditingId((openId) => (openId === dilemmaId ? null : openId));
    }
    return isDeleted;
  }

  return (
    <>
      <h2 ref={headingRef} tabIndex={-1} className="text-sm text-muted">
        In play order. Players get them from the top.
      </h2>
      {dilemmas.length === 0 ? (
        <Notice isAnnounced={false}>
          No dilemmas yet. Write the first one in the "Add a dilemma" tab.
        </Notice>
      ) : (
        <ol className="flex flex-col gap-3">
          {dilemmas.map((dilemma, index) => {
            if (dilemma.id === editingId) {
              return (
                <li key={dilemma.id} className="flex flex-col gap-2">
                  <p className="font-semibold">
                    Edit dilemma {index + 1}. <span className="text-muted">Its votes stay.</span>
                  </p>
                  <DilemmaForm
                    dilemma={dilemma}
                    onSaved={handleSaved}
                    onCancel={() => closeEdit(dilemma.id)}
                    onSessionEnded={onSessionEnded}
                  />
                </li>
              );
            }

            return (
              <li
                key={dilemma.id}
                className={`${card} flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between`}
              >
                <DilemmaDetails dilemma={dilemma} number={index + 1} />
                <div className={rowActions}>
                  <button
                    id={editButtonId(dilemma.id)}
                    type="button"
                    className={iconButton}
                    aria-label={`Edit dilemma ${index + 1}`}
                    title={canEdit ? "Edit" : "Close the open form first"}
                    aria-disabled={!canEdit}
                    onClick={() => canEdit && setEditingId(dilemma.id)}
                  >
                    <PencilIcon />
                  </button>
                  <ConfirmDelete
                    question="Delete this dilemma and its votes?"
                    itemKind="dilemma"
                    number={index + 1}
                    listHeading={headingRef}
                    onConfirm={() => handleDelete(dilemma.id)}
                  />
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </>
  );
}

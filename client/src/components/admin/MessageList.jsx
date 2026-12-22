import { card, rowActions } from "../../styles/classes.js";
import Notice from "../Notice.jsx";
import ConfirmDelete from "./ConfirmDelete.jsx";

function formatDate(isoDate) {
  return new Date(isoDate).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

// What players sent, oldest first: the suggestions, or the reports.
// messages: [{ id, text, createdAt, facts }]. facts is optional: a list of short texts that show
// after the date.
// itemKind names one message in the delete question, for example "suggestion".
// emptyNote shows when there are no messages.
// onDelete(id) deletes one, returns true if it worked and handles its own errors.
export default function MessageList({ messages, itemKind, emptyNote, onDelete }) {
  if (messages.length === 0) {
    return <Notice isAnnounced={false}>{emptyNote}</Notice>;
  }

  return (
    <ul className="flex flex-col gap-3">
      {messages.map(({ id, text, createdAt, facts = [] }, index) => (
        <li
          key={id}
          className={`${card} flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between`}
        >
          <div className="flex min-w-0 flex-col gap-1">
            <p className="whitespace-pre-line wrap-break-word">{text}</p>
            <div className="flex flex-wrap gap-x-3 text-sm text-muted">
              <p>
                Sent <time dateTime={createdAt}>{formatDate(createdAt)}</time>
              </p>
              {facts.map((fact) => (
                <p key={fact} className="min-w-0 wrap-break-word">
                  {fact}
                </p>
              ))}
            </div>
          </div>
          <div className={rowActions}>
            <ConfirmDelete
              question={`Delete this ${itemKind}?`}
              itemKind={itemKind}
              number={index + 1}
              onConfirm={() => onDelete(id)}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}

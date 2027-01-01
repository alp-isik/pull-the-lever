import { useRef } from "react";
import { card, rowActions } from "../../styles/classes.js";
import Notice from "../Notice.jsx";
import { describeReportFacts } from "../report/reportFacts.js";
import ConfirmDelete from "./ConfirmDelete.jsx";

function formatDate(isoDate) {
  return new Date(isoDate).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

const texts = {
  suggestion: {
    intro: "Ideas from players",
    emptyNote: 'No suggestions yet. Players send them from the "Suggest a dilemma" page.',
  },
  report: {
    intro: "Problems from players",
    emptyNote: 'No reports yet. Players send them from the "Report a problem" link.',
  },
};

// The number of the dilemma that a report is about: its place in the list now. null when the message names none.
function findDilemmaNumber({ dilemmaId }, dilemmas) {
  if (!dilemmaId) {
    return null;
  }
  const index = dilemmas.findIndex((dilemma) => dilemma.id === dilemmaId);
  return index === -1 ? "deleted" : index + 1;
}

// What players sent, oldest first: the suggestions, or the reports with their facts.
// kind: "suggestion" or "report".
// onDelete(id) deletes one, returns true if it worked and handles its own errors.
export default function MessageList({ kind, messages, dilemmas, onDelete }) {
  const { intro, emptyNote } = texts[kind];
  const headingRef = useRef(null);
  return (
    <>
      <h2 ref={headingRef} tabIndex={-1} className="text-sm text-muted">
        {`${intro}, oldest first. Delete one when you're done with it.`}
      </h2>
      {messages.length === 0 ? (
        <Notice isAnnounced={false}>{emptyNote}</Notice>
      ) : (
        <ul className="flex flex-col gap-3">
          {messages.map((message, index) => (
            <li
              key={message.id}
              className={`${card} flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between`}
            >
              <div className="flex min-w-0 flex-col gap-1">
                <p className="whitespace-pre-line wrap-break-word">{message.text}</p>
                <div className="flex flex-wrap gap-x-3 text-sm text-muted">
                  <p>
                    Sent <time dateTime={message.createdAt}>{formatDate(message.createdAt)}</time>
                  </p>
                  {describeReportFacts({
                    ...message,
                    dilemmaNumber: findDilemmaNumber(message, dilemmas),
                  }).map((fact) => (
                    <p key={fact} className="min-w-0 wrap-break-word">
                      {fact}
                    </p>
                  ))}
                </div>
              </div>
              <div className={rowActions}>
                <ConfirmDelete
                  question={`Delete this ${kind}?`}
                  itemKind={kind}
                  number={index + 1}
                  listHeading={headingRef}
                  onConfirm={() => onDelete(message.id)}
                />
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

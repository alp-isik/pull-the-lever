import Notice from "../Notice.jsx";
import { card, rowActions } from "../styles.js";
import ConfirmDelete from "./ConfirmDelete.jsx";

function formatDate(isoDate) {
  return new Date(isoDate).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

// The players' ideas, oldest first.
// onDelete(id) deletes one, returns true if it worked and handles its own errors.
export default function SuggestionList({ suggestions, onDelete }) {
  if (suggestions.length === 0) {
    return (
      <Notice isAnnounced={false}>
        No suggestions yet. Players send them from the "Suggest a dilemma" page.
      </Notice>
    );
  }

  return (
    <ul className="flex flex-col gap-3">
      {suggestions.map((suggestion) => (
        <li
          key={suggestion.id}
          className={`${card} flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between`}
        >
          <div className="flex min-w-0 flex-col gap-1">
            <p className="whitespace-pre-line wrap-break-word">{suggestion.text}</p>
            <p className="text-sm text-muted">
              Sent <time dateTime={suggestion.createdAt}>{formatDate(suggestion.createdAt)}</time>
            </p>
          </div>
          <div className={rowActions}>
            <ConfirmDelete
              question="Delete this suggestion?"
              itemKind="suggestion"
              onConfirm={() => onDelete(suggestion.id)}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}

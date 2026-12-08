import { Fragment } from "react";
import Notice from "../Notice.jsx";
import { card } from "../styles.js";
import ConfirmDelete from "./ConfirmDelete.jsx";

// The dilemmas in play order.
// onDelete(id) deletes one, returns true if it worked and handles its own errors.
export default function DilemmaList({ dilemmas, onDelete }) {
  if (dilemmas.length === 0) {
    return <Notice>The game has no dilemmas yet. Write the first one in the last tab.</Notice>;
  }

  return (
    <ol className="flex flex-col gap-3">
      {dilemmas.map((dilemma, index) => (
        <li
          key={dilemma.id}
          className={`${card} flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between`}
        >
          <div className="flex min-w-0 flex-col gap-3">
            <p className="font-semibold wrap-break-word">
              <span className="text-muted tabular-nums">{index + 1}.</span> {dilemma.text}
            </p>
            <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1 text-sm">
              {dilemma.options.map((option) => (
                <Fragment key={option.id}>
                  <dt className="text-muted">{option.text}</dt>
                  <dd className="wrap-break-word">
                    {option.trackLabel}{" "}
                    <span className="text-muted">({option.peopleOnTrack} drawn)</span>
                  </dd>
                </Fragment>
              ))}
            </dl>
          </div>
          <ConfirmDelete
            question="Delete this dilemma and its votes?"
            itemKind="dilemma"
            onConfirm={() => onDelete(dilemma.id)}
          />
        </li>
      ))}
    </ol>
  );
}

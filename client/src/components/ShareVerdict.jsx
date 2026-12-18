// A button on the end screen that copies a short text of the player's verdict, to paste in a chat,
// like "My Pull the Lever verdict: Family first. 12 mainstream, 4 close calls, 5 hot takes."
import { useId, useState } from "react";
import { announce } from "../announce.js";
import { secondaryButton, textField } from "./styles.js";

const COPIED_TEXT = "Copied. Paste it in a chat.";
const FAILED_TEXT = "Could not copy. Select the text below and copy it.";

function countOf(count, word) {
  if (count === 1) {
    return `1 ${word}`;
  }
  return `${count} ${word}s`;
}

// The picks with too few votes count too, so a new game does not share only zeros. They use the
// words of the note above the button: "not sorted yet".
function describeVerdict(title, counts) {
  const closeCalls = countOf(counts.closeCall, "close call");
  const hotTakes = countOf(counts.hotTake, "hot take");
  const start = title ? `${title}. ` : "";
  let verdict = `My Pull the Lever verdict: ${start}${counts.mainstream} mainstream, ${closeCalls}, ${hotTakes}`;
  if (counts.notEnoughData > 0) {
    verdict += `, and ${countOf(counts.notEnoughData, "pick")} not sorted yet`;
  }
  return verdict + ".";
}

// The button is the normal size, not the large one of "Back to the start": sharing is a side action.
// title: the verdict title from verdict.js, or null.
export default function ShareVerdict({ title, counts }) {
  // "copied", "failed", or null before the first tap.
  const [copyResult, setCopyResult] = useState(null);
  const fieldId = useId();
  const verdict = describeVerdict(title, counts);

  // The clipboard needs a secure page (https or localhost) and the player's permission, so it can
  // fail, for example on a phone that opens the game over http on the home network. Then the
  // player gets the text in a field that selects all of it on a tap.
  async function copyVerdict() {
    try {
      await navigator.clipboard.writeText(verdict);
      setCopyResult("copied");
      announce(COPIED_TEXT);
    } catch {
      setCopyResult("failed");
      announce(FAILED_TEXT, true);
    }
  }

  return (
    <div className="flex flex-col items-center gap-3 text-center">
      <button type="button" onClick={copyVerdict} className={secondaryButton}>
        Copy my verdict
      </button>
      {copyResult === "copied" && <p className="text-muted">{COPIED_TEXT}</p>}
      {copyResult === "failed" && (
        <div className="flex w-full max-w-xl flex-col gap-2">
          <label htmlFor={fieldId} className="text-muted">
            {FAILED_TEXT}
          </label>
          <textarea
            id={fieldId}
            readOnly
            rows={3}
            value={verdict}
            onFocus={(event) => event.target.select()}
            className={`${textField} resize-none`}
          />
        </div>
      )}
    </div>
  );
}

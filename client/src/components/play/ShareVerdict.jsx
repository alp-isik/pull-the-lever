// A button on the end screen that shares the player's verdict: a title, its first line and the address
// of the game. A device with a share menu opens it, and any other one copies the text to paste in a chat.
import { useId, useState } from "react";
import { announce } from "../../browser/announce.js";
import { secondaryButton, textField } from "../styles.js";

const COPIED_TEXT = "Copied. Paste it in a chat.";
const FAILED_TEXT = "Could not copy. Select the text below and copy it.";

// The first line of a verdict is the most telling one. A short game can have no title and no lines.
function describeVerdict({ title, lines }) {
  const start = title ? `My Pull the Lever verdict: ${title}.` : "I played Pull the Lever.";
  return [start, ...lines.slice(0, 1)].join("\n");
}

// The button is the normal size, not the large one of "Play again": sharing is a side action.
// verdict: { title, lines } from verdict.js.
export default function ShareVerdict({ verdict }) {
  // "copied", "failed", or null before the first tap.
  const [copyResult, setCopyResult] = useState(null);
  const fieldId = useId();
  const text = describeVerdict(verdict);
  const url = window.location.origin;
  const textWithUrl = `${text}\n${url}`;
  const hasShareMenu = navigator.share !== undefined;

  async function shareVerdict() {
    try {
      await navigator.share({ text, url });
    } catch (error) {
      // The player closed the menu, or it is still open after a double click.
      if (error.name === "AbortError" || error.name === "InvalidStateError") {
        return;
      }
      await copyVerdict();
    }
  }

  // The clipboard needs a secure page (https or localhost) and the player's permission, so it can
  // fail, for example on a phone that opens the game over http on the home network. Then the
  // player gets the text in a field that selects all of it on a tap.
  async function copyVerdict() {
    try {
      await navigator.clipboard.writeText(textWithUrl);
      setCopyResult("copied");
      announce(COPIED_TEXT);
    } catch {
      setCopyResult("failed");
      announce(FAILED_TEXT, true);
    }
  }

  return (
    <div className="flex flex-col items-center gap-3 text-center">
      <button
        type="button"
        onClick={hasShareMenu ? shareVerdict : copyVerdict}
        className={secondaryButton}
      >
        {hasShareMenu ? "Share my verdict" : "Copy my verdict"}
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
            rows={4}
            value={textWithUrl}
            onFocus={(event) => event.target.select()}
            className={`${textField} resize-none`}
          />
        </div>
      )}
    </div>
  );
}

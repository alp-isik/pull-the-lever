// A button on the end screen that copies a short text of the player's verdict, to paste in a chat,
// like "My Pull the Lever verdict: 12 mainstream, 4 close calls, 9 hot takes."
import { useState } from "react";
import { announce } from "../announce.js";
import { secondaryButton } from "./styles.js";

function countOf(count, word) {
  if (count === 1) {
    return `1 ${word}`;
  }
  return `${count} ${word}s`;
}

// The picks with too few votes count too, so a new game does not share only zeros.
export function describeVerdict(counts) {
  const closeCalls = countOf(counts.closeCall, "close call");
  const hotTakes = countOf(counts.hotTake, "hot take");
  let verdict = `My Pull the Lever verdict: ${counts.mainstream} mainstream, ${closeCalls}, ${hotTakes}`;
  if (counts.notEnoughData > 0) {
    verdict += `, and ${countOf(counts.notEnoughData, "pick")} too new to call`;
  }
  return verdict + ".";
}

export default function ShareVerdict({ counts }) {
  // "copied", "failed", or null before the first tap.
  const [copyResult, setCopyResult] = useState(null);
  const verdict = describeVerdict(counts);

  // The clipboard needs a secure page (https or localhost) and the player's permission, so it can
  // fail. Then the player gets the text to select.
  async function copyVerdict() {
    try {
      await navigator.clipboard.writeText(verdict);
      setCopyResult("copied");
      announce("Copied your verdict.");
    } catch {
      setCopyResult("failed");
      announce("Could not copy. The text is under the button.", true);
    }
  }

  return (
    <div className="flex flex-col items-center gap-3 text-center">
      <button type="button" onClick={copyVerdict} className={secondaryButton}>
        Copy my verdict
      </button>
      {copyResult === "copied" && <p className="text-muted">Copied. Paste it in a chat.</p>}
      {copyResult === "failed" && (
        <p className="max-w-xl text-muted">
          Could not copy. Select the text: <span className="select-all text-ink">{verdict}</span>
        </p>
      )}
    </div>
  );
}

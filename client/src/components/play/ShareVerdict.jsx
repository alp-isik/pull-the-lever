// The button on the end screen that shares the group photo, with the player's verdict as text: a title, its
// first line and the address of the game. A device whose share menu takes a picture opens it. Any other one
// saves the picture and copies the text, to paste in a chat.
import { useId, useState } from "react";
import { announce } from "../../browser/announce.js";
import { largePrimaryButton, textField } from "../../styles/classes.js";
import ActionButton from "../ActionButton.jsx";
import { ShareIcon } from "../icons.jsx";
import { drawPhotoFile } from "../photo/photoFile.js";

// What the button did with the picture and with the text, and what it says then.
const MESSAGES = {
  "saved and copied": "Photo saved, text copied. Paste both in a chat.",
  "only copied": "Copied. Paste it in a chat.",
};
const NOT_COPIED_TEXTS = {
  saved: "Photo saved. Could not copy the text. Select it below and copy it.",
  "not saved": "Could not copy. Select the text below and copy it.",
};

// The first line of a verdict is the most telling one. A short game can have no title and no lines.
function describeVerdict({ title, lines }) {
  const start = title ? `My Pull the Lever verdict: ${title}.` : "I played Pull the Lever.";
  return [start, ...lines.slice(0, 1)].join("\n");
}

// True when the share menu of this device takes a picture.
function canSharePictures() {
  const picture = new File([""], "photo.jpg", { type: "image/jpeg" });
  return Boolean(navigator.share && navigator.canShare?.({ files: [picture] }));
}

function saveFile(file) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(file);
  link.download = file.name;
  link.click();
  // The browser has started to save it long before that.
  setTimeout(() => URL.revokeObjectURL(link.href), 60000);
}

// verdict: { title, lines } from verdict.js. photo: { hits, title, board } for drawPhotoFile.
export default function ShareVerdict({ verdict, photo }) {
  const [isDrawing, setIsDrawing] = useState(false);
  // What happened, as { message } or { failure }, or null before the first tap and after the share menu.
  const [result, setResult] = useState(null);
  const fieldId = useId();
  const text = describeVerdict(verdict);
  const url = window.location.origin;
  const textWithUrl = `${text}\n${url}`;
  const hasPictureMenu = canSharePictures();

  async function handlePress() {
    setIsDrawing(true);
    // null when a picture of it does not load. The text goes out alone then.
    const file = await drawPhotoFile(photo).catch(() => null);
    setIsDrawing(false);
    setResult(null);
    if (hasPictureMenu && file) {
      try {
        await navigator.share({ files: [file], text, url });
        return;
      } catch (error) {
        // The player closed the menu, or it is still open after a double click.
        if (error.name === "AbortError" || error.name === "InvalidStateError") {
          return;
        }
      }
    }
    if (file) {
      saveFile(file);
    }
    await copyVerdict(file !== null);
  }

  // The clipboard needs a secure page (https or localhost) and the player's permission, so it can
  // fail, for example on a phone that opens the game over http on the home network. Then the
  // player gets the text in a field that selects all of it on a tap.
  async function copyVerdict(isSaved) {
    try {
      await navigator.clipboard.writeText(textWithUrl);
      const message = MESSAGES[isSaved ? "saved and copied" : "only copied"];
      setResult({ message });
      announce(message);
    } catch {
      const failure = NOT_COPIED_TEXTS[isSaved ? "saved" : "not saved"];
      setResult({ failure });
      announce(failure, true);
    }
  }

  const label = (
    <>
      <ShareIcon />
      {hasPictureMenu ? "Share the photo" : "Save the photo"}
    </>
  );
  return (
    <div className="flex flex-col">
      <ActionButton
        type="button"
        isBusy={isDrawing}
        label={label}
        busyLabel="Taking the photo…"
        onClick={handlePress}
        className={`${largePrimaryButton} w-full`}
      />
      {/* An empty line keeps the room for the message, so nothing moves when it comes. */}
      {!result?.failure && (
        <p className="min-h-5 text-center text-sm text-muted">{result?.message}</p>
      )}
      {result?.failure && (
        <div className="flex flex-col gap-2 py-2">
          <label htmlFor={fieldId} className="text-sm text-muted">
            {result.failure}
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

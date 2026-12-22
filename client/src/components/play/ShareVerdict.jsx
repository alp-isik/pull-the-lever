// The button on the end screen that shares the group photo, with the player's verdict as text: a title, its
// first line and the address of the game. A device whose share menu takes a picture opens it. Any other one
// saves the picture and copies the text, to paste in a chat.
import { useState } from "react";
import { announce } from "../../browser/announce.js";
import { copyText, openShareMenu } from "../../browser/share.js";
import { largePrimaryButton } from "../../styles/classes.js";
import ActionButton from "../ActionButton.jsx";
import { ShareIcon } from "../icons.jsx";
import { drawPhotoFile } from "../photo/photoFile.js";
import ShareResult from "./ShareResult.jsx";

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
    if (hasPictureMenu && file && (await openShareMenu({ files: [file], text, url }))) {
      return;
    }
    if (file) {
      saveFile(file);
    }
    await copyVerdict(file !== null);
  }

  async function copyVerdict(isSaved) {
    if (await copyText(textWithUrl)) {
      const message = MESSAGES[isSaved ? "saved and copied" : "only copied"];
      setResult({ message });
      announce(message);
      return;
    }
    const failure = NOT_COPIED_TEXTS[isSaved ? "saved" : "not saved"];
    setResult({ failure });
    announce(failure, true);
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
      <ShareResult result={result} text={textWithUrl} />
    </div>
  );
}

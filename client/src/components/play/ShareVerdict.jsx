// The button on the end screen that shares the group photo, with the player's verdict as text: a title, its
// first line and a link to play against the player, or the address of the game without answers to compare. A
// device whose share menu takes a picture opens it. Any other one saves the picture and copies the text, to
// paste in a chat.
import { useState } from "react";
import { openShareMenu } from "../../browser/share.js";
import { largePrimaryButton } from "../../styles/classes.js";
import ActionButton from "../ActionButton.jsx";
import { makeFriendPath } from "../friend/friendLink.js";
import { rememberSentLink } from "../friend/savedFriend.js";
import { ShareIcon } from "../icons.jsx";
import { drawPhotoFile } from "../photo/photoFile.js";
import { copyAndTell } from "../share/copyAndTell.js";
import ShareResult from "../share/ShareResult.jsx";

// What the button says after the copy, with the photo saved and without a photo.
const PHOTO_AND_TEXT = {
  message: "Photo saved, text copied. Paste both in a chat.",
  failure: "Photo saved. Couldn't copy the text. Select it below and copy it yourself.",
};
const ONLY_TEXT = {
  message: "Copied. Paste it in a chat.",
  failure: "Couldn't copy it. Select the text below and copy it yourself.",
};

// What the big button gives, and to whom.
function describePhoto(hasPictureMenu, hasFriendLink) {
  if (hasPictureMenu) {
    return hasFriendLink ? "They get your photo, and a link to play." : "They get your photo.";
  }
  return hasFriendLink ? "You get the photo, and a link for friends." : "You get the photo.";
}

// The first line of a verdict is the most telling one. A short game can have no title and no lines.
function describeVerdict({ title, lines }, hasFriendLink) {
  const start = title ? `My Pull the Lever verdict: ${title}.` : "I played Pull the Lever.";
  const invitation = hasFriendLink ? ["Play against me: would you do the same?"] : [];
  return [start, ...lines.slice(0, 1), ...invitation].join("\n");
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

// verdict: { title, lines } from verdict.js. photo: { hits, title, board } for drawPhotoFile. answers: from getAnswers,
// empty when no link can hold them.
export default function ShareVerdict({ verdict, photo, answers }) {
  const [isDrawing, setIsDrawing] = useState(false);
  // What happened, as { message } or { failure }, or null before the first tap and after the share menu.
  const [result, setResult] = useState(null);
  const hasFriendLink = answers.size > 0;
  const text = describeVerdict(verdict, hasFriendLink);
  const url = window.location.origin + (hasFriendLink ? makeFriendPath("ask", answers) : "");
  const textWithUrl = `${text}\n${url}`;
  const hasPictureMenu = canSharePictures();

  async function handlePress() {
    setIsDrawing(true);
    // null when a picture of it does not load. The text goes out alone then.
    const file = await drawPhotoFile(photo).catch(() => null);
    setIsDrawing(false);
    setResult(null);
    const menuAnswer =
      hasPictureMenu && file ? await openShareMenu({ files: [file], text, url }) : null;
    if (menuAnswer === null && file) {
      saveFile(file);
    }
    const copyResult =
      menuAnswer === null
        ? await copyAndTell(textWithUrl, file ? PHOTO_AND_TEXT : ONLY_TEXT)
        : null;
    setResult(copyResult);
    // Without a copy the text is there to copy by hand.
    if (hasFriendLink && menuAnswer !== "closed") {
      rememberSentLink();
    }
  }

  const label = (
    <>
      <ShareIcon />
      {hasPictureMenu ? "Share the photo" : "Save the photo"}
    </>
  );
  return (
    <div className="mb-2 flex flex-col">
      <ActionButton
        type="button"
        isBusy={isDrawing}
        label={label}
        busyLabel="Taking the photo…"
        onClick={handlePress}
        className={`${largePrimaryButton} w-full`}
      />
      <ShareResult
        result={result}
        text={textWithUrl}
        hint={describePhoto(hasPictureMenu, hasFriendLink)}
      />
    </div>
  );
}

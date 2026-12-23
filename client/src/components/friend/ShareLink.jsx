// The button that sends a friend a link with the player's own answers (friendLink.js). A phone opens its share menu, and
// a computer copies the link, to paste in a chat.
import { useState } from "react";
import { openShareMenu } from "../../browser/share.js";
import { FriendsIcon } from "../icons.jsx";
import { copyAndTell } from "../share/copyAndTell.js";
import ShareResult from "../share/ShareResult.jsx";
import { makeFriendPath } from "./friendLink.js";
import { rememberSentLink } from "./savedFriend.js";

const COPY_TEXTS = {
  message: "Link copied. Paste it in a chat.",
  failure: "Couldn't copy it. Select the text below and copy it yourself.",
};

const TEXTS = {
  ask: "I already chose who gets hit by the trolley. Would you do the same? Play blind, then see where we differ.",
  back: "I played it too. See where we differ.",
};

// A link is easy to paste, so only a phone or a tablet gets the menu.
function hasShareMenu() {
  return Boolean(navigator.share) && window.matchMedia("(pointer: coarse)").matches;
}

// kind: "ask" for a new friend, or "back" for the friend whose link the player opened. answers: from getAnswers.
// hint: what the button is for, under it. className: of the button.
export default function ShareLink({ kind, answers, label, hint, className }) {
  // As ShareResult takes it.
  const [result, setResult] = useState(null);
  const text = TEXTS[kind];
  const url = `${window.location.origin}${makeFriendPath(kind, answers)}`;
  const textWithUrl = `${text}\n${url}`;

  async function handlePress() {
    setResult(null);
    const menuAnswer = hasShareMenu() ? await openShareMenu({ text, url }) : null;
    const copyResult = menuAnswer ? null : await copyAndTell(textWithUrl, COPY_TEXTS);
    setResult(copyResult);
    // Without a copy the text is there to copy by hand.
    if (kind === "ask" && menuAnswer !== "closed") {
      rememberSentLink();
    }
  }

  return (
    <div className="flex flex-col">
      <button type="button" onClick={handlePress} className={`${className} w-full`}>
        {/* With a big font on a small phone, the words need its room. */}
        <span className="max-[19rem]:hidden">
          <FriendsIcon />
        </span>
        {label}
      </button>
      <ShareResult result={result} text={textWithUrl} hint={hint} />
    </div>
  );
}

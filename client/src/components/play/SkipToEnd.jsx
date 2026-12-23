// For the developer only, so PlayPage.jsx leaves it out of the built game: answers every open dilemma with a random pick,
// and shows the end screen. The address /play?end does it without a press on the button.
import { useEffect, useEffectEvent, useState } from "react";
import { sendVote } from "../../api.js";
import { keepPick } from "./dilemmaList.js";

const isEndAsked = () => new URLSearchParams(window.location.search).has("end");

async function answerOpenOnes(dilemmas) {
  let answered = dilemmas;
  for (const { id, options } of dilemmas.filter((item) => item.pickedOptionId === null)) {
    const option = options[Math.floor(Math.random() * options.length)];
    const { pickedOptionId } = await sendVote(id, option.id);
    answered = keepPick(answered, id, pickedOptionId);
  }
  return answered;
}

// onEnd(dilemmas) gets the list with all the picks.
export default function SkipToEnd({ dilemmas, onEnd }) {
  const [errorMessage, setErrorMessage] = useState(null);
  const [isVoting, setIsVoting] = useState(isEndAsked);

  function skip() {
    answerOpenOnes(dilemmas)
      .then(onEnd)
      .catch((error) => {
        setErrorMessage(error.message);
        setIsVoting(false);
      });
  }

  const skipWhenAsked = useEffectEvent(() => {
    if (isEndAsked()) {
      // Without this, a new game from the end screen skips to the end again.
      window.history.replaceState(window.history.state, "", window.location.pathname);
      skip();
    }
  });
  useEffect(() => {
    skipWhenAsked();
  }, []);

  return (
    <button
      type="button"
      className="fixed bottom-1 left-2 z-10 cursor-pointer text-xs text-muted underline"
      disabled={isVoting}
      onClick={() => {
        setIsVoting(true);
        skip();
      }}
    >
      {errorMessage ?? "Skip to the end"}
    </button>
  );
}

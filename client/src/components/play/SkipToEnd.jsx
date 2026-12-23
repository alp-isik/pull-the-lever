// For the developer only, so PlayPage.jsx leaves it out of the built game: answers every open dilemma with a random pick,
// and shows the end screen.
import { useState } from "react";
import { sendVote } from "../../api.js";
import { keepPick } from "./dilemmaList.js";

// onEnd(dilemmas) gets the list with all the picks.
export default function SkipToEnd({ dilemmas, onEnd }) {
  const [errorMessage, setErrorMessage] = useState(null);
  const [isVoting, setIsVoting] = useState(false);

  async function skip() {
    setIsVoting(true);
    let answered = dilemmas;
    try {
      for (const { id, options } of dilemmas.filter((item) => item.pickedOptionId === null)) {
        const option = options[Math.floor(Math.random() * options.length)];
        const { pickedOptionId } = await sendVote(id, option.id);
        answered = keepPick(answered, id, pickedOptionId);
      }
    } catch (error) {
      setErrorMessage(error.message);
      setIsVoting(false);
      return;
    }
    onEnd(answered);
  }

  return (
    <button
      type="button"
      className="fixed bottom-1 left-2 z-10 cursor-pointer text-xs text-muted underline"
      disabled={isVoting}
      onClick={skip}
    >
      {errorMessage ?? "Skip to the end"}
    </button>
  );
}

import { useRef, useState } from "react";
import { flushSync } from "react-dom";
import { Link } from "react-router";
import { deletePlayer } from "../../api.js";
import { pagePaths } from "../../../../shared/pagePaths.js";
import DeleteQuestion from "../DeleteQuestion.jsx";
import Notice from "../Notice.jsx";
import { endQuestion, largePrimaryButton, largeSecondaryButton } from "../styles.js";

// The big buttons at the bottom of the end screen. "Play again" asks first, because it deletes the
// player's answers: one person has one vote on each dilemma, so a new game needs the old ones gone.
// onStartOver() starts the new game after the delete.
export default function EndButtons({ onStartOver }) {
  const [isAsking, setIsAsking] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [errorMessage, setErrorMessage] = useState(null);
  const playAgainButton = useRef(null);

  function cancel() {
    flushSync(() => {
      setIsAsking(false);
      setErrorMessage(null);
    });
    playAgainButton.current.focus();
  }

  async function deleteAndStartOver() {
    setIsDeleting(true);
    setErrorMessage(null);
    try {
      await deletePlayer();
    } catch (error) {
      setErrorMessage(error.message);
      setIsDeleting(false);
      return;
    }
    // No button: the player went to another page in the meantime.
    if (playAgainButton.current) {
      onStartOver();
    }
  }

  return (
    <div className="flex flex-col items-center gap-4">
      {/* The question lies over the buttons, which keep their room, so nothing on the page moves. */}
      <div className="grid *:[grid-area:1/1]">
        <div className={`flex flex-wrap justify-center gap-3 ${isAsking ? "invisible" : ""}`}>
          <button
            ref={playAgainButton}
            type="button"
            className={largePrimaryButton}
            onClick={() => setIsAsking(true)}
          >
            Play again
          </button>
          <Link to={pagePaths.home} className={largeSecondaryButton}>
            Back to the start
          </Link>
          <Link to={pagePaths.suggest} className={largeSecondaryButton}>
            Suggest a dilemma
          </Link>
        </div>
        {isAsking && (
          <DeleteQuestion
            question="A new game deletes your answers from this one. You cannot get them back."
            confirmLabel="Delete and play again"
            isDeleting={isDeleting}
            onConfirm={deleteAndStartOver}
            onCancel={cancel}
            className={endQuestion}
          />
        )}
      </div>
      {errorMessage && <Notice tone="error">{errorMessage}</Notice>}
    </div>
  );
}

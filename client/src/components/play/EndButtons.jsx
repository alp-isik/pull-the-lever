import { useState } from "react";
import { Link } from "react-router";
import { pagePaths } from "../../../../shared/pagePaths.js";
import {
  bigButtons,
  endQuestion,
  largePrimaryButton,
  largeSecondaryButton,
} from "../../styles/classes.js";
import DeleteQuestion from "../delete/DeleteQuestion.jsx";
import useDeleteAnswers from "../delete/useDeleteAnswers.js";
import { getNewGameQuestion } from "../friend/newGameQuestion.js";
import Notice from "../Notice.jsx";
import { PICTURES_TEXT } from "../scene/pictures/usePictureWait.js";

// The big buttons at the bottom of the end screen. "Play again" asks first, because it deletes the
// player's answers: one person has one vote on each dilemma, so a new game needs the old ones gone.
// answers: of the player, from getAnswers. onStartOver() starts the new game after the delete.
export default function EndButtons({ answers, onStartOver }) {
  const { buttonRef, isAsking, isDeleting, errorMessage, ask, closeQuestion, deleteAnswers } =
    useDeleteAnswers(startOver);
  // The answers are gone, and the new game waits for its pictures.
  const [isDeleted, setIsDeleted] = useState(false);

  function startOver() {
    setIsDeleted(true);
    onStartOver();
  }

  return (
    <div className="flex flex-col items-center gap-4">
      {/* The question lies over the buttons, which keep their room, so nothing on the page moves. */}
      <div className="grid *:[grid-area:1/1]">
        <div className={`${bigButtons} ${isAsking ? "invisible" : ""}`}>
          <button ref={buttonRef} type="button" className={largePrimaryButton} onClick={ask}>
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
            question={getNewGameQuestion(answers)}
            confirmLabel="Delete and play again"
            isDeleting={isDeleting}
            busyLabel={isDeleted ? PICTURES_TEXT : undefined}
            onConfirm={deleteAnswers}
            onCancel={closeQuestion}
            className={endQuestion}
          />
        )}
      </div>
      {errorMessage && <Notice tone="error">{errorMessage}</Notice>}
    </div>
  );
}

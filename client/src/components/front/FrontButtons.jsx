// The big buttons of the first screen. A player with answers gets a small button for a new game under them, in a gap
// that is there from the start. It asks first, as on the end screen: a new game deletes the answers.
import { Link, useNavigate } from "react-router";
import { pagePaths } from "../../../../shared/pagePaths.js";
import {
  bigButtons,
  endQuestion,
  gameButton,
  largeSecondaryButton,
  quietButton,
} from "../../styles/classes.js";
import DeleteQuestion from "../delete/DeleteQuestion.jsx";
import useDeleteAnswers from "../delete/useDeleteAnswers.js";
import { getNewGameQuestion } from "../friend/newGameQuestion.js";
import Notice from "../Notice.jsx";

// gameText: of the big button. answers: of the player (getAnswers), or null before the first one. isFinished: every
// dilemma has an answer.
export default function FrontButtons({ gameText, answers, isFinished }) {
  const navigate = useNavigate();
  const { buttonRef, isAsking, isDeleting, errorMessage, ask, closeQuestion, deleteAnswers } =
    useDeleteAnswers(startNewGame);

  // In the city that the player sees here.
  function startNewGame() {
    navigate(pagePaths.play);
  }

  return (
    <div className="flex flex-col items-center gap-4 short-wide:col-start-2 short-wide:self-start">
      <div className="relative grid *:[grid-area:1/1]">
        <div className={`${bigButtons} short-wide:grid ${isAsking ? "invisible" : ""}`}>
          <Link to={pagePaths.play} className={gameButton}>
            {gameText}
          </Link>
          <Link to={pagePaths.suggest} className={largeSecondaryButton}>
            Suggest a dilemma
          </Link>
        </div>
        {answers && (
          <div
            className={`absolute inset-x-0 top-full flex justify-center ${isAsking ? "invisible" : ""}`}
          >
            <button ref={buttonRef} type="button" className={quietButton} onClick={ask}>
              {isFinished ? "Play again" : "Start over"}
            </button>
          </div>
        )}
        {isAsking && (
          <DeleteQuestion
            question={getNewGameQuestion(answers)}
            confirmLabel={isFinished ? "Delete and play again" : "Delete and start over"}
            isDeleting={isDeleting}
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

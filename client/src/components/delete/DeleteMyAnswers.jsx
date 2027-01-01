import { useEffect, useRef, useState } from "react";
import { secondaryButton, signQuestion } from "../../styles/classes.js";
import Notice from "../Notice.jsx";
import DeleteQuestion from "./DeleteQuestion.jsx";
import useDeleteAnswers from "./useDeleteAnswers.js";

// The button on the page "What the game saves" that deletes the player's answers at any moment, also in the
// middle of a game.
export default function DeleteMyAnswers() {
  const [isDeleted, setIsDeleted] = useState(false);
  const { buttonRef, isAsking, isDeleting, errorMessage, ask, closeQuestion, deleteAnswers } =
    useDeleteAnswers(showDeleted);

  // The button can be at the bottom of the screen, and the message under it out of sight.
  const messageRef = useRef(null);
  useEffect(() => {
    if (isDeleted) {
      messageRef.current.scrollIntoView({ block: "nearest" });
    }
  }, [isDeleted]);

  function showDeleted() {
    closeQuestion();
    setIsDeleted(true);
  }

  function askAgain() {
    setIsDeleted(false);
    ask();
  }

  return (
    <div className="flex flex-col items-start gap-3">
      {/* The question lies over the button, which keeps its room, as on the end screen. */}
      <div className="grid items-center justify-items-start *:[grid-area:1/1]">
        <button
          ref={buttonRef}
          type="button"
          className={`${secondaryButton} ${isAsking ? "invisible" : ""}`}
          onClick={askAgain}
        >
          Delete my answers
        </button>
        {isAsking && (
          <DeleteQuestion
            question="This deletes all your answers. You can't get them back."
            confirmLabel="Delete them"
            isDeleting={isDeleting}
            onConfirm={deleteAnswers}
            onCancel={closeQuestion}
            className={signQuestion}
          />
        )}
      </div>
      {errorMessage && <Notice tone="error">{errorMessage}</Notice>}
      {isDeleted && (
        <div ref={messageRef} className="scroll-mb-6">
          <Notice>Your answers are deleted.</Notice>
        </div>
      )}
    </div>
  );
}

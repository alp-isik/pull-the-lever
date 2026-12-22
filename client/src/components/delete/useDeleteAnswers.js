import { useRef, useState } from "react";
import { flushSync } from "react-dom";
import { deletePlayer } from "../../api.js";
import { forgetFriend } from "../friend/savedFriend.js";

// The steps of a button that deletes the player's answers: it asks first (DeleteQuestion.jsx), then it
// deletes, or it says what went wrong. Put buttonRef on the button, and keep it on the page while the
// question shows. onDeleted() runs after a delete that worked.
export default function useDeleteAnswers(onDeleted) {
  const [isAsking, setIsAsking] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [errorMessage, setErrorMessage] = useState(null);
  const buttonRef = useRef(null);

  function ask() {
    setIsAsking(true);
  }

  // Draws the button again now, so it can take the focus back.
  function closeQuestion() {
    flushSync(() => {
      setIsAsking(false);
      setIsDeleting(false);
      setErrorMessage(null);
    });
    buttonRef.current.focus();
  }

  async function deleteAnswers() {
    setIsDeleting(true);
    setErrorMessage(null);
    try {
      await deletePlayer();
    } catch (error) {
      setErrorMessage(error.message);
      setIsDeleting(false);
      return;
    }
    // There is nothing to compare now.
    forgetFriend();
    // No button: the player went to another page in the meantime.
    if (buttonRef.current) {
      onDeleted();
    }
  }

  return { buttonRef, isAsking, isDeleting, errorMessage, ask, closeQuestion, deleteAnswers };
}

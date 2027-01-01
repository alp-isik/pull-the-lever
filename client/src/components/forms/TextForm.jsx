import { useEffect, useId, useState } from "react";
import { Link } from "react-router";
import { MAX_MESSAGE_LENGTH } from "../../../../shared/limits.js";
import { pagePaths } from "../../../../shared/pagePaths.js";
import { SERVER_DOWN_MESSAGE } from "../../api.js";
import { announce } from "../../browser/announce.js";
import { FAST_TAPS_END_MS } from "../../browser/secondTap.js";
import { readSavedForTab, saveForTab } from "../../browser/storage.js";
import { afterFormButton, card, primaryButton } from "../../styles/classes.js";
import ActionButton from "../ActionButton.jsx";
import FormMessage from "./FormMessage.jsx";
import LongTextField from "./LongTextField.jsx";
import { announceExcess, describeExcess } from "./textLength.js";

// A form with one text box, for the pages where a player writes to the admin.
// draftKey: the browser keeps the text under this name until it is sent, so a player can look at another
// page, or reload, and write on. It goes away with the tab.
// A text over MAX_MESSAGE_LENGTH stays in the box, and the form does not send it.
// blankMessage shows when the player sends the box empty, and thanks when the text is sent.
// onSend(text) sends it, and throws an error with a message for the player when that fails.
// children: what the page shows between the box and the button.
export default function TextForm({
  draftKey,
  label,
  placeholder,
  blankMessage,
  thanks,
  onSend,
  children,
}) {
  const [text, setText] = useState(() => readSavedForTab(draftKey) ?? "");
  const [isSending, setIsSending] = useState(false);
  // What the last press on the button brought, or null: { isBlank }, { failure } or { sentAt }.
  const [result, setResult] = useState(null);
  const messageId = useId();

  // The line under the box is not a live region (see announce.js). A box that is blank or
  // too full gets the focus, and then screen readers read its message with it.
  useEffect(() => {
    if (result?.failure) {
      announce(result.failure, true);
    }
    if (result?.sentAt) {
      announce(thanks);
    }
  }, [result, thanks]);

  const excessMessage = describeExcess(text, MAX_MESSAGE_LENGTH);

  function changeText(newText) {
    setText(newText);
    saveForTab(draftKey, newText);
  }

  function handleTextChange(event) {
    const newText = event.target.value;
    announceExcess(text, newText, MAX_MESSAGE_LENGTH);
    changeText(newText);
    // The message was about the last text, not about the one the player writes now.
    setResult(null);
  }

  async function handleSubmit(event) {
    event.preventDefault();
    const isBlank = text.trim() === "";
    // The second tap of a double tap finds the box empty, because the first one sent the text.
    if (isBlank && performance.now() - result?.sentAt < FAST_TAPS_END_MS) {
      return;
    }
    setResult(isBlank ? { isBlank } : null);
    if (isBlank || excessMessage) {
      event.currentTarget.elements.text.focus();
      return;
    }

    setIsSending(true);
    try {
      await onSend(text);
      changeText("");
      setResult({ sentAt: performance.now() });
    } catch (error) {
      setResult({ failure: error.message });
    } finally {
      setIsSending(false);
    }
  }

  const fieldProblem = result?.isBlank ? blankMessage : excessMessage;
  const errorMessage = fieldProblem || result?.failure;

  return (
    // noValidate: the form shows its own message under the field, not the browser's bubble.
    <form noValidate onSubmit={handleSubmit} className={`${card} flex flex-col gap-5`}>
      <div className="flex flex-col gap-2">
        <LongTextField
          label={label}
          maxLength={MAX_MESSAGE_LENGTH}
          messageId={messageId}
          rows="4"
          // What the player types now would not be in what is on its way.
          readOnly={isSending}
          placeholder={placeholder}
          value={text}
          onChange={handleTextChange}
          aria-invalid={fieldProblem !== ""}
        />
        <FormMessage id={messageId} roomFor={[SERVER_DOWN_MESSAGE, thanks]}>
          {errorMessage && <p className="text-danger-text">{errorMessage}</p>}
          {result?.sentAt && <p>{thanks}</p>}
        </FormMessage>
      </div>

      {children}

      <div className="flex items-center justify-end gap-2">
        {/* It has its room from the start, so "Send it" keeps its place. */}
        <Link
          to={pagePaths.play}
          className={`${afterFormButton} ${result?.sentAt ? "" : "invisible"}`}
        >
          Back to the game
        </Link>
        <ActionButton
          type="submit"
          className={`${primaryButton} shrink-0`}
          isBusy={isSending}
          label="Send it"
          busyLabel="Sending…"
        />
      </div>
    </form>
  );
}

import { useEffect, useId, useState } from "react";
import { SERVER_DOWN_MESSAGE } from "../api.js";
import { announce } from "../browser/announce.js";
import { readSavedForTab, saveForTab } from "../browser/storage.js";
import ActionButton from "./ActionButton.jsx";
import { card, fieldMessage, primaryButton, sameSpot, textField } from "./styles.js";

// A form with one text box, for the pages where a player writes to the admin.
// draftKey: the browser keeps the text under this name until it is sent, so a player can look at another
// page, or reload, and write on. It goes away with the tab.
// blankMessage shows when the player sends the box empty, and thanks when the text is sent.
// onSend(text) sends it, and throws an error with a message for the player when that fails.
// children: what the page shows between the box and the button.
export default function TextForm({
  draftKey,
  label,
  placeholder,
  maxLength,
  blankMessage,
  thanks,
  onSend,
  children,
}) {
  const [text, setText] = useState(() => readSavedForTab(draftKey) ?? "");
  const [isSending, setIsSending] = useState(false);
  // What the last press on the button brought, or null: { isBlank }, { failure } or { isSent }.
  const [result, setResult] = useState(null);
  const textFieldId = useId();
  const textCounterId = useId();
  const messageId = useId();

  // The line under the box is not a live region (see announce.js). A blank box gets the focus, and then
  // screen readers read its message with it.
  useEffect(() => {
    if (result?.failure) {
      announce(result.failure, true);
    }
    if (result?.isSent) {
      announce(thanks);
    }
  }, [result, thanks]);

  function changeText(newText) {
    setText(newText);
    saveForTab(draftKey, newText);
  }

  function handleTextChange(event) {
    changeText(event.target.value);
    // The message was about the last text, not about the one the player writes now.
    setResult(null);
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setResult(null);
    if (text.trim() === "") {
      setResult({ isBlank: true });
      event.currentTarget.elements.text.focus();
      return;
    }

    setIsSending(true);
    try {
      await onSend(text);
      changeText("");
      setResult({ isSent: true });
    } catch (error) {
      setResult({ failure: error.message });
    } finally {
      setIsSending(false);
    }
  }

  const errorMessage = result?.isBlank ? blankMessage : result?.failure;

  return (
    // noValidate: the form shows its own message under the field, not the browser's bubble.
    <form noValidate onSubmit={handleSubmit} className={`${card} flex flex-col gap-5`}>
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4">
          <label htmlFor={textFieldId} className="font-semibold">
            {label}
          </label>
          <span id={textCounterId} className="text-sm text-muted tabular-nums">
            {text.length}/{maxLength}
            <span className="sr-only"> characters</span>
          </span>
        </div>
        <textarea
          id={textFieldId}
          name="text"
          rows="4"
          required
          // What the player types now would not be in what is on its way.
          readOnly={isSending}
          maxLength={maxLength}
          placeholder={placeholder}
          className={textField}
          value={text}
          onChange={handleTextChange}
          aria-invalid={Boolean(result?.isBlank)}
          aria-describedby={`${textCounterId} ${messageId}`}
        />
        {/* All that the form says to the player comes here. The unseen texts are the longest ones, so
            also on a phone the room for them is there from the start. */}
        <div id={messageId} className={`${fieldMessage} ${sameSpot}`}>
          <p className="invisible">{SERVER_DOWN_MESSAGE}</p>
          <p className="invisible">{thanks}</p>
          {errorMessage && <p className="text-danger-text">{errorMessage}</p>}
          {result?.isSent && <p>{thanks}</p>}
        </div>
      </div>

      {children}

      <ActionButton
        type="submit"
        className={`${primaryButton} self-end`}
        isBusy={isSending}
        label="Send it"
        busyLabel="Sending…"
      />
    </form>
  );
}

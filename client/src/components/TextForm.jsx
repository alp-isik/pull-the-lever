import { useId, useState } from "react";
import ActionButton from "./ActionButton.jsx";
import FieldError from "./FieldError.jsx";
import Notice from "./Notice.jsx";
import { card, primaryButton, textField } from "./styles.js";

// A form with one text box, for the pages where a player writes to the admin.
// blankMessage shows when the player sends the box empty, and thanks when the text is sent.
// onSend(text) sends it, and throws an error with a message for the player when that fails.
// children: what the page shows between the box and the button.
export default function TextForm({
  label,
  placeholder,
  maxLength,
  blankMessage,
  thanks,
  onSend,
  children,
}) {
  const [text, setText] = useState("");
  const [isSending, setIsSending] = useState(false);
  // A message under the field, when the player sends it blank.
  const [textError, setTextError] = useState(null);
  // An error only the server can find, for example when it is down.
  const [errorMessage, setErrorMessage] = useState(null);
  const [isSent, setIsSent] = useState(false);
  const textFieldId = useId();
  const textCounterId = useId();
  const textErrorId = useId();

  function handleTextChange(event) {
    setText(event.target.value);
    setTextError(null);
    // The thanks was for the last text, not for the one the player writes now.
    setIsSent(false);
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setErrorMessage(null);
    setIsSent(false);
    if (text.trim() === "") {
      setTextError(blankMessage);
      event.currentTarget.elements.text.focus();
      return;
    }

    setIsSending(true);
    try {
      await onSend(text);
      setText("");
      setIsSent(true);
    } catch (error) {
      setErrorMessage(error.message);
    } finally {
      setIsSending(false);
    }
  }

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
          aria-invalid={textError !== null}
          aria-describedby={`${textCounterId} ${textErrorId}`}
        />
        <FieldError id={textErrorId} message={textError} />
      </div>

      {children}

      {errorMessage && <Notice tone="error">{errorMessage}</Notice>}
      {isSent && <Notice>{thanks}</Notice>}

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

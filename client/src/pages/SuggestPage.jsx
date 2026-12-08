import { useId, useState } from "react";
import { sendSuggestion } from "../api.js";
import FieldError from "../components/FieldError.jsx";
import Notice from "../components/Notice.jsx";
import { card, primaryButton, textField } from "../components/styles.js";
import { MAX_SUGGESTION_LENGTH } from "../limits.js";
import usePageTitle from "../usePageTitle.js";

// Players send ideas in their own words. The admin reads them and may turn one into a dilemma.
export default function SuggestPage() {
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

  usePageTitle("Suggest");

  function handleTextChange(event) {
    setText(event.target.value);
    setTextError(null);
    // The thanks was for the last idea, not for the one the player writes now.
    setIsSent(false);
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setErrorMessage(null);
    setIsSent(false);
    if (text.trim() === "") {
      setTextError("Write your idea first.");
      event.currentTarget.elements.text.focus();
      return;
    }

    setIsSending(true);
    try {
      await sendSuggestion(text);
      setText("");
      setIsSent(true);
    } catch (error) {
      setErrorMessage(error.message);
    } finally {
      setIsSending(false);
    }
  }

  return (
    <section className="mx-auto flex max-w-xl flex-col gap-6 pt-6">
      <header className="flex flex-col gap-2">
        <h1 className="text-4xl font-extrabold tracking-tight">Suggest a dilemma</h1>
        <p className="text-muted">
          Who is on the tracks? Describe your idea in a few words. If it fits the game, it may show
          up in a later version.
        </p>
      </header>

      {/* noValidate: the form shows its own message under the field, not the browser's bubble. */}
      <form noValidate onSubmit={handleSubmit} className={`${card} flex flex-col gap-5`}>
        <div className="flex flex-col gap-2">
          <div className="flex justify-between gap-4">
            <label htmlFor={textFieldId} className="font-semibold">
              Your idea
            </label>
            <span id={textCounterId} className="text-sm text-muted tabular-nums">
              {text.length}/{MAX_SUGGESTION_LENGTH}
              <span className="sr-only"> characters</span>
            </span>
          </div>
          <textarea
            id={textFieldId}
            name="text"
            rows="4"
            required
            maxLength={MAX_SUGGESTION_LENGTH}
            placeholder="A trolley is heading toward five people. Pull the lever and it hits…"
            className={textField}
            value={text}
            onChange={handleTextChange}
            aria-invalid={textError !== null}
            aria-describedby={`${textCounterId} ${textErrorId}`}
          />
          <FieldError id={textErrorId} message={textError} />
        </div>

        {errorMessage && <Notice tone="error">{errorMessage}</Notice>}
        {isSent && <Notice tone="success">Thanks! Your idea is on its way.</Notice>}

        <button type="submit" className={`${primaryButton} self-start`} disabled={isSending}>
          {isSending ? "Sending…" : "Send it"}
        </button>
      </form>
    </section>
  );
}

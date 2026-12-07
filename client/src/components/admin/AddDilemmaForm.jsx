import { useState } from "react";
import { addDilemma } from "../../api.js";
import {
  MAX_DILEMMA_LENGTH,
  MAX_PEOPLE_ON_TRACK,
  MAX_TRACK_LABEL_LENGTH,
  MIN_PEOPLE_ON_TRACK,
} from "../../limits.js";
import Notice from "../Notice.jsx";
import { card, primaryButton, textField } from "../styles.js";
import { isSessionEnded } from "./session.js";

const peopleChoices = [];
for (let count = MIN_PEOPLE_ON_TRACK; count <= MAX_PEOPLE_ON_TRACK; count += 1) {
  peopleChoices.push(count);
}

// The people counts are text here, because a <select> gives text. They become numbers on send.
const emptyDilemmaForm = {
  text: "",
  doNothingLabel: "",
  doNothingPeople: "1",
  pullTheLeverLabel: "",
  pullTheLeverPeople: "1",
};

// Turn the fields of one track into the shape the API expects.
function toTrack(form, answer) {
  return {
    trackLabel: form[`${answer}Label`],
    peopleOnTrack: Number(form[`${answer}People`]),
  };
}

// The fields for one track: what stands on it and how many people to draw.
// answer is "doNothing" or "pullTheLever".
function TrackFields({ answer, title, hint, form, onChange }) {
  return (
    <fieldset className="flex flex-col gap-3">
      <legend className="font-semibold">{title}</legend>
      <p className="text-sm text-muted">{hint}</p>
      <label className="flex flex-col gap-1">
        <span className="text-sm">Who is on this track?</span>
        <input
          name={`${answer}Label`}
          required
          maxLength={MAX_TRACK_LABEL_LENGTH}
          placeholder={answer === "doNothing" ? "5 people" : "1 person"}
          className={textField}
          value={form[`${answer}Label`]}
          onChange={onChange}
        />
      </label>
      <label className="flex flex-col gap-1">
        <span className="text-sm">People to draw</span>
        <select
          name={`${answer}People`}
          className={textField}
          value={form[`${answer}People`]}
          onChange={onChange}
        >
          {peopleChoices.map((count) => (
            <option key={count} value={count}>
              {count}
            </option>
          ))}
        </select>
      </label>
    </fieldset>
  );
}

// onAdded(dilemma) gets the new dilemma from the server.
// onSessionEnded(error) runs when the session ended, so the page can show the login form.
export default function AddDilemmaForm({ onAdded, onSessionEnded }) {
  const [form, setForm] = useState(emptyDilemmaForm);
  const [isSending, setIsSending] = useState(false);
  const [errorMessage, setErrorMessage] = useState(null);

  function updateField(event) {
    setForm({ ...form, [event.target.name]: event.target.value });
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setIsSending(true);
    setErrorMessage(null);
    try {
      const dilemma = await addDilemma(
        form.text,
        toTrack(form, "doNothing"),
        toTrack(form, "pullTheLever"),
      );
      setForm(emptyDilemmaForm);
      onAdded(dilemma);
    } catch (error) {
      if (isSessionEnded(error)) {
        onSessionEnded(error);
        return;
      }
      setErrorMessage(error.message);
    } finally {
      setIsSending(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className={`${card} flex flex-col gap-5`}>
      <label className="flex flex-col gap-2">
        <span className="flex justify-between font-semibold">
          The dilemma
          <span className="text-sm font-normal text-muted tabular-nums">
            {form.text.length}/{MAX_DILEMMA_LENGTH}
          </span>
        </span>
        <textarea
          name="text"
          rows="3"
          required
          maxLength={MAX_DILEMMA_LENGTH}
          placeholder="A trolley is heading toward five people. Pull the lever and it hits…"
          className={textField}
          value={form.text}
          onChange={updateField}
        />
      </label>

      <div className="grid gap-6 sm:grid-cols-2">
        <TrackFields
          answer="doNothing"
          title="Do nothing"
          hint="The straight track: who the trolley hits if nobody acts."
          form={form}
          onChange={updateField}
        />
        <TrackFields
          answer="pullTheLever"
          title="Pull the lever"
          hint="The side track: who the trolley hits if the player pulls."
          form={form}
          onChange={updateField}
        />
      </div>

      {errorMessage && <Notice tone="error">{errorMessage}</Notice>}

      <button type="submit" className={`${primaryButton} self-start`} disabled={isSending}>
        {isSending ? "Adding…" : "Add to the game"}
      </button>
    </form>
  );
}

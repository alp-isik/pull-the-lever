import { useId, useState } from "react";
import {
  MAX_DILEMMA_LENGTH,
  MAX_PEOPLE_ON_TRACK,
  MAX_TRACK_LABEL_LENGTH,
  MIN_PEOPLE_ON_TRACK,
} from "../../../../shared/limits.js";
import { addDilemma, updateDilemma } from "../../api.js";
import {
  card,
  choiceArrow,
  primaryButton,
  secondaryButton,
  textField,
} from "../../styles/classes.js";
import ActionButton from "../ActionButton.jsx";
import FieldError from "../forms/FieldError.jsx";
import { ChevronDownIcon } from "../icons.jsx";
import Notice from "../Notice.jsx";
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

// The fields of a dilemma from the server, so the admin can change them.
function toForm(dilemma) {
  const [doNothing, pullTheLever] = dilemma.options;
  return {
    text: dilemma.text,
    doNothingLabel: doNothing.trackLabel,
    doNothingPeople: String(doNothing.peopleOnTrack),
    pullTheLeverLabel: pullTheLever.trackLabel,
    pullTheLeverPeople: String(pullTheLever.peopleOnTrack),
  };
}

// A message for each text field that is empty or only spaces, by field name.
// The fields cannot get too long, because maxLength stops the typing. The server checks again.
function findFieldErrors(form) {
  const fieldErrors = {};
  if (form.text.trim() === "") {
    fieldErrors.text = "Write the dilemma.";
  }
  for (const name of ["doNothingLabel", "pullTheLeverLabel"]) {
    if (form[name].trim() === "") {
      fieldErrors[name] = "Write who is on this track.";
    }
  }
  return fieldErrors;
}

// Turn the fields of one track into the shape the API expects.
function toTrack(form, answer) {
  return {
    trackLabel: form[`${answer}Label`],
    peopleOnTrack: Number(form[`${answer}People`]),
  };
}

// The fields for one track: what stands on it and how many people to draw.
// answer is "doNothing" or "pullTheLever".
function TrackFields({ answer, title, hint, form, fieldErrors, isSending, onChange }) {
  const labelName = `${answer}Label`;
  const labelFieldId = useId();
  const labelErrorId = useId();
  return (
    <fieldset className="flex flex-col gap-4">
      <legend className="font-semibold">{title}</legend>
      <p className="text-sm text-muted">{hint}</p>
      <div className="flex flex-col gap-2">
        <label htmlFor={labelFieldId} className="text-sm">
          Who is on this track?
        </label>
        <input
          id={labelFieldId}
          name={labelName}
          required
          readOnly={isSending}
          maxLength={MAX_TRACK_LABEL_LENGTH}
          placeholder={answer === "doNothing" ? "5 people" : "1 person"}
          aria-invalid={Boolean(fieldErrors[labelName])}
          aria-describedby={labelErrorId}
          className={textField}
          value={form[labelName]}
          onChange={onChange}
        />
        <FieldError id={labelErrorId} message={fieldErrors[labelName]} />
      </div>
      <label className="flex flex-col gap-2">
        <span className="text-sm">People to draw</span>
        <span className="relative">
          <select
            name={`${answer}People`}
            className={`${textField} appearance-none pr-12`}
            value={form[`${answer}People`]}
            // A select cannot be read-only.
            disabled={isSending}
            onChange={onChange}
          >
            {peopleChoices.map((count) => (
              <option key={count} value={count}>
                {count}
              </option>
            ))}
          </select>
          <span className={choiceArrow}>
            <ChevronDownIcon />
          </span>
        </span>
      </label>
    </fieldset>
  );
}

// Without dilemma, the form adds a new dilemma and empties itself after the add.
// With dilemma (from the server), the form changes that one and has a Cancel button.
// onSaved(dilemma) gets the new or changed dilemma from the server.
// onCancel runs when the admin stops an edit.
// onSessionEnded(error) runs when the session ended, so the page can show the login form.
export default function DilemmaForm({ dilemma, onSaved, onCancel, onSessionEnded }) {
  const isEdit = dilemma !== undefined;
  const [form, setForm] = useState(isEdit ? toForm(dilemma) : emptyDilemmaForm);
  // A message next to each field the admin must fix, by field name.
  const [fieldErrors, setFieldErrors] = useState({});
  const [isSending, setIsSending] = useState(false);
  // An error only the server can find, for example when it is down.
  const [errorMessage, setErrorMessage] = useState(null);
  const textFieldId = useId();
  const textCounterId = useId();
  const textErrorId = useId();

  function updateField(event) {
    const { name, value } = event.target;
    setForm({ ...form, [name]: value });
    // The admin is fixing this field, so its old message goes.
    setFieldErrors({ ...fieldErrors, [name]: undefined });
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setErrorMessage(null);
    const newFieldErrors = findFieldErrors(form);
    setFieldErrors(newFieldErrors);
    const firstInvalidName = Object.keys(newFieldErrors)[0];
    if (firstInvalidName) {
      // Each field's name is the key of its message, so the form finds the field by that name.
      event.currentTarget.elements[firstInvalidName].focus();
      return;
    }

    setIsSending(true);
    try {
      const doNothing = toTrack(form, "doNothing");
      const pullTheLever = toTrack(form, "pullTheLever");
      const savedDilemma = isEdit
        ? await updateDilemma(dilemma.id, form.text, doNothing, pullTheLever)
        : await addDilemma(form.text, doNothing, pullTheLever);
      if (!isEdit) {
        setForm(emptyDilemmaForm);
      }
      onSaved(savedDilemma);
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

  // noValidate: the form shows its own message next to each field, not the browser's bubble.
  return (
    <form noValidate onSubmit={handleSubmit} className={`${card} flex flex-col gap-5`}>
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4">
          <label htmlFor={textFieldId} className="font-semibold">
            The dilemma
          </label>
          <span id={textCounterId} className="text-sm text-muted tabular-nums">
            {form.text.length}/{MAX_DILEMMA_LENGTH}
            <span className="sr-only"> characters</span>
          </span>
        </div>
        <textarea
          id={textFieldId}
          name="text"
          rows="3"
          required
          readOnly={isSending}
          // An edit opens in the list, so the focus goes to its first field.
          autoFocus={isEdit}
          maxLength={MAX_DILEMMA_LENGTH}
          placeholder="A trolley is heading for five people. Pull the lever, and it hits…"
          aria-invalid={Boolean(fieldErrors.text)}
          aria-describedby={`${textCounterId} ${textErrorId}`}
          className={textField}
          value={form.text}
          onChange={updateField}
        />
        <FieldError id={textErrorId} message={fieldErrors.text} />
      </div>

      <div className="grid gap-6 sm:grid-cols-2">
        <TrackFields
          answer="doNothing"
          title="Leave it"
          hint="The main track: who the trolley hits if nobody acts."
          form={form}
          fieldErrors={fieldErrors}
          isSending={isSending}
          onChange={updateField}
        />
        <TrackFields
          answer="pullTheLever"
          title="Pull it"
          hint="The side track: who the trolley hits if the player pulls."
          form={form}
          fieldErrors={fieldErrors}
          isSending={isSending}
          onChange={updateField}
        />
      </div>

      {errorMessage && <Notice tone="error">{errorMessage}</Notice>}

      {/* Cancel is on the left, but on a phone the order turns around: the main button comes first. */}
      <div className="flex flex-wrap justify-end gap-3 max-sm:flex-row-reverse max-sm:flex-wrap-reverse max-sm:justify-start">
        {isEdit && (
          <button type="button" className={secondaryButton} disabled={isSending} onClick={onCancel}>
            Cancel
          </button>
        )}
        <ActionButton
          type="submit"
          className={primaryButton}
          isBusy={isSending}
          label={isEdit ? "Save changes" : "Add to the game"}
          busyLabel={isEdit ? "Saving…" : "Adding…"}
        />
      </div>
    </form>
  );
}

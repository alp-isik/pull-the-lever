// A field for a long text, with its label and a counter. The form shows the message under it.
import { useId } from "react";
import { textField } from "../../styles/classes.js";

// messageId: the id of that message. field: the rest of the attributes of the textarea.
export default function LongTextField({ label, maxLength, messageId, ...field }) {
  const fieldId = useId();
  const counterId = useId();
  return (
    <>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4">
        <label htmlFor={fieldId} className="font-semibold">
          {label}
        </label>
        <span id={counterId} className="text-sm text-muted tabular-nums">
          {field.value.length}/{maxLength}
          <span className="sr-only"> characters</span>
        </span>
      </div>
      <textarea
        id={fieldId}
        name="text"
        required
        aria-describedby={`${counterId} ${messageId}`}
        className={textField}
        {...field}
      />
    </>
  );
}

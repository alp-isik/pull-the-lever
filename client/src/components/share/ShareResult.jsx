// What a share button did, under it. When the text could not be copied, it is in a field that selects all of it on a tap.
import { useId } from "react";
import { textField } from "../../styles/classes.js";

// result: { message } or { failure }, or null when there is nothing to say: then the hint shows. text: what the button
// copies.
export default function ShareResult({ result, text, hint }) {
  const fieldId = useId();
  if (!result?.failure) {
    // An empty line keeps the room for the message, so nothing moves when it comes. On the smallest phones the letters
    // stand closer, so a hint stays in one line.
    return (
      <p className="min-h-5 text-center text-sm text-muted max-[21rem]:tracking-tight">
        {result?.message ?? hint}
      </p>
    );
  }
  return (
    <div className="flex flex-col gap-2 py-2">
      <label htmlFor={fieldId} className="text-sm text-muted">
        {result.failure}
      </label>
      <textarea
        id={fieldId}
        readOnly
        rows={4}
        value={text}
        onFocus={(event) => event.target.select()}
        className={`${textField} resize-none`}
      />
    </div>
  );
}

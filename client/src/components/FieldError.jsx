import { fieldError } from "./styles.js";

// A message under a form field that the user must fix. Nothing when there is no message.
// id: the field names it in aria-describedby, so screen readers read the message with the field.
export default function FieldError({ id, message }) {
  if (!message) {
    return null;
  }
  return (
    <p id={id} className={fieldError}>
      {message}
    </p>
  );
}

import { fieldError } from "../../styles/classes.js";

// A message under a form field that the user must fix, or null. Its line is always there, so nothing
// below it moves when the message comes.
// id: the field names it in aria-describedby, so screen readers read the message with the field.
export default function FieldError({ id, message }) {
  return (
    <p id={id} className={fieldError}>
      {message}
    </p>
  );
}

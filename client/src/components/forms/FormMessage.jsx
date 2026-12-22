import { fieldMessage, sameSpot } from "../../styles/classes.js";

// The line where a form says how it went, such as an error of the server. The room for the longest texts
// (roomFor) is there from the start, also where they need two rows, so the button below never moves.
// It is not a live region: the form reads its texts out with announce().
export default function FormMessage({ id, roomFor, children }) {
  return (
    <div id={id} className={`${fieldMessage} ${sameSpot}`}>
      {roomFor.map((text) => (
        <p key={text} className="invisible">
          {text}
        </p>
      ))}
      {children}
    </div>
  );
}

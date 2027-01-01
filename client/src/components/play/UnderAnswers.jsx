// The room under the answers, for what the game says now: a message, what to do, or why it
// takes long. After a vote the result is there too.
import Notice from "../Notice.jsx";

// message: { tone, text } for a Notice. hint: what to do now, when there is no message.
// lateText: why the game waits. Each is null when there is none.
// children: the result with its buttons, or the button back to the end screen.
export default function UnderAnswers({ message, hint, lateText, children }) {
  return (
    // A fixed room for the longest result, so nothing on the page changes size at the vote. On a
    // phone it holds only the button: the words are in the place of the question (VoteResults.jsx).
    <div className="flex h-15 shrink-0 flex-col items-center justify-start gap-2 text-center sm:h-30 short:gap-1.5 sm:short:h-34 short-wide:h-15">
      {message && <Notice tone={message.tone}>{message.text}</Notice>}
      {hint && !message && <p className="text-muted">{hint}</p>}
      {lateText && <p className="text-muted">{lateText}</p>}
      {children}
    </div>
  );
}

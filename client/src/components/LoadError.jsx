import Notice from "./Notice.jsx";
import { secondaryButton } from "./styles.js";

// Shown when a page could not load its data: the error and a button to load it again.
export default function LoadError({ message, onTryAgain }) {
  return (
    <div className="flex flex-col items-start gap-4">
      <Notice tone="error">{message}</Notice>
      <button type="button" className={secondaryButton} onClick={onTryAgain}>
        Try again
      </button>
    </div>
  );
}

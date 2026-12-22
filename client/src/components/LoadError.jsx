import { useEffect, useRef, useState } from "react";
import { focusHeading } from "../browser/pageStart.js";
import { secondaryButton } from "../styles/classes.js";
import ActionButton from "./ActionButton.jsx";
import Notice from "./Notice.jsx";

// Shown when a page could not load its data: the error and a button to load it again.
// onTryAgain() loads it again. It returns a promise and handles its own errors. When it works, the
// page takes this part away.
export default function LoadError({ message, onTryAgain }) {
  const [isTrying, setIsTrying] = useState(false);
  const [failedTries, setFailedTries] = useState(0);
  const hasTried = useRef(false);

  // After a try that works, this part leaves the page together with the button that has the focus.
  useEffect(
    () => () => {
      if (hasTried.current) {
        focusHeading();
      }
    },
    [],
  );

  async function handleTryAgain() {
    setIsTrying(true);
    hasTried.current = true;
    await onTryAgain();
    setIsTrying(false);
    setFailedTries((count) => count + 1);
  }

  return (
    <div className="flex flex-col items-start gap-4">
      {/* key: a new box after each failed try, so screen readers hear the same error again. */}
      <Notice key={failedTries} tone="error">
        {message}
      </Notice>
      <ActionButton
        type="button"
        className={secondaryButton}
        isBusy={isTrying}
        label="Try again"
        busyLabel="Trying again…"
        onClick={handleTryAgain}
      />
    </div>
  );
}

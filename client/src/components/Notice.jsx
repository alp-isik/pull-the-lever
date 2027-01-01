import { useEffect, useRef } from "react";
import { announce } from "../browser/announce.js";
import { errorBox, messageBox } from "../styles/classes.js";

// A short message on a small sign: an error, or a plain note, also that something worked.
// tone: "error" paints the sign soft red. "info" is the plain one.
// The box itself is not a live region: screen readers often skip a live region that comes onto
// the page with its text. announce() reads the text out through the live regions in Layout.jsx.
// isAnnounced: false for a note that is part of the page, such as an empty list, not news.
// Such a note can sit in a hidden tab panel, and must not be read out from there.
export default function Notice({ tone = "info", isAnnounced = true, children }) {
  const boxRef = useRef(null);
  const announcedText = useRef(null);

  // Runs after every render, but reads the text out only when it is new.
  useEffect(() => {
    if (!isAnnounced) {
      return;
    }
    const text = boxRef.current.textContent;
    if (text === announcedText.current) {
      return;
    }
    announcedText.current = text;
    announce(text, tone === "error");
  });

  return (
    <div ref={boxRef} className={tone === "error" ? errorBox : messageBox}>
      {children}
    </div>
  );
}

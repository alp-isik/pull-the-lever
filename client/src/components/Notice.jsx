import { useEffect, useRef } from "react";
import { announce } from "../announce.js";

const toneClasses = {
  error: "border-accent bg-accent-soft",
  success: "border-ink bg-card",
  info: "border-line bg-card",
};

// A short message box: an error, a success or a plain note.
// The box itself is not a live region: screen readers often skip a live region that comes onto
// the page with its text. announce() reads the text out through the live regions in Layout.jsx.
export default function Notice({ tone = "info", children }) {
  const boxRef = useRef(null);
  const announcedText = useRef(null);

  // Runs after every render, but reads the text out only when it is new.
  useEffect(() => {
    // A box in a hidden tab panel is not on screen yet. It is read out when its panel shows.
    if (boxRef.current.closest("[hidden]")) {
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
    <div ref={boxRef} className={`rounded-xl border-2 px-4 py-3 text-sm ${toneClasses[tone]}`}>
      {children}
    </div>
  );
}

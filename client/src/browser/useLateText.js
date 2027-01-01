// A wait that takes long enough to say so in words. A shorter one says nothing, so no text flashes.
import { useEffect, useState } from "react";
import { announce } from "./announce.js";

export const LATE_MS = 2000;

// Returns the text when isWaiting is true for longer than waitMs, until it is false again, and null before and after
// that. Screen readers hear the text too.
export default function useLateText(text, isWaiting, waitMs = LATE_MS) {
  const [isLate, setIsLate] = useState(false);
  if (!isWaiting && isLate) {
    setIsLate(false);
  }
  useEffect(() => {
    if (!isWaiting) {
      return;
    }
    const timer = setTimeout(() => {
      setIsLate(true);
      announce(text);
    }, waitMs);
    return () => clearTimeout(timer);
  }, [text, isWaiting, waitMs]);
  return isWaiting && isLate ? text : null;
}

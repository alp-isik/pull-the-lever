// A wait that takes long enough to say so in words. A shorter one says nothing, so no text flashes.
import { useEffect, useState } from "react";

export const LATE_MS = 2000;

// True when isWaiting is true for longer than that, until it is false again.
export default function useIsLate(isWaiting) {
  const [isLate, setIsLate] = useState(false);
  if (!isWaiting && isLate) {
    setIsLate(false);
  }
  useEffect(() => {
    if (!isWaiting) {
      return;
    }
    const timer = setTimeout(() => setIsLate(true), LATE_MS);
    return () => clearTimeout(timer);
  }, [isWaiting]);
  return isWaiting && isLate;
}

// The hand of the player before the vote: while the player points at “Pull it”, he lays it on the grip of the lever,
// and he takes it back after that. He never pulls it before the vote.
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { PULL_BACK_MS } from "../motion/effects.js";
import { prefersReducedMotion } from "../motion/timing.js";

// The frame of the player (PLAYER_FRAMES) with the hand on the grip, and the lever still left.
const GRIP_FRAME = 3;
// How long each frame on the way shows.
const STEP_MS = 35;
// A mouse that only passes moves nothing. A finger means it, so there he reaches at once.
const START_MS = 100;
const canHover = () => matchMedia("(hover: hover)").matches;

// isPointed: the player points at “Pull it”, and an answer counts now. isPulled: the lever is on its way over, or it is
// there. isRewound: a rewind put the lever back, so the hand is where it was at the vote, and goes on from there.
// Returns the frame of the player to show. During a pull it stays as it was at the vote, so the pull goes on from there.
export default function useReach({ isPointed, isPulled, isRewound }) {
  const [frame, setFrame] = useState(0);
  const [wasPulled, setWasPulled] = useState(isPulled);
  // After a vote that failed, the lever goes back and he lets it go. Until then the hand stays down.
  const isFreeAt = useRef(0);
  if (wasPulled !== isPulled) {
    setWasPulled(isPulled);
    if (!isPulled && !isRewound) {
      setFrame(0);
    }
  }
  useLayoutEffect(() => {
    if (!isPulled) {
      return;
    }
    return () => {
      isFreeAt.current = performance.now() + PULL_BACK_MS;
    };
  }, [isPulled]);

  // One step at a time, from the frame where the hand is now. A change of mind only turns the way of the next step, so
  // nothing starts over and nothing piles up.
  const goal = isPointed ? GRIP_FRAME : 0;
  useEffect(() => {
    if (isPulled || frame === goal) {
      return;
    }
    const startMs = canHover() ? START_MS : 0;
    const waitMs = frame === 0 ? Math.max(startMs, isFreeAt.current - performance.now()) : STEP_MS;
    const nextFrame = prefersReducedMotion() ? goal : frame + Math.sign(goal - frame);
    const timer = setTimeout(() => setFrame(nextFrame), waitMs);
    return () => clearTimeout(timer);
  }, [frame, goal, isPulled]);

  return frame;
}

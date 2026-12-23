// The hand of the player before the vote: while the player points at “Pull it”, he lays it on the grip of the lever,
// and he takes it back after that. He never pulls it before the vote.
import { useEffect, useState } from "react";
import { prefersReducedMotion } from "../motion/timing.js";

// The frame of the player (PLAYER_FRAMES) with the hand on the grip, and the lever still left.
const GRIP_FRAME = 3;
// How long each frame on the way shows.
const STEP_MS = 35;
// A mouse that only passes moves nothing. A finger means it, so there he reaches at once.
const START_MS = 100;
const canHover = () => matchMedia("(hover: hover)").matches;

// isPointed: the player points at “Pull it”, and an answer counts now. isPulled: the lever is on its way over, or it is
// there. isLeverReturning: it goes back after a vote that failed, and the hand stays down until it is there.
// isRewound: a rewind put the lever back, so the hand is where it was at the vote, and goes on from there.
// Returns the frame of the player to show. During a pull it stays as it was at the vote, so the pull goes on from there.
export default function useReach({ isPointed, isPulled, isLeverReturning, isRewound }) {
  const [frame, setFrame] = useState(0);
  const [wasPulled, setWasPulled] = useState(isPulled);
  if (wasPulled !== isPulled) {
    setWasPulled(isPulled);
    if (!isPulled && !isRewound) {
      setFrame(0);
    }
  }

  // One step at a time, from the frame where the hand is now. A change of mind only turns the way of the next step, so
  // nothing starts over and nothing piles up.
  const goal = isPointed ? GRIP_FRAME : 0;
  const canMove = !isPulled && !isLeverReturning;
  useEffect(() => {
    if (!canMove || frame === goal) {
      return;
    }
    const startMs = canHover() ? START_MS : 0;
    const waitMs = frame === 0 ? startMs : STEP_MS;
    const nextFrame = prefersReducedMotion() ? goal : frame + Math.sign(goal - frame);
    const timer = setTimeout(() => setFrame(nextFrame), waitMs);
    return () => clearTimeout(timer);
  }, [frame, goal, canMove]);

  return frame;
}

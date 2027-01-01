// When the people on the tracks speak: a fright when the player points at their answer. The voice of each doll:
// voices.js. How a sound plays: sounds.js.
import { playSound } from "../../../sounds.js";

// One touch gives one fright, as one unbroken sound. Only the start of a voice belongs to the scared face: it
// speaks to its end, also when the player points away before.
// The next fright comes at least this long after the last one, so a fast mouse over both answers does
// not make a stutter. A touch that ends before its turn gets no fright.
const FEAR_GAP_MS = 200;
// In a row, each person starts this much after the one before. More than this sounds like a stutter.
const NEXT_VOICE_MS = 15;
// A voice that still speaks when the next one starts goes softly into it.
const VOICE_FADE_SECONDS = 0.12;
// Nobody says a thing twice in the same way: the pitch changes by chance, at most this much.
const PITCH_CHANGE = 0.015;

let lastFearTime = -FEAR_GAP_MS;
let fadeOutVoices = () => {};

// Everybody on a track speaks at once, each with the own voice.
// The more people, the softer each of them, so a row is not louder than one person.
// Returns a function that fades them all out.
function playTogether(voices) {
  const loudness = voices.length ** -0.6;
  const fadeOuts = voices.map(({ name, file, pitch }, index) =>
    playSound(`${file}-scared`, {
      who: name,
      loudness,
      speed: pitch * (1 + PITCH_CHANGE * (2 * Math.random() - 1)),
      delay: (index * NEXT_VOICE_MS) / 1000,
    }),
  );
  return (seconds) => fadeOuts.forEach((fadeOut) => fadeOut(seconds));
}

// The people that the player points at get scared. voices: see getVoices in voices.js, empty for a thing.
// Returns a function for the moment when the player points away: a fright that still waits does not come.
export function scarePeople(voices) {
  if (voices.length === 0) {
    return () => {};
  }
  let waitingFrame = null;
  const waitingVoices = setTimeout(
    () => {
      // The voices start with a frame: the first one with the new face, also on a slow computer.
      waitingFrame = requestAnimationFrame(() => {
        fadeOutVoices(VOICE_FADE_SECONDS);
        fadeOutVoices = playTogether(voices);
        lastFearTime = performance.now();
      });
    },
    lastFearTime + FEAR_GAP_MS - performance.now(),
  );
  return () => {
    clearTimeout(waitingVoices);
    cancelAnimationFrame(waitingFrame);
  };
}

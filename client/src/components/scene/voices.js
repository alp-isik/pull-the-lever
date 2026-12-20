// The voice of each doll. Plain JavaScript without React, so the tests can run it without a browser.
import { isThing } from "./cast.js";

// file: which recordings the doll speaks with (assets/sounds/voices/). pitch: how high it speaks, where
// 1 is as in the file. The game plays the file faster for a higher voice, as a small person also has a
// smaller mouth and speaks faster. Dolls that stand together have another file, or a pitch that is
// easy to tell apart. Every grown woman speaks higher than every man, also than a young one, or the
// player takes her for a man.
const VOICES = {
  villain: { file: "deep", pitch: 0.86 },
  homeless: { file: "deep", pitch: 0.9 },
  boss: { file: "deep", pitch: 0.95 },
  robber: { file: "deep", pitch: 1 },
  dad: { file: "deep", pitch: 1.05 },
  prisoner: { file: "deep", pitch: 1.1 },
  firefighter: { file: "deep", pitch: 1.16 },
  worker: { file: "deep", pitch: 1.22 },

  ceo: { file: "man", pitch: 0.84 },
  scientist: { file: "man", pitch: 0.88 },
  "doll-6": { file: "man", pitch: 0.92 },
  surgeon: { file: "man", pitch: 0.96 },
  "doll-1": { file: "man", pitch: 1 },
  "doll-5": { file: "man", pitch: 1.08 },
  teacher: { file: "man", pitch: 1.15 },

  "influencer-2": { file: "young", pitch: 0.74 },
  you: { file: "young", pitch: 0.78 },
  "doll-3": { file: "young", pitch: 0.82 },
  "influencer-3": { file: "young", pitch: 0.86 },
  teenager: { file: "young", pitch: 0.9 },

  beggar: { file: "woman", pitch: 1.04 },
  mother: { file: "woman", pitch: 1.075 },
  "doll-4": { file: "woman", pitch: 1.11 },
  pregnant: { file: "woman", pitch: 1.145 },
  nurse: { file: "woman", pitch: 1.18 },
  "doll-2": { file: "woman", pitch: 1.215 },
  selfie: { file: "woman", pitch: 1.25 },
  "influencer-1": { file: "woman", pitch: 1.285 },

  old: { file: "old", pitch: 1.16 },
  grandma: { file: "old", pitch: 1.24 },

  child: { file: "child", pitch: 1 },
  baby: { file: "baby", pitch: 1 },
  dog: { file: "dog", pitch: 1 },
};

// How long the relief of each file is heard, in seconds: the middle of its versions.
const RELIEF_SECONDS = {
  deep: 0.68,
  man: 0.65,
  young: 0.68,
  woman: 0.73,
  old: 0.73,
  child: 0.62,
  baby: 0.51,
  dog: 0.51,
};

// How long a doll breathes out. A higher voice is also shorter. voice: see getVoices.
export function getReliefSeconds({ file, pitch }) {
  return RELIEF_SECONDS[file] / pitch;
}

// Relief waits a moment: a mouse on its way to the other answer is not away yet, and a finger that
// taps goes up just before the click.
export const RELIEF_WAIT_MS = 50;
// In a row, each person starts this much after the one before. More than this sounds like a stutter.
export const NEXT_VOICE_MS = 15;

// When the same doll stands on a track more than once, the next ones are other people: their pitch
// is this much higher or lower.
const TWIN_PITCHES = [1, 0.93, 1.07, 0.965, 1.12];

// The voices of the dolls on a track, left to right, as { name, file, pitch }. A thing has none.
// names: what getCast returns (cast.js).
export function getVoices(names) {
  if (isThing(names[0])) {
    return [];
  }
  return names.map((name, index) => {
    const twinsBefore = names.slice(0, index).filter((other) => other === name).length;
    const { file, pitch } = VOICES[name];
    return { name, file, pitch: pitch * TWIN_PITCHES[twinsBefore] };
  });
}

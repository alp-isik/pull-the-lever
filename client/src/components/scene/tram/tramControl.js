// Joins the button in the header (TramButton.jsx) to the scene of the page, which changes the tram (useTramChange.js).
import { useLayoutEffect, useSyncExternalStore } from "react";

// control: what the scene can do now, as { press, load }: change the tram, and load what the next one brings. null while
// the tram can not change. isHidden: the page has no scene now.
const OFF = { control: null, isHidden: false };
const NO_SCENE = { control: null, isHidden: true };
let state = OFF;
const listeners = new Set();

function show(newState) {
  state = newState;
  listeners.forEach((listener) => listener());
  return () => {
    // The scene of the next question can be there already.
    if (state === newState) {
      show(OFF);
    }
  };
}

// Returns a function that takes it back.
export const offerTramChange = (control) => show({ control, isHidden: false });

// For a page without a trolley to change.
export function useHiddenTramButton() {
  useLayoutEffect(() => show(NO_SCENE), []);
}

function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useTramControl() {
  return useSyncExternalStore(subscribe, () => state);
}

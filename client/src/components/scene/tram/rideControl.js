// Joins the button in the header (RideButton.jsx) to the scene of the page, which plays the ride (useTramChange.js).
import { useSyncExternalStore } from "react";

// control: what the scene can do now, as { press, load }: start the ride or make it hurry, and load what the next tram
// brings. null while the tram can not change. isHidden: the page has no scene now.
const OFF = { control: null, isHidden: false };
const HIDDEN = { control: null, isHidden: true };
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

// Both return a function that takes it back.
export const offerRide = (control) => show({ control, isHidden: false });
export const hideRide = () => show(HIDDEN);

function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useRideControl() {
  return useSyncExternalStore(subscribe, () => state);
}

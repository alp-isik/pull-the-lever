// The kinds of things that can stand on a track (lineup.js). Each kind has one file that says how
// it looks (Component) and what happens when the tram hits it (animateHit).
import Car, { animateCarHit } from "./Car.jsx";
import Doll, { animateDollHit } from "./Doll.jsx";
import MoneyBag, { animateBagHit } from "./MoneyBag.jsx";

export const KINDS = {
  doll: { Component: Doll, animateHit: animateDollHit },
  car: { Component: Car, animateHit: animateCarHit },
  bag: { Component: MoneyBag, animateHit: animateBagHit },
};

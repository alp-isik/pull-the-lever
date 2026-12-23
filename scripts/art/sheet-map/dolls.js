// The sheets with the dolls (cut/dolls.js).

// The light spots on the green clothes beat red and blue by up to about 100, so the green around a doll must
// beat them by more than this (keyGreen in tools/sheet-tools.js).
export const CLOTHES_LEAD = 110;

// The dolls: for each group one sheet for each picture, with the same dolls in reading order.
// folder: "tied" for the people on a track, who lie across the rails, or "untied" for the player at the
// lever and the passengers in the tram, who stand. An untied doll also has the steps of its hands.
// first: where the group starts on a sheet with more dolls, for each picture that does not start at the
// first one.
// unitsPerPixel: how many scene units one pixel of the scared sheet is. The other living ones get the length of
// the scared doll.
// deadUnitsPerPixel: the same for the dead sheet, where a tied doll shows its full length. Without it, the
// dead doll is as long as the scared one.
// paints: when they are not SKIN_PAINTS.
// bloodless: the dolls that lie there without blood.
// gap: how many empty columns lie between two dolls at least, when it is less than 20.
export const DOLL_GROUPS = [
  {
    folder: "tied",
    names: ["mother", "child", "dad", "baby", "dog"],
    sheets: getTiedSheets("family"),
    unitsPerPixel: 0.213,
    deadUnitsPerPixel: 0.228,
    paints: [],
    bloodless: ["child", "baby", "dog"],
    gap: 10,
  },
  {
    folder: "tied",
    names: ["doll-1", "doll-2", "doll-3", "doll-4", "doll-5", "doll-6"],
    sheets: getTiedSheets("plain"),
    unitsPerPixel: 0.225,
    deadUnitsPerPixel: 0.25,
  },
  {
    folder: "tied",
    names: ["prisoner", "robber", "surgeon", "scientist", "old"],
    sheets: getTiedSheets("roles-1"),
    unitsPerPixel: 0.19,
    deadUnitsPerPixel: 0.25,
  },
  {
    folder: "tied",
    names: ["teacher", "nurse", "firefighter", "grandma", "beggar"],
    sheets: getTiedSheets("roles-2"),
    unitsPerPixel: 0.192,
    deadUnitsPerPixel: 0.25,
  },
  {
    folder: "tied",
    names: ["villain", "worker", "selfie", "pregnant", "homeless", "ceo"],
    sheets: getTiedSheets("roles-3"),
    unitsPerPixel: 0.21,
    deadUnitsPerPixel: 0.25,
  },
  {
    folder: "tied",
    names: ["boss", "teenager", "influencer-1", "influencer-2", "influencer-3", "you"],
    sheets: getTiedSheets("roles-4"),
    unitsPerPixel: 0.192,
    deadUnitsPerPixel: 0.25,
  },
  {
    // The passengers: the plain people of the lower track (cast.js). doll-1 is never one of them.
    folder: "untied",
    names: ["doll-2", "doll-3", "doll-4", "doll-5", "doll-6"],
    sheets: {
      calm: "round9/plain-calm",
      quarter: "round9/plain-quarter",
      half: "round9/plain-half",
      threequarter: "round9/plain-threequarter",
      scared: "round9/plain-worried",
      crying: "round9/plain-crying",
      dead: "round9/plain-dead",
    },
    first: { calm: 1, quarter: 1, half: 1, threequarter: 1, scared: 1, crying: 1, dead: 1 },
    unitsPerPixel: 0.267,
  },
  {
    // The player without the lever, as tall as in the player frames.
    folder: "untied",
    names: ["you"],
    sheets: {
      calm: "round8/you",
      quarter: "round9/you-quarter",
      half: "round8/you",
      threequarter: "round9/you-threequarter",
      scared: "round8/you",
      crying: "round8/you",
      dead: "round8/you",
    },
    first: { half: 1, scared: 2, crying: 3, dead: 4 },
    unitsPerPixel: 0.285,
  },
];

// The tied sheets of a group: 2 coils on the chest with a knot, 2 at the elbows, 2 at the ankles. The
// dead keep the same rope.
function getTiedSheets(group) {
  const states = ["calm", "scared", "relieved", "watching", "crying", "dead"];
  return Object.fromEntries(states.map((state) => [state, `round30/tied-${group}-${state}`]));
}

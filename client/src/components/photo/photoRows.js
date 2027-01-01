// Who stands where in the group photo of the end screen: the dolls in rows, like a class.

// All of these stand in front, or the row before them would hide them.
const SMALL_ROLES = ["dog", "child", "baby"];
// One of each of these stands with them, as long as there is room: whom the player knows, and who looks special.
const FRONT_ROLES = [
  "mother",
  "ex",
  "brother",
  "husband",
  "grandma",
  "boss",
  "robot",
  "old",
  "teenager",
  "beggar",
  "ceo",
  "homeless",
  "dad",
];

// The dolls that stand in front, at most this many: the player or another tall one for the middle, then the small ones,
// those with the most copies first.
function pickFront(dolls, length) {
  const you = dolls.filter(({ role }) => role === "you");
  const small = SMALL_ROLES.map((role) => dolls.filter((doll) => doll.role === role))
    .sort((a, b) => b.length - a.length)
    .flat();
  const known = FRONT_ROLES.map((role) => dolls.find((doll) => doll.role === role)).filter(Boolean);
  const middle = you[0] ?? known[0];
  const front = [middle, ...you, ...small, ...known].filter(Boolean);
  return [...new Set(front)].slice(0, length);
}

// The places of a row, from its middle out: the middle one, then every second one from the one next to it, and then
// the others. So copies of the first small one never stand next to each other.
function getPlacesFromMiddle(length) {
  const middle = Math.ceil(length / 2) - 1;
  const isNext = (place) => (place - middle) % 2 !== 0;
  const outwards = Array.from({ length }, (_, place) => place).sort(
    (a, b) => Math.abs(a - middle) - Math.abs(b - middle),
  );
  const others = outwards.filter((place) => !isNext(place));
  return [others[0], ...outwards.filter(isNext), ...others.slice(1)];
}

// The doll of rest for a free place: the one with the most copies left, or they would all end up in the last row. A copy
// of a doll beside the place comes last, and one of a doll near it just before that.
// beside, near: the dolls there. A place that is still free is null or undefined.
function findBestDoll(rest, beside, near) {
  const hasCopy = (dolls, name) => dolls.some((doll) => doll?.name === name);
  const rate = ({ name }) => {
    let points = rest.filter((doll) => doll.name === name).length;
    if (hasCopy(near, name)) {
      points -= 100;
    }
    if (hasCopy(beside, name)) {
      points -= 1000;
    }
    return points;
  };
  return rest.reduce((best, doll) => (rate(doll) > rate(best) ? doll : best));
}

const countTwins = (row) => row.filter(({ name }, place) => name === row[place + 1]?.name).length;

// The last places of a row get what is left, which can be the same doll twice. Then the second one changes places with
// a doll of the row, so that no two of the same stand together.
function splitTwins(row) {
  if (countTwins(row) === 0) {
    return row;
  }
  const twin = row.findIndex(({ name }, place) => name === row[place + 1]?.name) + 1;
  const swaps = row.map((doll, place) => row.with(place, row[twin]).with(twin, doll));
  return swaps.find((swap) => countTwins(swap) === 0) ?? row;
}

// Puts the dolls in rows, the one in front first. A doll never stands next to or right behind the same
// doll while another one is left, so five strangers of a kind do not look like a mistake.
export function makeRows(dolls, rowCount) {
  const rest = [...dolls];
  const take = (doll) => rest.splice(rest.indexOf(doll), 1)[0];
  const rows = [];
  for (let row = 0; row < rowCount; row++) {
    const length = Math.ceil(rest.length / (rowCount - row));
    const places = Array(length).fill(null);
    if (row === 0) {
      const fromMiddle = getPlacesFromMiddle(length);
      pickFront(dolls, length).forEach((doll, index) => (places[fromMiddle[index]] = take(doll)));
    }
    for (const place of places.keys()) {
      if (places[place]) {
        continue;
      }
      const inFront = rows[row - 1] ?? [];
      const beside = [places[place - 1], places[place + 1]];
      const near = [places[place - 2], ...inFront.slice(Math.max(0, place - 1), place + 2)];
      places[place] = take(findBestDoll(rest, beside, near));
    }
    rows.push(row === 0 ? places : splitTwins(places));
  }
  return rows;
}

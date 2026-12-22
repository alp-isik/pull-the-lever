// Compares the answers of two players. Plain JavaScript without React, so the tests can run it without a browser.

const MOST_FIGHTS = 3;

// Both: a Map of the key of a dilemma to the position of the picked option (getAnswers in friendLink.js).
// Only the dilemmas that both answered count: the game can have changed between the two.
export function compareAnswers(mine, theirs) {
  const shared = [...mine.keys()].filter((key) => theirs.has(key));
  const agreed = shared.filter((key) => mine.get(key) === theirs.get(key));
  return { total: shared.length, agreed: agreed.length };
}

function isPersonal({ options }) {
  return options.some(({ trackLabel }) => /^your?\b/i.test(trackLabel));
}

// How far the other players are from a split. In a dilemma with few votes nobody knows.
function getDistanceFromSplit({ category, agreePercent }) {
  return category === "notEnoughData" ? 0 : Math.abs(agreePercent - 50);
}

// The dilemmas that the two answered in a different way, the biggest fight first:
// 1. The ones about somebody or something of your own, such as "Your mom".
// 2. The ones where one of the two is the most alone with the answer.
// 3. The later ones, which are harder.
// A fight about the same two tracks as one before it goes to the end.
// dilemmas: the list with the picks of the player. picks: from the summary, with how the others voted.
// Returns { fights, count }: at most MOST_FIGHTS of them, each as { dilemma, pick }, and how many there are.
export function findFights(dilemmas, picks, theirAnswers) {
  const fights = dilemmas.flatMap((dilemma, index) => {
    const pick = picks.find(({ dilemmaId }) => dilemmaId === dilemma.id);
    const theirPosition = theirAnswers.get(dilemma.key);
    if (!pick || theirPosition === undefined || theirPosition === pick.pickedPosition) {
      return [];
    }
    return [{ dilemma, pick, index }];
  });
  fights.sort(
    (first, second) =>
      isPersonal(second.dilemma) - isPersonal(first.dilemma) ||
      getDistanceFromSplit(second.pick) - getDistanceFromSplit(first.pick) ||
      second.index - first.index,
  );

  const seenTracks = new Set();
  const repeats = [];
  const others = [];
  for (const { dilemma, pick } of fights) {
    const tracks = dilemma.options.map(({ trackLabel }) => trackLabel).join(" | ");
    (seenTracks.has(tracks) ? repeats : others).push({ dilemma, pick });
    seenTracks.add(tracks);
  }
  return { fights: [...others, ...repeats].slice(0, MOST_FIGHTS), count: fights.length };
}

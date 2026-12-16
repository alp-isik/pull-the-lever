// A share of the votes as text. The server rounds each share to a whole percent, so 1 vote of 300
// comes as 0. "0%" is true only for an option with no votes. With votes, the text is "less than 1%".

// True when an option has votes, but its percent rounded to 0.
export function isUnderOnePercent(percent, votes) {
  if (percent === 0 && votes > 0) {
    return true;
  }
  return false;
}

// "12%", or "less than 1%".
export function formatPercent(percent, votes) {
  if (isUnderOnePercent(percent, votes)) {
    return "less than 1%";
  }
  return `${percent}%`;
}

// The start of a sentence about a hot take: "Only 12%", or "Less than 1%".
export function formatSmallPercent(percent, votes) {
  if (isUnderOnePercent(percent, votes)) {
    return "Less than 1%";
  }
  return `Only ${percent}%`;
}

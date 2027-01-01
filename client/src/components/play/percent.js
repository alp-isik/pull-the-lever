// A share of the votes as text. The server rounds each share to a whole percent, so 1 vote of 300
// comes as 0, and 300 votes of 301 come as 100. "0%" is true only for an option with no votes, and
// "100%" only for an option with all the votes. Else the text is "less than 1%" or "more than 99%".

// True when an option has votes, but its percent rounded to 0.
export function isUnderOnePercent(percent, votes) {
  if (percent === 0 && votes > 0) {
    return true;
  }
  return false;
}

// True when an option's percent rounded to 100, but another option has votes.
export function isOverNinetyNinePercent(percent, votes, totalVotes) {
  if (percent === 100 && votes < totalVotes) {
    return true;
  }
  return false;
}

// "12%", "less than 1%" or "more than 99%".
export function formatPercent(percent, votes, totalVotes) {
  if (isUnderOnePercent(percent, votes)) {
    return "less than 1%";
  }
  if (isOverNinetyNinePercent(percent, votes, totalVotes)) {
    return "more than 99%";
  }
  return `${percent}%`;
}

// The start of a sentence: "12%", "Less than 1%" or "More than 99%".
export function formatPercentAtStart(percent, votes, totalVotes) {
  const text = formatPercent(percent, votes, totalVotes);
  return text.charAt(0).toUpperCase() + text.slice(1);
}

// The start of a sentence about a hot take: "Only 12%", or "Less than 1%".
export function formatSmallPercent(percent, votes) {
  if (isUnderOnePercent(percent, votes)) {
    return "Less than 1%";
  }
  return `Only ${percent}%`;
}

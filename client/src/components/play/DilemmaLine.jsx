// The line over the scene: the place that it shows, which dilemma it is, and if the game is against a friend. The game is
// blind, so it says nothing about the friend's answers.

// place: from PLACES. isPlaceShown: false on the way from one place into another. The new name takes its room then, so the
// number stands still when it shows.
// number: of this dilemma, from 1.
export default function DilemmaLine({ place, isPlaceShown, number, total, isAgainstFriend }) {
  // A phone has no room for the whole line with the friend, and a very big browser font none for the first word.
  const wideOnly = isAgainstFriend ? "max-sm:sr-only short-wide:sr-only" : "max-[19rem]:sr-only";
  return (
    // Darker than "muted": the tip of a tower can slide by behind it.
    <p className="relative z-2 text-center text-sm font-semibold whitespace-nowrap text-ink/75 tabular-nums max-sm:-order-2 max-[19rem]:whitespace-normal">
      <span
        className={isPlaceShown ? "visible transition-opacity duration-300" : "invisible opacity-0"}
      >
        {place.name}
        {place.country && <span className={wideOnly}>, {place.country}</span>}
        {" · "}
      </span>
      <span className="whitespace-nowrap">
        <span className={wideOnly}>Dilemma </span>
        {number} of {total}
      </span>
      {isAgainstFriend && " · Against your friend"}
    </p>
  );
}

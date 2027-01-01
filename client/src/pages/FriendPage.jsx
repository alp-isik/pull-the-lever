// The page behind the link of a friend. Before the player has answered every dilemma, it is the first screen of the game,
// and it says only that a friend asks: the game is played blind. After that, it compares the two.
import { useEffect, useState } from "react";
import { useLocation } from "react-router";
import { pageTexts } from "../../../shared/pageTexts.js";
import { getDilemmas, getPlayerSummary } from "../api.js";
import useLoad from "../browser/useLoad.js";
import usePageTitle from "../browser/usePageTitle.js";
import Comparison from "../components/friend/Comparison.jsx";
import DeadLink from "../components/friend/DeadLink.jsx";
import { readFriendLink } from "../components/friend/friendLink.js";
import { keepFriend } from "../components/friend/savedFriend.js";
import FrontScreen from "../components/front/FrontScreen.jsx";
import LoadError from "../components/LoadError.jsx";
import { describeGame, findUnansweredIndex } from "../components/play/dilemmaList.js";

const steps = [
  { title: "Play blind", text: "Your friend's answers stay hidden until the end." },
  { title: "Pick a track", text: "Leave it, or pull it. No right answers." },
  { title: "See where you differ", text: "How often you agree, and your biggest fights." },
];

export default function FriendPage() {
  usePageTitle(pageTexts.friend.title);
  const { hash } = useLocation();
  const friend = readFriendLink(hash);
  if (!friend) {
    return <DeadLink reason="broken" />;
  }
  // key: another link in the same tab starts again.
  return <FriendGame key={hash} hash={hash} friend={friend} />;
}

// The summary comes only after the last dilemma.
async function loadGame() {
  const dilemmas = await getDilemmas();
  const isFinished = findUnansweredIndex(dilemmas) === dilemmas.length;
  return { dilemmas, summary: isFinished ? await getPlayerSummary() : null };
}

function FriendGame({ hash, friend }) {
  // As loadGame returns it, or null while it loads.
  const [game, setGame] = useState(null);
  const { errorMessage, load } = useLoad(loadGame, setGame);

  const canCompare = game?.dilemmas.some(({ key }) => friend.answers.has(key));
  useEffect(() => {
    if (canCompare) {
      keepFriend(hash);
    }
  }, [canCompare, hash]);

  if (errorMessage) {
    return (
      <section className="pt-6">
        <LoadError message={errorMessage} onTryAgain={load} />
      </section>
    );
  }
  if (!game) {
    return <p className="pt-6 text-muted">Reading your friend's link…</p>;
  }
  if (!canCompare) {
    return <DeadLink reason="old" />;
  }
  if (game.summary) {
    return <Comparison friend={friend} dilemmas={game.dilemmas} picks={game.summary.picks} />;
  }
  return (
    <FrontScreen
      eyebrow="A friend wants to know"
      title="Would you do the same?"
      steps={steps}
      gameText={describeGame(game.dilemmas)}
    />
  );
}

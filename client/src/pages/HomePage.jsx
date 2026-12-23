import { useEffect, useState } from "react";
import { getDilemmas } from "../api.js";
import usePageTitle from "../browser/usePageTitle.js";
import { describeGameAgainstFriend } from "../components/friend/gameAgainstFriend.js";
import FrontScreen from "../components/front/FrontScreen.jsx";
import { countUnanswered, describeGame } from "../components/play/dilemmaList.js";

const steps = [
  { title: "Pick a track", text: "Leave it, or pull it. No right answers." },
  { title: "See the split", text: "Find out how many people chose the same as you." },
  {
    title: "Get your verdict",
    text: "At the end, see if you're mainstream or full of hot takes.",
  },
];

export default function HomePage() {
  // The front page has only the app name as its title.
  usePageTitle(null);
  const [gameText, setGameText] = useState("Play");
  // null without a friend whose link the player opened.
  const [friendGame, setFriendGame] = useState(null);

  useEffect(() => {
    getDilemmas()
      .then((dilemmas) => {
        setGameText(describeGame(dilemmas));
        setFriendGame(describeGameAgainstFriend(dilemmas, countUnanswered(dilemmas)));
      })
      // Without an answer it stays "Play", which goes on with the game too.
      .catch(() => {});
  }, []);

  return (
    <FrontScreen
      eyebrow={
        friendGame ? `${friendGame.title}: ${friendGame.toGo}` : "A game of trolley problems"
      }
      title="Would you pull the lever?"
      steps={steps}
      gameText={gameText}
    />
  );
}

import { useEffect, useState } from "react";
import { getDilemmas } from "../api.js";
import usePageTitle from "../browser/usePageTitle.js";
import FrontScreen from "../components/front/FrontScreen.jsx";
import { describeGame } from "../components/play/dilemmaList.js";

const steps = [
  { title: "Pick a track", text: "Leave it, or pull it. No right answers." },
  { title: "See the split", text: "Find out how many people chose the same as you." },
  {
    title: "Get your verdict",
    text: "At the end, see if you are mainstream or full of hot takes.",
  },
];

export default function HomePage() {
  // The front page has only the app name as its title.
  usePageTitle(null);
  const [gameText, setGameText] = useState("Play");

  useEffect(() => {
    getDilemmas()
      .then((dilemmas) => setGameText(describeGame(dilemmas)))
      // Without an answer it stays "Play", which goes on with the game too.
      .catch(() => {});
  }, []);

  return (
    <FrontScreen
      eyebrow="A game of trolley problems"
      title="Would you pull the lever?"
      steps={steps}
      gameText={gameText}
    />
  );
}

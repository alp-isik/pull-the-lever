import { useEffect, useState } from "react";
import { getDilemmas } from "../api.js";
import usePageTitle from "../browser/usePageTitle.js";
import { getAnswers } from "../components/friend/friendLink.js";
import { isAgainstFriend } from "../components/friend/gameAgainstFriend.js";
import FrontScreen from "../components/front/FrontScreen.jsx";
import { countUnanswered, describeGame, getPicks } from "../components/play/dilemmaList.js";

const EYEBROW = "A game of trolley problems";

const steps = [
  { title: "Pick a track", text: "Leave it, or pull it. No right answers." },
  { title: "See the split", text: "Find out how many people chose the same as you." },
  {
    title: "Get your verdict",
    text: "At the end, see if you're mainstream or full of hot takes.",
  },
];

function describeFriendGame(dilemmas) {
  const toGo = countUnanswered(dilemmas);
  return `Against your friend: ${toGo === 0 ? "all done" : `${toGo} to go`}`;
}

export default function HomePage() {
  // The front page has only the app name as its title.
  usePageTitle(null);
  // null until the server answers.
  const [dilemmas, setDilemmas] = useState(null);

  useEffect(() => {
    getDilemmas()
      .then(setDilemmas)
      // Without an answer the button stays "Play", which goes on with the game too.
      .catch(() => {});
  }, []);

  const picks = dilemmas ? getPicks(dilemmas) : [];

  return (
    <FrontScreen
      eyebrow={dilemmas && isAgainstFriend(dilemmas) ? describeFriendGame(dilemmas) : EYEBROW}
      title="Would you pull the lever?"
      steps={steps}
      gameText={dilemmas ? describeGame(dilemmas) : "Play"}
      answers={picks.length > 0 ? getAnswers(picks) : null}
      isFinished={picks.length > 0 && countUnanswered(dilemmas) === 0}
    />
  );
}

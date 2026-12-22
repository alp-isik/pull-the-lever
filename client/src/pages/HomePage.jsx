import { useEffect, useState } from "react";
import { Link } from "react-router";
import { pagePaths } from "../../../shared/pagePaths.js";
import { getDilemmas } from "../api.js";
import useIsAppRunning from "../browser/useIsAppRunning.js";
import usePageTitle from "../browser/usePageTitle.js";
import PrivacyLink from "../components/PrivacyLink.jsx";
import ReportLink from "../components/ReportLink.jsx";
import PaintedScene from "../components/scene/PaintedScene.jsx";
import { getTram } from "../components/scene/tram/trams.js";
import {
  gameButton,
  largeSecondaryButton,
  pageTitle,
  quietLink,
  quietLinks,
  sceneBox,
  skyRoom,
} from "../styles/classes.js";

const CODE_URL = "https://github.com/alp-isik/pull-the-lever";
const INSPIRATION_URL = "https://neal.fun/absurd-trolley-problems/";
// The full credit of the music, with its license, is in the README.
const MUSIC_URL = `${CODE_URL}#credits`;

const steps = [
  { title: "Pick a track", text: "Leave it, or pull it. No right answers." },
  { title: "See the split", text: "Find out how many people chose the same as you." },
  {
    title: "Get your verdict",
    text: "At the end, see if you are mainstream or full of hot takes.",
  },
];

// The classic trolley problem: five people straight ahead, one on the side track.
const classicStakes = {
  top: { label: "", people: 5 },
  bottom: { label: "", people: 1 },
};

// The text of the main button, from the dilemma list with the player's answers.
function describeGame(dilemmas) {
  const answered = dilemmas.filter((dilemma) => dilemma.pickedOptionId !== null).length;
  if (answered === 0) {
    return "Play";
  }
  if (answered === dilemmas.length) {
    return "See your verdict";
  }
  return `Continue (${answered} of ${dilemmas.length})`;
}

export default function HomePage() {
  // The front page has only the app name as its title.
  usePageTitle(null);
  const isAppRunning = useIsAppRunning();
  // The tram of the game that "Play" starts or goes on with. A click on it changes it.
  const [tram, setTram] = useState(getTram);
  const [gameText, setGameText] = useState("Play");

  useEffect(() => {
    getDilemmas()
      .then((dilemmas) => setGameText(describeGame(dilemmas)))
      // Without an answer it stays "Play", which goes on with the game too.
      .catch(() => {});
  }, []);

  return (
    <section className="flex flex-1 flex-col items-center justify-center gap-6 pt-4 text-center sm:pt-8 short:gap-3 short:pt-0">
      <div className="flex flex-col items-center gap-4 short:gap-1">
        <p className="text-sm font-bold tracking-widest text-muted uppercase">
          A game of trolley problems
        </p>
        <h1
          tabIndex={-1}
          className={`${pageTitle} max-w-2xl text-balance sm:text-6xl short:text-4xl`}
        >
          Would you pull the lever?
        </h1>
      </div>

      {/* On a phone the links at the bottom take 3 rows. The scene does not shrink for them: the page
          scrolls. */}
      <div className={`${sceneBox} ${skyRoom.underTitle} self-stretch not-short:max-sm:min-h-42`}>
        {isAppRunning && <PaintedScene stakes={classicStakes} tram={tram} onTramChange={setTram} />}
      </div>

      <div className="flex flex-wrap justify-center gap-3">
        <Link to={pagePaths.play} className={gameButton}>
          {gameText}
        </Link>
        <Link to={pagePaths.suggest} className={largeSecondaryButton}>
          Suggest a dilemma
        </Link>
      </div>

      <ol className="grid w-full gap-4 pt-2 text-left sm:grid-cols-3">
        {steps.map((step, index) => (
          <li key={step.title} className="flex gap-3">
            <span className="station-sign shrink-0 font-bold">{index + 1}</span>
            <span>
              <span className="block font-semibold">{step.title}</span>
              <span className="text-sm text-muted">{step.text}</span>
            </span>
          </li>
        ))}
      </ol>

      {/* It uses a part of the empty room around it, so it fits on one line and the scene gets only a bit smaller. */}
      <footer className={`${quietLinks} -mt-2 -mb-4 lg:-mx-8 short:mt-0`}>
        <span className="py-1">Made by Alp Işık</span>
        <a href={CODE_URL} className={quietLink}>
          Code on GitHub
        </a>
        <span className="py-1">
          Inspired by{" "}
          <a href={INSPIRATION_URL} className={quietLink}>
            Absurd Trolley Problems
          </a>
        </span>
        <span className="py-1">
          Music by{" "}
          <a href={MUSIC_URL} className={quietLink}>
            Kevin MacLeod
          </a>
        </span>
        <PrivacyLink />
        <ReportLink from="home" />
      </footer>
    </section>
  );
}

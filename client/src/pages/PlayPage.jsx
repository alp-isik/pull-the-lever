// The page of the game: it loads the dilemmas and plays the music. Game.jsx plays the questions and shows the end screen.
import { useEffect, useState } from "react";
import { pageTexts } from "../../../shared/pageTexts.js";
import { getDilemmas } from "../api.js";
import useLoad from "../browser/useLoad.js";
import usePageTitle from "../browser/usePageTitle.js";
import LoadError from "../components/LoadError.jsx";
import Game from "../components/play/Game.jsx";
import { preloadScene } from "../components/scene/pictures/loading.js";
import { getTram } from "../components/scene/tram/trams.js";
import { startMusic, stopMusic } from "../sounds.js";

export default function PlayPage() {
  usePageTitle(pageTexts.play.title);
  // The scene's images start to load while the dilemmas load.
  preloadScene(getTram());
  // null while they load.
  const [dilemmas, setDilemmas] = useState(null);
  const { errorMessage, load } = useLoad(getDilemmas, setDilemmas);

  // The music plays on this page and its end screen.
  useEffect(() => {
    startMusic();
    return stopMusic;
  }, []);

  if (errorMessage) {
    return (
      <section className="pt-6">
        <LoadError message={errorMessage} onTryAgain={load} />
      </section>
    );
  }
  if (!dilemmas) {
    return <p className="pt-6 text-muted">Loading the tracks…</p>;
  }
  return <Game loadedDilemmas={dilemmas} />;
}

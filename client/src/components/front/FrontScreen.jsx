// The first screen of the game: the title over the painted scene, the big button, the three steps and the links. The
// front page shows it, and so does the link of a friend, in other words.
import { useRef, useState } from "react";
import { Link } from "react-router";
import { pagePaths } from "../../../../shared/pagePaths.js";
import useIsAppRunning from "../../browser/useIsAppRunning.js";
import {
  bigButtons,
  gameButton,
  largeSecondaryButton,
  pageTitle,
  quietLink,
  quietLinks,
  sameSpot,
  sceneBox,
  skyRoom,
} from "../../styles/classes.js";
import PrivacyLink from "../PrivacyLink.jsx";
import ReportLink from "../ReportLink.jsx";
import EmptyScene from "../scene/EmptyScene.jsx";
import PaintedScene from "../scene/PaintedScene.jsx";
import { PicturesToLoad } from "../scene/pictures/sprites.js";
import useArePicturesThere from "../scene/pictures/useArePicturesThere.js";
import { PICTURES_TEXT } from "../scene/pictures/useSlowPictures.js";
import { getTram } from "../scene/tram/trams.js";

const CODE_URL = "https://github.com/alp-isik/pull-the-lever";
const INSPIRATION_URL = "https://neal.fun/absurd-trolley-problems/";
// The full credit of the music, with its license, is in the README.
const MUSIC_URL = `${CODE_URL}#credits`;

// The classic trolley problem: five people straight ahead, one on the side track.
const classicStakes = {
  top: { label: "", people: 5 },
  bottom: { label: "", people: 1 },
};

// The small line over the title while the pictures load. After 2 seconds it says so (index.css), also before the app
// is there.
function WaitingLine({ text }) {
  return (
    <span className={sameSpot}>
      <span className="gone-when-late">{text}</span>
      <span className="there-when-late">{PICTURES_TEXT}</span>
    </span>
  );
}

// eyebrow: the small line over the title. During a ride it says where the trolley goes. steps: three, each as
// { title, text }. gameText: of the big button.
export default function FrontScreen({ eyebrow, title, steps, gameText }) {
  const isAppRunning = useIsAppRunning();
  // Until then the scene is out of sight, no ride starts, and the pictures that nobody sees yet wait.
  const sceneRef = useRef(null);
  const isSceneWhole = useArePicturesThere(sceneRef, isAppRunning);
  // The tram of the game that the big button starts or goes on with. A ride changes it.
  const [tram, setTram] = useState(getTram);
  // From useTramChange.js, or null.
  const [ride, setRide] = useState(null);
  // Why the next tram does not come yet, or null.
  const [waitText, setWaitText] = useState(null);

  const line = ride ? `Off to ${ride.place}` : (waitText ?? eyebrow);
  return (
    <section className="flex flex-1 flex-col items-center justify-center gap-6 pt-4 text-center max-sm:gap-4 max-sm:pt-2 sm:pt-8 short:gap-3 short:pt-0 short-wide:grid short-wide:grid-cols-[minmax(0,1fr)_52%] short-wide:gap-x-5">
      <div className="relative z-1 flex flex-col items-center gap-4 short:gap-1 short-wide:col-start-2 short-wide:self-end">
        <p className="text-sm font-bold tracking-widest text-muted uppercase">
          {isSceneWhole ? line : <WaitingLine text={eyebrow} />}
        </p>
        <h1
          tabIndex={-1}
          className={`${pageTitle} max-w-2xl text-balance sm:text-6xl short:text-4xl`}
        >
          {title}
        </h1>
      </div>

      {/* On a phone the scene does not shrink for the steps and the links below: the page scrolls. It is as high as
          its land at the whole width of the phone (scene.css: 797 by 950 units), or as the whole screen of a phone on
          its side. */}
      <div
        className={`${sceneBox} ${skyRoom.behindTitle} self-stretch max-sm:min-h-[min(84vw,60dvh)] short-wide:row-span-2 short-wide:row-start-1 short-wide:mx-0 short-wide:min-h-[calc(100dvh-5rem)]`}
      >
        {!isSceneWhole && <EmptyScene />}
        {isAppRunning && (
          <div ref={sceneRef} className={isSceneWhole ? "" : "scene-unseen"}>
            <PicturesToLoad value={isSceneWhole ? "all" : "shown"}>
              <PaintedScene
                stakes={classicStakes}
                tram={tram}
                onTramChange={isSceneWhole ? setTram : null}
                onRide={setRide}
                onWait={isSceneWhole ? setWaitText : null}
              />
            </PicturesToLoad>
          </div>
        )}
      </div>

      <div className={`${bigButtons} short-wide:col-start-2 short-wide:grid short-wide:self-start`}>
        <Link to={pagePaths.play} className={gameButton}>
          {gameText}
        </Link>
        <Link to={pagePaths.suggest} className={largeSecondaryButton}>
          Suggest a dilemma
        </Link>
      </div>

      <ol className="grid w-full gap-4 pt-2 text-left sm:grid-cols-3 short-wide:col-span-2">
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
      <footer className={`${quietLinks} -mt-2 -mb-4 lg:-mx-8 short:mt-0 short-wide:col-span-2`}>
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

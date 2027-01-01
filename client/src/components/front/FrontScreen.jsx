// The first screen of the game: the title over the painted scene, the big button, the three steps and the links. The
// front page shows it, and so does the link of a friend, in other words.
import { useState } from "react";
import useIsAppRunning from "../../browser/useIsAppRunning.js";
import { pageTitle, sameSpot, sceneBox, skyRoom } from "../../styles/classes.js";
import EmptyScene from "../scene/EmptyScene.jsx";
import PaintedScene from "../scene/PaintedScene.jsx";
import { PicturesToLoad } from "../scene/pictures/sprites.js";
import { PICTURES_TEXT } from "../scene/pictures/usePictureWait.js";
import { getTram } from "../scene/tram/trams.js";
import Credits from "./Credits.jsx";
import FrontButtons from "./FrontButtons.jsx";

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

// eyebrow: the small line over the title. steps: three, each as
// { title, text }. gameText, answers, isFinished: see FrontButtons.jsx.
export default function FrontScreen({
  eyebrow,
  title,
  steps,
  gameText,
  answers = null,
  isFinished = false,
}) {
  const isAppRunning = useIsAppRunning();
  // Until then the scene is out of sight, no trolley changes, and the pictures that nobody sees yet wait.
  const [isSceneWhole, setIsSceneWhole] = useState(false);
  // The tram of the game that the big button starts or goes on with. The button in the header changes it.
  const [tram, setTram] = useState(getTram);
  // What the scene waits for, or null.
  const [waitText, setWaitText] = useState(null);

  return (
    <section className="flex flex-1 flex-col items-center justify-center gap-6 pt-4 text-center max-sm:gap-4 max-sm:pt-2 sm:pt-8 short:gap-3 short:pt-0 short-wide:grid short-wide:grid-cols-[minmax(0,1fr)_52%] short-wide:gap-x-5">
      <div className="relative z-1 flex flex-col items-center gap-4 short:gap-1 short-wide:col-start-2 short-wide:self-end">
        <p className="text-sm font-bold tracking-widest text-muted uppercase">
          {isSceneWhole ? (waitText ?? eyebrow) : <WaitingLine text={eyebrow} />}
        </p>
        <h1
          tabIndex={-1}
          className={`${pageTitle} max-w-2xl text-balance sm:text-6xl short:text-4xl`}
        >
          {title}
        </h1>
      </div>

      {/* On a phone the scene does not shrink for the steps and the links below: the page scrolls. It is as high as
          its land at the whole width of the phone (scene.css: 833 by 950 units), or as the whole screen of a phone on
          its side. */}
      <div
        className={`${sceneBox} ${skyRoom.behindTitle} self-stretch max-sm:min-h-[min(88vw,60dvh)] short-wide:row-span-2 short-wide:row-start-1 short-wide:mx-0 short-wide:min-h-[calc(100dvh-5rem)]`}
      >
        {isAppRunning ? (
          <PicturesToLoad value={isSceneWhole ? "all" : "shown"}>
            <PaintedScene
              stakes={classicStakes}
              tram={tram}
              onTramChange={isSceneWhole ? setTram : null}
              isWhole={isSceneWhole}
              onWhole={() => setIsSceneWhole(true)}
              onWait={setWaitText}
            />
          </PicturesToLoad>
        ) : (
          <EmptyScene />
        )}
      </div>

      <FrontButtons gameText={gameText} answers={answers} isFinished={isFinished} />

      <ol className="grid w-full gap-4 pt-2 text-left max-sm:pt-4 short:pt-3 sm:grid-cols-3 short-wide:col-span-2">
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

      <Credits />
    </section>
  );
}

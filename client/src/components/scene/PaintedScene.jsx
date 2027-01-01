// The painted scene of the front page and the Play page: a toy world with a tram, the lever of a turnout, and dolls tied
// up on two tracks. Nothing in it takes a press: buttons decide, and the picture only reacts. How its parts work
// together: docs/code-notes.md.
//
// Behind the stage is the sky (land/Sky.jsx), which stands still. The layers of the stage, from the back:
// 1. The grass and the tracks. They step down after a pull (geometry.js: STEP).
// 2. The backdrop: the painting of the tram's place (land/). It never steps down.
// 3. The sprites: the dolls (cast/), the tram (tram/) and the lever.
//
// Before the vote: cast/useFaces.js and tram/useTramChange.js. After it, and the rewind: motion/useDrive.js. "Next
// dilemma" mounts the scene again, one tile further: motion/useArrival.js.
import { useEffect, useEffectEvent, useId, useRef, useState } from "react";
import { getLineups, getRoundEnd } from "./cast/lineup.js";
import Lever from "./cast/Lever.jsx";
import Player from "./cast/Player.jsx";
import Shout from "./cast/Shout.jsx";
import ThrownLever from "./cast/ThrownLever.jsx";
import TrackItems from "./cast/TrackItems.jsx";
import useFaces from "./cast/useFaces.js";
import EmptyScene from "./EmptyScene.jsx";
import { EARLY_TRACK_START_X, SCENE_HEIGHT, STAGE, STEP, TILE_WIDTH } from "./geometry.js";
import Backdrop from "./land/Backdrop.jsx";
import Sky from "./land/Sky.jsx";
import { TileTracks, TrackPattern, TrackShades } from "./land/Tracks.jsx";
import { getCameraRests, getCameraTransform, getDropTransform } from "./motion/camera.js";
import useArrival from "./motion/useArrival.js";
import useDrive from "./motion/useDrive.js";
import { MOONLIGHT_MATRIX } from "./pictures/moonlight.js";
import usePictureWait, { PICTURES_TEXT } from "./pictures/usePictureWait.js";
import Tram from "./tram/Tram.jsx";
import useTramChange from "./tram/useTramChange.js";
import Wreck from "./tram/Wreck.jsx";
import useStaging, { getStaging } from "./useStaging.js";

// pickedSide: "top", "bottom" or null before the vote. A change back to null (a failed vote) puts everything back.
// hasPressedRewind: true from a press on "Rewind" until the next pick. While pickedSide is still there, the drive runs
// back.
// onRewound: runs when it is back, and takes pickedSide away.
// stakes: { top: { label, people }, bottom: { label, people } }.
// tram: the city (trams.js) of the tram and of the land behind the tracks.
// onTramChange: gets the new city. null while the tram can not change now. onTramPress: runs at each press for it.
// isWhole: false keeps the scene out of sight, with the plain place of EmptyScene.jsx there, until all its pictures can
// show at once. Then onWhole runs.
// onWait: gets a short text when pictures take long or a city did not load, and null when that is over.
// atRiskSide: the side the player points at before the vote, or null.
// waitingSide: the picked side while the tram can not go yet, or null. pickedSide comes when it goes.
// tile: which panorama tile this dilemma has, from 0. steps: how many steps down the tracks have gone in this game. With
// both, the grass stays in its place when the stage moves on to the next tile.
// previousRound: the round before, as { stakes, pickedSide, tram }, when the tram drives on from it, or null.
// onArrived: runs when the tram is there.
// act: what the people on a track do before the vote (acts.js), or null.
//
// When the player turns the phone and the staging changes with it, the scene mounts again. It then cuts to where it
// was: no tram drives the same way twice.
export default function PaintedScene(props) {
  const staging = useStaging();
  const [shown, setShown] = useState({ staging, isCut: false });
  if (shown.staging !== staging) {
    setShown({ staging, isCut: true });
  }
  const { isWhole = true } = props;
  return (
    <>
      {!isWhole && <EmptyScene />}
      <Scene key={shown.staging.name} {...props} isWhole={isWhole} isCut={shown.isCut} />
    </>
  );
}

// The grass, which moves up with the tracks. tile, steps: see PaintedScene.
function Ground({ tile, steps }) {
  return (
    <div className="scene-drop" style={{ transform: getDropTransform(0) }}>
      <div
        className="scene-ground"
        style={{
          "--ground-x": -(tile * TILE_WIDTH + STAGE.left),
          "--ground-y": -steps * STEP,
        }}
      />
    </div>
  );
}

// What the round before left on one side of the tram, in the tile before. side: "top" has the dolls behind the tram,
// "bottom" those in front of it, with the lever or the player, and the wreck after a crash.
// end: from getRoundEnd. tram: of that round. y: where its tile lies.
function RoundBefore({ side, end, tram, y, shadowFill }) {
  const isInFront = side === "bottom";
  const wasPlayerOnTrack = end.lineups.bottom.place === "lever";
  return (
    <g className="scene-round-before" transform={`translate(${-TILE_WIDTH} ${y})`}>
      {isInFront && end.isCrashed && <Wreck tram={tram} isCrashed shadowFill={shadowFill} />}
      <TrackItems
        side={side}
        lineup={end.lineups[side]}
        state={end.states[side]}
        face={end.face}
        shadowFill={shadowFill}
      />
      {isInFront && !wasPlayerOnTrack && <Lever isPulled={end.isPulled} shadowFill={shadowFill} />}
      {isInFront && wasPlayerOnTrack && !end.isPulled && (
        <Player isPicked shadowFill={shadowFill} />
      )}
      {isInFront && wasPlayerOnTrack && end.isPulled && (
        <ThrownLever isHit shadowFill={shadowFill} />
      )}
    </g>
  );
}

// isCut: the drive of this moment has played already, in the staging before.
function Scene({
  pickedSide = null,
  hasPressedRewind = false,
  onRewound = null,
  stakes,
  tram,
  onTramChange = null,
  onTramPress = null,
  isWhole,
  onWhole = null,
  onWait = null,
  atRiskSide = null,
  waitingSide = null,
  tile = 0,
  steps = 0,
  previousRound = null,
  onArrived = null,
  act = null,
  isCut,
}) {
  const sceneRef = useRef(null);
  const stageRef = useRef(null);
  const lineups = getLineups(stakes);
  // The one question that shows the player: on the lower track, with the lever.
  const isPlayerOnTrack = lineups.bottom.place === "lever";
  const tramBefore = previousRound?.tram ?? null;
  // The tram that shows. Another one fades in over it, with its land ("is-fading" in scene.css), and is the one then.
  const [shownTram, setShownTram] = useState(tram);
  const isFading = shownTram !== tram;
  const trams = isFading ? [shownTram, tram] : [tram];
  const tramText = useTramChange({
    tram,
    isFading,
    tile,
    tramBefore,
    onTramChange,
    onTramPress,
  });
  const arrivalSeconds = useArrival({
    stageRef,
    previousRound,
    isCut,
    onArrived,
  });
  const arePicturesSlow = usePictureWait(sceneRef, isWhole, onWhole);
  const waitText = tramText ?? (arePicturesSlow ? PICTURES_TEXT : null);
  const tellWait = useEffectEvent((text) => onWait?.(text));
  useEffect(() => {
    if (!waitText) {
      return;
    }
    tellWait(waitText);
    return () => tellWait(null);
  }, [waitText]);
  useDrive({
    stageRef,
    pickedSide,
    stakes,
    hasPressedRewind,
    onRewound,
    isCut,
  });

  const { getFirstFace, getFace, isPleading } = useFaces({
    act,
    atRiskSide,
    waitingSide,
    pickedSide,
    lineups,
  });

  // useId gives IDs that no other element on the page has.
  const baseId = useId();
  const shadowId = `${baseId}-shadow`;
  const shadowFill = `url(#${shadowId})`;
  const trackPatternId = `${baseId}-track`;
  const grassPatternId = `${baseId}-track-grass`;

  const hasPassengers = lineups.bottom.place === "tram";
  const isArriving = previousRound !== null;
  const previousEnd = isArriving ? getRoundEnd(previousRound) : null;
  // After a crash they lie on the grass, and the next tram is empty.
  const hadPassengers = previousEnd?.lineups.bottom.place === "tram" && !previousEnd.isCrashed;
  // After a pull, the tile before lies one step higher, and the next tile one step lower.
  const beforeY = previousRound?.pickedSide === "bottom" ? -STEP : 0;
  const nextY = pickedSide === "bottom" ? STEP : 0;
  // The tiles with tracks: the one before, this one, and after the vote the next one.
  const trackTiles = [
    isArriving && {
      tileName: "before",
      x: -TILE_WIDTH,
      y: beforeY,
      endSide: previousRound.pickedSide,
    },
    {
      tileName: "now",
      x: 0,
      y: 0,
      endSide: pickedSide,
      startX: isArriving ? 0 : EARLY_TRACK_START_X,
    },
    pickedSide && { tileName: "next", x: TILE_WIDTH, y: nextY, endSide: null },
  ].filter(Boolean);
  const before = { end: previousEnd, tram: tramBefore, y: beforeY, shadowFill };
  const viewBox = `${STAGE.left} 0 ${STAGE.width} ${SCENE_HEIGHT}`;

  return (
    <div ref={sceneRef} className={`scene-fit ${isWhole ? "" : "scene-unseen"}`}>
      <div
        className="scene-window"
        style={{ "--scene-moonlight": `url(#${baseId}-moonlight)`, ...getCameraRests() }}
      >
        {/* Shows while the panorama loads, or if it does not. The panorama covers it. */}
        <div className="scene-skeleton" />
        <Sky />
        <div
          ref={stageRef}
          className="scene-stage"
          aria-hidden="true"
          style={{ transform: getCameraTransform(getStaging().camera.wait) }}
        >
          <div className="scene-near">
            <Ground tile={tile} steps={steps} />
            {/* Behind the main track the ground goes back: the same grass, smaller and smaller (scene.css). */}
            <div className="scene-far-grass is-middle">
              <Ground tile={tile} steps={steps} />
            </div>
            <div className="scene-far-grass">
              <Ground tile={tile} steps={steps} />
            </div>
            <div className="scene-drop" style={{ transform: getDropTransform(0) }}>
              <svg
                viewBox={viewBox}
                className="scene-track-shades absolute inset-0 block size-full overflow-visible"
              >
                <TrackShades tiles={trackTiles} patternId={`${trackPatternId}-shade`} />
              </svg>
              <svg viewBox={viewBox} className="absolute inset-0 block size-full overflow-visible">
                <defs>
                  <TrackPattern id={trackPatternId} grassId={grassPatternId} />
                </defs>
                {trackTiles.map((trackTile) => (
                  <TileTracks
                    key={trackTile.tileName}
                    {...trackTile}
                    patternId={trackPatternId}
                    grassPatternId={grassPatternId}
                  />
                ))}
              </svg>
            </div>
          </div>

          <Backdrop
            trams={trams}
            onFaded={() => setShownTram(tram)}
            tile={tile}
            tramBefore={tramBefore}
            hasNextTile={pickedSide !== null}
          />

          <div className="scene-drop" style={{ transform: getDropTransform(0) }}>
            <svg viewBox={viewBox} className="absolute inset-0 block size-full overflow-visible">
              <defs>
                <radialGradient id={shadowId}>
                  <stop offset="0" className="scene-shadow-color" />
                  <stop offset="1" className="scene-shadow-color" stopOpacity="0" />
                </radialGradient>
                {/* At night the sprites get darker, like the panorama. */}
                <filter id={`${baseId}-moonlight`} colorInterpolationFilters="sRGB">
                  <feColorMatrix type="matrix" values={MOONLIGHT_MATRIX.flat().join(" ")} />
                </filter>
              </defs>

              {/* Each round has two groups: what stands behind the tram (the dolls on the main
                  track), and what is nearer to the viewer (the dolls on the lower track and the
                  lever). drive.js tells the rounds apart by their classes. */}
              {isArriving && <RoundBefore side="top" {...before} />}
              <g className="scene-round">
                <TrackItems
                  side="top"
                  lineup={lineups.top}
                  state="waiting"
                  face={getFace("top")}
                  firstFace={getFirstFace("top")}
                  isPleading={isPleading("top")}
                  shadowFill={shadowFill}
                />
                {/* On a drive on, the arrival effect moves the tram in from the tile before. */}
                <g className="scene-tram">
                  <Tram
                    trams={trams}
                    isWaiting={!pickedSide}
                    waitDelaySeconds={arrivalSeconds}
                    passengers={hasPassengers ? lineups.bottom.items : []}
                    face={getFace("bottom")}
                    passengersBefore={hadPassengers ? previousEnd.lineups.bottom.items : []}
                    faceBefore={previousEnd?.face}
                    shadowFill={shadowFill}
                  />
                </g>
              </g>

              {isArriving && <RoundBefore side="bottom" {...before} />}
              <g className="scene-round">
                {hasPassengers && <Wreck tram={tram} shadowFill={shadowFill} />}
                <TrackItems
                  side="bottom"
                  lineup={lineups.bottom}
                  state="waiting"
                  face={getFace("bottom")}
                  firstFace={getFirstFace("bottom")}
                  isPleading={isPleading("bottom")}
                  shadowFill={shadowFill}
                />
                {isPlayerOnTrack ? (
                  <Player
                    isPicked={pickedSide !== null}
                    face={getFace("bottom")}
                    shadowFill={shadowFill}
                  />
                ) : (
                  <Lever
                    isLeaning={(waitingSide ?? atRiskSide ?? pickedSide) === "bottom"}
                    shadowFill={shadowFill}
                  />
                )}
                {isPlayerOnTrack && <ThrownLever isHit={false} shadowFill={shadowFill} />}
              </g>
            </svg>
            {act?.shout && (
              <Shout
                item={lineups[act.sides[0]].items[0]}
                text={act.shout}
                delaySeconds={arrivalSeconds}
                isOver={pickedSide !== null}
              />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

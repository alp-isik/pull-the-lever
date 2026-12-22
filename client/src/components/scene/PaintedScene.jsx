// The painted scene of the front page and the Play page: a toy world with a tram, the player at the lever of a
// turnout, and dolls tied up on two tracks. It shows a part of a long stage, as a camera does.
//
// Behind the stage is the sky (land/Sky.jsx), which stands still. The layers of the stage, from the back:
// 1. The grass with the near plants and the tracks. They step down after a pull (geometry.js: STEP).
// 2. The backdrop: the city of the tram, or the hills (land/). It never steps down.
// 3. The far plants, and then the sprites: the dolls (cast/), the tram (tram/) and the player.
//
// One round:
// 1. Before the vote the dolls try to get loose, and get scared when the player points at their answer
//    (useFaces.js). A click on the waiting tram: the player runs to it, rides away with it, and comes back with
//    the tram of the next city (ride/).
// 2. After the vote the tram drives over the picked track (drive.js). After a pull, the player throws the lever
//    first. What the tram touches flies off (kinds.js), and the dolls on the other track cry.
// 3. "Next dilemma" mounts the scene again, one tile further. The tram drives on from the round before, which
//    stays where it ended (arrivingFrom).
// Two labels change a round (cast.js): "You" puts the player on the lower track, and passengers sit in the tram,
// which derails on a pull. The sounds start and stop with the motion (sceneSounds.js).
//
// On a phone the player stands nearer to us, and the picture stands still until the next dilemma (stagings.js).
import { useEffectEvent, useId, useLayoutEffect, useRef, useState } from "react";
import { getLineups, getRoundEnd } from "./cast/lineup.js";
import LeverButton from "./cast/LeverButton.jsx";
import Player, { animateLeverBack } from "./cast/Player.jsx";
import Shout from "./cast/Shout.jsx";
import TrackItems from "./cast/TrackItems.jsx";
import useFaces from "./cast/useFaces.js";
import useReach from "./cast/useReach.js";
import { EARLY_TRACK_START_X, SCENE_HEIGHT, STAGE, STEP, TILE_WIDTH } from "./geometry.js";
import Backdrop from "./land/Backdrop.jsx";
import Plants from "./land/Plants.jsx";
import Sky from "./land/Sky.jsx";
import { animateBlades, TileTracks, TrackPattern, TrackShades } from "./land/Tracks.jsx";
import { getCameraRests, getCameraTransform, getDropTransform } from "./motion/camera.js";
import { getArrivalSeconds, startArrival, startDrive } from "./motion/drive.js";
import { MOONLIGHT_MATRIX } from "./pictures/moonlight.js";
import { playArrivalSounds, playDriveSounds } from "./sound/sceneSounds.js";
import Tram from "./tram/Tram.jsx";
import TramButton from "./tram/TramButton.jsx";
import { WAITING_POSE } from "./tram/tramPose.js";
import useTramChange from "./tram/useTramChange.js";
import Wreck from "./tram/Wreck.jsx";
import useStaging, { getStaging } from "./useStaging.js";

// pickedSide: "top", "bottom" or null before the vote. A change back to null (a failed vote)
// puts everything back. stakes: { top: { label, people }, bottom: { label, people } }.
// atRiskSide: the side the player points at before the vote, or null.
// lever: { onPointAt, onPull } for the painted lever (LeverButton.jsx), or null when nobody can pull it.
// tram: the city whose colors the tram has (trams.js), and that lies behind the tracks (backdrops.js).
// onTramChange: gets the new city after a click on the tram. null while the tram can not change now.
// onRide: gets { hasRider, hurry } when the player leaves for a ride in the tram, and null when he is back
// (useTramChange.js). The parent takes no answer in between.
// tile: which panorama tile this dilemma has, from 0. arrivingFrom: the round before, as
// { stakes, pickedSide, tram }, when the tram drives on from it, or null.
// steps: how many steps down the tracks have gone in this game. With it and the tile, the grass stays in its place
// when the stage moves on to the next tile.
// act: what a person on a track does before the vote (acts.js), or null.
//
// When the player turns the phone and the staging changes with it, the scene mounts again. It then cuts to where it
// was: no tram drives the same way twice.
export default function PaintedScene(props) {
  const staging = useStaging();
  const [shown, setShown] = useState({ staging, isCut: false });
  if (shown.staging !== staging) {
    setShown({ staging, isCut: true });
  }
  return <Scene key={shown.staging.name} {...props} isCut={shown.isCut} />;
}

// isCut: the drive of this moment has played already, in the staging before.
function Scene({
  pickedSide = null,
  stakes,
  tram,
  onTramChange = null,
  onRide = null,
  atRiskSide: pointedSide = null,
  lever = null,
  tile = 0,
  steps = 0,
  arrivingFrom = null,
  act = null,
  isCut,
}) {
  const stageRef = useRef(null);
  const lineups = getLineups(stakes);
  // On the lower track the player is a part of the question, so he stays, and the tram changes without him.
  const canRide = lineups.bottom.place !== "lever";
  const { rideParts, loadNextTram, pressTram } = useTramChange({
    stageRef,
    tile,
    tramBefore: arrivingFrom?.tram ?? null,
    hasRider: canRide,
    onTramChange,
    onRide,
  });
  // The player while he is away, or null.
  const rider = canRide ? rideParts : null;
  // Nobody is in danger while no answer counts.
  const atRiskSide = rideParts ? null : pointedSide;
  // On the track he puts his hands up in place of it.
  const handFrame = useReach({
    isPointed: atRiskSide === "bottom" && lineups.bottom.place !== "lever",
    isPulled: pickedSide === "bottom",
  });
  // useId gives IDs that no other element on the page has.
  const baseId = useId();
  const shadowId = `${baseId}-shadow`;
  const shadowFill = `url(#${shadowId})`;
  const trackPatternId = `${baseId}-track`;
  const grassPatternId = `${baseId}-track-grass`;

  // useLayoutEffect starts each motion before the browser paints, so nothing shows a frame in the
  // wrong place. The cleanup cancels it when the scene goes away.
  useLayoutEffect(() => {
    if (!arrivingFrom) {
      return;
    }
    const animations = startArrival(stageRef.current, arrivingFrom, isCut);
    const stopSounds = isCut ? null : playArrivalSounds(arrivingFrom);
    return () => {
      animations.forEach((animation) => animation.cancel());
      stopSounds?.();
    };
  }, [arrivingFrom, isCut]);

  // The drive reads the stakes only when it starts. After a failed vote, the lever goes back.
  const startDriveNow = useEffectEvent((stage, isOver) =>
    startDrive(stage, pickedSide, stakes, { isOver, handFrame }),
  );
  const playDriveNow = useEffectEvent(() => playDriveSounds(pickedSide, stakes));
  // True until the player picks again, when the drive is over as the scene mounts.
  const isDriveOver = useRef(isCut && pickedSide !== null);
  useLayoutEffect(() => {
    if (!pickedSide) {
      isDriveOver.current = false;
      return;
    }
    const stage = stageRef.current;
    const animations = startDriveNow(stage, isDriveOver.current);
    const stopSounds = isDriveOver.current ? null : playDriveNow();
    return () => {
      animations.forEach((animation) => animation.cancel());
      stopSounds?.();
      if (pickedSide === "bottom") {
        animateLeverBack(stage);
        animateBlades(stage, true);
      }
    };
  }, [pickedSide]);

  const { getFirstFace, getFace, isPleading } = useFaces({
    act,
    atRiskSide,
    pickedSide,
    isRiderGone: rider !== null,
    lineups,
  });

  const hasPassengers = lineups.bottom.place === "tram";
  const isArriving = arrivingFrom !== null;
  // After a turn of the phone the tram is there already.
  const arrivalSeconds = isArriving && !isCut ? getArrivalSeconds(arrivingFrom) : 0;
  const roundBefore = isArriving ? getRoundEnd(arrivingFrom) : null;
  // After a crash they lie on the grass, and the next tram is empty.
  const hadPassengers = roundBefore?.lineups.bottom.place === "tram" && !roundBefore.isCrashed;
  // After a pull, the tile before lies one step higher, and the next tile one step lower.
  const beforeY = arrivingFrom?.pickedSide === "bottom" ? -STEP : 0;
  const nextY = pickedSide === "bottom" ? STEP : 0;
  // The tiles with tracks: the one before, this one, and after the vote the next one.
  const trackTiles = [
    isArriving && {
      place: "before",
      x: -TILE_WIDTH,
      y: beforeY,
      endSide: arrivingFrom.pickedSide,
    },
    {
      place: "now",
      x: 0,
      y: 0,
      endSide: pickedSide,
      startX: isArriving ? 0 : EARLY_TRACK_START_X,
    },
    pickedSide && { place: "next", x: TILE_WIDTH, y: nextY, endSide: null },
  ].filter(Boolean);
  const beforePlace = `translate(${-TILE_WIDTH} ${beforeY})`;
  const viewBox = `${STAGE.left} 0 ${STAGE.width} ${SCENE_HEIGHT}`;

  return (
    <div className="scene-fit">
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
            <div className="scene-drop" style={{ transform: getDropTransform(0) }}>
              <div
                className="scene-ground"
                style={{
                  "--ground-x": -(tile * TILE_WIDTH + STAGE.left),
                  "--ground-y": -steps * STEP,
                }}
              />
              <svg
                viewBox={viewBox}
                className="scene-track-shades absolute inset-0 block size-full overflow-visible"
              >
                <TrackShades tiles={trackTiles} patternId={`${trackPatternId}-shade`} />
              </svg>
              {isArriving && (
                <Plants tile={tile} place={-1} tram={arrivingFrom.tram} y={beforeY} part="near" />
              )}
              <Plants tile={tile} place={0} tram={tram} y={0} part="near" />
              {pickedSide && <Plants tile={tile} place={1} tram={tram} y={nextY} part="near" />}
              <svg viewBox={viewBox} className="absolute inset-0 block size-full overflow-visible">
                <defs>
                  <TrackPattern id={trackPatternId} grassId={grassPatternId} />
                </defs>
                {trackTiles.map((trackTile) => (
                  <TileTracks
                    key={trackTile.place}
                    {...trackTile}
                    patternId={trackPatternId}
                    grassPatternId={grassPatternId}
                  />
                ))}
              </svg>
            </div>
          </div>

          <Backdrop
            tram={tram}
            tile={tile}
            tramBefore={arrivingFrom?.tram ?? null}
            hasNextTile={pickedSide !== null}
          />

          {/* After a pull, those of the tile before fade out with its upper track (drive.js). */}
          <div className="scene-drop" style={{ transform: getDropTransform(0) }}>
            {isArriving && (
              <div className="scene-plants-before">
                <Plants tile={tile} place={-1} tram={arrivingFrom.tram} y={beforeY} part="far" />
              </div>
            )}
            <Plants tile={tile} place={0} tram={tram} y={0} part="far" />
            {pickedSide && <Plants tile={tile} place={1} tram={tram} y={nextY} part="far" />}
          </div>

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
                  player). drive.js tells the rounds apart by their classes. The round before stays
                  where it ended. */}
              {isArriving && (
                <g className="scene-round-before" transform={beforePlace}>
                  <TrackItems
                    side="top"
                    lineup={roundBefore.lineups.top}
                    state={roundBefore.states.top}
                    face={roundBefore.face}
                    shadowFill={shadowFill}
                  />
                </g>
              )}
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
                    tram={tram}
                    pose={WAITING_POSE}
                    isWaiting={!pickedSide}
                    waitDelaySeconds={arrivalSeconds}
                    passengers={hasPassengers ? lineups.bottom.items : []}
                    face={getFace("bottom")}
                    passengersBefore={hadPassengers ? roundBefore.lineups.bottom.items : []}
                    faceBefore={roundBefore?.face}
                    rider={rider}
                    shadowFill={shadowFill}
                  />
                </g>
              </g>

              {isArriving && (
                <g className="scene-round-before" transform={beforePlace}>
                  {roundBefore.isCrashed && (
                    <Wreck tram={arrivingFrom.tram} isCrashed shadowFill={shadowFill} />
                  )}
                  <TrackItems
                    side="bottom"
                    lineup={roundBefore.lineups.bottom}
                    state={roundBefore.states.bottom}
                    face={roundBefore.face}
                    shadowFill={shadowFill}
                  />
                  <Player
                    isOnTrack={roundBefore.lineups.bottom.place === "lever"}
                    isPicked
                    isPulled={roundBefore.isPulled}
                    shadowFill={shadowFill}
                  />
                </g>
              )}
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
                {rider && <rider.RiderOnGrass shadowFill={shadowFill} />}
                <Player
                  isOnTrack={lineups.bottom.place === "lever"}
                  isPicked={pickedSide !== null}
                  handFrame={handFrame}
                  face={getFace("bottom")}
                  shadowFill={shadowFill}
                />
              </g>
            </svg>
            {act?.shout && (
              <Shout
                item={lineups[act.side].items[0]}
                text={act.shout}
                delaySeconds={arrivalSeconds}
                isOver={pickedSide !== null}
              />
            )}
          </div>
        </div>
        {lever && <LeverButton isOnTrack={lineups.bottom.place === "lever"} {...lever} />}
        {onTramChange && <TramButton onPress={pressTram} onComeNear={loadNextTram} />}
      </div>
    </div>
  );
}

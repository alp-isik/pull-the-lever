// The painted scene of the front page and the Play page: a toy world with a tram, the player at the lever of a
// turnout, and dolls tied up on two tracks. It shows a part of a long stage, as a camera does. Nothing in it takes a
// press: buttons decide, and the picture only reacts.
//
// Behind the stage is the sky (land/Sky.jsx), which stands still. The layers of the stage, from the back:
// 1. The grass with the near plants and the tracks. They step down after a pull (geometry.js: STEP).
// 2. The backdrop: the city of the tram, or the hills (land/). It never steps down.
// 3. The far plants, and then the sprites: the dolls (cast/), the tram (tram/) and the player.
//
// One round:
// 1. Before the vote the dolls try to get loose, and get scared when the player points at their answer
//    (useFaces.js). After a press on the button in the header
//    (layout/RideButton.jsx) the player runs to the waiting tram, rides away with it, and comes back with the tram
//    of the next city (ride/).
// 2. After the vote the player gets on the tram (ride/playAlong.js), after a pull when the lever is over, and it drives
//    over the picked track (drive.js). What the tram touches flies off (kinds.js), and the dolls on the other track cry.
//    "Rewind" plays all of it backwards, and the player picks again.
// 3. "Next dilemma" mounts the scene again, one tile further. The tram drives on with him, and he gets out at the lever
//    there (motion/useArrival.js). The round before stays where it ended (arrivingFrom).
// Two labels change a round (cast.js): "You" puts the player on the lower track, and passengers sit in the tram,
// which derails on a pull. The sounds start and stop with the motion (sceneSounds.js).
//
// On a phone the player stands nearer to us, and the picture stands still until the next dilemma (stagings.js).
import { useEffect, useEffectEvent, useId, useLayoutEffect, useRef, useState } from "react";
import { announce } from "../../browser/announce.js";
import { getLineups, getRoundEnd } from "./cast/lineup.js";
import Player, { animateLeverBack } from "./cast/Player.jsx";
import Shout from "./cast/Shout.jsx";
import ThrownLever from "./cast/ThrownLever.jsx";
import TrackItems from "./cast/TrackItems.jsx";
import useFaces from "./cast/useFaces.js";
import useReach from "./cast/useReach.js";
import { EARLY_TRACK_START_X, SCENE_HEIGHT, STAGE, STEP, TILE_WIDTH } from "./geometry.js";
import Backdrop from "./land/Backdrop.jsx";
import Plants from "./land/Plants.jsx";
import Sky from "./land/Sky.jsx";
import { animateBlades, TileTracks, TrackPattern, TrackShades } from "./land/Tracks.jsx";
import { getCameraRests, getCameraTransform, getDropTransform } from "./motion/camera.js";
import { getHitTimes, rewindDrive, startDrive } from "./motion/drive.js";
import { prefersReducedMotion } from "./motion/timing.js";
import useArrival from "./motion/useArrival.js";
import { MOONLIGHT_MATRIX } from "./pictures/moonlight.js";
import useSlowPictures, { PICTURES_TEXT } from "./pictures/useSlowPictures.js";
import { getLoadedRide } from "./ride/loadRide.js";
import { playDriveSounds, playRewindSound } from "./sound/sceneSounds.js";
import Tram from "./tram/Tram.jsx";
import { WAITING_POSE } from "./tram/tramPose.js";
import useTramChange from "./tram/useTramChange.js";
import Wreck from "./tram/Wreck.jsx";
import useStaging, { getStaging } from "./useStaging.js";

// pickedSide: "top", "bottom" or null before the vote. A change back to null (a failed vote)
// puts everything back. stakes: { top: { label, people }, bottom: { label, people } }.
// isBoarding: after the vote the player gets on the tram before it drives (ride/useBoarding.js).
// atRiskSide: the side the player points at before the vote, or null.
// waitingSide: the picked side while the tram can not go yet, or null. pickedSide comes when it goes.
// isRewound: true from a press on "Rewind" until the next pick. While pickedSide is still there, the drive runs back.
// onRewound: runs when it is back, and takes pickedSide away.
// tram: the city whose colors the tram has (trams.js), and that lies behind the tracks (backdrops.js).
// onTramChange: gets the new city after a ride. null while the tram can not change now.
// onRide: gets { hasRider, place, hurry } when the player leaves for a ride in the tram, and null when he is back
// (useTramChange.js). The parent takes no answer in between.
// onWait: gets a short text when the pictures of the scene or of the next tram take long, or the next tram can not
// come, and null when that is over. The parent shows it where it has room.
// tile: which panorama tile this dilemma has, from 0. arrivingFrom: the round before, as
// { stakes, pickedSide, tram, isRiding }, when the tram drives on from it, or null. isRiding: with the player in it.
// onArrived: runs when the tram and the player are there.
// steps: how many steps down the tracks have gone in this game. With it and the tile, the grass stays in its place
// when the stage moves on to the next tile.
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
  return <Scene key={shown.staging.name} {...props} isCut={shown.isCut} />;
}

// isCut: the drive of this moment has played already, in the staging before.
function Scene({
  pickedSide = null,
  isBoarding = false,
  isRewound = false,
  onRewound = null,
  stakes,
  tram,
  onTramChange = null,
  onRide = null,
  onWait = null,
  atRiskSide: pointedSide = null,
  waitingSide = null,
  tile = 0,
  steps = 0,
  arrivingFrom = null,
  onArrived = null,
  act = null,
  isCut,
}) {
  const stageRef = useRef(null);
  const lineups = getLineups(stakes);
  // On the lower track the player is a part of the question, so he stays, and the tram changes without him.
  const canRide = lineups.bottom.place !== "lever";
  const { rideParts, waitText: rideWaitText } = useTramChange({
    stageRef,
    tile,
    tramBefore: arrivingFrom?.tram ?? null,
    hasRider: canRide,
    onTramChange,
    onRide,
  });
  const arrival = useArrival({
    stageRef,
    roundBefore: arrivingFrom,
    isCut,
    hasLever: canRide,
    isInUse: pointedSide !== null || waitingSide !== null || pickedSide !== null,
    onArrived,
  });
  const arePicturesSlow = useSlowPictures(stageRef);
  const waitText = rideWaitText ?? (arePicturesSlow ? PICTURES_TEXT : null);
  const tellWait = useEffectEvent((text) => onWait?.(text));
  useEffect(() => {
    if (!waitText) {
      return;
    }
    announce(waitText);
    tellWait(waitText);
    return () => tellWait(null);
  }, [waitText]);
  const isRidingOn = arrival.rider !== null;
  const RiderInWaiting = arrival.nextRide?.RiderInWaiting;
  // The ride when the player gets on the tram after this vote, with his run to it, or null.
  const boardingRide = isBoarding ? getLoadedRide() : null;
  const boardingRun = boardingRide?.getBoarding(pickedSide) ?? null;
  const boardingParts = boardingRide && { ...boardingRide, runs: { away: boardingRun } };
  // The parts of the ride while the player is away, or null.
  const rider = arrival.rider ?? boardingParts ?? (canRide ? rideParts : null);
  // Nobody is in danger while no answer counts.
  const atRiskSide = rideParts ? null : pointedSide;
  // On the track he puts his hands up in place of it.
  const [isLeverReturning, setIsLeverReturning] = useState(false);
  const handFrame = useReach({
    isPointed: (waitingSide ?? atRiskSide) === "bottom" && lineups.bottom.place !== "lever",
    isPulled: pickedSide === "bottom",
    isLeverReturning,
    isRewound,
  });
  // useId gives IDs that no other element on the page has.
  const baseId = useId();
  const shadowId = `${baseId}-shadow`;
  const shadowFill = `url(#${shadowId})`;
  const trackPatternId = `${baseId}-track`;
  const grassPatternId = `${baseId}-track-grass`;

  // The drive reads the stakes only when it starts. After a failed vote, the lever goes back.
  const startDriveNow = useEffectEvent((stage, isOver) => {
    const animations = startDrive(stage, pickedSide, stakes, { isOver, handFrame, isBoarding });
    if (!boardingRide) {
      return animations;
    }
    const hitMs = Math.min(...getHitTimes(pickedSide, lineups[pickedSide], isBoarding));
    const boarding = boardingRide.startBoarding(stage, boardingRun, hitMs);
    if (isOver) {
      boarding.forEach((animation) => animation.finish());
    }
    return [...animations, ...boarding];
  });
  const playDriveNow = useEffectEvent((motion) => {
    const boardingSounds = boardingRide?.getBoardingSounds(boardingRun) ?? null;
    return playDriveSounds(pickedSide, stakes, motion, boardingSounds);
  });
  const hasRewound = useEffectEvent(() => isRewound);
  // The drive of this vote, as { animations, stopSounds }, for a rewind.
  const drive = useRef(null);
  // True until the player picks again, when the drive is over as the scene mounts.
  const isDriveOver = useRef(isCut && pickedSide !== null);
  // useLayoutEffect starts the motion before the browser paints, so nothing shows a frame in the wrong place. The
  // cleanup cancels it when the scene goes away.
  useLayoutEffect(() => {
    if (!pickedSide) {
      isDriveOver.current = false;
      return;
    }
    const stage = stageRef.current;
    const animations = startDriveNow(stage, isDriveOver.current);
    const stopSounds = isDriveOver.current ? null : playDriveNow(animations[0]);
    drive.current = { animations, stopSounds };
    return () => {
      animations.forEach((animation) => animation.cancel());
      stopSounds?.();
      // A rewind has put the lever back already.
      if (pickedSide === "bottom" && !hasRewound()) {
        setIsLeverReturning(true);
        animateLeverBack(stage).then(() => setIsLeverReturning(false));
        animateBlades(stage, true);
      }
    };
  }, [pickedSide]);

  // The drive runs back, and then the question is open again. With reduced motion it cuts back, and so does a scene
  // that mounts in the middle of a rewind, after a turn of the phone.
  const isRewinding = isRewound && pickedSide !== null;
  const mustCutBack = useRef(isRewinding);
  const finishRewind = useEffectEvent(() => onRewound());
  useLayoutEffect(() => {
    if (!isRewinding) {
      mustCutBack.current = false;
      return;
    }
    drive.current.stopSounds?.();
    if (mustCutBack.current || prefersReducedMotion()) {
      finishRewind();
      return;
    }
    const stopSound = playRewindSound();
    // A timer, so a missing animation can never keep the player from going on.
    const timer = setTimeout(() => finishRewind(), rewindDrive(drive.current.animations));
    return () => {
      clearTimeout(timer);
      stopSound();
    };
  }, [isRewinding]);

  const { getFirstFace, getFace, isPleading } = useFaces({
    act,
    atRiskSide,
    waitingSide,
    pickedSide,
    isRiderGone: rider !== null && !pickedSide,
    lineups,
  });

  const hasPassengers = lineups.bottom.place === "tram";
  const isArriving = arrivingFrom !== null;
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
                    isWaiting={!isRidingOn && (!pickedSide || isBoarding)}
                    waitDelaySeconds={arrival.seconds}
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
                    isAway={arrivingFrom.isRiding}
                    shadowFill={shadowFill}
                  />
                  {roundBefore.lineups.bottom.place === "lever" && roundBefore.isPulled && (
                    <ThrownLever isHit shadowFill={shadowFill} />
                  )}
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
                {rider && (
                  <rider.RiderOnGrass
                    runs={rider.runs}
                    isPulled={pickedSide === "bottom"}
                    shadowFill={shadowFill}
                  />
                )}
                {RiderInWaiting && <RiderInWaiting />}
                <Player
                  isOnTrack={lineups.bottom.place === "lever"}
                  isPicked={pickedSide !== null}
                  handFrame={handFrame}
                  face={getFace("bottom")}
                  shadowFill={shadowFill}
                />
                {lineups.bottom.place === "lever" && (
                  <ThrownLever isHit={false} shadowFill={shadowFill} />
                )}
              </g>
            </svg>
            {act?.shout && !isRidingOn && (
              <Shout
                item={lineups[act.sides[0]].items[0]}
                text={act.shout}
                delaySeconds={arrival.seconds}
                isOver={pickedSide !== null}
              />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

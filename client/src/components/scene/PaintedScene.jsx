// The painted scene on the Play page: a wooden toy world with a tram, the player at the lever of a
// turnout, and peg dolls on two tracks, tied up across the rails. Each dilemma has its own tile
// (geometry.js), and a camera window shows part of the stage. The stage has 3 layers: the ground
// with a few plants and the tracks, the backdrop (panorama tiles, CSS backgrounds, so only the
// current mode's pictures load), and an SVG of sprites on top. Grass blades stand in front of the
// bottom of what stands or lies on the grass (GrassFringe.jsx) and along the gravel of the tracks. The
// ground and the sprites step down after a pull, and the backdrop stays. Who or what is on each track comes from its label (lineup.js). Before the
// vote the dolls are calm and try again and again to get out of their ropes (wriggle.js). When the
// player points at an option, its dolls look at the player in fear and wriggle a lot. In two dilemmas a person
// begs or shouts from the start (acts.js, Shout.jsx). After the vote
// they look at the tram and fight with the rope until it hits them. The tram drives over the picked
// track (drive.js): on a pull, the player throws the lever first, and the turnout's blades turn to
// the lower track. What the tram touches flies off (kinds.js) and lies behind the main track, or in front of the
// lower one. From the first hit every doll on the other track cries. Two labels change the round: "You"
// puts the player and the lever on the lower track, and passengers sit in the tram, which derails on a
// pull.
// A new dilemma starts with the tram driving on from the last tile, where the last round stays, and
// its player fades out: the player is only at the current turnout. Passengers who lived fade out
// too.
// After a crash the wreck stays and the next tram comes.
// Before the vote, a click on the waiting tram brings the tram of the next city (TramButton.jsx).
// The sounds start and stop together with the motion (sceneSounds.js).
import { useEffectEvent, useId, useLayoutEffect, useRef, useState } from "react";
import Backdrop from "./Backdrop.jsx";
import { CAMERA_RESTS, getCameraTransform, getDropTransform } from "./camera.js";
import { getArrivalSeconds, isDerailed, startArrival, startDrive } from "./drive.js";
import {
  CAMERA_WAIT_X,
  EARLY_TRACK_START_X,
  SCENE_HEIGHT,
  STAGE,
  STEP,
  TILE_WIDTH,
} from "./geometry.js";
import { KINDS } from "./kinds.js";
import { getLineup, getReaction } from "./lineup.js";
import { MOONLIGHT_MATRIX } from "./moonlight.js";
import Plants from "./Plants.jsx";
import Player, { animateLever } from "./Player.jsx";
import { playArrivalSounds, playDriveSounds, relievePeople, scarePeople } from "./sceneSounds.js";
import Shout from "./Shout.jsx";
import { animateBlades, TileTracks, TrackPattern, TrackShades } from "./Tracks.jsx";
import Tram from "./Tram.jsx";
import TramButton, { useTramChange } from "./TramButton.jsx";
import { getTramPose } from "./tram-pose.js";
import Wreck from "./Wreck.jsx";

const WAITING_POSE = getTramPose("top", 0);

// The people and things of one round on one track. lineup: see lineup.js.
// state: "waiting" in the current round, or the end of a round: "left" (not hit) or "dead".
// face: the face the dolls show now. After the vote, drive.js changes the ones that are left.
// firstFace: the one they have at the start of the round.
// isPleading: they are not in danger now, but they beg or shout (acts.js), so they wriggle without a rest.
function TrackItems({
  side,
  lineup,
  state,
  face,
  firstFace = "calm",
  isPleading = false,
  shadowFill,
}) {
  const items = lineup.items.map((item) => {
    const { Component } = KINDS[item.kind];
    return (
      <g
        key={`${item.name}-${item.index}`}
        className="scene-item"
        data-side={side}
        data-index={item.index}
      >
        <Component
          item={item}
          state={state}
          firstFace={firstFace}
          leftFace={face}
          shadowFill={shadowFill}
        />
      </g>
    );
  });
  // A hit doll flies past the dolls after it. On the main track it flies behind them, and on the
  // lower track in front of them, so there the first doll is drawn last.
  if (side === "bottom") {
    items.reverse();
  }
  return (
    <g
      className={`scene-dolls ${isPleading ? "is-pleading" : ""}`}
      data-side={side}
      data-face={face}
    >
      {items}
    </g>
  );
}

function getLineups(stakes) {
  return { top: getLineup("top", stakes.top), bottom: getLineup("bottom", stakes.bottom) };
}

// How a round ended: which track's dolls are dead, how the others look, and if the tram crashed.
function getRoundEnd({ stakes, pickedSide }) {
  const lineups = getLineups(stakes);
  return {
    lineups,
    isPulled: pickedSide === "bottom",
    isCrashed: isDerailed(stakes, pickedSide),
    states: {
      top: pickedSide === "top" ? "dead" : "left",
      bottom: pickedSide === "bottom" ? "dead" : "left",
    },
    face: getReaction(lineups[pickedSide]),
  };
}

// pickedSide: "top", "bottom" or null before the vote. A change back to null (a failed vote)
// puts everything back. stakes: { top: { label, people }, bottom: { label, people } }.
// atRiskSide: the side the player points at before the vote, or null.
// tram: the city whose colors the tram has (trams.js), and that lies behind the tracks (backdrops.js).
// onTramChange: gets the new city after a click on the tram. null while the tram can not change now.
// onTramChangeStart: gets a promise of the time when the new tram is there (TramButton.jsx), or null.
// tile: which panorama tile this dilemma has, from 0. arrivingFrom: the round before, as
// { stakes, pickedSide, tram }, when the tram drives on from it, or null.
// steps: how many steps down the tracks have gone in this game. With it and the tile, the grass stays in its place
// when the stage moves on to the next tile.
// act: what a person on a track does before the vote (acts.js), or null.
export default function PaintedScene({
  pickedSide: answeredSide = null,
  stakes,
  tram,
  onTramChange = null,
  onTramChangeStart = null,
  atRiskSide: pointedSide = null,
  tile = 0,
  steps = 0,
  arrivingFrom = null,
  act = null,
}) {
  const stageRef = useRef(null);
  const { isChanging, loadNextTram, pressTram } = useTramChange({
    stageRef,
    tile,
    tramBefore: arrivingFrom?.tram ?? null,
    onTramChange,
    onChangeStart: onTramChangeStart,
  });
  // An answer that comes while the tram changes waits for the new one. Until then, the people on its track
  // stay in fear.
  const pickedSide = isChanging ? null : answeredSide;
  const atRiskSide = isChanging ? (answeredSide ?? pointedSide) : pointedSide;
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
    const animations = startArrival(stageRef.current, arrivingFrom);
    const stopSounds = playArrivalSounds(arrivingFrom);
    return () => {
      animations.forEach((animation) => animation.cancel());
      stopSounds();
    };
  }, [arrivingFrom]);

  // The drive reads the stakes only when it starts. After a failed vote, the lever goes back.
  const startDriveNow = useEffectEvent((stage) => startDrive(stage, pickedSide, stakes));
  const playDriveNow = useEffectEvent(() => playDriveSounds(pickedSide, stakes));
  useLayoutEffect(() => {
    if (!pickedSide) {
      return;
    }
    const stage = stageRef.current;
    const animations = startDriveNow(stage);
    const stopSounds = playDriveNow();
    return () => {
      animations.forEach((animation) => animation.cancel());
      stopSounds();
      if (pickedSide === "bottom") {
        animateLever(stage, true);
        animateBlades(stage, true);
      }
    };
  }, [pickedSide]);

  // The dolls in danger: on the track the player points at, and after the vote on the picked one.
  const endangeredSide = pickedSide ?? atRiskSide;
  // After the player points away from the answers, the dolls there stay in fear until their "phew" is
  // heard, and then breathe out with it (sceneSounds.js). With no "phew" they are just calm again. As
  // { side, face }, or null. While the player points, and after the vote, nobody breathes out.
  const [afterLeave, setAfterLeave] = useState(null);
  if ((atRiskSide || pickedSide) && afterLeave) {
    setAfterLeave(null);
  }
  // Somebody who begs or shouts does it until the vote: pointing only makes them wriggle more.
  const getFirstFace = (side) => (side === act?.side ? act.face : "calm");
  const getFace = (side) => {
    if (side === pickedSide) {
      return "watching";
    }
    if (side === act?.side) {
      return act.face;
    }
    if (side === endangeredSide) {
      return "scared";
    }
    return side === afterLeave?.side ? afterLeave.face : "calm";
  };
  const isPleading = (side) => side === act?.side && side !== endangeredSide;
  const lineups = getLineups(stakes);

  // The voices go with the faces. A layout effect too, so at a vote the relief of the cleanup comes
  // first, and the drive sounds take it back. The faces change in the same frame, before the browser
  // paints.
  const scareNow = useEffectEvent(() =>
    scarePeople(
      atRiskSide,
      lineups[atRiskSide].items.flatMap(({ voice }) => voice ?? []),
      atRiskSide !== act?.side,
    ),
  );
  useLayoutEffect(() => {
    if (!atRiskSide) {
      return;
    }
    scareNow();
    return () => {
      setAfterLeave({ side: atRiskSide, face: "scared" });
      relievePeople((relievedSide) =>
        setAfterLeave(relievedSide && { side: relievedSide, face: "relieved" }),
      );
    };
  }, [atRiskSide]);

  const hasPassengers = lineups.bottom.place === "tram";
  const isArriving = arrivingFrom !== null;
  const arrivalSeconds = isArriving ? getArrivalSeconds(arrivingFrom) : 0;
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
        style={{ "--scene-moonlight": `url(#${baseId}-moonlight)`, ...CAMERA_RESTS }}
      >
        {/* Shows while the panorama loads, or if it does not. The panorama covers it. */}
        <div className="scene-skeleton" />
        <div
          ref={stageRef}
          className="scene-stage"
          aria-hidden="true"
          style={{ transform: getCameraTransform(CAMERA_WAIT_X) }}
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
              {isArriving && <Plants tile={tile} place={-1} y={beforeY} part="near" />}
              <Plants tile={tile} place={0} y={0} part="near" />
              {pickedSide && <Plants tile={tile} place={1} y={nextY} part="near" />}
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
                <Plants tile={tile} place={-1} y={beforeY} part="far" />
              </div>
            )}
            <Plants tile={tile} place={0} y={0} part="far" />
            {pickedSide && <Plants tile={tile} place={1} y={nextY} part="far" />}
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
                <Player
                  isOnTrack={lineups.bottom.place === "lever"}
                  isPicked={pickedSide !== null}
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
        {onTramChange && <TramButton onPress={pressTram} onComeNear={loadNextTram} />}
      </div>
    </div>
  );
}

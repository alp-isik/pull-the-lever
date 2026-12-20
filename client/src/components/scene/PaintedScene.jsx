// The painted scene on the Play page: a wooden toy world with a tram, the player at a railway
// lever with a switch, and peg dolls on two tracks. Each dilemma has its own tile (geometry.js),
// and a camera window shows part of the stage. The stage has 3 layers: the ground with the tracks,
// the far hills (panorama tiles, CSS backgrounds, so only the current mode's pictures load), and an
// SVG of sprites on top. The ground and the sprites step down after a pull, and the far hills stay.
// What stands on each track comes from its label (lineup.js). Before the vote the dolls stand calm.
// When the player points at an option, its dolls get worried, and they stay worried after the vote
// until the tram hits them. After the vote the tram drives over the picked track (drive.js): on a
// pull, the player throws the lever first. What the tram touches flies off (kinds.js) and lies
// behind the main track, or in front of the lower one. From the first hit every doll left standing
// cries. Two labels change the round: "You" puts the player and the lever on the lower track, and
// passengers sit in the tram, which derails on a pull.
// A new dilemma starts with the tram driving on from the last tile, where the last round stays, and
// its player fades out: the player is only at the current switch. Passengers who lived fade out too.
// After a crash the wreck stays and the next tram comes.
// The sounds start and stop together with the motion (sceneSounds.js).
import { useEffectEvent, useId, useLayoutEffect, useRef, useState } from "react";
import { CAMERA_RESTS, getCameraTransform, getDropTransform } from "./camera.js";
import { getArrivalSeconds, isDerailed, startArrival, startDrive } from "./drive.js";
import {
  CAMERA_WAIT_X,
  EARLY_TRACK_START_X,
  getStraightTracks,
  getTrackY,
  SCENE_HEIGHT,
  STAGE,
  STEP,
  TILE_WIDTH,
  TRACK_END_X,
  TRACK_PIECE_WIDTH,
  TURNOUT,
} from "./geometry.js";
import { KINDS } from "./kinds.js";
import { getLineup, getReaction } from "./lineup.js";
import { MOONLIGHT_MATRIX } from "./moonlight.js";
import Player, { animateLever } from "./Player.jsx";
import { playArrivalSounds, playDriveSounds, relievePeople, scarePeople } from "./sceneSounds.js";
import { getSprite } from "./sprites.js";
import Tram from "./Tram.jsx";
import { getTramPose } from "./tram-pose.js";
import Wreck from "./Wreck.jsx";

// How many panorama tiles there are. They loop: the last one joins the first.
export const TILE_COUNT = 3;

const WAITING_POSE = getTramPose("top", 0);

// A painted track part with its left edge at x, and its rails' middle line at railsY.
function TrackPart({ name, x, railsY }) {
  const sprite = getSprite(name);
  return (
    <image
      className="scene-sprite"
      href={sprite.href}
      x={x}
      y={railsY - sprite.railsY}
      width={sprite.width}
      height={sprite.height}
    />
  );
}

// The tracks of one tile: the straight tracks (one repeated image), the turnout, and after the
// vote the buffer stop at the end of the track the tram did not take. endSide: the track the tram
// took, or null before the vote. x, y: where the tile lies on the stage. startX: where the main track
// starts on it.
function TileTracks({ x, y, endSide, startX, patternId }) {
  const piece = getSprite("tracks/straight");
  const endedSide = { top: "bottom", bottom: "top" }[endSide];
  return (
    <g transform={`translate(${x} ${y})`}>
      {getStraightTracks(endSide, startX).map((track) => (
        // The pattern starts at x 0 of the tile, so the sleepers of every track line up.
        <g key={`${track.y}-${track.from}`} transform={`translate(0 ${track.y - piece.railsY})`}>
          <rect
            className="scene-sprite"
            x={track.from}
            width={track.to - track.from}
            height={piece.height}
            fill={`url(#${patternId})`}
          />
        </g>
      ))}
      <TrackPart name="tracks/turnout" x={TURNOUT.left} railsY={getTrackY("top")} />
      {endedSide && (
        <TrackPart name="tracks/buffer-stop" x={TRACK_END_X} railsY={getTrackY(endedSide)} />
      )}
    </g>
  );
}

// The people and things of one round on one track. lineup: see lineup.js.
// state: "waiting" in the current round, or the end of a round: "left" (standing) or "dead".
// face: the face the dolls show now. After the vote, drive.js changes the ones left standing.
function TrackItems({ side, lineup, state, face, shadowFill }) {
  const items = lineup.items.map((item) => {
    const { Component } = KINDS[item.kind];
    return (
      <g
        key={`${item.name}-${item.index}`}
        className="scene-item"
        data-side={side}
        data-index={item.index}
      >
        <Component item={item} state={state} leftFace={face} shadowFill={shadowFill} />
      </g>
    );
  });
  // A hit doll flies past the dolls after it. On the main track it flies behind them, and on the
  // lower track in front of them, so there the first doll is drawn last.
  if (side === "bottom") {
    items.reverse();
  }
  return (
    <g className="scene-dolls" data-side={side} data-face={face}>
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

// A tile of the far hills, as a CSS background. place: -1 is the tile before, 0 this dilemma's,
// 1 the next.
function Tile({ tile, place }) {
  const number = (((tile + place) % TILE_COUNT) + TILE_COUNT) % TILE_COUNT;
  return (
    <div
      className={`scene-tile scene-tile-${number + 1}`}
      style={{ left: `${((place * TILE_WIDTH - STAGE.left) / STAGE.width) * 100}%` }}
    />
  );
}

// In a round with no tile before it, a wide, low window still shows a small part of that place. This
// tile's own picture lies there, mirrored, so the hills run on and no other picture loads.
function MirroredTile({ tile }) {
  return (
    <div
      className={`scene-tile scene-tile-${tile + 1} -scale-x-100`}
      style={{ left: `${((-TILE_WIDTH - STAGE.left) / STAGE.width) * 100}%` }}
    />
  );
}

// pickedSide: "top", "bottom" or null before the vote. A change back to null (a failed vote)
// puts everything back. stakes: { top: { label, people }, bottom: { label, people } }.
// atRiskSide: the side the player points at before the vote, or null.
// tram: the city whose colors the tram has (trams.js).
// tile: which panorama tile this dilemma has, from 0. arrivingFrom: the round before, as
// { stakes, pickedSide, tram }, when the tram drives on from it, or null.
export default function PaintedScene({
  pickedSide = null,
  stakes,
  tram,
  atRiskSide = null,
  tile = 0,
  arrivingFrom = null,
}) {
  const stageRef = useRef(null);
  // useId gives IDs that no other element on the page has.
  const baseId = useId();
  const shadowId = `${baseId}-shadow`;
  const shadowFill = `url(#${shadowId})`;
  const trackPatternId = `${baseId}-track`;
  const trackPiece = getSprite("tracks/straight");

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
      }
    };
  }, [pickedSide]);

  // The dolls in danger: on the track the player points at, and after the vote on the picked one.
  const endangeredSide = pickedSide ?? atRiskSide;
  // The last track the player pointed at: its dolls are relieved when the player points at none. On the
  // way to the other answer nobody breathes out, because the fright there comes first (sceneSounds.js).
  const [lastAtRiskSide, setLastAtRiskSide] = useState(null);
  if (atRiskSide && atRiskSide !== lastAtRiskSide) {
    setLastAtRiskSide(atRiskSide);
  }
  const getFace = (side) => {
    if (side === endangeredSide) {
      return "worried";
    }
    return side === lastAtRiskSide && !pickedSide ? "relieved" : "calm";
  };
  const lineups = getLineups(stakes);

  // The voices go with the hands. A layout effect too, so at a vote the relief of the cleanup comes
  // first, and the drive sounds take it back.
  const scareNow = useEffectEvent(() =>
    scarePeople(
      atRiskSide,
      lineups[atRiskSide].items.flatMap(({ voice }) => voice ?? []),
    ),
  );
  useLayoutEffect(() => {
    if (!atRiskSide) {
      return;
    }
    scareNow();
    return relievePeople;
  }, [atRiskSide]);

  const hasPassengers = lineups.bottom.place === "tram";
  const isArriving = arrivingFrom !== null;
  const roundBefore = isArriving ? getRoundEnd(arrivingFrom) : null;
  // After a crash they lie on the grass, and the next tram is empty.
  const hadPassengers = roundBefore?.lineups.bottom.place === "tram" && !roundBefore.isCrashed;
  // After a pull, the tile before lies one step higher, and the next tile one step lower.
  const beforeY = arrivingFrom?.pickedSide === "bottom" ? -STEP : 0;
  const nextY = pickedSide === "bottom" ? STEP : 0;
  const beforePlace = `translate(${-TILE_WIDTH} ${beforeY})`;
  const viewBox = `${STAGE.left} 0 ${STAGE.width} ${SCENE_HEIGHT}`;

  return (
    <div className="scene-fit" aria-hidden="true">
      <div
        className="scene-window"
        style={{ "--scene-moonlight": `url(#${baseId}-moonlight)`, ...CAMERA_RESTS }}
      >
        {/* Shows while the panorama loads, or if it does not. The panorama covers it. */}
        <div className="scene-skeleton" />
        <div
          ref={stageRef}
          className="scene-stage"
          style={{ transform: getCameraTransform(CAMERA_WAIT_X) }}
        >
          <div className="scene-near">
            <div className="scene-drop" style={{ transform: getDropTransform(0) }}>
              <div className="scene-ground" />
              <svg viewBox={viewBox} className="absolute inset-0 block size-full overflow-visible">
                <defs>
                  <pattern
                    id={trackPatternId}
                    patternUnits="userSpaceOnUse"
                    width={TRACK_PIECE_WIDTH}
                    height={trackPiece.height}
                  >
                    <image
                      href={trackPiece.href}
                      width={TRACK_PIECE_WIDTH}
                      height={trackPiece.height}
                      preserveAspectRatio="none"
                    />
                  </pattern>
                </defs>
                {isArriving && (
                  <TileTracks
                    x={-TILE_WIDTH}
                    y={beforeY}
                    endSide={arrivingFrom.pickedSide}
                    patternId={trackPatternId}
                  />
                )}
                <TileTracks
                  x={0}
                  y={0}
                  endSide={pickedSide}
                  startX={isArriving ? 0 : EARLY_TRACK_START_X}
                  patternId={trackPatternId}
                />
                {pickedSide && (
                  <TileTracks x={TILE_WIDTH} y={nextY} endSide={null} patternId={trackPatternId} />
                )}
              </svg>
            </div>
          </div>

          {isArriving ? <Tile tile={tile} place={-1} /> : <MirroredTile tile={tile} />}
          <Tile tile={tile} place={0} />
          {/* The next tile loads only after the vote, while the tram drives. */}
          {pickedSide && <Tile tile={tile} place={1} />}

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
                  shadowFill={shadowFill}
                />
                {/* On a drive on, the arrival effect moves the tram in from the tile before. */}
                <Tram
                  tram={tram}
                  pose={WAITING_POSE}
                  isWaiting={!pickedSide}
                  waitDelaySeconds={isArriving ? getArrivalSeconds(arrivingFrom) : 0}
                  passengers={hasPassengers ? lineups.bottom.items : []}
                  face={getFace("bottom")}
                  passengersBefore={hadPassengers ? roundBefore.lineups.bottom.items : []}
                  faceBefore={roundBefore?.face}
                  shadowFill={shadowFill}
                />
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
          </div>
        </div>
      </div>
    </div>
  );
}

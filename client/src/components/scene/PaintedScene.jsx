// The painted scene on the Play page: a wooden toy world with a tram, the player at a railway
// lever with a switch, and peg dolls on two tracks. Each dilemma has its own panorama tile
// (geometry.js), and a camera window shows part of it: the stage with the tiles and an SVG of
// sprites on top moves inside the window. The tiles are CSS backgrounds (index.css), so only the
// current mode's pictures load, and only for the tiles on the stage.
// Before the vote the dolls look worried. When the player points at an option, its dolls grow a
// little. After the vote the tram drives over the picked track (drive.js): on a pull, the lever
// swings the switch first. Each doll the tram reaches flies off and lands dead in its blood, and
// from the first hit every doll left standing cries. A new dilemma starts with the tram driving on
// from the last tile, where the last round stays, and its player fades out: the player is only at
// the current switch.
import { useId, useLayoutEffect, useRef } from "react";
import { getCast, getDeadDoll } from "./cast.js";
import {
  animateLever,
  getArrivalSeconds,
  getCameraTransform,
  getSwitchTransform,
  HIDDEN,
  startArrival,
  startDrive,
} from "./drive.js";
import {
  CAMERA_WAIT_X,
  DOLL_XS,
  getTrackY,
  LANDING,
  PLAYER,
  SCENE_HEIGHT,
  STAGE,
  SWITCH,
  TILE_WIDTH,
} from "./geometry.js";
import { MOONLIGHT_MATRIX } from "./moonlight.js";
import { getSprite } from "./sprites.js";
import Tram from "./Tram.jsx";
import { getTramPose } from "./tram-pose.js";

const SIDES = ["top", "bottom"];
// How many panorama tiles there are. They loop: the last one joins the first.
export const TILE_COUNT = 3;
const PLAYER_FRAMES = ["player-1", "player-2", "player-3", "player-4"];
// The blood pieces on the track, one for each doll the tram hits, at this size.
const BLOOD_PIECES = ["blood-splash", "blood-smear", "blood-splat"];
const BLOOD_SCALE = 0.55;

const WAITING_POSE = getTramPose("top", 0);

// A sprite stands on (0, 0): its bottom middle. The cut keeps a thin margin under the feet.
function StandingSprite({ name, className = "", opacity, data }) {
  const { href, width, height } = getSprite(name);
  return (
    <image
      className={`scene-sprite ${className}`}
      href={href}
      x={-width / 2}
      y={-height + 2}
      width={width}
      height={height}
      style={opacity === undefined ? undefined : { opacity }}
      {...data}
    />
  );
}

// One doll on its spot. The outer groups place it and knock it off (drive.js). The inner group
// grows it when it is at risk and trembles it while it waits (index.css). The crying face lies
// on top of the worried one, and the blood and the dead doll lie hidden on the track and where it
// lands, until drive.js shows them.
// state: "waiting", or the end of a round: "crying" (left standing) or "dead".
function Doll({ name, side, index, state, shadowFill }) {
  const data = { "data-side": side, "data-index": index };
  const isDead = state === "dead";
  const { dx, dy } = LANDING[side];
  const blood = getSprite(BLOOD_PIECES[index % BLOOD_PIECES.length]);
  return (
    <g transform={`translate(${DOLL_XS[index]} ${getTrackY(side)})`}>
      <g transform={`translate(0 4) scale(${BLOOD_SCALE})`}>
        <image
          className="scene-sprite scene-blood"
          href={blood.href}
          x={-blood.width / 2}
          y={-blood.height / 2}
          width={blood.width}
          height={blood.height}
          style={{ opacity: isDead ? 1 : HIDDEN }}
          {...data}
        />
      </g>
      {!isDead && (
        <>
          <ellipse
            className="scene-doll-shadow"
            cy={-3}
            rx={36}
            ry={10}
            fill={shadowFill}
            {...data}
          />
          <g className="scene-doll-knock" {...data}>
            <g className="scene-doll" style={{ animationDelay: `${-index * 0.23}s` }}>
              <StandingSprite name={`${name}-worried`} />
              <StandingSprite
                name={`${name}-crying`}
                className="scene-doll-crying"
                opacity={state === "crying" ? 1 : HIDDEN}
              />
            </g>
          </g>
        </>
      )}
      {/* The dead doll lies with its head toward the tram's way, as the hit turns it. */}
      <g transform={`translate(${dx} ${dy}) scale(-1 1)`}>
        <StandingSprite
          name={getDeadDoll(name, index)}
          className="scene-dead"
          opacity={isDead ? 1 : HIDDEN}
          data={data}
        />
      </g>
    </g>
  );
}

// The dolls of one round on both tracks. pickedSide: the side the tram took when the round is
// over, or null while it waits. atRiskSide: the side the player points at before the vote.
function Dolls({ stakes, pickedSide, isOver, atRiskSide, shadowFill }) {
  return SIDES.map((side) => {
    const cast = getCast(side, stakes[side].label, stakes[side].people);
    let state = "waiting";
    if (isOver) {
      state = side === pickedSide ? "dead" : "crying";
    }
    return (
      <g key={side} className={atRiskSide === side ? "scene-at-risk" : undefined}>
        {cast.map((name, index) => (
          <Doll
            key={`${name}-${index}`}
            name={name}
            side={side}
            index={index}
            state={state}
            shadowFill={shadowFill}
          />
        ))}
      </g>
    );
  });
}

// The switch's swinging rails, painted like the other rails, on their pivot. isTurned: they lie
// on the side track (drive.js swings them).
function SwitchRails({ isTurned }) {
  const { href, width, height } = getSprite("switch-rails");
  return (
    <g transform={`translate(${SWITCH.x} ${SWITCH.y})`}>
      <image
        className="scene-sprite scene-switch"
        href={href}
        y={-height / 2}
        width={width}
        height={height}
        style={{ transform: getSwitchTransform(isTurned) }}
      />
    </g>
  );
}

// The player at the lever: 4 painted frames on top of each other, from left to pulled.
// isPulled: the round is over and the lever was pulled, so the last frame shows.
function Player({ isPulled, shadowFill }) {
  const shownFrame = isPulled ? PLAYER_FRAMES.length - 1 : 0;
  return (
    <g className="scene-player" transform={`translate(${PLAYER.x} ${PLAYER.y})`}>
      <ellipse cy={-4} rx={86} ry={13} fill={shadowFill} />
      {PLAYER_FRAMES.map((name, index) => (
        <StandingSprite
          key={name}
          name={name}
          className="scene-player-frame"
          opacity={index === shownFrame ? 1 : HIDDEN}
        />
      ))}
    </g>
  );
}

// A tile of the panorama, as a CSS background. place: -1 is the tile before, 0 this dilemma's,
// 1 the next, -2 the one before the tile before.
function Tile({ tile, place }) {
  const number = (((tile + place) % TILE_COUNT) + TILE_COUNT) % TILE_COUNT;
  return (
    <div
      className={`scene-tile scene-tile-${number + 1}`}
      style={{ left: `${((place * TILE_WIDTH - STAGE.left) / STAGE.width) * 100}%` }}
    />
  );
}

// pickedSide: "top", "bottom" or null before the vote. A change back to null (a failed vote)
// puts everything back. stakes: { top: { label, people }, bottom: { label, people } }.
// atRiskSide: the side the player points at before the vote, or null.
// tile: which panorama tile this dilemma has, from 0. arrivingFrom: the round before, as
// { stakes, pickedSide }, when the tram drives on from it, or null.
export default function PaintedScene({
  pickedSide = null,
  stakes,
  atRiskSide = null,
  tile = 0,
  arrivingFrom = null,
}) {
  const svgRef = useRef(null);
  const stageRef = useRef(null);
  const arrivalRef = useRef([]);
  // useId gives IDs that no other element on the page has.
  const baseId = useId();
  const shadowId = `${baseId}-shadow`;
  const shadowFill = `url(#${shadowId})`;

  // useLayoutEffect starts each motion before the browser paints, so nothing shows a frame in the
  // wrong place. The cleanup cancels it when the scene goes away.
  useLayoutEffect(() => {
    if (!arrivingFrom) {
      return;
    }
    const animations = startArrival(svgRef.current, stageRef.current, arrivingFrom.pickedSide);
    arrivalRef.current = animations;
    return () => animations.forEach((animation) => animation.cancel());
  }, [arrivingFrom]);

  // A vote during the drive on ends it at once, so the drive after the vote starts from the
  // wait. After a failed vote, the lever goes back.
  useLayoutEffect(() => {
    if (!pickedSide) {
      return;
    }
    arrivalRef.current.forEach((animation) => animation.finish());
    const svg = svgRef.current;
    const animations = startDrive(svg, stageRef.current, pickedSide);
    return () => {
      animations.forEach((animation) => animation.cancel());
      if (pickedSide === "bottom") {
        animateLever(svg, true);
      }
    };
  }, [pickedSide]);

  const isArriving = arrivingFrom !== null;

  return (
    <div className="scene-fit" aria-hidden="true">
      <div className="scene-window">
        {/* Shows while the panorama loads, or if it does not. The panorama covers it. */}
        <div className="scene-skeleton" />
        <div
          ref={stageRef}
          className="scene-stage"
          style={{ transform: getCameraTransform(CAMERA_WAIT_X) }}
        >
          {/* The tram that backs out of the side track takes the camera into the tile before
              the tile before. With 3 tiles in the loop, it is the same picture as the next one. */}
          {arrivingFrom?.pickedSide === "bottom" && <Tile tile={tile} place={-2} />}
          {isArriving && <Tile tile={tile} place={-1} />}
          <Tile tile={tile} place={0} />
          {/* The next tile loads only after the vote, while the tram drives. */}
          {pickedSide && <Tile tile={tile} place={1} />}
          <svg
            ref={svgRef}
            viewBox={`${STAGE.left} 0 ${STAGE.width} ${SCENE_HEIGHT}`}
            className="absolute inset-0 block size-full overflow-visible"
            style={{ "--scene-moonlight": `url(#${baseId}-moonlight)` }}
          >
            <defs>
              <radialGradient id={shadowId}>
                <stop offset="0" className="scene-shadow-color" />
                <stop offset="1" className="scene-shadow-color" stopOpacity="0" />
              </radialGradient>
              {/* At night the sprites get darker and bluer, like the panorama. */}
              <filter id={`${baseId}-moonlight`} colorInterpolationFilters="sRGB">
                <feColorMatrix type="matrix" values={MOONLIGHT_MATRIX.flat().join(" ")} />
              </filter>
            </defs>

            {/* The round before stays where it ended. drive.js tells the rounds apart by their
                classes. */}
            {isArriving && (
              <g className="scene-round-before" transform={`translate(${-TILE_WIDTH} 0)`}>
                <SwitchRails isTurned={arrivingFrom.pickedSide === "bottom"} />
                <Dolls
                  stakes={arrivingFrom.stakes}
                  pickedSide={arrivingFrom.pickedSide}
                  isOver
                  shadowFill={shadowFill}
                />
                <Player isPulled={arrivingFrom.pickedSide === "bottom"} shadowFill={shadowFill} />
              </g>
            )}

            <g className="scene-round">
              <SwitchRails isTurned={false} />
              <Dolls
                stakes={stakes}
                pickedSide={pickedSide}
                isOver={false}
                atRiskSide={atRiskSide}
                shadowFill={shadowFill}
              />
              <Player isPulled={false} shadowFill={shadowFill} />
            </g>

            {/* On a drive on, the arrival effect moves the tram in from the tile before. */}
            <Tram
              pose={WAITING_POSE}
              isWaiting={!pickedSide}
              waitDelaySeconds={isArriving ? getArrivalSeconds(arrivingFrom.pickedSide) : 0}
              shadowFill={shadowFill}
            />
          </svg>
        </div>
      </div>
    </div>
  );
}

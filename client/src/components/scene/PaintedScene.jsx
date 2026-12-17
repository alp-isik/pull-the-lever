// The painted scene on the Play page: a wooden toy world with a tram, a lever and peg dolls tied to
// two tracks. The backdrop is a CSS background (index.css), so only the current mode's picture
// loads. The tram, the lever and the dolls are painted sprites in an SVG on top of it, placed in
// scene units (one unit is one backdrop pixel).
// Before the vote the dolls look worried. When the player points at an option, its dolls grow a
// little. After the vote the tram drives over the picked track (drive.js), each doll it reaches
// flies off with a blood splat, and from the first hit every doll cries.
import { useId, useLayoutEffect, useRef } from "react";
import { getCast } from "./cast.js";
import { startDrive } from "./drive.js";
import { DEBUG_LINES, DOLL_XS, getTrackY, SCENE_HEIGHT, SCENE_WIDTH } from "./geometry.js";
import Splat from "./Splat.jsx";
import { getSprite } from "./sprites.js";
import { getSecondsUntilHit } from "./timing.js";
import Tram from "./Tram.jsx";
import { BEND_WIRE, BEND_WIRE_PATH } from "./tram-pose.js";

const SIDES = ["top", "bottom"];
// The lever stands on the grass below the switch. x, y: the middle of its base.
const LEVER = { x: 650, y: 610 };
// The splat is drawn in small units: grow it, and squash it flat onto the track.
const SPLAT_SCALE = { x: 3.4, y: 1.4 };
// Each splat gets its own seed. The bottom track's seeds start further on.
const SPLAT_SEED_START = { top: 1, bottom: 11 };

const isDebug = new URLSearchParams(window.location.search).has("debug");

// A sprite stands on (0, 0): its bottom middle. The cut keeps a thin margin under the feet.
function StandingSprite({ name, className = "" }) {
  const { href, width, height } = getSprite(name);
  return (
    <image
      className={`scene-sprite ${className}`}
      href={href}
      x={-width / 2}
      y={-height + 2}
      width={width}
      height={height}
    />
  );
}

// One doll on its spot. The outer groups place it and knock it off (drive.js). The inner group
// grows it when it is at risk and trembles it while it waits (index.css). The crying face lies
// on top of the worried one, unseen until the first hit.
function Doll({ name, side, index, shadowFill }) {
  return (
    <g transform={`translate(${DOLL_XS[index]} ${getTrackY(side)})`}>
      <ellipse
        className="scene-doll-shadow"
        data-side={side}
        data-index={index}
        cy={-3}
        rx={36}
        ry={10}
        fill={shadowFill}
      />
      <g className="scene-doll-knock" data-side={side} data-index={index}>
        <g className="scene-doll" style={{ animationDelay: `${-index * 0.23}s` }}>
          <StandingSprite name={`${name}-worried`} />
          <StandingSprite name={`${name}-crying`} className="scene-doll-crying" />
        </g>
      </g>
    </g>
  );
}

// pickedSide: "top", "bottom" or null before the vote. A change back to null (a failed vote)
// puts everything back. stakes: { top: { label, people }, bottom: { label, people } }.
// atRiskSide: the side the player points at before the vote, or null.
export default function PaintedScene({ pickedSide = null, stakes, atRiskSide = null }) {
  const svgRef = useRef(null);
  // useId gives IDs that no other element on the page has.
  const baseId = useId();
  const shadowId = `${baseId}-shadow`;
  const shadowFill = `url(#${shadowId})`;

  // useLayoutEffect starts the drive before the browser paints, so the tram never shows a frame
  // in the wrong place. The cleanup cancels it: after a failed vote, and when the scene goes away.
  useLayoutEffect(() => {
    if (!pickedSide) {
      return;
    }
    const animations = startDrive(svgRef.current, pickedSide);
    return () => animations.forEach((animation) => animation.cancel());
  }, [pickedSide]);

  const casts = {
    top: getCast("top", stakes.top.label, stakes.top.people),
    bottom: getCast("bottom", stakes.bottom.label, stakes.bottom.people),
  };

  return (
    <div className="scene-fit" aria-hidden="true">
      <div className="scene-window">
        {/* Shows while the backdrop loads, or if it does not. The backdrop covers it. */}
        <div className="scene-stage">
          <div className="scene-skeleton" />
        </div>
        <div className="scene-stage scene-backdrop">
          <svg
            ref={svgRef}
            viewBox={`0 0 ${SCENE_WIDTH} ${SCENE_HEIGHT}`}
            className="block size-full overflow-visible"
            style={{ "--scene-moonlight": `url(#${baseId}-moonlight)` }}
          >
            <defs>
              <radialGradient id={shadowId}>
                <stop offset="0" className="scene-shadow-color" />
                <stop offset="1" className="scene-shadow-color" stopOpacity="0" />
              </radialGradient>
              {/* At night the sprites get darker and bluer, like the backdrop. */}
              <filter id={`${baseId}-moonlight`} colorInterpolationFilters="sRGB">
                <feColorMatrix
                  type="matrix"
                  values=".46 .08 .02 0 0  .05 .48 .06 0 0  .05 .1 .6 0 .02  0 0 0 1 0"
                />
              </filter>
            </defs>

            {/* The wire over the bend: a dark line with a light edge on top, like the painted ones. */}
            <path d={BEND_WIRE_PATH} className="scene-wire" />
            <path d={BEND_WIRE_PATH} className="scene-wire-shine" />

            {pickedSide &&
              casts[pickedSide].map((name, index) => (
                <g
                  key={index}
                  transform={`translate(${DOLL_XS[index]} ${getTrackY(pickedSide) + 4}) scale(${SPLAT_SCALE.x} ${SPLAT_SCALE.y})`}
                >
                  <Splat
                    seed={SPLAT_SEED_START[pickedSide] + index}
                    delaySeconds={getSecondsUntilHit(pickedSide, DOLL_XS[index])}
                  />
                </g>
              ))}

            {SIDES.map((side) => (
              <g key={side} className={atRiskSide === side ? "scene-at-risk" : undefined}>
                {casts[side].map((name, index) => (
                  <Doll
                    key={`${name}-${index}`}
                    name={name}
                    side={side}
                    index={index}
                    shadowFill={shadowFill}
                  />
                ))}
              </g>
            ))}

            <g transform={`translate(${LEVER.x} ${LEVER.y})`}>
              <ellipse cy={-4} rx={80} ry={14} fill={shadowFill} />
              <g className="scene-lever">
                <StandingSprite name="lever-leave" className="scene-lever-leave" />
                <StandingSprite name="lever-pull" className="scene-lever-pull" />
              </g>
            </g>

            <Tram isWaiting={!pickedSide} clipId={`${baseId}-tram`} shadowFill={shadowFill} />

            {isDebug &&
              [...DEBUG_LINES, BEND_WIRE].map((points, index) => (
                <polyline
                  key={index}
                  points={points.map((point) => point.join(",")).join(" ")}
                  fill="none"
                  stroke={index < 2 ? "#f0f" : "#0ff"}
                  strokeWidth="2"
                />
              ))}
          </svg>
        </div>
      </div>
    </div>
  );
}

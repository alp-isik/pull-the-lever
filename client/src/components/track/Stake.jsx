// What stands on a track: the people tied across the rails, their label, and the blood splash
// when the trolley hits them.
import { useLayoutEffect, useRef } from "react";
import { FIRST_PERSON_X, LIMB, SKIN } from "./constants.js";
import { getSecondsUntilHit } from "./timing.js";

const TRACK_Y = { top: 50, bottom: 150 };
// The label goes above the top track and below the bottom track, away from the other track.
const LABEL_Y = { top: 17, bottom: 192 };
// The label may run from LABEL_LEFT_X to LABEL_RIGHT_X. A wider label is squeezed to fit.
const LABEL_LEFT_X = 8;
const LABEL_RIGHT_X = 492;
const LABEL_MAX_WIDTH = LABEL_RIGHT_X - LABEL_LEFT_X;
const PERSON_SPACING = 26;

// The dashes make the rope look twisted.
const ROPE = {
  stroke: "var(--color-rope)",
  strokeWidth: 2.6,
  strokeLinecap: "round",
  strokeDasharray: "3 1.2",
};

// One person tied across the rails, seen from above, drawn around (0, 0).
// The head is above the track, the feet below it. One rope goes around the chest and arms,
// one around the ankles.
// filter adds a thin light border around the person, like a sticker, so the dark outline stays
// visible on the dark background too.
function Person({ filter }) {
  return (
    <g className="person" filter={filter}>
      {/* Legs */}
      <line x1="-3" y1="7" x2="-4" y2="19" strokeWidth="4" {...LIMB} />
      <line x1="3" y1="7" x2="4" y2="19" strokeWidth="4" {...LIMB} />
      {/* Arms and hands */}
      <line x1="-6.5" y1="-8" x2="-9" y2="5" strokeWidth="3.5" {...LIMB} />
      <line x1="6.5" y1="-8" x2="9" y2="5" strokeWidth="3.5" {...LIMB} />
      <circle cx="-9" cy="6.5" r="2.4" strokeWidth="1.8" {...SKIN} />
      <circle cx="9" cy="6.5" r="2.4" strokeWidth="1.8" {...SKIN} />
      {/* Body */}
      <rect x="-7" y="-11" width="14" height="19" rx="5" strokeWidth="2" {...SKIN} />
      {/* Head: two eyes and a small, scared mouth */}
      <circle cy="-18" r="7" strokeWidth="2" {...SKIN} />
      <circle cx="-2.6" cy="-19" r="1.2" fill="var(--color-figure-line)" />
      <circle cx="2.6" cy="-19" r="1.2" fill="var(--color-figure-line)" />
      <ellipse cy="-14.6" rx="1.6" ry="1.2" fill="var(--color-figure-line)" />
      {/* Ropes */}
      <line x1="-11" y1="-2" x2="11" y2="-2" {...ROPE} />
      <line x1="-6.5" y1="15" x2="6.5" y2="15" {...ROPE} />
    </g>
  );
}

// The head of a person who was run over, with crosses for eyes and a flat mouth.
// It goes on top of the blood splash, so the head sticks out of it.
// The class "dead-head" in index.css shows it after delaySeconds, when the trolley hits.
function DeadHead({ filter, delaySeconds }) {
  return (
    <g className="dead-head" style={{ animationDelay: `${delaySeconds}s` }} filter={filter}>
      <circle cy="-18" r="7" strokeWidth="2" {...SKIN} />
      <path
        d="M-4.1 -20.4 L-1.3 -17.6 M-1.3 -20.4 L-4.1 -17.6 M1.3 -20.4 L4.1 -17.6 M4.1 -20.4 L1.3 -17.6"
        strokeWidth="1.5"
        {...LIMB}
      />
      <line x1="-2" y1="-14.2" x2="2" y2="-14.2" strokeWidth="1.5" {...LIMB} />
    </g>
  );
}

// A blood splash is a cartoon splat, drawn around (0, 0): a round middle, arms that end in round
// blobs, and drops that fly off. Each person gets a different splat, made from a seed number.

const SPLAT_MIDDLE_RADIUS = 9;
const SPLAT_ARMS = 7;
const SPLAT_DROPS = 4;
// How much wider the dark outline layer is than the sauce on top of it.
const SPLAT_OUTLINE_WIDTH = 2.6;
const SIDE_SEED_OFFSET = { top: 0, bottom: 10 };

// A small random number generator with a seed. The same seed always gives the same numbers,
// so a splat keeps its shape every time React draws it again.
function makeRandom(seed) {
  let state = (seed * 48271) % 2147483647;
  return function random() {
    state = (state * 48271) % 2147483647;
    return state / 2147483647;
  };
}

function randomBetween(random, min, max) {
  return min + random() * (max - min);
}

function makeSplat(seed) {
  const random = makeRandom(seed);

  // The arms go around the middle at even steps, each pushed a little to the side.
  const arms = [];
  for (let index = 0; index < SPLAT_ARMS; index += 1) {
    const angle = ((index + randomBetween(random, -0.3, 0.3)) / SPLAT_ARMS) * 2 * Math.PI;
    const length = randomBetween(random, 9, 15);
    arms.push({
      x: Math.cos(angle) * length,
      y: Math.sin(angle) * length,
      width: randomBetween(random, 3.5, 5.5),
      blobRadius: randomBetween(random, 2.5, 4),
    });
  }

  const drops = [];
  for (let index = 0; index < SPLAT_DROPS; index += 1) {
    const angle = random() * 2 * Math.PI;
    const distance = randomBetween(random, 18, 23);
    drops.push({
      x: Math.cos(angle) * distance,
      y: Math.sin(angle) * distance,
      radius: randomBetween(random, 1.3, 2.4),
    });
  }

  return { arms, drops };
}

// The shapes of one splat in one color. extraWidth makes every shape that much wider, so a dark
// layer with extraWidth under a red layer without it shows as an outline around the whole splat.
// In index.css, "splash-drop" makes each drop fly out from the middle. --from-x and --from-y tell
// a drop where its flight starts.
function SplatLayer({ arms, drops, color, extraWidth, delay }) {
  return (
    <g fill={color} stroke={color} strokeWidth={extraWidth}>
      <circle r={SPLAT_MIDDLE_RADIUS} />
      {arms.map((arm, index) => (
        <g key={index}>
          <line x2={arm.x} y2={arm.y} strokeWidth={arm.width + extraWidth} strokeLinecap="round" />
          <circle cx={arm.x} cy={arm.y} r={arm.blobRadius} />
        </g>
      ))}
      {drops.map((drop, index) => (
        <circle
          key={index}
          className="splash-drop"
          cx={drop.x}
          cy={drop.y}
          r={drop.radius}
          style={{ ...delay, "--from-x": `${-drop.x * 0.8}px`, "--from-y": `${-drop.y * 0.8}px` }}
        />
      ))}
    </g>
  );
}

// A blood splash over a person who was run over: a dark red outline layer, the red blood on
// top, and a shine. In index.css, "splash" makes it pop in after delaySeconds.
function Splash({ seed, delaySeconds }) {
  const { arms, drops } = makeSplat(seed);
  const delay = { animationDelay: `${delaySeconds}s` };

  return (
    <g className="splash" style={delay}>
      <SplatLayer
        arms={arms}
        drops={drops}
        color="var(--color-blood-dark)"
        extraWidth={SPLAT_OUTLINE_WIDTH}
        delay={delay}
      />
      <SplatLayer
        arms={arms}
        drops={drops}
        color="var(--color-blood)"
        extraWidth={0}
        delay={delay}
      />
      {/* Shine: a light spot on the middle and on the first blob makes the blood look wet. */}
      <ellipse
        cx="-3.5"
        cy="-4"
        rx="4"
        ry="2.2"
        transform="rotate(-30 -3.5 -4)"
        fill="var(--color-blood-shine)"
      />
      <circle cx={arms[0].x - 1} cy={arms[0].y - 1} r="1.2" fill="var(--color-blood-shine)" />
    </g>
  );
}

// A label of 30 wide letters, such as "W", is wider than the drawing. Its width is only known once
// the browser has drawn it, so measure it then. textLength squeezes it to the room it has.
// While the web font still loads, measure again when it has loaded, because the font changes the width.
// A label that fits keeps its natural spacing.
function useLabelThatFits(label) {
  const labelRef = useRef(null);

  useLayoutEffect(() => {
    const textElement = labelRef.current;
    if (!textElement) {
      return;
    }
    function fit() {
      textElement.removeAttribute("textLength");
      if (textElement.getComputedTextLength() > LABEL_MAX_WIDTH) {
        textElement.setAttribute("textLength", LABEL_MAX_WIDTH);
      }
    }
    fit();
    if (document.fonts.status === "loading") {
      document.fonts.ready.then(fit);
    }
  }, [label]);

  return labelRef;
}

// What stands on one track: up to 5 people and a short label.
// "people-at-risk" (index.css): the player points at this track's option, so the people grow.
// When the trolley takes this track, each person fades under a splash when the trolley reaches
// them. The label stays, so the player can still read who was hit.
// stickerFilter: the sticker border filter from TrackFork, for the people.
export default function Stake({ side, stake, isHit, isAtRisk, stickerFilter }) {
  const people = Array.from({ length: stake.people }, (_, index) => index);
  const labelRef = useLabelThatFits(stake.label);

  return (
    <>
      <g className={isAtRisk ? "people-at-risk" : ""}>
        {people.map((index) => {
          const x = FIRST_PERSON_X + index * PERSON_SPACING;
          const secondsUntilHit = getSecondsUntilHit(side, x);
          return (
            <g key={index} transform={`translate(${x} ${TRACK_Y[side]})`}>
              <g
                className={isHit ? "person-hit" : ""}
                style={isHit ? { transitionDelay: `${secondsUntilHit}s` } : undefined}
              >
                <Person filter={stickerFilter} />
              </g>
              {/* The seed differs for each person and each track, so no two splats match. */}
              {isHit && (
                <>
                  <Splash
                    seed={index + 1 + SIDE_SEED_OFFSET[side]}
                    delaySeconds={secondsUntilHit}
                  />
                  <DeadHead filter={stickerFilter} delaySeconds={secondsUntilHit} />
                </>
              )}
            </g>
          );
        })}
      </g>
      {stake.label && (
        <text
          ref={labelRef}
          x={LABEL_RIGHT_X}
          y={LABEL_Y[side]}
          textAnchor="end"
          fontSize="17"
          fontWeight="700"
          fill="var(--color-ink)"
          lengthAdjust="spacingAndGlyphs"
        >
          {stake.label}
        </text>
      )}
    </>
  );
}

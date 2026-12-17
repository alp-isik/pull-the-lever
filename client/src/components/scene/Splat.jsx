// The cartoon blood splat where the tram hits a doll: a round middle, arms that end in round
// blobs, and drops that fly off, drawn around (0, 0) in small units. The scene scales it up and
// squashes it flat onto the track. Each doll gets a different splat, made from a seed number.

const SPLAT_MIDDLE_RADIUS = 9;
const SPLAT_ARMS = 7;
const SPLAT_DROPS = 4;
// How much wider the dark outline layer is than the blood on top of it.
const SPLAT_OUTLINE_WIDTH = 2.6;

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

// A dark red outline layer, the red blood on top, and a shine. In index.css, "splash" makes it
// pop in after delaySeconds, when the tram reaches the doll.
export default function Splat({ seed, delaySeconds }) {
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

// The sky behind the land, the same one in every place: the sun by day, the moon and a few stars at night, and clouds
// that drift. The sun and the moon are the same toys as those of the theme switch in the header. When the player
// flips it, one goes down behind the land and the other one comes up (sky.css). The sky is far away, so it stays in the
// window while the camera moves.
import { useState } from "react";
import { usePictureMode } from "../../../browser/mode.js";
import { FAR_LIFT } from "../geometry.js";
import { prefersReducedMotion } from "../motion/timing.js";
import { toCssUrl, toUnits } from "../pictures/cssPictures.js";
import { getSprite } from "../pictures/sprites.js";
import useStaging from "../useStaging.js";
import { CLOUDS, LIGHT, STARS } from "./skySpots.js";

// A toy of the sky: its place, its size and its picture. left: the share of the window where its middle is. row: its
// top, in the rows of the far land. Without a row, sky.css says how high it is.
function getToyStyle(name, { left, row, size = 1 }) {
  const { width, height } = getSprite(name);
  return {
    left: `calc(${left * 100}% - ${(width * size) / 2} * var(--unit))`,
    top: row === undefined ? undefined : `calc(var(--stage-top) + ${row - FAR_LIFT} * var(--unit))`,
    width: toUnits(width * size),
    height: toUnits(height * size),
    "--day": toCssUrl(name),
  };
}

// A cloud is as far on its way as it was in the scene before, so it never jumps when the next question comes. With less
// motion it always stands at its start.
function Cloud({ name, row, size, seconds, start }) {
  const [delay] = useState(() => {
    const driftSeconds = prefersReducedMotion() ? 0 : performance.now() / 1000;
    return -(driftSeconds + start * seconds);
  });
  return (
    <div
      className="scene-cloud-way"
      style={{ animationDuration: `${seconds}s`, animationDelay: `${delay}s` }}
    >
      <div
        className="scene-sky-toy"
        style={{
          ...getToyStyle(`sky/${name}/day`, { left: 0, row, size }),
          "--night": toCssUrl(`sky/${name}/night`),
        }}
      />
    </div>
  );
}

export default function Sky() {
  const mode = usePictureMode();
  const lightSpot = LIGHT[useStaging().name];
  const [firstMode] = useState(mode);
  // Only a flip of the switch moves the sun and the moon, not a new page.
  const [hasTurned, setHasTurned] = useState(false);
  if (mode !== firstMode && !hasTurned) {
    setHasTurned(true);
  }
  // The other half of the day is there only for the way out, so its pictures load after a flip.
  const hasDay = mode === "day" || hasTurned;
  const hasNight = mode === "night" || hasTurned;
  return (
    <div className={`scene-sky ${hasTurned ? "has-turned" : ""}`} aria-hidden="true">
      {hasDay && <div className="scene-sky-color is-day" />}
      {hasNight && <div className="scene-sky-color is-night" />}
      {hasNight && (
        <div className="scene-stars">
          {STARS.map((star) => (
            <div
              key={star.left}
              className="scene-sky-toy"
              style={getToyStyle(`sky/${star.name}`, star)}
            />
          ))}
        </div>
      )}
      {hasDay && (
        <div className="scene-sky-toy scene-sun" style={getToyStyle("sky/sun", lightSpot)} />
      )}
      {hasNight && (
        <div className="scene-sky-toy scene-moon" style={getToyStyle("sky/moon", lightSpot)} />
      )}
      {CLOUDS.map((cloud) => (
        <Cloud key={cloud.start} {...cloud} />
      ))}
    </div>
  );
}

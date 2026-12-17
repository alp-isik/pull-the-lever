// The tram: the 4 painted views on top of each other, and only the one that fits the direction
// shows (drive.js changes their opacity on the way).
import { getTramTransform } from "./drive.js";
import { getSprite } from "./sprites.js";
import { getViewLayout, TRAM_VIEWS } from "./tram-pose.js";

// pose: where the tram stands when the scene shows (tram-pose.js).
// isWaiting: the tram rocks a little ("trolley-wait" in index.css), after waitDelaySeconds.
export default function Tram({ pose, isWaiting, waitDelaySeconds, shadowFill }) {
  return (
    <g
      className={isWaiting ? "trolley-wait" : undefined}
      style={{ animationDelay: `${waitDelaySeconds}s` }}
    >
      <g className="scene-tram-move" style={{ transform: getTramTransform(pose) }}>
        <ellipse cy={-6} rx={118} ry={17} fill={shadowFill} />
        {TRAM_VIEWS.map((view, index) => {
          const layout = getViewLayout(view);
          return (
            <image
              key={view.name}
              className="scene-sprite scene-tram-view"
              data-view={index}
              href={getSprite(view.name).href}
              x={layout.imageX}
              y={layout.imageY}
              width={layout.imageWidth}
              height={layout.imageHeight}
              style={{ opacity: pose.opacities[index] }}
            />
          );
        })}
      </g>
    </g>
  );
}

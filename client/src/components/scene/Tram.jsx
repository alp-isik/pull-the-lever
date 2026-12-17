// The tram: the 4 painted views on top of each other, and only the one that fits the direction
// shows. Each view is cut in 3 by clip paths: the body, the pantograph's arms, which stretch, and
// its bar, which moves up or down, so the bar always touches the wire.
import { getArmsTransform, getBarTransform, getTramTransform } from "./drive.js";
import { getSprite } from "./sprites.js";
import { getTramPose, getViewLayout, TRAM_VIEWS } from "./tram-pose.js";

// Where the tram waits before the vote.
const WAITING_POSE = getTramPose("top", 0);

// The 3 parts of a view, as clip rectangles from the anchor. The body is everything below the
// roof, and the parts of the roof beside the pantograph.
function getClipRectangles(layout) {
  const left = layout.imageX;
  const right = layout.imageX + layout.imageWidth;
  const top = layout.imageY;
  const bottom = layout.imageY + layout.imageHeight;
  return {
    body: [
      [left, layout.roof, right, bottom],
      [left, top, layout.pantographLeft, layout.roof],
      [layout.pantographRight, top, right, layout.roof],
    ],
    arms: [[layout.pantographLeft, layout.barBottom, layout.pantographRight, layout.roof]],
    bar: [[layout.pantographLeft, top, layout.pantographRight, layout.barBottom]],
  };
}

function ClipPath({ id, rectangles }) {
  return (
    <clipPath id={id}>
      {rectangles.map(([x0, y0, x1, y1]) => (
        <rect key={`${x0} ${y0}`} x={x0} y={y0} width={x1 - x0} height={y1 - y0} />
      ))}
    </clipPath>
  );
}

function TramView({ view, index, clipId }) {
  const layout = getViewLayout(view);
  const rectangles = getClipRectangles(layout);
  const { opacity, armsScale, barShift } = WAITING_POSE.views[index];
  const image = (part) => (
    <image
      className="scene-sprite"
      href={getSprite(view.name).href}
      x={layout.imageX}
      y={layout.imageY}
      width={layout.imageWidth}
      height={layout.imageHeight}
      clipPath={`url(#${clipId}-${index}-${part})`}
    />
  );

  return (
    <g className="scene-tram-view" data-view={index} style={{ opacity }}>
      <defs>
        <ClipPath id={`${clipId}-${index}-body`} rectangles={rectangles.body} />
        <ClipPath id={`${clipId}-${index}-arms`} rectangles={rectangles.arms} />
        <ClipPath id={`${clipId}-${index}-bar`} rectangles={rectangles.bar} />
      </defs>
      {image("body")}
      <g
        className="scene-tram-arms"
        data-view={index}
        style={{ transform: getArmsTransform(layout.roof, armsScale) }}
      >
        {image("arms")}
      </g>
      <g
        className="scene-tram-bar"
        data-view={index}
        style={{ transform: getBarTransform(barShift) }}
      >
        {image("bar")}
      </g>
    </g>
  );
}

// isWaiting: before the vote the tram rocks a little ("trolley-wait" in index.css).
// clipId: a page-wide unique start for the clip path IDs.
export default function Tram({ isWaiting, clipId, shadowFill }) {
  return (
    <g className={isWaiting ? "trolley-wait" : undefined}>
      <g className="scene-tram-move" style={{ transform: getTramTransform(WAITING_POSE) }}>
        <ellipse cy={-6} rx={118} ry={17} fill={shadowFill} />
        {TRAM_VIEWS.map((view, index) => (
          <TramView key={view.name} view={view} index={index} clipId={clipId} />
        ))}
      </g>
    </g>
  );
}

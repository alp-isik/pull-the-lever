// The group photo at the top of the end screen: everyone the player hit stands in rows with X eyes,
// behind a wooden board that counts them (photoText.js). Where each one stands: photoLayout.js.
// It shows when all its pictures are there, so nobody pops in one by one. The board is there at once.
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import useTheme from "../../browser/useTheme.js";
import { MOONLIGHT_MATRIX } from "../scene/pictures/moonlight.js";
import { getPictureUrl, loadPictures } from "../scene/pictures/sprites.js";
import { getLandPictures, getPhotoLayout, getPhotoPictures } from "./photoLayout.js";
import { describePhoto } from "./photoText.js";

const toUrl = (name) => `url("${getPictureUrl(name)}")`;

// The size of the photo and of its board, as getPhotoLayout takes them, or null before the first look.
function usePhotoSize() {
  const photoRef = useRef(null);
  const boardRef = useRef(null);
  const [size, setSize] = useState(null);
  useLayoutEffect(() => {
    function measure() {
      const { offsetWidth: width, offsetHeight: height } = photoRef.current;
      const { offsetWidth: boardWidth, offsetHeight: boardHeight } = boardRef.current;
      setSize({ width, height, boardWidth, boardHeight });
    }
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(photoRef.current);
    observer.observe(boardRef.current);
    return () => observer.disconnect();
  }, []);
  return { photoRef, boardRef, size };
}

function Land({ sky, land, ground, tracks, mode }) {
  const pictures = getLandPictures(mode);
  const { x, y, width, height } = sky.light;
  return (
    <>
      <div className="photo-sky" style={{ height: sky.height }} />
      <img
        src={getPictureUrl(pictures.skyLight)}
        alt=""
        className="photo-toy object-contain"
        style={{ left: x, top: y, width, height }}
      />
      <div
        className="photo-land inset-x-0 bottom-0"
        style={{
          top: ground.y,
          backgroundImage: ground.layers.map(({ name }) => toUrl(pictures[name])).join(", "),
          backgroundSize: ground.layers
            .map(({ width, height }) => `${width}px ${height}px`)
            .join(", "),
          backgroundBlendMode: "multiply",
        }}
      />
      {land.xs.map(({ x, isMirrored }) => (
        <div
          key={x}
          className="absolute top-0"
          style={{ left: x, width: land.width, scale: isMirrored ? "-1 1" : undefined }}
        >
          <div
            className="photo-land w-full"
            style={{
              top: land.y,
              height: land.height,
              backgroundImage: toUrl(pictures.hills),
            }}
          />
          <div
            className="photo-land w-full"
            style={{
              top: land.borderY,
              height: land.borderHeight,
              backgroundImage: toUrl(pictures.border),
            }}
          />
        </div>
      ))}
      {/* The grass has a night picture of its own. */}
      {tracks.map(({ name, y, width, height }) => (
        <div
          key={name}
          className={`photo-land inset-x-0 ${name === "track" ? "photo-moonlit" : ""}`}
          style={{
            top: y,
            height,
            backgroundImage: toUrl(pictures[name]),
            backgroundSize: `${width}px 100%`,
          }}
        />
      ))}
    </>
  );
}

function Toy({ name, isDoll, x, y, width, height, shadow }) {
  return (
    <>
      <div
        className="photo-shadow"
        style={{ left: shadow.x, top: shadow.y, width: shadow.width, height: shadow.height }}
      />
      <img
        src={getPictureUrl(name)}
        alt=""
        className={isDoll ? "photo-toy photo-doll" : "photo-toy"}
        style={{ left: x, top: y, width, height }}
      />
    </>
  );
}

// hits: from getHits. It must stay the same list while the screen is open. board: { main, more } from
// getBoardText. boardId: the ID of the board, for the heading of the page.
export default function GroupPhoto({ hits, board, boardId }) {
  const mode = useTheme() === "dark" ? "night" : "day";
  const { photoRef, boardRef, size } = usePhotoSize();
  const [isLoaded, setIsLoaded] = useState(false);

  // The other mode loads only its land, and that shows when it is there.
  useEffect(() => {
    let isOver = false;
    loadPictures(getPhotoPictures(hits, mode)).then(() => {
      if (!isOver) {
        setIsLoaded(true);
      }
    });
    return () => {
      isOver = true;
    };
  }, [hits, mode]);

  const layout = isLoaded && size ? getPhotoLayout({ hits, ...size }) : null;
  return (
    <div ref={photoRef} className="photo">
      <svg className="absolute size-0" aria-hidden="true">
        <filter
          id="photo-moonlight"
          colorInterpolationFilters="sRGB"
          x="0"
          y="0"
          width="1"
          height="1"
        >
          <feColorMatrix values={MOONLIGHT_MATRIX.flat().join(" ")} />
        </filter>
      </svg>
      <div role="img" aria-label={describePhoto(hits)} className="absolute inset-0">
        {layout && (
          <div className="fade-in absolute inset-0">
            <Land {...layout} mode={mode} />
            <div className="photo-moonlit absolute inset-0">
              {layout.toys.map((toy, index) => (
                <Toy key={index} {...toy} />
              ))}
            </div>
            {layout.tag && (
              <span className="photo-tag" style={{ left: layout.tag.x, top: layout.tag.y }}>
                You
              </span>
            )}
          </div>
        )}
      </div>
      <div ref={boardRef} id={boardId} className="photo-board">
        <div className="toy-board toy-sign">
          <p className="text-2xl leading-tight font-extrabold tracking-tight text-balance sm:text-[1.75rem]">
            {board.main}
          </p>
          {board.more && <p className="mt-0.5 leading-snug text-muted sm:text-lg">{board.more}</p>}
        </div>
      </div>
    </div>
  );
}

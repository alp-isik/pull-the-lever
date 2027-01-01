// The group photo at the top of the end screen: everyone the player hit stands in rows with X eyes,
// behind a wooden board that counts them (photoText.js). Where each one stands: photoLayout.js.
// It shows when all its pictures are there, so nobody pops in one by one. The board is there at once.
import { useEffect, useLayoutEffect, useMemo, useReducer, useRef, useState } from "react";
import { usePictureMode } from "../../browser/mode.js";
import { loadPictures } from "../scene/pictures/loading.js";
import { getPictureUrl } from "../scene/pictures/sprites.js";
import { drawPhoto } from "./photoDrawing.js";
import { getPhotoLayout } from "./photoLayout.js";
import { getPhotoPictures } from "./photoPictures.js";
import { describePhoto } from "./photoText.js";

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

// The drawing, sharp on every screen. Its pictures are in the page too, but out of sight: so missingPictures.js knows
// them, and one that fails loads again later. isReady: false while a drawing would have gaps. Then the last one stays.
function PhotoCanvas({ hits, layout, size, mode, isReady }) {
  const canvasRef = useRef(null);
  const picturesRef = useRef(null);
  const drawnRef = useRef(new Map());
  const [lateCount, countLate] = useReducer((count) => count + 1, 0);
  const names = useMemo(() => getPhotoPictures(hits, mode), [hits, mode]);
  useLayoutEffect(() => {
    if (!isReady) {
      return;
    }
    const all = names.map((name, index) => [name, picturesRef.current.children[index]]);
    // An image that still loads can have a size already, but a canvas can not repeat it yet.
    const isThere = ([, image]) => image.complete && image.naturalWidth > 0;
    const images = new Map(all.filter(isThere));
    drawnRef.current = images;
    const { width, height } = size;
    drawPhoto(canvasRef.current, { images, layout, width, height, mode, scale: devicePixelRatio });
  }, [names, layout, size, mode, isReady, lateCount]);
  // An image that the drawing has already can still tell that it loaded.
  const handleLoad = (name) => !drawnRef.current.has(name) && countLate();
  return (
    <>
      <canvas ref={canvasRef} className="absolute inset-0 size-full" />
      <div ref={picturesRef} hidden>
        {names.map((name) => (
          <img key={name} src={getPictureUrl(name)} alt="" onLoad={() => handleLoad(name)} />
        ))}
      </div>
    </>
  );
}

// hits: from getHits. It must stay the same list while the screen is open. board: { main, more } from
// getBoardText. boardId: the ID of the board, for the heading of the page.
export default function GroupPhoto({ hits, board, boardId }) {
  const mode = usePictureMode();
  const { photoRef, boardRef, size } = usePhotoSize();
  const [loadedMode, setLoadedMode] = useState(null);

  // The other mode loads only its land, and that shows when it is there.
  useEffect(() => {
    let isOver = false;
    loadPictures(getPhotoPictures(hits, mode)).then(() => {
      if (!isOver) {
        setLoadedMode(mode);
      }
    });
    return () => {
      isOver = true;
    };
  }, [hits, mode]);

  const layout = useMemo(() => size && getPhotoLayout({ hits, ...size }), [hits, size]);
  return (
    <div ref={photoRef} className="photo">
      <div role="img" aria-label={describePhoto(hits)} className="absolute inset-0">
        {layout && loadedMode && (
          <div className="fade-in absolute inset-0">
            <PhotoCanvas {...{ hits, layout, size, mode }} isReady={loadedMode === mode} />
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

// The question of a dilemma, in a box with room for 3 lines on a phone and a tablet, and 2 on a
// laptop, where the font is biggest. In a low window it is smaller, so the scene gets that height.
// A long question gets a smaller font instead of a taller box, so the track drawing above it
// keeps its size from one dilemma to the next. On an upright phone the question is over the scene, in the sky.
import { useLayoutEffect, useRef } from "react";
import { questionRoom } from "../../styles/classes.js";

// Below this the text gets hard to read. A question that does not fit even then makes its box taller,
// for example on a very narrow window.
const SMALLEST_FONT_PX = 14;
// Each try makes the font this much smaller.
const FONT_STEP = 0.92;

// isReplaced: the result is there. On a phone it takes the place of the question, which then is only for
// screen readers.
export default function Question({ text, isReplaced }) {
  const boxRef = useRef(null);
  const headingRef = useRef(null);

  useLayoutEffect(() => {
    const box = boxRef.current;
    const heading = headingRef.current;
    // Start each time at the box's font size, because the box gets wider or narrower too.
    function fit() {
      heading.style.fontSize = "";
      let fontSize = parseFloat(getComputedStyle(heading).fontSize);
      const room = parseFloat(getComputedStyle(box).minHeight);
      while (heading.offsetHeight > room && fontSize > SMALLEST_FONT_PX) {
        fontSize = Math.max(SMALLEST_FONT_PX, fontSize * FONT_STEP);
        heading.style.fontSize = `${fontSize}px`;
      }
    }
    fit();
    // A new width wraps the text in another way. The observer also runs once at the start.
    const observer = new ResizeObserver(fit);
    observer.observe(box);
    // The web font changes the width of the text.
    if (document.fonts.status === "loading") {
      document.fonts.ready.then(fit);
    }
    return () => observer.disconnect();
  }, [text]);

  // lh is one line of the box's own font, so the box height does not change when the fit makes
  // the heading's font smaller. items-end: the question sits right above the answers.
  return (
    <div
      ref={boxRef}
      className={`${questionRoom} flex shrink-0 items-end justify-center text-center text-xl leading-tight font-extrabold tracking-tight max-sm:relative max-sm:z-1 max-sm:-order-1 max-sm:items-center sm:min-h-[3lh] sm:text-[clamp(1.5rem,7.5vh-1.5rem,1.875rem)] lg:min-h-[2lh] lg:text-[clamp(1.5rem,7.5vh-1.5rem,2.25rem)] short-wide:text-xl ${isReplaced ? "max-sm:opacity-0 short-wide:opacity-0" : ""}`}
    >
      {/* tabIndex -1: the question takes the focus when the next dilemma shows. */}
      <h1
        ref={headingRef}
        tabIndex={-1}
        className="min-w-0 text-balance wrap-break-word outline-none"
      >
        {text}
      </h1>
    </div>
  );
}

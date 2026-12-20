// The question of a dilemma, in a box with room for 3 lines on a phone and a tablet, and 2 on a
// laptop, where the font is biggest.
// A long question gets a smaller font instead of a taller box, so the track drawing above it
// keeps its size from one dilemma to the next.
import { useLayoutEffect, useRef } from "react";

// Below this the text gets hard to read. A question that does not fit even then makes its box taller,
// for example on a very narrow window.
const SMALLEST_FONT_PX = 14;
// Each try makes the font this much smaller.
const FONT_STEP = 0.92;

// ref: the heading, so the Play page can give it the focus.
export default function Question({ text, ref }) {
  const boxRef = useRef(null);

  useLayoutEffect(() => {
    const box = boxRef.current;
    const heading = ref.current;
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
  }, [text, ref]);

  // lh is one line of the box's own font, so the box height does not change when the fit makes
  // the heading's font smaller. items-end: the question sits right above the answers.
  return (
    <div
      ref={boxRef}
      className="flex min-h-[3lh] shrink-0 items-end justify-center text-center text-xl leading-tight font-extrabold tracking-tight sm:text-3xl lg:min-h-[2lh] lg:text-4xl short-wide:min-h-[3lh] short-wide:text-xl"
    >
      {/* tabIndex -1: the question takes the focus when the next dilemma shows. */}
      <h1 ref={ref} tabIndex={-1} className="min-w-0 text-balance wrap-break-word outline-none">
        {text}
      </h1>
    </div>
  );
}

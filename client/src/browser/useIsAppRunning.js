import { useSyncExternalStore } from "react";

const neverChanges = () => () => {};

// false while the build draws the front page (vite-plugins/front-page.js), and in the moment when React takes
// over that page, which must look the same. Then true at once. For the parts that need the browser, such
// as the painted scene and the saved theme.
export default function useIsAppRunning() {
  return useSyncExternalStore(
    neverChanges,
    () => true,
    () => false,
  );
}

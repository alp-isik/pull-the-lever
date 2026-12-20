// The name of the player's browser in a problem report (client/src/components/report/browserName.js).
import { expect, test } from "vitest";
import { getBrowserName } from "../../client/src/components/report/browserName.js";

const WEBKIT = "AppleWebKit/537.36 (KHTML, like Gecko)";
const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15";

test.each([
  [
    "Chrome 142 on Windows",
    `Mozilla/5.0 (Windows NT 10.0; Win64; x64) ${WEBKIT} Chrome/142.0.0.0 Safari/537.36`,
  ],
  [
    "Edge 142 on Windows",
    `Mozilla/5.0 (Windows NT 10.0; Win64; x64) ${WEBKIT} Chrome/142.0.0.0 Safari/537.36 Edg/142.0.0.0`,
  ],
  [
    "Samsung Internet 28 on Android",
    `Mozilla/5.0 (Linux; Android 10; K) ${WEBKIT} SamsungBrowser/28.0 Chrome/130.0.0.0 Mobile Safari/537.36`,
  ],
  [
    "Firefox 145 on Linux",
    "Mozilla/5.0 (X11; Linux x86_64; rv:145.0) Gecko/20100101 Firefox/145.0",
  ],
  ["Safari 26 on iPhone", `${IPHONE} (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1`],
  [
    "Chrome 142 on iPhone",
    `${IPHONE} (KHTML, like Gecko) CriOS/142.0.0.0 Mobile/15E148 Safari/604.1`,
  ],
  [
    "Safari 26 on Mac or iPad",
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Safari/605.1.15",
  ],
  // The browser inside another app often has no name of its own.
  ["Other browser on iPhone", `${IPHONE} (KHTML, like Gecko) Mobile/15E148`],
  ["Other browser", ""],
])("names %s", (name, userAgent) => {
  expect(getBrowserName(userAgent)).toBe(name);
});

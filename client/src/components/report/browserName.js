// A short name for the player's browser, such as "Chrome 142 on Windows", from its User-Agent text.
// Plain JavaScript without React, so the tests can run it without a browser.

// The first match counts. Most browsers also say "Chrome" or "Safari", so those two come last.
const BROWSERS = [
  { name: "Edge", pattern: /Edg(?:A|iOS)?\/(\d+)/ },
  { name: "Opera", pattern: /OPR\/(\d+)/ },
  { name: "Samsung Internet", pattern: /SamsungBrowser\/(\d+)/ },
  { name: "Firefox", pattern: /(?:Firefox|FxiOS)\/(\d+)/ },
  { name: "Chrome", pattern: /(?:Chrome|CriOS)\/(\d+)/ },
  { name: "Safari", pattern: /Version\/(\d+).*Safari/ },
];

// Android also says "Linux", so it comes first. An iPad says that it is a Mac.
const SYSTEMS = [
  { name: "iPhone", pattern: /iPhone/ },
  { name: "Android", pattern: /Android/ },
  { name: "Windows", pattern: /Windows/ },
  { name: "Mac or iPad", pattern: /Macintosh|iPad/ },
  { name: "ChromeOS", pattern: /CrOS/ },
  { name: "Linux", pattern: /Linux/ },
];

export function getBrowserName(userAgent) {
  const browser = BROWSERS.find(({ pattern }) => pattern.test(userAgent));
  const system = SYSTEMS.find(({ pattern }) => pattern.test(userAgent));
  const name = browser ? `${browser.name} ${userAgent.match(browser.pattern)[1]}` : "Other browser";
  return system ? `${name} on ${system.name}` : name;
}

// The title and the description of each page. The build puts them in the HTML (client/vite-plugins/page-texts.js),
// for search engines and the preview of a link, and the app puts the title on the browser tab. The names are those of
// pagePaths.js, and notFound is for every address without a page. The front page has its own in client/index.html.
const APP_NAME = "Pull the Lever";

export const pageTexts = {
  play: {
    title: "Play",
    description:
      "A trolley comes. Leave it, or pull the lever, and see how many people chose the same.",
  },
  friend: {
    title: "You and your friend",
    description: "Answer the same trolley problems as your friend, and see where you two differ.",
  },
  suggest: {
    title: "Suggest a dilemma",
    description: "Describe your own trolley problem. If it fits, it may get into the game.",
  },
  report: {
    title: "Report a problem",
    description: "Is something broken in the game? Say what happened.",
  },
  privacy: {
    title: "What the game saves",
    description: "What the game keeps about you, where, and how to delete your answers.",
  },
  admin: { title: "Admin", description: "For the person who runs the game." },
  notFound: { title: "Not found", description: "There's no page at this address." },
};

// For example "Play | Pull the Lever".
export function getFullTitle(title) {
  return title ? `${title} | ${APP_NAME}` : APP_NAME;
}

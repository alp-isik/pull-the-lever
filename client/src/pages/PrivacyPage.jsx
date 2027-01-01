import { pageTexts } from "../../../shared/pageTexts.js";
import usePageTitle from "../browser/usePageTitle.js";
import DeleteMyAnswers from "../components/delete/DeleteMyAnswers.jsx";
import TextPage from "../components/layout/TextPage.jsx";
import { card } from "../styles/classes.js";

// Each text here says what the code does. Change it when the code saves something else: the cookie
// (server/src/playerCookie.js), the tables (server/src/models/), the log (console calls in server/src/),
// and the browser's own storage (client/src/browser/storage.js).
const parts = [
  {
    title: "Your answers",
    text: "Your pick in each dilemma, and when you first answered it. The server keeps them under a random ID, and a cookie keeps that ID in your browser for a year. The cookie comes with your first answer.",
  },
  {
    title: "Only in your browser",
    text: "The sound volume, day or night mode, your trolley, the last link a friend sent you, and whether you sent one yourself. Until you close the tab, also the last dilemma you saw and any text you haven't sent yet.",
  },
  {
    title: "A link to a friend",
    text: "Your answers are in the link itself, as a few letters without your name. The link that goes with the group photo of a game has them too. Anyone with the link can compare with you. The letters never go to the server.",
  },
  {
    title: "Ideas and problem reports",
    text: "Your text, and when you sent it. A report also has the facts that its page shows you, such as your browser. Your ID isn't saved with them.",
  },
  {
    title: "How to delete your answers",
    text: "Press the button below, or start a new game. That deletes your answers, the cookie and what your browser knows about links. A link you already sent keeps its answers. If you only delete the cookie, your answers stay in the results, and nobody can tell whose they are.",
  },
];

// The last part, after the button: few players need it.
const serverLog = {
  title: "The server's log",
  text: "When something breaks, the server writes down the error, with the data it was about. To stop spam, it counts how often each IP address (the address of your internet connection) asks for something, but it doesn't save that. It writes down an IP address in only two cases: the first visitor each time the server starts, and anyone who tries to log in as the maker of the game with a wrong password.",
};

function Part({ title, text }) {
  return (
    <section className="flex flex-col gap-1">
      <h2 className="font-semibold">{title}</h2>
      <p className="text-pretty text-muted">{text}</p>
    </section>
  );
}

export default function PrivacyPage() {
  usePageTitle(pageTexts.privacy.title);

  return (
    <TextPage
      title="What the game saves"
      intro="As little as possible: no name, no email, no tracking and no ads."
    >
      <div className={`${card} flex flex-col gap-5`}>
        {parts.map((part) => (
          <Part key={part.title} {...part} />
        ))}
        <DeleteMyAnswers />
        <Part {...serverLog} />
      </div>
    </TextPage>
  );
}

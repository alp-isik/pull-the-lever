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
    text: "Your pick in each dilemma, and when. The server keeps them under a random ID, and a cookie keeps that ID in your browser for a year. The cookie comes with your first answer.",
  },
  {
    title: "Only in your browser",
    text: "The sound volume, day or night mode, your trolley, the last link that a friend sent you, whether you sent one yourself and, until you close the tab, the last dilemma you saw and a text you have not sent yet.",
  },
  {
    title: "A link to a friend",
    text: "Your answers are in the link itself, as a few letters without your name. The link that goes with your photo has them too. Anybody who has the link can compare with you. The letters never go to our server.",
  },
  {
    title: "Ideas and problem reports",
    text: "Your text, and when you sent it. A report also has the facts that the page shows you, such as the name of your browser. We do not save your ID with them.",
  },
  {
    title: "The server's log",
    text: "Errors, with the data they were about. The IP address of the first visitor after each start, and of a wrong admin password. To stop spam, the server counts requests for each IP address, but it does not save that.",
  },
  {
    title: "How to delete your answers",
    text: 'Press the button here, or "Play again" at the end of the game: your answers, the cookie and what your browser knows about links go. A link that you sent keeps its answers. If you delete only the cookie, your answers stay in the results, and nobody can tell whose they are.',
  },
];

export default function PrivacyPage() {
  usePageTitle(pageTexts.privacy.title);

  return (
    <TextPage
      title="What we save"
      intro="As little as we can: no name, no email, no tracking and no ads."
    >
      <div className={`${card} flex flex-col gap-5`}>
        {parts.map(({ title, text }) => (
          <section key={title} className="flex flex-col gap-1">
            <h2 className="font-semibold">{title}</h2>
            <p className="text-pretty text-muted">{text}</p>
          </section>
        ))}
        <DeleteMyAnswers />
      </div>
    </TextPage>
  );
}

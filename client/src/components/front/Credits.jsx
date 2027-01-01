// The end of the first screen: who made what, in parts with a line between them, and the two small links. On a wide
// screen the links are the last part of the row, so the scene keeps its height. Else they have their own row.
import { creditPart, quietLink, quietLinks } from "../../styles/classes.js";
import PrivacyLink from "../PrivacyLink.jsx";
import ReportLink from "../ReportLink.jsx";

const CODE_URL = "https://github.com/alp-isik/pull-the-lever";
const INSPIRATION_URL = "https://neal.fun/absurd-trolley-problems/";
// The full credit of the music, with its license, is in the README.
const MUSIC_URL = `${CODE_URL}#credits`;

function Credit({ label, href, children }) {
  return (
    <p className={creditPart}>
      <span className="text-xs">{label}</span>{" "}
      {href ? (
        <a href={href} className={quietLink}>
          {children}
        </a>
      ) : (
        <span className="py-1">{children}</span>
      )}
    </p>
  );
}

export default function Credits() {
  return (
    <footer className="-mb-4 flex flex-col items-center justify-center gap-4 text-center text-sm text-muted md:flex-row md:items-stretch md:gap-0 short-wide:col-span-2">
      <div className="grid grid-cols-[auto_auto] gap-y-3 max-[19rem]:grid-cols-1 sm:flex">
        <Credit label="Made by">Alp Işık</Credit>
        <Credit label="Code on" href={CODE_URL}>
          GitHub
        </Credit>
        <Credit label="Inspired by" href={INSPIRATION_URL}>
          Absurd Trolley Problems
        </Credit>
        <Credit label="Music by" href={MUSIC_URL}>
          Kevin MacLeod
        </Credit>
      </div>
      <div
        className={`${quietLinks} md:flex-col md:items-center md:border-l-2 md:border-line md:pl-5`}
      >
        <PrivacyLink />
        <ReportLink from="home" />
      </div>
    </footer>
  );
}

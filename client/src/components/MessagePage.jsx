import { bigButtons, pageTitle } from "../styles/classes.js";

// A page that only says something, such as "This track goes nowhere.": the title, a text, and the ways on.
// children: the big buttons, the main one first.
export default function MessagePage({ title, text, children }) {
  return (
    <section className="flex flex-col items-start gap-4 pt-6">
      <h1 tabIndex={-1} className={`${pageTitle} text-balance`}>
        {title}
      </h1>
      <p className="max-w-2xl text-pretty text-muted">{text}</p>
      <div className={bigButtons}>{children}</div>
    </section>
  );
}

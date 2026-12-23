import { pageTitle } from "../../styles/classes.js";

// A page to read or to write on, such as "What the game saves": one column with a title and a line under it.
export default function TextPage({ title, intro, children }) {
  return (
    <section className="mx-auto flex w-full max-w-xl flex-col gap-6 pt-6">
      <header className="flex flex-col gap-2">
        <h1 tabIndex={-1} className={pageTitle}>
          {title}
        </h1>
        <p className="text-muted">{intro}</p>
      </header>
      {children}
    </section>
  );
}

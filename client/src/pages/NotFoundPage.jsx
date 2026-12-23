import { Link } from "react-router";
import { pagePaths } from "../../../shared/pagePaths.js";
import { pageTexts } from "../../../shared/pageTexts.js";
import usePageTitle from "../browser/usePageTitle.js";
import { pageTitle, primaryButton } from "../styles/classes.js";

// Any address the app does not know. The server sends this page with status 404.
export default function NotFoundPage() {
  usePageTitle(pageTexts.notFound.title);

  return (
    <section className="flex flex-col items-start gap-4 pt-6">
      <h1 tabIndex={-1} className={pageTitle}>
        This track goes nowhere.
      </h1>
      <p className="text-muted">There is no page at this address.</p>
      <Link to={pagePaths.home} className={primaryButton}>
        Back to the start
      </Link>
    </section>
  );
}

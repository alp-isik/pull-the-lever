import { Link } from "react-router";
import { primaryButton } from "../components/styles.js";
import { pagePaths } from "../../../shared/pagePaths.js";
import usePageTitle from "../browser/usePageTitle.js";

// Any address the app does not know. The server sends this page with status 404.
export default function NotFoundPage() {
  usePageTitle("Not found");

  return (
    <section className="flex flex-col items-start gap-4 pt-6">
      <h1 tabIndex={-1} className="outline-none text-4xl font-extrabold tracking-tight">
        This track goes nowhere.
      </h1>
      <p className="text-muted">There is no page at this address.</p>
      <Link to={pagePaths.home} className={primaryButton}>
        Back to the start
      </Link>
    </section>
  );
}

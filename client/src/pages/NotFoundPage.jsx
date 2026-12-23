import { Link } from "react-router";
import { pagePaths } from "../../../shared/pagePaths.js";
import { pageTexts } from "../../../shared/pageTexts.js";
import usePageTitle from "../browser/usePageTitle.js";
import MessagePage from "../components/MessagePage.jsx";
import { largePrimaryButton } from "../styles/classes.js";

// Any address the app does not know. The server sends this page with status 404.
export default function NotFoundPage() {
  usePageTitle(pageTexts.notFound.title);

  return (
    <MessagePage title="This track goes nowhere." text="There is no page at this address.">
      <Link to={pagePaths.home} className={largePrimaryButton}>
        Back to the start
      </Link>
    </MessagePage>
  );
}

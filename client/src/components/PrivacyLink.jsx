import { Link } from "react-router";
import { pagePaths } from "../../../shared/pagePaths.js";
import { quietLink } from "../styles/classes.js";

// The small link to the page that says what the game saves.
export default function PrivacyLink() {
  return (
    <Link to={pagePaths.privacy} className={quietLink}>
      What the game saves
    </Link>
  );
}

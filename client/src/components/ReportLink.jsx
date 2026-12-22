import { Link } from "react-router";
import { pagePaths } from "../../../shared/pagePaths.js";
import { quietLink } from "../styles/classes.js";

// The small link to the report page. from: the page it is on, "home" or "results". The report tells
// the admin where the player came from.
export default function ReportLink({ from }) {
  return (
    <Link to={pagePaths.report} state={{ from }} className={quietLink}>
      Something broken?
    </Link>
  );
}

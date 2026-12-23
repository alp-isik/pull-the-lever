// Shows a message in the place of a page that broke while React drew it. Without it, React takes
// everything away and the screen stays white. React has no hook for this, so it is a class.
import { Component } from "react";
import { pagePaths } from "../../../../shared/pagePaths.js";
import { focusHeading } from "../../browser/pageStart.js";
import { largePrimaryButton, largeSecondaryButton } from "../../styles/classes.js";
import MessagePage from "../MessagePage.jsx";

export default class PageErrorBoundary extends Component {
  state = { isBroken: false };

  static getDerivedStateFromError() {
    return { isBroken: true };
  }

  componentDidCatch() {
    focusHeading();
  }

  render() {
    if (!this.state.isBroken) {
      return this.props.children;
    }
    return (
      <MessagePage
        title="The trolley is off the rails."
        text="Something on this page broke. Load it again: the game remembers your answers."
      >
        <button
          type="button"
          className={largePrimaryButton}
          onClick={() => window.location.reload()}
        >
          Load it again
        </button>
        {/* A plain link, not a Link: it starts the whole app again. */}
        <a href={pagePaths.home} className={largeSecondaryButton}>
          Back to the start
        </a>
      </MessagePage>
    );
  }
}

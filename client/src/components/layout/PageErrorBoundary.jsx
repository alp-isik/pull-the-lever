// Shows a message in the place of a page that broke while React drew it. Without it, React takes
// everything away and the screen stays white. React has no hook for this, so it is a class.
import { Component } from "react";
import { pagePaths } from "../../../../shared/pagePaths.js";
import { focusHeading } from "../../browser/pageStart.js";
import { primaryButton, secondaryButton } from "../../styles/classes.js";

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
      <section className="flex flex-col items-start gap-4 pt-6">
        <h1 tabIndex={-1} className="text-4xl font-extrabold tracking-tight outline-none">
          The trolley is off the rails.
        </h1>
        <p className="text-muted">
          Something on this page broke. Load it again: the game remembers your answers.
        </p>
        <div className="flex flex-wrap gap-3">
          <button type="button" className={primaryButton} onClick={() => window.location.reload()}>
            Load it again
          </button>
          {/* A plain link, not a Link: it starts the whole app again. */}
          <a href={pagePaths.home} className={secondaryButton}>
            Back to the start
          </a>
        </div>
      </section>
    );
  }
}

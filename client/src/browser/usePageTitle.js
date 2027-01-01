import { useEffect } from "react";
import { getFullTitle } from "../../../shared/pageTexts.js";

// Sets the browser tab title, for example "Play | Pull the Lever". pageName: from shared/pageTexts.js.
// Without a page name, the title is only the app name.
export default function usePageTitle(pageName) {
  useEffect(() => {
    document.title = getFullTitle(pageName);
  }, [pageName]);
}

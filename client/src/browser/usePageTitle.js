import { useEffect } from "react";

const APP_NAME = "Pull the Lever";

// Sets the browser tab title, for example "Play | Pull the Lever".
// Without a page name, the title is only the app name.
export default function usePageTitle(pageName) {
  useEffect(() => {
    document.title = pageName ? `${pageName} | ${APP_NAME}` : APP_NAME;
  }, [pageName]);
}

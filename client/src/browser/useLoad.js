import { useEffect, useEffectEvent, useState } from "react";
import { passFocusToHeading } from "./pageStart.js";

// Loads the data of a page when it opens, and then gives the focus to its heading.
// fetchData() asks the server for it. keepData(data) puts it in the state of the page.
// Returns errorMessage, or null, and load() for the "Try again" button (LoadError.jsx).
export default function useLoad(fetchData, keepData) {
  const [isLoaded, setIsLoaded] = useState(false);
  const [errorMessage, setErrorMessage] = useState(null);

  function load() {
    return fetchData()
      .then((data) => {
        setErrorMessage(null);
        keepData(data);
        setIsLoaded(true);
      })
      .catch((error) => setErrorMessage(error.message));
  }

  // load is a new function on every render. useEffectEvent lets the effect call it once, when the page opens,
  // without listing it as a dependency.
  const loadOnOpen = useEffectEvent(load);
  useEffect(() => {
    loadOnOpen();
  }, []);

  useEffect(() => {
    if (isLoaded) {
      passFocusToHeading();
    }
  }, [isLoaded]);

  return { errorMessage, load };
}

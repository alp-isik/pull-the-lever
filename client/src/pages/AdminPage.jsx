import { useEffect, useEffectEvent, useState } from "react";
import {
  deleteDilemma,
  deleteSuggestion,
  getAdminSession,
  getDilemmas,
  getSuggestions,
  logoutAdmin,
} from "../api.js";
import AdminTabs, { focusTab, TabPanel } from "../components/admin/AdminTabs.jsx";
import DilemmaForm from "../components/admin/DilemmaForm.jsx";
import DilemmaList from "../components/admin/DilemmaList.jsx";
import LoginForm from "../components/admin/LoginForm.jsx";
import { isSessionEnded } from "../components/admin/session.js";
import SuggestionList from "../components/admin/SuggestionList.jsx";
import usePageTitle from "../usePageTitle.js";
import LoadError from "../components/LoadError.jsx";
import Notice from "../components/Notice.jsx";
import { secondaryButton } from "../components/styles.js";

export default function AdminPage() {
  // null while we check the session, then true or false.
  const [isAdmin, setIsAdmin] = useState(null);
  // null until both lists have loaded.
  const [dilemmas, setDilemmas] = useState(null);
  const [suggestions, setSuggestions] = useState(null);
  const [activeTab, setActiveTab] = useState("dilemmas");
  // The ID of the dilemma the admin just added, for the success message.
  const [addedDilemmaId, setAddedDilemmaId] = useState(null);
  const [errorMessage, setErrorMessage] = useState(null);

  usePageTitle("Admin");

  function showLoginForm() {
    setIsAdmin(false);
    setDilemmas(null);
    setSuggestions(null);
    setActiveTab("dilemmas");
    setAddedDilemmaId(null);
  }

  // Show the error. If the session ended, show the login form again.
  function showError(error) {
    if (isSessionEnded(error)) {
      setErrorMessage("Your session ended. Log in again.");
      showLoginForm();
      return;
    }
    setErrorMessage(error.message);
  }

  async function loadAdminData() {
    try {
      const [suggestionList, dilemmaList] = await Promise.all([getSuggestions(), getDilemmas()]);
      setSuggestions(suggestionList);
      setDilemmas(dilemmaList);
    } catch (error) {
      showError(error);
    }
  }

  function checkSession() {
    getAdminSession()
      .then((session) => {
        setErrorMessage(null);
        setIsAdmin(session.isAdmin);
        if (session.isAdmin) {
          loadAdminData();
        }
      })
      .catch((error) => setErrorMessage(error.message));
  }

  // checkSession is a new function on every render. useEffectEvent lets the effect call it once,
  // at page load, without listing it as a dependency. The "Try again" button calls it too.
  const checkSessionOnLoad = useEffectEvent(checkSession);
  useEffect(() => {
    checkSessionOnLoad();
  }, []);

  function handleLogin() {
    setErrorMessage(null);
    setIsAdmin(true);
    loadAdminData();
  }

  async function handleLogout() {
    setErrorMessage(null);
    try {
      await logoutAdmin();
      showLoginForm();
    } catch (error) {
      setErrorMessage(error.message);
    }
  }

  function handleSelectTab(tabKey) {
    setActiveTab(tabKey);
    setAddedDilemmaId(null);
  }

  function handleAdded(dilemma) {
    // Add to the newest list, not the list from the time of the click.
    // Then a dilemma deleted while the add was on its way does not come back.
    setDilemmas((currentDilemmas) => {
      // The admin logged out while the add was on its way, so there is no list to add to.
      if (currentDilemmas === null) {
        return null;
      }
      return [...currentDilemmas, dilemma];
    });
    setAddedDilemmaId(dilemma.id);
    setActiveTab("dilemmas");
    focusTab("dilemmas");
  }

  function handleEdited(editedDilemma) {
    // Change the newest list, not the list from the time of the click, like handleAdded.
    setDilemmas((currentDilemmas) => {
      // The admin logged out while the save was on its way, so there is no list to change.
      if (currentDilemmas === null) {
        return null;
      }
      return currentDilemmas.map((dilemma) =>
        dilemma.id === editedDilemma.id ? editedDilemma : dilemma,
      );
    });
  }

  async function handleDeleteDilemma(dilemmaId) {
    setErrorMessage(null);
    try {
      await deleteDilemma(dilemmaId);
      // Filter the newest list, not the list from the time of the click.
      // Then two quick deletes do not bring a removed item back.
      setDilemmas((currentDilemmas) => {
        // The admin logged out while the delete was on its way, so there is no list to change.
        if (currentDilemmas === null) {
          return null;
        }
        return currentDilemmas.filter((dilemma) => dilemma.id !== dilemmaId);
      });
      setAddedDilemmaId(null);
      return true;
    } catch (error) {
      showError(error);
      return false;
    }
  }

  async function handleDeleteSuggestion(suggestionId) {
    setErrorMessage(null);
    try {
      await deleteSuggestion(suggestionId);
      setSuggestions((currentSuggestions) => {
        // The admin logged out while the delete was on its way, like in handleDeleteDilemma.
        if (currentSuggestions === null) {
          return null;
        }
        return currentSuggestions.filter((suggestion) => suggestion.id !== suggestionId);
      });
      return true;
    } catch (error) {
      showError(error);
      return false;
    }
  }

  if (isAdmin === false) {
    return (
      <section className="flex flex-1 items-center justify-center py-6">
        <LoginForm notice={errorMessage} onLogin={handleLogin} />
      </section>
    );
  }

  const isLoaded = dilemmas !== null;
  // The number from the list on screen now. 0 if there is no added dilemma to tell about.
  const addedNumber = isLoaded
    ? dilemmas.findIndex((dilemma) => dilemma.id === addedDilemmaId) + 1
    : 0;
  // The session check or the first load failed, for example because the server is down.
  const canTryAgain = errorMessage !== null && !isLoaded;

  if (isAdmin === null) {
    return (
      <section className="flex flex-1 flex-col items-center justify-center gap-4 py-6">
        {canTryAgain ? (
          <LoadError message={errorMessage} onTryAgain={checkSession} />
        ) : (
          <p className="text-muted">Checking the admin session…</p>
        )}
      </section>
    );
  }

  return (
    <section className="flex flex-col gap-6 pt-6">
      <header className="flex items-center justify-between gap-4">
        <h1 className="text-4xl font-extrabold tracking-tight">Admin</h1>
        <button type="button" className={secondaryButton} onClick={handleLogout}>
          Log out
        </button>
      </header>

      {canTryAgain && <LoadError message={errorMessage} onTryAgain={checkSession} />}
      {errorMessage && !canTryAgain && <Notice tone="error">{errorMessage}</Notice>}

      {!isLoaded && !errorMessage && <p className="text-muted">Loading…</p>}

      {isLoaded && (
        <div className="flex flex-col gap-6">
          <AdminTabs
            tabs={[
              { key: "dilemmas", label: `Dilemmas (${dilemmas.length})` },
              { key: "suggestions", label: `Suggestions (${suggestions.length})` },
              { key: "add", label: "Add a dilemma", shortLabel: "Add" },
            ]}
            activeTab={activeTab}
            onSelect={handleSelectTab}
          />

          <TabPanel tabKey="dilemmas" activeTab={activeTab}>
            {addedNumber > 0 && (
              <Notice tone="success">
                Added. It is dilemma {addedNumber}, the last one in the list.
              </Notice>
            )}
            <p className="text-sm text-muted">In play order. Players get them from the top.</p>
            <DilemmaList
              dilemmas={dilemmas}
              onEdited={handleEdited}
              onDelete={handleDeleteDilemma}
              onSessionEnded={showError}
            />
          </TabPanel>

          <TabPanel tabKey="suggestions" activeTab={activeTab}>
            <p className="text-sm text-muted">
              Ideas from players, oldest first. Delete one when you are done with it.
            </p>
            <SuggestionList suggestions={suggestions} onDelete={handleDeleteSuggestion} />
          </TabPanel>

          <TabPanel tabKey="add" activeTab={activeTab}>
            <p className="text-sm text-muted">A new dilemma goes to the end of the play order.</p>
            <DilemmaForm onSaved={handleAdded} onSessionEnded={showError} />
          </TabPanel>
        </div>
      )}
    </section>
  );
}

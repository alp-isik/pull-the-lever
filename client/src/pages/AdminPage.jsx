// The admin page: the login, and after it the tabs with the lists and the form for a new dilemma. useAdminLists.js loads
// and changes the lists.
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { pageTexts } from "../../../shared/pageTexts.js";
import { getAdminSession, logoutAdmin } from "../api.js";
import { passFocusToHeading } from "../browser/pageStart.js";
import usePageTitle from "../browser/usePageTitle.js";
import ActionButton from "../components/ActionButton.jsx";
import AdminTabs, { focusTab, TabPanel } from "../components/admin/AdminTabs.jsx";
import DilemmaForm from "../components/admin/DilemmaForm.jsx";
import DilemmaList from "../components/admin/DilemmaList.jsx";
import LoginForm from "../components/admin/LoginForm.jsx";
import MessageList from "../components/admin/MessageList.jsx";
import { isSessionEnded } from "../components/admin/session.js";
import useAdminLists from "../components/admin/useAdminLists.js";
import LoadError from "../components/LoadError.jsx";
import Notice from "../components/Notice.jsx";
import { pageTitle, secondaryButton } from "../styles/classes.js";

export default function AdminPage() {
  // null while we check the session, then true or false.
  const [isAdmin, setIsAdmin] = useState(null);
  const [activeTab, setActiveTab] = useState("dilemmas");
  // The ID of the dilemma the admin just added, for the success message.
  const [addedDilemmaId, setAddedDilemmaId] = useState(null);
  const [errorMessage, setErrorMessage] = useState(null);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  // The headings of the login form and of the admin page. One takes the focus when its part takes
  // the place of the other, because the button with the focus is then gone.
  // They are empty when the admin left the page during the call to the server.
  const loginHeadingRef = useRef(null);
  const adminHeadingRef = useRef(null);
  const {
    dilemmas,
    suggestions,
    reports,
    loadLists,
    refreshLists,
    clearLists,
    appendDilemma,
    replaceDilemma,
    removeDilemma,
    removeMessage,
  } = useAdminLists(showError);

  usePageTitle(pageTexts.admin.title);

  function showLoginForm() {
    flushSync(() => setIsAdmin(false));
    loginHeadingRef.current?.focus();
  }

  // Show the error. If the session ended, show the login form. The lists and the forms stay on the
  // page, out of sight, so what the admin was writing is still there after the login.
  function showError(error) {
    if (isSessionEnded(error)) {
      setErrorMessage("Your session ended. Log in again.");
      showLoginForm();
      return;
    }
    setErrorMessage(error.message);
  }

  // Returns true if it worked. It takes no error away: a delete can fail while the lists load again after a login.
  async function loadAdminData() {
    try {
      await loadLists();
      return true;
    } catch (error) {
      showError(error);
      return false;
    }
  }

  // The error on the page is the one of the load before.
  async function handleTryAgain() {
    const isLoadedNow = await loadAdminData();
    if (isLoadedNow) {
      setErrorMessage(null);
    }
  }

  function checkSession() {
    return getAdminSession()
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

  const isSessionChecked = isAdmin !== null;
  useEffect(() => {
    if (isSessionChecked) {
      passFocusToHeading();
    }
  }, [isSessionChecked]);

  function handleLogin() {
    flushSync(() => {
      setErrorMessage(null);
      setIsAdmin(true);
    });
    adminHeadingRef.current?.focus();
    loadAdminData();
  }

  async function handleLogout() {
    setErrorMessage(null);
    setIsLoggingOut(true);
    try {
      await logoutAdmin();
      clearLists();
      setActiveTab("dilemmas");
      setAddedDilemmaId(null);
      showLoginForm();
    } catch (error) {
      setErrorMessage(error.message);
    } finally {
      setIsLoggingOut(false);
    }
  }

  function handleSelectTab(tabKey) {
    setActiveTab(tabKey);
    setErrorMessage(null);
    setAddedDilemmaId(null);
  }

  function handleAdded(dilemma) {
    appendDilemma(dilemma);
    setAddedDilemmaId(dilemma.id);
    setActiveTab("dilemmas");
    focusTab("dilemmas");
  }

  function handleEdited(editedDilemma) {
    setErrorMessage(null);
    replaceDilemma(editedDilemma);
  }

  async function handleDeleteDilemma(dilemmaId) {
    setErrorMessage(null);
    const isDeleted = await removeDilemma(dilemmaId);
    if (isDeleted) {
      setAddedDilemmaId(null);
    }
    return isDeleted;
  }

  function handleDeleteMessage(kind, messageId) {
    setErrorMessage(null);
    return removeMessage(kind, messageId);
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
      <section className="pt-6">
        {canTryAgain ? (
          <LoadError message={errorMessage} onTryAgain={checkSession} />
        ) : (
          <p className="text-muted">Checking the admin session…</p>
        )}
      </section>
    );
  }

  return (
    <>
      {!isAdmin && (
        <section className="flex flex-1 items-center justify-center py-6">
          <LoginForm notice={errorMessage} headingRef={loginHeadingRef} onLogin={handleLogin} />
        </section>
      )}
      <section hidden={!isAdmin} className="flex flex-col gap-5 pt-6">
        <header className="flex flex-wrap items-center justify-between gap-4">
          <h1 ref={adminHeadingRef} tabIndex={-1} className={pageTitle}>
            Admin
          </h1>
          <ActionButton
            type="button"
            className={secondaryButton}
            isBusy={isLoggingOut}
            label="Log out"
            busyLabel="Logging out…"
            onClick={handleLogout}
          />
        </header>

        {isAdmin && canTryAgain && <LoadError message={errorMessage} onTryAgain={handleTryAgain} />}
        {/* It stays in view: a delete can fail far down the list. */}
        {isAdmin && errorMessage && !canTryAgain && (
          <div className="sticky top-2 z-10">
            <Notice tone="error">{errorMessage}</Notice>
          </div>
        )}

        {!isLoaded && !errorMessage && <p className="text-muted">Loading…</p>}

        {isLoaded && (
          <div className="flex flex-col gap-3.5">
            <AdminTabs
              tabs={[
                { key: "dilemmas", label: `Dilemmas (${dilemmas.length})` },
                { key: "suggestions", label: `Suggestions (${suggestions.length})` },
                { key: "reports", label: `Reports (${reports.length})` },
                { key: "add", label: "Add a dilemma" },
              ]}
              activeTab={activeTab}
              onSelect={handleSelectTab}
            />

            <TabPanel tabKey="dilemmas" activeTab={activeTab}>
              {addedNumber > 0 && (
                <Notice>Added. It's dilemma {addedNumber}, the last one in the list.</Notice>
              )}
              <DilemmaList
                dilemmas={dilemmas}
                onEdited={handleEdited}
                onDelete={handleDeleteDilemma}
                onSessionEnded={showError}
              />
            </TabPanel>

            <TabPanel tabKey="suggestions" activeTab={activeTab}>
              <MessageList
                kind="suggestion"
                messages={suggestions}
                dilemmas={dilemmas}
                onDelete={(id) => handleDeleteMessage("suggestion", id)}
              />
            </TabPanel>

            <TabPanel tabKey="reports" activeTab={activeTab}>
              <MessageList
                kind="report"
                messages={reports}
                dilemmas={dilemmas}
                onDelete={(id) => handleDeleteMessage("report", id)}
              />
            </TabPanel>

            <TabPanel tabKey="add" activeTab={activeTab}>
              <p className="text-sm text-muted">A new dilemma goes to the end of the play order.</p>
              <DilemmaForm
                onSaved={handleAdded}
                onAddFailed={refreshLists}
                onSessionEnded={showError}
              />
            </TabPanel>
          </div>
        )}
      </section>
    </>
  );
}

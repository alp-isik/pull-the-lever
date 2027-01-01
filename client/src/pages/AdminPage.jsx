import { useEffect, useEffectEvent, useRef, useState } from "react";
import { flushSync } from "react-dom";
import {
  deleteDilemma,
  deleteReport,
  deleteSuggestion,
  getAdminSession,
  getDilemmas,
  getReports,
  getSuggestions,
  logoutAdmin,
} from "../api.js";
import ActionButton from "../components/ActionButton.jsx";
import AdminTabs, { focusTab, TabPanel } from "../components/admin/AdminTabs.jsx";
import DilemmaForm from "../components/admin/DilemmaForm.jsx";
import DilemmaList from "../components/admin/DilemmaList.jsx";
import LoginForm from "../components/admin/LoginForm.jsx";
import MessageList from "../components/admin/MessageList.jsx";
import { isSessionEnded } from "../components/admin/session.js";
import { passFocusToHeading } from "../browser/pageStart.js";
import { describeReportFacts } from "../components/report/reportFacts.js";
import usePageTitle from "../browser/usePageTitle.js";
import LoadError from "../components/LoadError.jsx";
import Notice from "../components/Notice.jsx";
import { secondaryButton } from "../components/styles.js";

// A report in the shape MessageList shows. The dilemma's number is its place in the list now.
function toReportMessage(report, dilemmas) {
  const index = dilemmas.findIndex((dilemma) => dilemma.id === report.dilemmaId);
  const deletedNote = report.dilemmaId === null ? null : "deleted";
  const dilemmaNumber = index === -1 ? deletedNote : index + 1;
  return { ...report, facts: describeReportFacts({ ...report, dilemmaNumber }) };
}

export default function AdminPage() {
  // null while we check the session, then true or false.
  const [isAdmin, setIsAdmin] = useState(null);
  // null until all three lists have loaded.
  const [dilemmas, setDilemmas] = useState(null);
  const [suggestions, setSuggestions] = useState(null);
  const [reports, setReports] = useState(null);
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

  usePageTitle("Admin");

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

  async function loadLists() {
    const [suggestionList, reportList, dilemmaList] = await Promise.all([
      getSuggestions(),
      getReports(),
      getDilemmas(),
    ]);
    setSuggestions(suggestionList);
    setReports(reportList);
    setDilemmas(dilemmaList);
  }

  async function loadAdminData() {
    try {
      await loadLists();
      setErrorMessage(null);
    } catch (error) {
      showError(error);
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
      setDilemmas(null);
      setSuggestions(null);
      setReports(null);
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
    setErrorMessage(null);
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

  // Delete one item on the server with sendDelete, then take it out of its list with setItems.
  // Return true if the item is gone.
  async function deleteItem(itemId, sendDelete, setItems) {
    setErrorMessage(null);
    try {
      await sendDelete(itemId);
      // Filter the newest list, not the list from the time of the click.
      // Then two quick deletes do not bring a removed item back.
      setItems((currentItems) => {
        // The admin logged out while the delete was on its way, so there is no list to change.
        if (currentItems === null) {
          return null;
        }
        return currentItems.filter((item) => item.id !== itemId);
      });
      return true;
    } catch (error) {
      showError(error);
      if (isSessionEnded(error)) {
        return false;
      }
      // The list on screen may be old, for example after a delete in another tab. The message above
      // stays, also when this fails too.
      loadLists().catch(() => {});
      return error.status === 404;
    }
  }

  async function handleDeleteDilemma(dilemmaId) {
    const isDeleted = await deleteItem(dilemmaId, deleteDilemma, setDilemmas);
    if (isDeleted) {
      setAddedDilemmaId(null);
    }
    return isDeleted;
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
          <h1
            ref={adminHeadingRef}
            tabIndex={-1}
            className="text-4xl font-extrabold tracking-tight outline-none"
          >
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

        {isAdmin && canTryAgain && <LoadError message={errorMessage} onTryAgain={loadAdminData} />}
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
                <Notice>Added. It is dilemma {addedNumber}, the last one in the list.</Notice>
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
              <MessageList
                messages={suggestions}
                itemKind="suggestion"
                emptyNote='No suggestions yet. Players send them from the "Suggest a dilemma" page.'
                onDelete={(id) => deleteItem(id, deleteSuggestion, setSuggestions)}
              />
            </TabPanel>

            <TabPanel tabKey="reports" activeTab={activeTab}>
              <p className="text-sm text-muted">
                Problems from players, oldest first. Delete one when you are done with it.
              </p>
              <MessageList
                messages={reports.map((report) => toReportMessage(report, dilemmas))}
                itemKind="report"
                emptyNote='No reports yet. Players send them from the "Something broken?" link.'
                onDelete={(id) => deleteItem(id, deleteReport, setReports)}
              />
            </TabPanel>

            <TabPanel tabKey="add" activeTab={activeTab}>
              <p className="text-sm text-muted">A new dilemma goes to the end of the play order.</p>
              <DilemmaForm onSaved={handleAdded} onSessionEnded={showError} />
            </TabPanel>
          </div>
        )}
      </section>
    </>
  );
}

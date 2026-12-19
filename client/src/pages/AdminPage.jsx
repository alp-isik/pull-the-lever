import { useEffect, useEffectEvent, useState } from "react";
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
import AdminTabs, { focusTab, TabPanel } from "../components/admin/AdminTabs.jsx";
import DilemmaForm from "../components/admin/DilemmaForm.jsx";
import DilemmaList from "../components/admin/DilemmaList.jsx";
import LoginForm from "../components/admin/LoginForm.jsx";
import MessageList from "../components/admin/MessageList.jsx";
import { isSessionEnded } from "../components/admin/session.js";
import { describeReportFacts } from "../reportFacts.js";
import usePageTitle from "../usePageTitle.js";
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

  usePageTitle("Admin");

  function showLoginForm() {
    setIsAdmin(false);
    setDilemmas(null);
    setSuggestions(null);
    setReports(null);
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
      const [suggestionList, reportList, dilemmaList] = await Promise.all([
        getSuggestions(),
        getReports(),
        getDilemmas(),
      ]);
      setSuggestions(suggestionList);
      setReports(reportList);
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

  // Delete one item on the server with sendDelete, then take it out of its list with setItems.
  // Return true if it worked.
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
      return false;
    }
  }

  async function handleDeleteDilemma(dilemmaId) {
    const isDeleted = await deleteItem(dilemmaId, deleteDilemma, setDilemmas);
    if (isDeleted) {
      setAddedDilemmaId(null);
    }
    return isDeleted;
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
    <section className="flex flex-col gap-5 pt-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-4xl font-extrabold tracking-tight">Admin</h1>
        <button type="button" className={secondaryButton} onClick={handleLogout}>
          Log out
        </button>
      </header>

      {canTryAgain && <LoadError message={errorMessage} onTryAgain={checkSession} />}
      {errorMessage && !canTryAgain && <Notice tone="error">{errorMessage}</Notice>}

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
  );
}

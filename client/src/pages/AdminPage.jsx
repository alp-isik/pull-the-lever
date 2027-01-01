import { useEffect, useEffectEvent, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { pageTexts } from "../../../shared/pageTexts.js";
import {
  deleteDilemma,
  deleteMessage,
  getAdminSession,
  getDilemmas,
  getMessages,
  logoutAdmin,
} from "../api.js";
import { passFocusToHeading } from "../browser/pageStart.js";
import usePageTitle from "../browser/usePageTitle.js";
import ActionButton from "../components/ActionButton.jsx";
import AdminTabs, { focusTab, TabPanel } from "../components/admin/AdminTabs.jsx";
import DilemmaForm from "../components/admin/DilemmaForm.jsx";
import DilemmaList from "../components/admin/DilemmaList.jsx";
import LoginForm from "../components/admin/LoginForm.jsx";
import MessageList from "../components/admin/MessageList.jsx";
import { isSessionEnded } from "../components/admin/session.js";
import LoadError from "../components/LoadError.jsx";
import Notice from "../components/Notice.jsx";
import { pageTitle, secondaryButton } from "../styles/classes.js";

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
  // How often the lists were asked for, and how often the admin changed one: see loadLists.
  const loadCount = useRef(0);
  const changeCount = useRef(0);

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

  // Changes one of the lists: the newest one, not the list from the time of the click. So a delete and an add that
  // run at the same time do not undo each other. Without a list, the admin logged out in the meantime.
  function changeList(setItems, change) {
    changeCount.current += 1;
    setItems((items) => (items === null ? null : change(items)));
  }

  async function loadLists() {
    loadCount.current += 1;
    const load = loadCount.current;
    const changes = changeCount.current;
    // The admin logged out, or a newer load runs.
    const isOld = () => load !== loadCount.current;
    let lists;
    try {
      lists = await Promise.all([getMessages("suggestion"), getMessages("report"), getDilemmas()]);
    } catch (error) {
      if (isOld()) {
        return;
      }
      throw error;
    }
    if (isOld()) {
      return;
    }
    // These lists can be from before a change, such as a delete.
    if (changes !== changeCount.current) {
      await loadLists();
      return;
    }
    const [suggestionList, reportList, dilemmaList] = lists;
    setSuggestions(suggestionList);
    setReports(reportList);
    setDilemmas(dilemmaList);
  }

  // For lists that may be old, after an error. The message of that error stays, also when this fails too.
  function refreshLists() {
    loadLists().catch(() => {});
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
      // A load that still runs puts nothing on the page.
      loadCount.current += 1;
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
    changeList(setDilemmas, (list) => [...list, dilemma]);
    setAddedDilemmaId(dilemma.id);
    setActiveTab("dilemmas");
    focusTab("dilemmas");
  }

  function handleEdited(editedDilemma) {
    setErrorMessage(null);
    changeList(setDilemmas, (list) =>
      list.map((dilemma) => (dilemma.id === editedDilemma.id ? editedDilemma : dilemma)),
    );
  }

  // Delete one item on the server with sendDelete, then take it out of its list with setItems.
  // Return true if the item is gone.
  async function deleteItem(itemId, sendDelete, setItems) {
    const removeFromList = () =>
      changeList(setItems, (list) => list.filter((item) => item.id !== itemId));
    setErrorMessage(null);
    try {
      await sendDelete(itemId);
      removeFromList();
      return true;
    } catch (error) {
      showError(error);
      if (isSessionEnded(error)) {
        return false;
      }
      // 404: it is gone already, for example after a delete in another tab. It leaves the list here,
      // because the reload below can fail.
      const isGone = error.status === 404;
      if (isGone) {
        removeFromList();
      }
      refreshLists();
      return isGone;
    }
  }

  async function handleDeleteDilemma(dilemmaId) {
    const isDeleted = await deleteItem(dilemmaId, deleteDilemma, setDilemmas);
    if (isDeleted) {
      setAddedDilemmaId(null);
    }
    return isDeleted;
  }

  function handleDeleteMessage(kind, messageId, setMessages) {
    return deleteItem(messageId, (id) => deleteMessage(kind, id), setMessages);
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
                onDelete={(id) => handleDeleteMessage("suggestion", id, setSuggestions)}
              />
            </TabPanel>

            <TabPanel tabKey="reports" activeTab={activeTab}>
              <MessageList
                kind="report"
                messages={reports}
                dilemmas={dilemmas}
                onDelete={(id) => handleDeleteMessage("report", id, setReports)}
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

// The three lists of the admin page: the dilemmas, and the suggestions and reports of the players. Loads them, puts in
// what the admin adds or edits, and deletes on the server. An answer that comes late never brings an old list back.
// The login and the messages are the work of AdminPage.jsx.
import { useRef, useState } from "react";
import { deleteDilemma, deleteMessage, getDilemmas, getMessages } from "../../api.js";
import { isSessionEnded } from "./session.js";

// showError(error): shows why a delete failed, or the login form when the session ended. Returns:
// - dilemmas, suggestions, reports: null until all three have loaded.
// - loadLists: gets them from the server, and throws when that fails.
// - refreshLists: the same after an error, when the lists may be old. Its own failure stays silent.
// - clearLists: for the logout.
// - appendDilemma(dilemma), replaceDilemma(dilemma): put in what the server saved.
// - removeDilemma(id), removeMessage(kind, id): delete one on the server too. They return true if it is gone.
export default function useAdminLists(showError) {
  const [dilemmas, setDilemmas] = useState(null);
  const [suggestions, setSuggestions] = useState(null);
  const [reports, setReports] = useState(null);
  // How often the lists were asked for, and how often the admin changed one: see loadLists.
  const loadCount = useRef(0);
  const changeCount = useRef(0);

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

  // The message of the error before it stays, also when this fails too.
  function refreshLists() {
    loadLists().catch(() => {});
  }

  function clearLists() {
    // A load that still runs puts nothing on the page.
    loadCount.current += 1;
    setDilemmas(null);
    setSuggestions(null);
    setReports(null);
  }

  // Changes one of the lists: the newest one, not the list from the time of the click. So a delete and an add that
  // run at the same time do not undo each other. Without a list, the admin logged out in the meantime.
  function changeList(setItems, change) {
    changeCount.current += 1;
    setItems((items) => (items === null ? null : change(items)));
  }

  function appendDilemma(dilemma) {
    changeList(setDilemmas, (list) => [...list, dilemma]);
  }

  function replaceDilemma(editedDilemma) {
    changeList(setDilemmas, (list) =>
      list.map((dilemma) => (dilemma.id === editedDilemma.id ? editedDilemma : dilemma)),
    );
  }

  // Delete one item on the server with sendDelete, then take it out of its list with setItems.
  // Return true if the item is gone.
  async function deleteItem(itemId, sendDelete, setItems) {
    const removeFromList = () =>
      changeList(setItems, (list) => list.filter((item) => item.id !== itemId));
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

  function removeDilemma(dilemmaId) {
    return deleteItem(dilemmaId, deleteDilemma, setDilemmas);
  }

  // kind: "suggestion" or "report".
  function removeMessage(kind, messageId) {
    const setMessages = kind === "suggestion" ? setSuggestions : setReports;
    return deleteItem(messageId, (id) => deleteMessage(kind, id), setMessages);
  }

  return {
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
  };
}

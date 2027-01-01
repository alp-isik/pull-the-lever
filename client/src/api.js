// Every call to the Express API goes through this file.

// After this long without the whole answer, a page stops waiting.
const ANSWER_LIMIT_MS = 15000;
export const SERVER_DOWN_MESSAGE =
  "Couldn't reach the server. Check your connection and try again.";

async function request(path, options = {}) {
  let response;
  let data = null;
  try {
    response = await fetch(`/api${path}`, {
      ...options,
      headers: { "Content-Type": "application/json" },
      signal: AbortSignal.timeout(ANSWER_LIMIT_MS),
    });
    // 204: it worked, and there is nothing to send back, for example after a delete.
    if (response.status !== 204) {
      data = await response.json();
    }
  } catch {
    // No answer, one that came too late or broke off, or one that is not from our server, such as
    // the login page of a hotel's Wi-Fi.
    throw new Error(SERVER_DOWN_MESSAGE);
  }

  if (response.ok) {
    return data;
  }
  // Every error of our server has a text (server/src/errors.js). Without one, the host answered for it, for example
  // while the server starts again. Then the status says nothing about the request.
  if (typeof data?.error !== "string") {
    throw new Error(SERVER_DOWN_MESSAGE);
  }
  // The status lets a page act on the kind of error, for example show the login form on a 401.
  const error = new Error(data.error);
  error.status = response.status;
  throw error;
}

function sendJson(method, path, body) {
  return request(path, { method, body: JSON.stringify(body) });
}

// Settles when no delete of the player's answers runs any more (deletePlayer). What reads or saves an answer waits for
// it, so a page never starts from answers that go away, and the delete never takes a new vote with it.
let openDelete = Promise.resolve();
// The votes that have no answer yet.
const openVotes = new Set();

// What reads the player's answers waits for an open vote too. Without it, an answered question would be open again.
async function waitForOpenChanges() {
  await openDelete;
  await Promise.allSettled(openVotes);
}

export async function getDilemmas() {
  await waitForOpenChanges();
  return request("/dilemmas");
}

// The newest vote counts: it takes the place of the player's old one, when there is one.
export function sendVote(dilemmaId, optionId) {
  const vote = openDelete.then(() =>
    sendJson("POST", `/dilemmas/${dilemmaId}/votes`, { optionId }),
  );
  const close = () => openVotes.delete(vote);
  openVotes.add(vote);
  vote.then(close, close);
  return vote;
}

export async function getPlayerSummary() {
  await waitForOpenChanges();
  return request("/players/me/summary");
}

// Deletes every answer of this player, and the cookie with the player's ID.
// It waits for a vote that is still on its way, or the server could save that one after the delete. A vote gives up after
// ANSWER_LIMIT_MS, so the wait has an end.
export function deletePlayer() {
  const deleted = Promise.allSettled(openVotes).then(() =>
    request("/players/me", { method: "DELETE" }),
  );
  openDelete = deleted.catch(() => {});
  return deleted;
}

export function sendSuggestion(text) {
  return sendJson("POST", "/suggestions", { text });
}

// facts: from collectReportFacts in components/report/reportFacts.js. Its dilemmaNumber stays here: the number changes
// when the admin deletes a dilemma, so the admin page finds the number of now by the ID.
export function sendReport(text, { page, dilemmaId, windowSize, browser, theme }) {
  return sendJson("POST", "/reports", { text, page, dilemmaId, windowSize, browser, theme });
}

export function getAdminSession() {
  return request("/admin/session");
}

export function loginAsAdmin(password) {
  return sendJson("POST", "/admin/login", { password });
}

export function logoutAdmin() {
  return sendJson("POST", "/admin/logout", {});
}

// doNothing and pullTheLever: what stands on each track, as { trackLabel, peopleOnTrack }.
export function addDilemma(text, doNothing, pullTheLever) {
  return sendJson("POST", "/admin/dilemmas", { text, doNothing, pullTheLever });
}

// Change the text and the tracks of a dilemma. Its votes stay.
export function updateDilemma(dilemmaId, text, doNothing, pullTheLever) {
  return sendJson("PUT", `/admin/dilemmas/${dilemmaId}`, { text, doNothing, pullTheLever });
}

export function deleteDilemma(dilemmaId) {
  return request(`/admin/dilemmas/${dilemmaId}`, { method: "DELETE" });
}

// What players sent. kind: "suggestion" or "report".
export function getMessages(kind) {
  return request(`/admin/${kind}s`);
}

export function deleteMessage(kind, id) {
  return request(`/admin/${kind}s/${id}`, { method: "DELETE" });
}

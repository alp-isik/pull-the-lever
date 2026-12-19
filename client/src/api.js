// Every call to the Express API goes through this file.

async function readJson(response) {
  const text = await response.text();
  try {
    return JSON.parse(text);
  } catch {
    // The server sent no JSON, for example when it is not running.
    return {};
  }
}

const SERVER_DOWN_MESSAGE = "Could not reach the server. Check your connection and try again.";

async function request(path, options = {}) {
  let response;
  try {
    response = await fetch(`/api${path}`, {
      ...options,
      headers: { "Content-Type": "application/json" },
    });
  } catch {
    // fetch fails when there is no answer at all, for example when the server is down.
    throw new Error(SERVER_DOWN_MESSAGE);
  }
  const data = await readJson(response);

  if (!response.ok) {
    // The status lets a page act on the kind of error, for example show the login form on a 401.
    const error = new Error(data.error || SERVER_DOWN_MESSAGE);
    error.status = response.status;
    throw error;
  }
  return data;
}

function sendJson(method, path, body) {
  return request(path, { method, body: JSON.stringify(body) });
}

export function getDilemmas() {
  return request("/dilemmas");
}

export function sendVote(dilemmaId, optionId) {
  return sendJson("POST", `/dilemmas/${dilemmaId}/votes`, { optionId });
}

export function getPlayerSummary() {
  return request("/players/me/summary");
}

export function sendSuggestion(text) {
  return sendJson("POST", "/suggestions", { text });
}

// facts: from collectReportFacts in reportFacts.js.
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

export function getSuggestions() {
  return request("/admin/suggestions");
}

export function deleteSuggestion(suggestionId) {
  return request(`/admin/suggestions/${suggestionId}`, { method: "DELETE" });
}

export function getReports() {
  return request("/admin/reports");
}

export function deleteReport(reportId) {
  return request(`/admin/reports/${reportId}`, { method: "DELETE" });
}

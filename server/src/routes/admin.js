import { Router } from "express";
import {
  MAX_DILEMMA_LENGTH,
  MAX_PEOPLE_ON_TRACK,
  MAX_TRACK_LABEL_LENGTH,
  MIN_PEOPLE_ON_TRACK,
} from "../../../shared/limits.js";
import { httpError } from "../errors.js";
import { parseId, parseText, parseTrack } from "../validation.js";
import {
  createDilemma,
  deleteDilemma,
  toDilemmaJson,
  updateDilemma,
} from "../services/dilemmas.js";
import { deleteReport, findOldestReports, toReportJson } from "../services/reports.js";
import {
  deleteSuggestion,
  findOldestSuggestions,
  toSuggestionJson,
} from "../services/suggestions.js";
import {
  endAdminSession,
  isAdminRequest,
  isCorrectAdminPassword,
  requireAdmin,
  startAdminSession,
} from "../middleware/admin.js";
import { adminLoginLimit } from "../middleware/rateLimits.js";

const router = Router();

// GET /api/admin/session
router.get("/session", (req, res) => {
  res.json({ isAdmin: isAdminRequest(req) });
});

// POST /api/admin/login  { password }
router.post("/login", adminLoginLimit, (req, res) => {
  if (!isCorrectAdminPassword(req.body?.password)) {
    console.warn(`Wrong admin password from ${req.ip}.`);
    throw httpError(401, "Wrong password.");
  }

  startAdminSession(res);
  res.json({ isAdmin: true });
});

// POST /api/admin/logout
// Logout ends every admin session, so only the admin may do it. Without a valid admin cookie
// nothing changes: a stranger cannot log the admin out.
router.post("/logout", (req, res) => {
  if (isAdminRequest(req)) {
    endAdminSession(res);
  }
  res.json({ isAdmin: false });
});

// Read the dilemma from a request body:
// { text, doNothing: { trackLabel, peopleOnTrack }, pullTheLever: { trackLabel, peopleOnTrack } }
// Throw 400 if a part is missing or wrong.
function parseDilemmaBody(body) {
  const text = parseText(body?.text, MAX_DILEMMA_LENGTH);
  const doNothing = parseTrack(body?.doNothing);
  const pullTheLever = parseTrack(body?.pullTheLever);
  if (!text || !doNothing || !pullTheLever) {
    throw httpError(
      400,
      `Write a dilemma (up to ${MAX_DILEMMA_LENGTH} characters). Each track needs a label ` +
        `(up to ${MAX_TRACK_LABEL_LENGTH} characters) and ${MIN_PEOPLE_ON_TRACK} to ${MAX_PEOPLE_ON_TRACK} people.`,
    );
  }
  return { text, doNothing, pullTheLever };
}

// POST /api/admin/dilemmas  { text, doNothing, pullTheLever }
// Add a dilemma to the game.
router.post("/dilemmas", requireAdmin, async (req, res) => {
  const { text, doNothing, pullTheLever } = parseDilemmaBody(req.body);
  const dilemma = await createDilemma(text, doNothing, pullTheLever);
  res.status(201).json(toDilemmaJson(dilemma));
});

// PUT /api/admin/dilemmas/:id  { text, doNothing, pullTheLever }
// Change a dilemma in the game. Its votes stay.
router.put("/dilemmas/:id", requireAdmin, async (req, res) => {
  const dilemmaId = parseId(req.params.id);
  if (!dilemmaId) {
    throw httpError(400, "Send a valid dilemma ID.");
  }
  const { text, doNothing, pullTheLever } = parseDilemmaBody(req.body);
  const dilemma = await updateDilemma(dilemmaId, text, doNothing, pullTheLever);
  if (!dilemma) {
    throw httpError(404, "This dilemma does not exist.");
  }

  res.json(toDilemmaJson(dilemma));
});

// DELETE /api/admin/dilemmas/:id
// Remove a dilemma from the game. Its votes go too.
router.delete("/dilemmas/:id", requireAdmin, async (req, res) => {
  const dilemmaId = parseId(req.params.id);
  if (!dilemmaId) {
    throw httpError(400, "Send a valid dilemma ID.");
  }
  if (!(await deleteDilemma(dilemmaId))) {
    throw httpError(404, "This dilemma does not exist.");
  }

  res.status(204).end();
});

// GET /api/admin/suggestions
router.get("/suggestions", requireAdmin, async (req, res) => {
  const suggestions = await findOldestSuggestions();
  res.json(suggestions.map(toSuggestionJson));
});

// DELETE /api/admin/suggestions/:id
// The admin read the suggestion and is done with it.
router.delete("/suggestions/:id", requireAdmin, async (req, res) => {
  const suggestionId = parseId(req.params.id);
  if (!suggestionId) {
    throw httpError(400, "Send a valid suggestion ID.");
  }
  if (!(await deleteSuggestion(suggestionId))) {
    throw httpError(404, "This suggestion does not exist.");
  }

  res.status(204).end();
});

// GET /api/admin/reports
router.get("/reports", requireAdmin, async (req, res) => {
  const reports = await findOldestReports();
  res.json(reports.map(toReportJson));
});

// DELETE /api/admin/reports/:id
// The admin read the report and is done with it.
router.delete("/reports/:id", requireAdmin, async (req, res) => {
  const reportId = parseId(req.params.id);
  if (!reportId) {
    throw httpError(400, "Send a valid report ID.");
  }
  if (!(await deleteReport(reportId))) {
    throw httpError(404, "This report does not exist.");
  }

  res.status(204).end();
});

export default router;

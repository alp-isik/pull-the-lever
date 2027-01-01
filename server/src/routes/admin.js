import { Router } from "express";
import {
  MAX_DILEMMA_LENGTH,
  MAX_PEOPLE_ON_TRACK,
  MAX_TRACK_LABEL_LENGTH,
  MIN_PEOPLE_ON_TRACK,
} from "../../../shared/limits.js";
import {
  endAdminSession,
  isAdminRequest,
  isCorrectAdminPassword,
  startAdminSession,
} from "../adminSession.js";
import { httpError } from "../errors.js";
import { requireAdmin } from "../middleware/admin.js";
import { adminLoginLimit } from "../middleware/rateLimits.js";
import {
  createDilemma,
  deleteDilemma,
  toDilemmaJson,
  updateDilemma,
} from "../services/dilemmas.js";
import { parseId, parseText, parseTrack } from "../validation.js";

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

function readDilemmaId(req) {
  const id = parseId(req.params.id);
  if (!id) {
    throw httpError(400, "Send a valid dilemma ID.");
  }
  return id;
}

function notFoundError() {
  return httpError(404, "This dilemma does not exist.");
}

// PUT /api/admin/dilemmas/:id  { text, doNothing, pullTheLever }
// Change a dilemma in the game. Its votes stay.
router.put("/dilemmas/:id", requireAdmin, async (req, res) => {
  const dilemmaId = readDilemmaId(req);
  const { text, doNothing, pullTheLever } = parseDilemmaBody(req.body);
  const dilemma = await updateDilemma(dilemmaId, text, doNothing, pullTheLever);
  if (!dilemma) {
    throw notFoundError();
  }

  res.json(toDilemmaJson(dilemma));
});

// DELETE /api/admin/dilemmas/:id
// Remove a dilemma from the game. Its votes go too.
router.delete("/dilemmas/:id", requireAdmin, async (req, res) => {
  if (!(await deleteDilemma(readDilemmaId(req)))) {
    throw notFoundError();
  }

  res.status(204).end();
});

export default router;

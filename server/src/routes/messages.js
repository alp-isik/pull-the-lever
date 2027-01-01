// What players write to the admin: ideas for a dilemma, and problems. Both kinds have the same three endpoints:
// POST   /api/suggestions, /api/reports                      A player sends one. Only the admin sees it.
// GET    /api/admin/suggestions, /api/admin/reports          The list of the admin.
// DELETE /api/admin/suggestions/:id, /api/admin/reports/:id  The admin read it and is done with it.
import { Router } from "express";
import { MAX_MESSAGE_LENGTH } from "../../../shared/limits.js";
import { httpError } from "../errors.js";
import { requireAdmin } from "../middleware/admin.js";
import { reportLimit, suggestionLimit } from "../middleware/rateLimits.js";
import {
  createMessage,
  deleteMessage,
  findOldestMessages,
  toMessageJson,
} from "../services/messages.js";
import { parseId, parseReportFacts, parseText } from "../validation.js";

const router = Router();

// limit: the rate limit of this kind. task: what the player has to do, for the error about a wrong text.
// parseFacts: reads what comes with the text, if anything does.
function addEndpoints(kind, { limit, task, parseFacts }) {
  router.post(`/${kind}s`, limit, async (req, res) => {
    const text = parseText(req.body?.text, MAX_MESSAGE_LENGTH);
    if (!text) {
      throw httpError(400, `${task} in up to ${MAX_MESSAGE_LENGTH} characters.`);
    }

    const message = await createMessage(kind, text, parseFacts?.(req.body));
    res.status(201).json({ id: message.id });
  });

  router.get(`/admin/${kind}s`, requireAdmin, async (req, res) => {
    const messages = await findOldestMessages(kind);
    res.json(messages.map(toMessageJson));
  });

  router.delete(`/admin/${kind}s/:id`, requireAdmin, async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) {
      throw httpError(400, `Send a valid ${kind} ID.`);
    }
    if (!(await deleteMessage(kind, id))) {
      throw httpError(404, `This ${kind} does not exist.`);
    }

    res.status(204).end();
  });
}

addEndpoints("suggestion", { limit: suggestionLimit, task: "Write your idea" });
addEndpoints("report", {
  limit: reportLimit,
  task: "Write what went wrong",
  parseFacts: parseReportFacts,
});

export default router;

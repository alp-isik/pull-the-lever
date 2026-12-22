import { Router } from "express";
import { MAX_SUGGESTION_LENGTH } from "../../../shared/limits.js";
import { httpError } from "../errors.js";
import { suggestionLimit } from "../middleware/rateLimits.js";
import { createSuggestion } from "../services/suggestions.js";
import { parseText } from "../validation.js";

const router = Router();

// POST /api/suggestions  { text }
// A player sends an idea for a dilemma. Only the admin sees it.
router.post("/", suggestionLimit, async (req, res) => {
  const text = parseText(req.body?.text, MAX_SUGGESTION_LENGTH);
  if (!text) {
    throw httpError(400, `Write your idea in up to ${MAX_SUGGESTION_LENGTH} characters.`);
  }

  const suggestion = await createSuggestion(text);
  res.status(201).json({ id: suggestion.id });
});

export default router;

import { Router } from "express";
import { httpError } from "../errors.js";
import { MAX_REPORT_LENGTH } from "../../../shared/limits.js";
import { parseReportFacts, parseText } from "../validation.js";
import { createReport } from "../services/reports.js";
import { reportLimit } from "../middleware/rateLimits.js";

const router = Router();

// POST /api/reports  { text, page, dilemmaId, windowSize, browser, theme }
// A player reports a problem. Only the admin sees it. Only the text is required.
router.post("/", reportLimit, async (req, res) => {
  const text = parseText(req.body?.text, MAX_REPORT_LENGTH);
  if (!text) {
    throw httpError(400, `Write what went wrong in up to ${MAX_REPORT_LENGTH} characters.`);
  }

  const report = await createReport(text, parseReportFacts(req.body));
  res.status(201).json({ id: report.id });
});

export default router;

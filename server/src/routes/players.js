import { Router } from "express";
import { readPlayerId } from "../playerCookie.js";
import { getPlayerSummary } from "../services/results.js";

const router = Router();

// GET /api/players/me/summary
// How often this player agreed with everyone else.
router.get("/me/summary", async (req, res) => {
  const summary = await getPlayerSummary(readPlayerId(req));
  res.json(summary);
});

export default router;

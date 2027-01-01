import { Router } from "express";
import { forgetPlayer, readPlayerId } from "../playerCookie.js";
import { deleteVotesOfPlayer, getPlayerSummary } from "../services/results.js";

const router = Router();

// GET /api/players/me/summary
// How often this player agreed with everyone else.
router.get("/me/summary", async (req, res) => {
  const summary = await getPlayerSummary(readPlayerId(req));
  res.json(summary);
});

// DELETE /api/players/me
// Deletes every vote of this player, and the cookie, so the next vote is the first one of a new player.
router.delete("/me", async (req, res) => {
  await deleteVotesOfPlayer(readPlayerId(req));
  forgetPlayer(res);
  res.status(204).end();
});

export default router;

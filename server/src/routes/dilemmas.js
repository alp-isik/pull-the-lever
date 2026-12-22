import { Router } from "express";
import { httpError } from "../errors.js";
import { hourlyVoteLimit, voteLimit } from "../middleware/rateLimits.js";
import { readPlayerId, startPlayer } from "../playerCookie.js";
import { findAllDilemmas, findPicksByPlayer, toDilemmaJson } from "../services/dilemmas.js";
import { castVote } from "../services/results.js";
import { parseId } from "../validation.js";

const router = Router();

// GET /api/dilemmas
// Every dilemma in play order, with the option this player picked (or null).
router.get("/", async (req, res) => {
  const dilemmas = await findAllDilemmas();
  const picksByDilemma = await findPicksByPlayer(readPlayerId(req));

  res.json(
    dilemmas.map((dilemma) => ({
      ...toDilemmaJson(dilemma),
      pickedOptionId: picksByDilemma.get(dilemma.id) ?? null,
    })),
  );
});

// POST /api/dilemmas/:id/votes  { optionId }
// Save the player's vote and return how everyone voted.
router.post("/:id/votes", voteLimit, hourlyVoteLimit, async (req, res) => {
  const dilemmaId = parseId(req.params.id);
  const optionId = parseId(req.body?.optionId);
  if (!dilemmaId || !optionId) {
    throw httpError(400, "Send a valid dilemma ID and option ID.");
  }

  // Before the save: the answer then has the cookie also when something fails after the save, and the
  // next try finds the vote.
  const playerId = readPlayerId(req) ?? startPlayer(res);
  const results = await castVote(playerId, dilemmaId, optionId);
  res.json(results);
});

export default router;

import { Router } from "express";
import { httpError } from "../errors.js";
import { hourlyVoteLimit, voteLimit } from "../middleware/rateLimits.js";
import { readPlayerId, startPlayer } from "../playerCookie.js";
import { findAllDilemmas, findPicksByPlayer, toDilemmaJson } from "../services/dilemmas.js";
import { castVote, changeVote } from "../services/results.js";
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

// Reads a vote from the request, saves it with saveVote (castVote or changeVote), and sends how everyone voted.
async function answerVote(req, res, saveVote) {
  const dilemmaId = parseId(req.params.id);
  const optionId = parseId(req.body?.optionId);
  if (!dilemmaId || !optionId) {
    throw httpError(400, "Send a valid dilemma ID and option ID.");
  }

  // Before the save: the answer then has the cookie also when something fails after the save, and the
  // next try finds the vote.
  const playerId = readPlayerId(req) ?? startPlayer(res);
  const results = await saveVote(playerId, dilemmaId, optionId);
  res.json(results);
}

// POST /api/dilemmas/:id/votes  { optionId }
// Save the player's vote. A second one keeps the first, so a vote that is sent twice changes nothing.
router.post("/:id/votes", voteLimit, hourlyVoteLimit, (req, res) => answerVote(req, res, castVote));

// PUT /api/dilemmas/:id/votes  { optionId }
// The player ran the question back and picked again: this vote takes the place of the old one.
router.put("/:id/votes", voteLimit, hourlyVoteLimit, (req, res) =>
  answerVote(req, res, changeVote),
);

export default router;

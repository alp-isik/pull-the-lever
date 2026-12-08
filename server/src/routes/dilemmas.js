import { Router } from "express";
import { httpError } from "../errors.js";
import { parseId } from "../validation.js";
import {
  dilemmaExists,
  findAllDilemmas,
  findPicksByPlayer,
  toDilemmaJson,
} from "../services/dilemmas.js";
import { castVote } from "../services/results.js";
import { voteLimit } from "../middleware/rateLimits.js";

const router = Router();

// GET /api/dilemmas
// Every dilemma in play order, with the option this player picked (or null).
router.get("/", async (req, res) => {
  const dilemmas = await findAllDilemmas();
  const picksByDilemma = await findPicksByPlayer(req.playerId);

  res.json(
    dilemmas.map((dilemma) => ({
      ...toDilemmaJson(dilemma),
      pickedOptionId: picksByDilemma.get(dilemma.id) ?? null,
    })),
  );
});

// POST /api/dilemmas/:id/votes  { optionId }
// Save the player's vote and return how everyone voted.
router.post("/:id/votes", voteLimit, async (req, res) => {
  const dilemmaId = parseId(req.params.id);
  const optionId = parseId(req.body?.optionId);
  if (!dilemmaId || !optionId) {
    throw httpError(400, "Send a valid dilemma ID and option ID.");
  }

  const results = await castVote(req.playerId, dilemmaId, optionId);
  if (!results) {
    // The client moves the player on to the next dilemma when the admin removed this one.
    if (!(await dilemmaExists(dilemmaId))) {
      throw httpError(404, "This dilemma is no longer in the game.");
    }
    throw httpError(404, "This option does not exist.");
  }

  res.json(results);
});

export default router;

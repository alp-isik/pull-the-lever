# Devlog

One short entry per work session, newest first. Open work is in [PLAN.md](../PLAN.md).

## 2026-12-04

- Removed 7 comments that only repeat the code, and fixed one that named a Submit button the front page does not have. Only comments changed: tests, lint and build pass.

## 2026-12-02

- Ran a full test of the app: API, browser, hostile input, load and a server that is down.
- Fixed votes at the same moment. They failed with 500 errors, and 300 players at once froze the server until a restart. A vote is now a plain create, and the unique key on player and dilemma keeps the first vote. Added `server/test/parallel-votes.test.js`.
- IDs now must be a whole number or a string of digits. A hostile body such as `{"optionId":{"toString":1}}` gave 500 and now gives 400.
- The client shows "Could not reach the server. Try again." when the server is down, not "Failed to fetch".
- Ran `npm audit fix`: react-router 8.5.3. tar and uuid are left (see the plan).
- Prettier now keeps the line endings of the checkout, so `prettier --check .` passes on Windows too.
- Added this devlog and `PLAN.md`. Moved the open work from `IDEAS.md` to the plan.

## 2026-11-11

- Moved the open items from the handoff note to `IDEAS.md`, and removed the handoff note.

## 2026-10-27

- Drew the lever operator from the side, with an arm that bends when it pulls.

## 2026-10-26

- Made it a closed game: only the admin adds dilemmas, and players send ideas through a suggestion box.
- Every dilemma has the same two answers, "Do nothing" and "Pull the lever". Added 25 serious starter dilemmas.
- New drawing: people tied to the tracks, X eyes and blood when hit, a trolley with a wagon, a lever operator and a switch.
- Fixed the replay of answered dilemmas and the text "1 decisions".
- Added ESLint, README screenshots, `IDEAS.md` and a handoff note.

## 2026-10-21

- Rebuilt the project as Pull the Lever: a trolley-problem voting game with a React and Tailwind client and an Express 5 API with Sequelize and SQLite. API tests with Vitest and Supertest.
- Fixed the review issues: game logic moved into services, more API tests, the `TRUST_PROXY` setting, helmet headers and a JWT algorithm check.
- Added a light and dark mode and a new front page.

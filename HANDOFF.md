# afk run handoff

Review this branch before new work. After the merge, remove this file and the "First: review the `afk` branch" line in `PLAN.md`.

Run: desktop (MWAI-GAME-COMP), started 2026-12-11 02:55, running.

## Now

Task 1, the speed pass: measure first. Next step: run `npm test`, `npm run lint` and `npm run build` once, then start the server (`npm run build` and `npm start` on :3000) and measure the play page on a phone screen with a 4x slower processor (Playwright, like `frontend/scripts/measure-speed.js` in ChoreLog): the download, the load, and the slowest frames of a vote (trolley, switch, hit).

## Tasks

Decided work from `PLAN.md` Next.

1. [ ] Speed pass: measure the download, the load and the frames of a vote; fix the biggest cost, then measure again.
2. [ ] Audit: run `npm audit --omit=dev` again and see if sqlite3 or sequelize has a release that fixes tar or uuid.

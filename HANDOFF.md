# afk run handoff

Review this branch before new work. After the merge, remove this file and the "First: review the `afk` branch" line in `PLAN.md`.

Run: desktop (MWAI-GAME-COMP), started 2026-12-11 02:55, running.

## Now

Task 2, the audit. Next step: run `npm audit --omit=dev` and `npm outdated sqlite3 sequelize`; if a new release fixes tar or uuid, update it and run `npm test`, `npm run lint` and `npm run speed`. Servers: the game on :3000 (`npm start`, started 02:58).

## Tasks

Decided work from `PLAN.md` Next.

1. [x] Speed pass: measured with a new `npm run speed` (a phone screen, a 4x slower processor, its own database in the temp folder). The drive, the switch and the hit run at the screen's rate; one 21 to 46 ms frame at each click; a first draw of about 0.3 s after the page shows. No code fix: the results and the next idea are in `PLAN.md`. New dev package: playwright-core (ChoreLog and cellverse use it for the same job).
2. [ ] Audit: run `npm audit --omit=dev` again and see if sqlite3 or sequelize has a release that fixes tar or uuid.

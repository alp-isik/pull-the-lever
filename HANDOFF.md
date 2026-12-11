# afk run handoff

Review this branch before new work. After the merge, remove this file and the "First: review the `afk` branch" line in `PLAN.md`.

Run: desktop (MWAI-GAME-COMP), started 2026-12-11 02:55, running.

## Now

Closing the project. Next: `/simplify` over `git diff main...afk`, all checks (`npm test`, `npm run lint`, `npx prettier --check .`, `npm run build`, `npm run speed`, the Play page in the browser in light and dark), a fresh `/code-review` agent, then the report, Run closed. Servers: the game on :3000 (`npm start`).

## Tasks

Decided work from `PLAN.md` Next.

1. [x] Speed pass: measured with a new `npm run speed` (a phone screen, a 4x slower processor, its own database in the temp folder). The drive, the switch and the hit run at the screen's rate; one 21 to 46 ms frame at each click; a first draw of about 0.3 s after the page shows. No code fix: the results and the next idea are in `PLAN.md`. New dev package: playwright-core (ChoreLog and cellverse use it for the same job).
2. [x] Audit: checked again. No new release of sqlite3 or sequelize fixes tar (high) or uuid (moderate). The date of the check is in `PLAN.md`.

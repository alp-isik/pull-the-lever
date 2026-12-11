# afk run handoff

Review this branch before new work. After the merge, remove this file and the "First: review the `afk` branch" line in `PLAN.md`.

Run: desktop (MWAI-GAME-COMP), started 2026-12-11 02:55, running.

## Now

Closing the project. Done: `/simplify` (this commit), checks (tests, lint, format, build, `npm run speed`). Now: a fresh agent runs `/code-review` on `git diff main...afk` (started 03:12). Next: fix its clear findings, add the rest to the report below, Run closed, Now empty. Servers: the game on :3000 (`npm start`).

## Tasks

Decided work from `PLAN.md` Next.

1. [x] Speed pass: measured with a new `npm run speed` (a phone screen, a 4x slower processor, its own database in the temp folder). The drive, the switch and the hit run at the screen's rate; one 21 to 46 ms frame at each click; a first draw of about 0.3 s after the page shows. No code fix: the results and the next idea are in `PLAN.md`. New dev package: playwright-core (ChoreLog and cellverse use it for the same job).
2. [x] Audit: checked again. No new release of sqlite3 or sequelize fixes tar (high) or uuid (moderate). The date of the check is in `PLAN.md`.

## Report

### Needs you

1. **The click frame on a slow phone**: each vote has one frame of 21 to 29 ms at the click (42 to 46 ms on the first vote), with a 4x slower processor. That is one dropped frame at 60 Hz on a slow phone; the drive itself is clean. At the click React swaps the waiting train for the driving one, makes the splats and the dead heads, and on a bottom vote makes the lever again. Options: (a) profile which part costs most, make it before the vote, and only start it at the click; (b) leave it. Pick a, only if a real phone shows the hitch: on this PC with the real GPU, votes 2 and 3 have no frame over 8 ms.

2. **Small package updates**: `npm outdated` lists patch and minor updates (vite, vitest, react-router, express-rate-limit, prettier, tailwind) and helmet 9 (a major). Options: (a) run `/update-tools` style updates for the minor ones, helmet 9 on its own; (b) leave them. Pick a, in a session with you.

### What you see now

- `npm run speed` measures the Play page on a phone screen with a 4x slower processor: the load, and the slowest frame and the dropped frames of 3 votes, each from the click until the train has passed the people. It runs its own server on a seeded database in the temp folder, so no vote lands in the dev database (4f0fc09, 9f9ad7a).
- `PLAN.md` has the results: the drive, the switch and the hit run at the screen's rate; the costs left are the click frame and the first draw of the page (4f0fc09).
- The audit was checked again: no new release of sqlite3 or sequelize fixes tar or uuid (4791fde).

### Demo

1. Run `npm run build`, then `npm run speed`.
2. Read the result lines: `slowestFrameMs` per vote, and the download sizes.
3. Read the speed item in `PLAN.md`.

### Decisions I made

- No code change for speed: the floor holds, and the costs left need a design choice (Needs you 1).
- The speed script uses `playwright-core`, the package ChoreLog and cellverse use for the same job, and Chrome on the PC (no browser download).
- The trace showed the sticker filter makes the longest first-draw task longer (85 against 54 ms), but not the total, so it stays.

- From `/simplify`: the script asks the server until it answers (not its log text), measures each vote until the results show, finds the answer cards by their side label, and uses no cache calls (9f9ad7a).

### Skipped and not checked

- A new review: the afk review of 2026-12-10 is fresh, and its open points wait for you in `PLAN.md`.
- The Play page in light and dark: no client code changed.
- A real phone: the numbers come from Chrome on this PC with a slowed processor.
- `npm install` (npm 11.19 on this PC) warned that it skipped the sqlite3 install script (`npm install-scripts approve sqlite3` allows it). sqlite3 was built already, the tests pass, and CI passed on each `afk` push with a fresh install. If a fresh clone on a PC fails to load sqlite3, run that approve command.
- No stash. No test data: the speed script uses a temp database and removes it.

- From `/simplify`, small, not done: the ESLint block lets every file in `scripts/` use browser globals (only the 2 in-page functions need them); the seed and server commands copy the flags of the `seed` and `start` scripts.

### Ideas

- ChoreLog has the same speed script (`frontend/scripts/measure-speed.js` on its `afk` branch). This copy is newer: it skips long frames from before the recording, waits for the server by asking it, and counts dropped frames. Bring ChoreLog's copy in line in its next session, so both report the same numbers.

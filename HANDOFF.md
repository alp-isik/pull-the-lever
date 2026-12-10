# Handoff: the afk run of 2026-12-10

The `afk` branch holds the work of an `/afk` run. Review it before new work on this project:

1. Read the report below and answer "Needs you".
2. Try the demo.
3. Merge `afk` into `main` (the steps under "Branches" in the `commit-push` skill), remove this file and the "Review the afk branch" line in `PLAN.md`, then delete the branch here and on GitHub.

Pictures named `~/afk-logs/...` are only on the desktop PC.

**Needs you:**
1. A live demo (sceptic, big). Nobody can play the game: every clone votes alone and sees "You are the first to answer this one", and the profile says "No live demo yet". Hosting was shelved on 2026-12-02 until after the ChoreLog frontend ("i kinda wanna have a proper stack"). That frontend is built now, and you did Docker and Azure deploys in class. Options: (a) Fly.io with a volume (the PLAN lists the steps); (b) the Azure flow from class (not sure SQLite file locks work on an Azure Files mount: one test deploy settles it); (c) keep it shelved. My pick: (a) or (b) next, before migrations.
2. Migrations (merges the old item 1). You picked sequelize-cli ("i think sequelize if its easy"). The sceptic found it is not the easy path here: server.js and seed.js call sync() first, the tests make tables with sync({ force: true }), sequelize-cli needs its own config file, and the project is ES modules. umzug (it runs inside sequelize-cli) can use the app's own sequelize and ES files with one small script. Today no real votes exist, so "all votes are lost" does not bite yet. My pick: host first; add migrations with umzug at the first model change after the deploy.
3. README first screen (sceptic, big). A recruiter sees about 200 words before the first picture, and no picture shows the trolley moving (play.png is after the hit). Options: a GIF of one vote at the top (lever, drive, hit, the split), the rules as 3 bullets, and a short "What is interesting in the code" list (parallel votes, animation timed in code, rate limits, accessibility, 58 tests, CI). My pick: yes, with /write-readme after the merge.
4. Track size after a vote: the answer cards grow when the results come, so the track drawing shrinks in every vote. Options: (a) the percent in the card's top row and the bar as a thin line at the card bottom, so the card keeps its height; (b) a fixed room for the results (you undid a 176px room). My pick: (a).
5. Two timing changes: (a) the percent on each card shows as soon as the answer comes, before the hit (only the bar waits): show it with the bar? (b) count the results wait from the click, not from the server's answer, so a slow answer does not add to it. My pick: both yes, in one small change.

**Later** (smaller choices, one line each): concentric card corners: decide or drop (sceptic: a few pixels open for days); client tests with Vitest + Testing Library (as in ChoreLog), first the vote flow; a LICENSE file (the repo is public with none: all rights reserved), MIT fits your rules; one root shared/ folder for pagePaths.js and the limits (client/src/limits.js is a hand copy of server/src/validation.js); renames: services/results.js to votes.js, and one name for the end screen (SummaryScreen, "Your results", results.png, "verdict"); IDEAS.md (4 lines) into a Later part of PLAN.md; the profile README alt text says "84% of players" but play.png shows 39% (draft: "Pull the Lever: the player pulled the lever, and only 39% of players made the same choice"); CI runs only Node 24, not the 22.22 minimum.

**What you see now:**
- After a vote, the percent text, the Next button and the focus come when the trolley hits, not before; a fast Enter can not skip the results (eac8314).
- The track label on a stake waits for the font only on the first load (eac8314).
- The track no longer shrinks at the moment of the hit; it keeps its size from the answer on (8902e9c).
- Docs and links (sceptic review): Node.js 22.22 or newer (React Router 8 needs it), the logout sentence says "until the server restarts", the CI note says it passed, every link uses pagePaths (710e36d).
- Nothing visible: API tests reset the rate limits (6808bc4, 9485f92); the curve length comes from its Bézier points (3c77f1c); shared helpers (9485f92).

**Demo:** `npm run dev` in pull-the-lever, then http://localhost:5173/play (or `npm run build` and `npm start`, then http://localhost:3000/play).
- Pick a track: the trolley drives; the text and Next come when it hits.
- Press Enter at once after the click: nothing skips.
- Turn on "reduce motion" in Windows (Settings > Accessibility > Visual effects > Animation effects off): the results come at once.
- Dark mode: the same in both.

**Decisions I made:**
- The results show from a JS timer (getResultsDelaySeconds), not from the CSS animation end, so they come also when a tab is in the background (eac8314).
- The rate limits in the tests reset by the key 127.0.0.1 (6808bc4, 9485f92).

**Skipped and not checked:**
- ConfirmDelete focus rewrite: no client tests, and focus with deletes in other rows at once is subtle (Ideas).
- npm audit: tar (high, through sqlite3 6.0.1, the newest) and uuid (moderate, through sequelize; fix = a breaking Sequelize 3). Nothing to do now.
- Not checked on a phone. Test data: votes in data/afk-demo.db (not your dev database).

**Ideas:**
- ConfirmDelete: move the focus to the next row's Delete button after a delete, with a client test first.

Closed 04:15.

Ideas built (after close):
- [-] ConfirmDelete focus from the list data: skipped after a read. The DOM walk is 20 lines and handles deletes in other rows at once; a data version moves the delete state up into both lists (more code), and the client has no test setup to prove it (Vitest + Testing Library, as in ChoreLog, would be the first client tests: your choice, added to Needs you).
- Sceptic review (fresh agent): verdict "No: nobody can play the game" (no live link); code, tests and docs good. Fixed what the source settles in 710e36d (Node 22.22, logout sentence, CI note, pagePaths in all links). Checked: 58 tests, lint, Prettier, build, Chrome clicks on each changed link (SummaryScreen links not clicked: same constants). Dropped 0. Hosting, migrations and the README first screen are Needs you 1 to 3.
- Closed again 04:23: 710e36d is docs, engines and 6 link constants; no separate /code-review (the sceptic agent read the code, and the links were clicked in Chrome).

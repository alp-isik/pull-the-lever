# afk run handoff

Review this branch before new work. After the merge, remove this file and the "First: review the `afk` branch" line in `PLAN.md`.

Run: desktop (MWAI-GAME-COMP), started 2026-12-11 02:55, closed 03:12, opened again 03:53, closed 03:56, opened again 04:23, closed 04:31, opened again 04:55, closed 04:55, opened again 05:52, closed 05:56, opened again 05:58, closed 06:08, opened again 07:12, closed 07:08.

## Now

Nothing: the run of this project is closed. The report is below.

## Tasks

Decided work from `PLAN.md` Next.

1. [x] Speed pass: measured with a new `npm run speed` (a phone screen, a 4x slower processor, its own database in the temp folder). The drive, the switch and the hit run at the screen's rate; one 18 to 42 ms (most often 24 ms) frame at each click; a first draw of about 0.3 s after the page shows. No code fix: the results and the next idea are in `PLAN.md`. New dev package: playwright-core (ChoreLog and cellverse use it for the same job).
2. [x] Audit: checked again. No new release of sqlite3 or sequelize fixes tar (high) or uuid (moderate). The date of the check is in `PLAN.md`.
3. [x] The speed script counts `framesOver17ms`, not `droppedFrames`: on a screen faster than 60 Hz, a frame under 17 ms can miss a refresh too, so the old name said more than it measured. Like the ChoreLog copy. Also: 1 run in 3 printed `firstPaintMs: 0`, because the paint entry was not there yet when the script read it; the script now waits for it (up to 5 s, else `null`). Checked: 4 runs, 248 to 264 ms. From the code review: the paint wait stops its observer and timer, and the load waits for the web font, so `fontKb` cannot read 0 while the font still loads; the click frame range is 18 to 42 ms over 7 runs. Checked: 3 more runs.
4. [x] A user test of the game (a background agent with Playwright): 25 dilemmas each on desktop light, dark and keyboard only, a phone, less motion, reloads, the back button, a slow and a stopped server, unknown addresses, one wrong admin password. No console error. Fixed: during a slow vote the line under the cards said "Pick a track." while the trolley drove; it now shows only before a pick (checked with a 3 s vote that fails and one that works). Not fixed: see Needs you 3 and Skipped. The code review of the fix found nothing.
5. [x] The text fields show their focus in Windows High Contrast. They used `focus:outline-none` and showed the focus only by a darker border, and High Contrast gives every border one color. Now `focus:outline-hidden` (Tailwind 4): no outline in the normal look, as before, and a 2 px outline in High Contrast. Found by the same check in cellverse. Checked in Chrome on /suggest with High Contrast on and off (the built CSS), tests 58, lint, format.
6. [x] Share your verdict (an idea from `IDEAS.md`): "Copy my verdict" on the end screen copies "My Pull the Lever verdict: 12 mainstream, 4 close calls, 9 hot takes.", plus ", and 3 picks not sorted yet" when some have too few votes (the words of the note above it) (else a new game shares only zeros). It says "Copied. Paste it in a chat.", and a screen reader hears the same words. When the browser blocks the copy (a phone on the home network over http always does), a read-only field shows the text and selects all of it on a tap; a screen reader hears that as an error. From the code review (no bug): that field (it was a line of text that a phone may select one word of), the same words shown and read out, one wording for the unsorted picks, and the button after the note that explains them. Checked: lint, format, build, 58 server tests, and Chrome on a temp database (25 votes): the clipboard holds the text, the blocked copy shows it, light and dark mode. No client test: the client has no test setup yet (Needs you, in `PLAN.md`).
7. [x] Edit a dilemma (an idea from `IDEAS.md`): each dilemma on the admin page has Edit next to Delete. It opens the form in its row, filled in, with the focus in the text. Save changes the text and both tracks in place (`PUT /api/admin/dilemmas/:id`), so the option IDs and the votes stay; Cancel keeps the old one; the focus goes back to Edit, and a screen reader hears "Changes saved.". The add form and the edit form are one component (`AddDilemmaForm.jsx` is now `DilemmaForm.jsx`). Checked: 61 server tests (3 new: the edit keeps the vote and the pick, the same text, wrong input and IDs), lint, format, build, and Chrome on a temp database with a test password made by the script: cancel, an empty text, a save, the vote kept, a reload, light and dark, a phone.
8. [x] A screen reader no longer hears a note from a hidden admin tab at page load. Before: on login it heard "No suggestions yet." while the Dilemmas tab was open. Now the 2 empty-list notes on the admin page are page text (`isAnnounced={false}` on `Notice`), not news, so they are not read out from a hidden tab. From `/simplify`: this replaced a first fix that checked for a `[hidden]` panel in `Notice`. Checked in Chrome on a temp database, before and after: the status region at load, and on a switch to Suggestions.
9. [x] CI runs on Node.js 22.22 (the oldest the app supports, `engines` in `package.json`) and on 24, not only on 24 (an item of the smaller choices in `PLAN.md`). Checked: both CI jobs on GitHub.
10. [x] From the code review of tasks 7 and 8: (a) while a form is open, the other Edit buttons wait, so a save that returns late cannot close another row's form and lose its text; (b) after a delete, the focus skips a row that is open for an edit (it went to the form's Cancel, where Enter drops the edit); (c) a delete that returned after a logout blanked the admin page ("Cannot read properties of null"), a bug from before this run; the delete handlers now check for the empty list, like the add. Checked in Chrome on a temp database, before and after each fix (a delayed delete answer for c).
11. [x] A whole-branch code review (main...afk, a fresh agent), to find clashes between tasks. Fixed: Edit clicked on a row while its delete ran left every Edit button disabled until a reload (the form went with the row, but the list still waited for it); now a delete that works also closes that row's form. The Suggestions tab puts its Delete in the same row actions as the Dilemmas tab, so `ConfirmDelete` no longer places its own button. The README says `npm run speed` needs Google Chrome. Checked: a Playwright script with a slow delete answer (all 24 Edit buttons disabled before the fix, none after, no page error), 61 server tests, lint, format, build.

## Report

### Needs you

1. **The click frame on a slow phone**: each vote has a frame of 18 to 42 ms (most often 24 ms) at the click, with a 4x slower processor. That is 1 to 4 frames over 17 ms, each one a dropped frame at 60 Hz, on a slow phone; the drive itself is clean. At the click React swaps the waiting train for the driving one, makes the splats and the dead heads, and on a bottom vote makes the lever again. Options: (a) profile which part costs most, make it before the vote, and only start it at the click; (b) leave it. Pick a, only if a real phone shows the hitch: on this PC with the real GPU, votes 2 and 3 have no frame over 8 ms.

2. **Small package updates**: `npm outdated` lists patch and minor updates (vite, vitest, react-router, express-rate-limit, prettier, tailwind) and helmet 9 (a major). Options: (a) run `/update-tools` style updates for the minor ones, helmet 9 on its own; (b) leave them. Pick a, in a session with you.

3. **A vote that fails after the drive.** The trolley starts at the click, before the server answers. When the vote then fails (a slow, broken connection), the scene jumps back and the dead people come back, with an error line. Options: (a) keep it: a failed vote is rare, and the drive at once is the feel of the game; (b) hold the drive until the server answers (a delay on every vote); (c) after the hit, show "Saving your vote..." while the answer is late. My pick: a, maybe with c.

4. **Shorter rounds** (from `IDEAS.md`, not built): today one game plays all 25 dilemmas. Options: (a) a round of 10 dilemmas the player has not answered yet, with the end screen after each round; (b) keep one long game. It changes how the game feels and what the verdict counts, so it is your choice. My pick: a, once there are more than about 30 dilemmas.

5. **Zoom out** (from `IDEAS.md`, not built): a track shows at most 5 people, so "100 people" draws 5. Options: (a) draw smaller people in rows when a track has many, up to the real number; (b) keep 5 and the label. It is a new look for the track, so it needs your eye. My pick: b for now; a only with a sketch first.

6. **An edit keeps the votes, whatever it changes.** `PUT /admin/dilemmas/:id` can change the question and both tracks completely, and the old votes then count for the new question, in the shares and in each player's verdict. Options: (a) keep it, and say in the admin form that an edit is for fixes (typos, a clearer track); (b) clear the votes when the text changes a lot; (c) keep it as it is. My pick: a, one line of text. Found by the whole-branch review.

### What you see now

- The end screen has "Copy my verdict", to share the result in a chat (task 6 commit).
- `npm run speed` measures the Play page on a phone screen with a 4x slower processor: the load, and the slowest frame and the frames over 17 ms of 3 votes (Bottom, Top, Bottom, so the switch and the lever are measured), each from the click until the train has passed the people. It runs its own server on a seeded database in the temp folder, so no vote lands in the dev database (4f0fc09, 9f9ad7a, and the review fixes in the closing commit).
- `PLAN.md` has the results: the drive, the switch and the hit run at the screen's rate; the costs left are the click frame and the first draw of the page (4f0fc09).
- The audit was checked again: no new release of sqlite3 or sequelize fixes tar or uuid (4791fde).
- In Windows High Contrast, the text fields (Suggest, the admin login and the new dilemma form) show a focus outline (task 5 commit).
- During a slow vote, the line under the cards no longer says "Pick a track." while the trolley drives (task 4 commit).
- On the admin page, each dilemma has Edit next to Delete. The form opens in the row, filled in; Save changes the text and both tracks, and the votes and the players' picks stay (d00cb41).
- A delete that runs while its row opens for an edit now also closes that form, so the other Edit buttons work again (task 11 commit).
- At admin login a screen reader no longer hears "No suggestions yet." from the hidden Suggestions tab (53f5aea and the simplify commit).
- CI runs on Node.js 22.22 and 24 (f1f8e3b). A logout during a delete no longer blanks the admin page (closing commit).

### Demo

1. Run `npm run build`, then `npm run speed`.
2. Read the result lines: `slowestFrameMs` per vote, and the download sizes.
3. Read the speed item in `PLAN.md`.
4. Edit: run `npm run dev`, open http://localhost:5173/admin and log in. Press Edit on a dilemma, change the text and the people, then Save changes. Press Cancel on another one. Play the game: the new text shows, and an old vote is still counted.

### Decisions I made

- No code change for speed: the floor holds, and the costs left need a design choice (Needs you 1).
- The speed script uses `playwright-core`, the package ChoreLog and cellverse use for the same job, and Chrome on the PC (no browser download).
- The trace showed the sticker filter makes the longest first-draw task longer (85 against 54 ms), but not the total, so it stays.
- Edit (d00cb41): every field can change, also the number of people, and the votes stay. So a vote cast on "5 or 1" can count for "4 or 1" after an edit. I picked this because the idea was "a fix keeps the votes"; to undo it, lock the people counts when a dilemma has votes. It is `PUT` (the whole dilemma), not `PATCH`. One row is in edit mode at a time: while a form is open, the other Edit buttons are disabled (from the code review: a late save closed another row's form). No transaction on the 3 updates: on SQLite it opens a second connection and blocks votes (the same reason as in `PLAN.md`).

- From `/simplify`: the script asks the server until it answers (not its log text), measures each vote until the results show, finds the answer cards by their side label, and uses no cache calls (9f9ad7a).
- From the code review (closing commit): the votes alternate Bottom and Top (all 3 votes were Top, so the switch and the lever were never measured); the mouse rests on the card before the recording (the hover look was counted in the click frame: the first vote went from 46 to 25 ms); the script refuses a port that is in use (the votes went to the other program, and the script hung); the server and Chrome start inside the cleanup block; the last long frames are read before the observer stops. Checked: 2 runs, and a run with port 4180 taken (message, exit 1, temp folder removed).

### Skipped and not checked

- Task 6: the README picture of the end screen (`docs/screenshots/results.png`) does not show the new button yet; a real phone was not checked; the simplify pass was done by me on the one new component.
- A new review: the afk review of 2026-12-10 is fresh, and its open points wait for you in `PLAN.md`.
- The Play page in light and dark after the task 4 fix: the user test checked both before it, and the fix only hides a line, with no new style.
- A real phone: the numbers come from Chrome on this PC with a slowed processor.
- `npm install` (npm 11.19 on this PC) warned that it skipped the sqlite3 install script (`npm install-scripts approve sqlite3` allows it). sqlite3 was built already, the tests pass, and CI passed on each `afk` push with a fresh install. If a fresh clone on a PC fails to load sqlite3, run that approve command.
- No stash. Test data: 89 votes in the dev database from the user test (2026-12-11, 04:15 to 04:29, 9 new player cookies); the speed script uses a temp database and removes it.
- From the user test, not fixed: a broken address like `/%E0%A4%A` gets a 400 with JSON on the built server, not the Not found page (only a typo or a script makes it); a reload in the middle of a vote saves the vote and goes on, so that dilemma's result shows only on the end screen; two clicks in the same tick from a script send 2 votes and show the "first pick counts" note (real double clicks send 1).
- Task 5: no fresh review agent, since it changes one Tailwind class; I checked the built CSS and the field in Chrome with High Contrast on and off.
- Task 4: a real phone, a screen reader and Chrome's dark mode with Dark Reader were not checked.

- Tasks 7 and 8, from the code review, not fixed (small): Edit still works on a row whose delete runs (the row goes when the delete returns); the empty-list notes are no longer read out after the last delete (the focus goes to the tab, which says "(0)"); a save on a dilemma that another tab deleted shows the 404 message, and the row stays until a reload; the 2 track updates run side by side, so a failed one can leave a half-saved dilemma (no transaction, see `PLAN.md`).
- Tasks 7 and 8, from `/simplify`, not done: the form takes a `save` function and labels from its caller in place of `isEdit` branches (5 branches now, fine at that size); the focus goes back to Edit by a DOM id, like `focusTab`; a third copy of the ID check in `admin.js`. A screen reader and a real phone were not checked.
- From `/simplify`, small, not done: the ESLint block lets every file in `scripts/` use browser globals (only the 2 in-page functions need them); the seed and server commands copy the flags of the `seed` and `start` scripts.

### Ideas

- Task 6: put the game's public address in the copied text once it is deployed, so a friend can find it (not now: in dev it would share `localhost` or a home network address).
- ChoreLog's copy of the speed script is in line with this one (its `afk` branch), and gets the paint and font wait of the closing commit too.

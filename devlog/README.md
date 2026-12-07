# Devlog

One short entry per work session, newest first. Open work is in [PLAN.md](../PLAN.md).

## 2026-12-07

- New admin page. The login is a centered card with a show and hide button for the password and clear messages for a wrong password and too many tries.
- After login, three tabs: Dilemmas, Suggestions and Add a dilemma. A delete asks first, on its row. A new dilemma goes into the list from the server answer, so both lists no longer reload.
- Split the admin page into `client/src/components/admin/`, one file per part.
- Fixed 8 findings from a code review.
- Admin page polish: the tabs fit on one line down to 320 px ("Add" on small screens), the page no longer moves sideways when a scroll bar comes or goes, and after a delete the focus goes to the next Delete button, not the top of the page.
- Votes have a rate limit: 60 a minute per IP address. Before, a script could stuff the results, because each request without a cookie is a new player.
- The admin page shows the login form when the session ends during an action, and a "Try again" button when the session check fails.
- Each option in the API has its track `position`. The Play page draws the options by it, not by array order.
- The results after a vote wait for the trolley: the delay comes from the train timing, not a copied 1.2 s.
- Split `TrackFork.jsx` (941 lines) into `client/src/components/track/`, one file per part. The drawing is the same (checked with a render before and after).
- New API tests: resume after a reload, vote categories with 5 or more votes, bad dilemma bodies, expired and wrong-role admin tokens. The rate-limit tests have their own file, so each limit starts at zero.
- README: a new structure tree, the share text, and Node.js 22.9 or newer.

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

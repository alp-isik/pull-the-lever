# Pull the Lever: plan

What comes next. Done work moves to the [devlog](devlog/README.md). Ideas that are not planned yet are in [IDEAS.md](IDEAS.md).

## Now

- **Database migrations** before the first real deploy. Today a model change means a new database, so all votes are lost. A migration is a script that changes the tables but keeps the data. Tool: sequelize-cli, the official Sequelize tool (it runs umzug inside). ChoreLog can use the same tool later.
  - Open question: sequelize-cli is not the easy path here. `server.js` and `seed.js` call `sync()`, the tests use `sync({ force: true })`, sequelize-cli needs its own config file, and the project uses ES modules. umzug alone can use the app's own sequelize and ES files with one small script. Proposal: host first, then add migrations with umzug at the first model change after the deploy.

## Next

- **Decided in the review of 2026-12-11:**
  - The click frame on a slow phone (1 to 4 frames over 17 ms at a vote, with a 4x slower processor): profile which part costs most and make it before the vote. A real phone showed no hitch.
  - helmet 9 (a major update) on its own. The minor and patch updates went in on 2026-12-11.
  - A vote that fails after the drive keeps the jump back, and a late answer shows "Saving your vote..." after the hit.
  - Shorter rounds of 10 dilemmas the player has not answered, once there are more than about 30 dilemmas.
  - The admin form says that an edit is for fixes and the votes stay.

- **"Only 0% agreed" on the end screen:** the player's own vote is in the count, so 0% is never true. It is a small number rounded down (`SummaryScreen.jsx`, also `PlayPage.jsx` and `OptionCard.jsx`; the rounding is in `services/results.js`). Show "less than 1%".
- **Decided in the review of 2026-12-16:**
  - A blank page with `npm start` over http on a home network address (a phone test): helmet's default CSP has `upgrade-insecure-requests` (`server/src/app.js`), so every file goes to https and fails. Turn it off unless `isProduction`.
  - The focus drops to `<body>` for about 1.5 s after a vote, because the picked card becomes `disabled`. Use `aria-disabled` on it (`PlayPage.jsx`, `OptionCard.jsx`).
  - Raw parser errors reach the player ("Expected property name ... at position 1", "request entity too large", from `server/src/errors.js`). Map `entity.parse.failed` and `entity.too.large` to plain messages.

- **Host the game on Railway** (Hobby, picked 2026-12-11). It needs a server, so GitHub Pages does not work.
  - Decided (2026-12-16): move from SQLite to MySQL before the deploy, on the shared database server. The cost: the vote code counts on SQLite (no transactions, `create` and not `findOrCreate`), tests on `:memory:`, a MySQL service in CI, and new tests for votes at the same time. It also removes sqlite3, so the `tar` and `node-gyp` overrides go with it.
  - Already in the code: `DATABASE_FILE` sets the SQLite path (an absolute path such as `/data/game.db` on the volume works), `PORT` sets the port, and `npm start` serves the built client from `client/dist`. With `NODE_ENV=production`, cookies get the Secure flag.
  - Still missing: a Dockerfile that installs the packages, builds the client and runs `npm start`. On Railway: the service variables `NODE_ENV=production`, `TRUST_PROXY=1`, `PORT`, `DATABASE_FILE`, `ADMIN_PASSWORD` and `JWT_SECRET`, and the database (a volume for SQLite or a MySQL template: open). One `npm run seed` on the volume after the first deploy. The live link at the top of the README. An `og:image` (1200 x 630) with the live URL.
  - The Dockerfile's base image: `node:24-alpine`, like ChoreLog, once sqlite3 is gone (mysql2 is plain JavaScript). While sqlite3 stays: `node:22-trixie-slim`. Its ready-made Linux file needs glibc 2.38, so `node:22` and `node:22-slim` (Debian 12) fail at start with "GLIBC_2.38 not found", and Alpine can break a native module.
  - Trap: the Dockerfile must also copy `client/src`, because `server/src/app.js` imports `client/src/pagePaths.js`. Without it, the server does not start.
- **The npm overrides** in the root `package.json` (2026-12-16): `tar ^8.0.2` and `node-gyp ^13.2.0` (tar 8 has a new API: node-gyp 12, which sqlite3 asks for, fails with it, and node-gyp 13.2 uses tar 8), and `uuid ^11.1.1` (the newest line with a CommonJS build, which sequelize 6 loads with `require`). Remove `tar` and `node-gyp` when sqlite3 goes, and `uuid` when sequelize takes uuid 11. Trap: a source build of sqlite3 on Windows or macOS is untested. It runs only when the ready-made download fails and a C++ compiler is there, and tar 8 ignores `sync: true` in `sqlite3/deps/extract.js`.
  - Open: semver 7.8.5 (moderate) in the shipped packages. `npm audit fix` moves it to 7.8.6.
- **Speed pass (FPS and size).** The trolley, the switch and the hit must run very clean, with no dropped frames. 60 fps at all times is the floor; the aim is the screen's refresh rate. Also make the download small. Measure first (download size, Lighthouse, Chrome DevTools Performance panel, also with CPU slowdown and on a laptop), fix the biggest cost, then measure again. A limit needs proof (a measurement or the docs).
  - Measured 2026-12-11 with `npm run speed` (a phone screen at 3x density, a 4x slower processor): the drive, the switch and the hit stay at the screen's refresh rate (most frames 4 ms). The script votes Bottom, Top, Bottom, so the switch and the lever are measured too. Each vote has a slower frame at the click, where React adds the vote's new drawing parts: 18 to 42 ms (most often 24 ms), with 1 to 4 frames over 17 ms per vote. The mouse rests on the card before the click: the hover look added about 20 ms to the click frame of the first vote (46 ms before). With the real GPU and a normal processor, votes 2 and 3 have no frame over 8 ms. The download is 95 KB of script, 6 KB of CSS and 75 KB of font (gzip).
  - The one cost left: about 0.3 s after the page shows, the browser draws the page for the first time (GPU raster of the SVG at 3x density, up to 85 ms a task). The sticker filter makes the longest task longer (85 against 54 ms), but not the total. No code fix chosen: a smaller cost needs a simpler drawing.
  - Next, if the click frame should drop under 17 ms on a slow phone: at the click, React swaps the waiting train for the driving one (each car is made again), makes the splats and the dead heads, and on a bottom vote makes the lever again. Profile which part costs most, then make it before the vote and only start it at the click.
- **Fake votes in the dev database** (`npm run seed:votes`). Remove them with `npm run seed:votes -- --remove` when real numbers count.
- **README first screen.** There are about 200 words before the first picture, and no picture shows the trolley move. Proposal: a GIF of one vote at the top, the rules as 3 bullets, and a short list of what is interesting in the code. `docs/screenshots/play.png` also shows the old answer cards.
- **Results timing.** (a) The percent on each card shows when the answer comes, before the hit: show it with the bar? (b) Count the results wait from the click, not from the server's answer, so a slow answer does not add to it.
- **Smaller choices:** client tests with Vitest and Testing Library (as in ChoreLog), first the vote flow; a LICENSE file (the repo is public with none, MIT fits); one root `shared/` folder for `pagePaths.js` and the limits; renames (`services/results.js` to `votes.js`, one name for the end screen); move `IDEAS.md` into PLAN.
- **Deeper rewrites from the 2026-12-08 review** (skipped, the current code works):
  - `ConfirmDelete.jsx` finds the next focus by walking the DOM rows. Let the list choose it from its data, so a markup change cannot break it.
- **Open choice: concentric card corners.** Where a pill sits in a card corner (Your pick, Delete, the form buttons), the card radius should be pill radius + padding + border (28 to 52 px instead of 16). Either make those cards rounder, or move the buttons off the corners. Not decided.
- **Not checked yet:** the review fixes with a real screen reader (NVDA) and on a real phone.

## Decisions

- **Zoom out waits** (2026-12-11): a track draws at most 5 people, with the real number in the label. More people in rows only with a sketch first.

- **Fixed layout on the Play page (2026-12-10).** The question box, the answer cards and the results room have fixed heights, so the track keeps one size: before and after a vote, and on every dilemma. A long question gets a smaller font, not a taller box. The track is the main element, so the cards stay small: the percent sits next to the answer, the bar runs along the card's bottom edge, and the track label has one line.
- **Review fixes (2026-12-08).** Logout: the server keeps the last logout time in memory and refuses tokens made before it, so a logout ends the admin session on every device. Only a request with a valid admin cookie can log out. After a restart an old token works again until it expires, which is accepted. Text from users loses control and text-direction characters, and a line break becomes a space. The page paths live in `client/src/pagePaths.js`, which the client and the server share. Compression with the `compression` package (MIT, by the Express team). The font is hosted in the app, not by Google: no visitor IP goes to Google. The track label shows as text on each answer card. The waiting trolley stops after 3 rocks (WCAG: motion that runs over 5 s needs a pause). Left out: vote stuffing stays accepted (see the vote limit below), `og:image` waits for the live URL.

- **Pills get optical padding.** Each pill's side padding is the wanted space plus `r × (1 − π/4)`, worked out once and written as a plain Tailwind class. The sum is next to each style in `styles.js`. After a height change, redo it.
- **The admin link shows only to the admin.** The header asks `/api/admin/session` on each page change. Players see no link, so the admin page does not invite password guesses.
- **Hosting: Railway Hobby** (2026-12-11). The game needs a running Node server and a database that lasts between deploys.
- **A vote is a plain `create`, not `findOrCreate`.** The unique key on player and dilemma blocks a second vote, and the server then returns the first one. On SQLite, `findOrCreate` opens a transaction on its own connection, so votes at the same moment locked each other: 500 errors, and a burst froze the server. Without a transaction, all queries share one connection. If a transaction comes back in the server code, test parallel votes again (`server/test/parallel-votes.test.js`).
- **Votes: 60 a minute per IP address.** Without a limit, a script without a cookie is a new player on each request and can fill the results. A real player needs a few seconds for each dilemma. Players behind one shared IP address (a school network) share the limit, so raise it if a class ever hits it.
- **An ID is a whole number or a string of digits.** Anything else gets 400. `Number()` accepted "1e0", "0x1", " 1" and [3], and threw an error on some objects.
- **Prettier `endOfLine: "auto"`, not a `.gitattributes` file.** Git on Windows (`core.autocrlf=true`) checks files out with CRLF line endings. A `.gitattributes` with `eol=lf` needs every file written again in each checkout, on both PCs. With "auto", Prettier keeps the line endings of the checkout, so the check passes on Windows and Linux without changes. Git still stores LF.

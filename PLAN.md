# Pull the Lever: plan

What comes next. Done work moves to the [devlog](devlog/README.md).

## Now

- **Database migrations** before the first real deploy. Today a model change means a new database, so all votes are lost. A migration is a script that changes the tables but keeps the data. Tool: sequelize-cli, the official Sequelize tool (it runs umzug inside). ChoreLog can use the same tool later.
  - Open question: sequelize-cli is not the easy path here. `server.js` and `seed.js` call `sync()`, the tests use `sync({ force: true })`, sequelize-cli needs its own config file, and the project uses ES modules. umzug alone can use the app's own sequelize and ES files with one small script. Proposal: host first, then add migrations with umzug at the first model change after the deploy.

## Next

- **Decided in the review of 2026-12-11:**
  - The click frame on a slow phone (1 to 4 frames over 17 ms at a vote, with a 4x slower processor). With the painted scene, see the speed pass below. A real phone showed no hitch.
  - helmet 9 (a major update) on its own. The minor and patch updates went in on 2026-12-11.
  - A vote that fails after the drive keeps the jump back, and a late answer shows "Saving your vote..." after the hit.
  - Shorter rounds of 10 dilemmas the player has not answered, once there are more than about 30 dilemmas.
  - The admin form says that an edit is for fixes and the votes stay.

- **Host the game on Railway** (Hobby, picked 2026-12-11). It needs a server, so GitHub Pages does not work.
  - Decided (2026-12-16): move from SQLite to MySQL before the deploy, on the shared database server. Sequelize stays (2026-12-17): only its dialect changes to MySQL (with mysql2), with no raw SQL, so the models keep their code. The cost: the vote code counts on SQLite (no transactions, `create` and not `findOrCreate`), tests on `:memory:`, a MySQL service in CI, and new tests for votes at the same time. It also removes sqlite3, so the `tar` and `node-gyp` overrides go with it.
  - Already in the code: `DATABASE_FILE` sets the SQLite path (an absolute path such as `/data/game.db` on the volume works), `PORT` sets the port, and `npm start` serves the built client from `client/dist`. With `NODE_ENV=production`, cookies get the Secure flag.
  - Still missing: a Dockerfile that installs the packages, builds the client and runs `npm start`. On Railway: the service variables `NODE_ENV=production`, `TRUST_PROXY=1`, `PORT`, `DATABASE_FILE`, `ADMIN_PASSWORD` and `JWT_SECRET`, and the database (a volume for SQLite or a MySQL template: open). One `npm run seed` on the volume after the first deploy. The live link at the top of the README. An `og:image` (1200 x 630) with the live URL.
  - The Dockerfile's base image: `node:24-alpine`, like ChoreLog, once sqlite3 is gone (mysql2 is plain JavaScript). While sqlite3 stays: `node:22-trixie-slim`. Its ready-made Linux file needs glibc 2.38, so `node:22` and `node:22-slim` (Debian 12) fail at start with "GLIBC_2.38 not found", and Alpine can break a native module.
  - Trap: the Dockerfile must also copy `client/src`, because `server/src/app.js` imports `client/src/pagePaths.js`. Without it, the server does not start.
- **The npm overrides** in the root `package.json` (2026-12-16): `tar ^8.0.2` and `node-gyp ^13.2.0` (tar 8 has a new API: node-gyp 12, which sqlite3 asks for, fails with it, and node-gyp 13.2 uses tar 8), and `uuid ^11.1.1` (the newest line with a CommonJS build, which sequelize 6 loads with `require`). Remove `tar` and `node-gyp` when sqlite3 goes, and `uuid` when sequelize takes uuid 11. Trap: a source build of sqlite3 on Windows or macOS is untested. It runs only when the ready-made download fails and a C++ compiler is there, and tar 8 ignores `sync: true` in `sqlite3/deps/extract.js`.
  - Open: semver 7.8.5 (moderate) in the shipped packages. `npm audit fix` moves it to 7.8.6.
- **Speed pass (FPS and size).** The trolley, the switch and the hit must run very clean, with no dropped frames. 60 fps at all times is the floor; the aim is the screen's refresh rate. Also make the download small. Measure first (download size, Lighthouse, Chrome DevTools Performance panel, also with CPU slowdown and on a laptop), fix the biggest cost, then measure again. A limit needs proof (a measurement or the docs).
  - Measured 2026-12-18 with `npm run speed` (a phone screen at 3x density, a 4x slower processor), the switch and buffer stop scene (round 3), 3 runs: first paint 284 to 324 ms. Download: 99 KB of script, 7 KB of CSS, 75 KB of font, and 295 KB of images (329 in round 2). The drives and the hits stay smooth. Vote 1 (a pull) has 3 frames over 17 ms: the click (about 33 ms), one in the switch's swing (about 29 ms) and one of 58 to 71 ms about 200 ms after the click (round 2: one click frame of 63 to 75 ms). Votes 2 and 3: 25 to 33 ms. The click on "Next dilemma" after a pull is 58 to 71 ms (it draws one more tile and the old switch; round 2: 33 to 58 ms), after a leave 33 to 42 ms.
  - Where the click goes (a trace of vote 1 with the first painted scene): script (React and the start of the animations) and one GPU task that draws the painted images at 3x density for the first time in their new place.
  - Next, if the click frame should drop under 17 ms on a slow phone: find out which images the GPU task draws again, and what the frame of about 70 ms 200 ms after a pull is (maybe the decode of the next tile).
- **Demo votes in the dev database** (`npm run seed:votes`). Remove them with `npm run seed:votes -- --remove` when real numbers count. The README pictures use them.
- **README first screen.** There are about 200 words before the first picture, and no picture shows the trolley move. Proposal: a GIF of one vote at the top (the switch moves and the trolley takes the bend, then the result), the rules as 3 bullets, and a short list of what is interesting in the code.
- **Results timing.** (a) The percent on each card shows when the answer comes, before the hit: show it with the bar? (b) Count the results wait from the click, not from the server's answer, so a slow answer does not add to it.
  - It broke the fixed layout at 390 x 844 when the answer was "Pull the lever": the label wrapped when the score came. With "Pull it" and the smaller phone card it stays on one line at 390 px. Check again at 360 and 393 px, and keep room for the widest score before the vote.
- **Layout bugs on small screens.** Check them again after the answer card work.
  - A consequence is cut off: dilemma 17 at 360 x 640 shows "1 person, and yo…" on the choice. Try a short caption, like "1 + your trial", and check it at 320 px.
- **Painted scene, round 4** (feedback 2026-12-18, plan first):
  - Bug: after a pull, the tram backs out of the side track and then drives the main track over the people who were saved.
  - Bug: the answer cards still take a click while the tram drives, so a player can skip the drive and click through the game. Lock the cards from the click until the next dilemma is ready.
  - Staircase tracks in place of the back out: the tram never reverses. "Do nothing" drives on straight. A pull takes the lower track, and that track runs on straight as the main track of the next dilemma, with a new lower track below it. The camera steps down with the tram, so the move looks seamless.
  - New painted track and switch: the current rails and switch look bad. A new painted sheet first, then cut it.
  - Center the people: the group on the other track lines up with the middle of the group on the main track (1 person under the middle of 5, 2 people centred under them).
  - Open: an overhead tram wire. Round 3 cut the pantograph and drew no wire (see Decisions).
- **Painted scene, open points:**
  - The loop (dilemma 5) and the trapdoor (dilemma 7) show as plain tracks. Their special parts are not drawn. They need a panorama part (or a sprite) for the loop track and the trapdoor, and their own route in `geometry.js`. The side track now ends at a buffer stop, so the loop needs its own track that comes back.
  - Night tiles: paint after the limit resets. The day tiles of round 3 have low, flat hills at both edges, so their outlines join. The night tiles do not follow that, so their hill outlines still jump where two tiles meet. Paint them again from the day tiles, with the same flat edges.
  - The drive on after a pull takes about 4.8 seconds (back out, the switch swings back, drive on), after a leave about 1.3. The next dilemma can be answered at once, which ends the drive. If it feels slow: a higher top speed for the drive on.
  - Tall phones (390 x 844) have free room above and below the scene. At 320 x 568 the scene is small (about 113 px tall). Options: a taller crop for phones, or a smaller question font there.
  - The lever icon on the answer cards is busy at small sizes. Maybe a simpler painted icon.
  - The existing dev database keeps the old answer texts ("Do nothing", "Pull the lever"). A new `npm run seed` has the new ones. A migration (see Now) can rename them.
  - Still to do from the look: a lever that feels good (motion lines, a buzz on a phone, buttons that sink on a tap), the end screen as a train ticket, progress like a metro line map. Maybe, after a mockup: the result percent at the end of each track.
- **Small items from the review of 2026-12-17:** a "<1%" option shows an empty bar (`OptionCard.jsx`: maybe give it a sliver); 4 submit buttons turn `disabled` while they send, so the keyboard focus drops (`SuggestPage.jsx`, `LoginForm.jsx`, `DilemmaForm.jsx`, `ConfirmDelete.jsx`: check each in a browser first).
- **Smaller choices:** client tests with Vitest and Testing Library (as in ChoreLog), first the vote flow; one root `shared/` folder for `pagePaths.js` and the limits; renames (`services/results.js` to `votes.js`, one name for the end screen).
- **Deeper rewrites from the 2026-12-08 review** (skipped, the current code works):
  - `ConfirmDelete.jsx` finds the next focus by walking the DOM rows. Let the list choose it from its data, so a markup change cannot break it.
- **Open choice: concentric card corners.** Where a pill sits in a card corner (Your pick, Delete, the form buttons), the card radius should be pill radius + padding + border (28 to 52 px instead of 16). Either make those cards rounder, or move the buttons off the corners. Not decided.
- **Not checked yet:** the review fixes with a real screen reader (NVDA) and on a real phone.
- **Ideas** (not planned yet):
  - Party mode: friends join a room with a code, each on their own phone. All vote live on the same dilemma, with a timer (for example 30 seconds), and the majority pulls the lever. Needs live sync between the phones (WebSockets). Open: what happens on a tie.
  - Zoom out: show the real number of people on a track, for example 100, with smaller people when there are many. It waits (see Decisions).

## Decisions

- **The look: a painted wooden toy world** (2026-12-17). A painted panorama (day and night) with painted sprites on top: the tram in 4 angles, the player doll at a railway lever in 4 frames, peg dolls with a worried and a crying face, dolls for known roles, and dead dolls with painted blood. Painted beat a flat SVG drawing and a three.js 3D scene on feel.
- **One long track** (2026-12-18): the panorama has 3 tiles that join into a loop, and each dilemma has the next tile. The camera follows the tram, and "Next dilemma" drives it on to the next tile. Metal rails on wooden sleepers, laid by `scripts/cut-sprites.js` along the routes in `geometry.js`, so the art and the motion always match. With reduced motion, each move is an instant cut.
- **Two tracks that stay apart** (round 3, 2026-12-18): the side track ends at a buffer stop, so the two ways read as two ways (a side track that joined the main track again read as one track). The switch is a stub switch: a short piece of rails swings with the lever, drawn in code from the same rail image, so the tram visibly takes the other track. From the side track the tram backs out, the switch swings back, and it drives on. The player doll stands only at the current switch: the one at the switch the tram leaves fades out.
- **No overhead wire, no pantograph** (2026-12-18): the script cuts the pantograph off the tram, like a battery toy. A painted wire would have to follow both tracks and the moving switch.
- **One art style for everything** (2026-12-17): each part of the game follows the painted toy look, also the deaths, the lever and the motion. A part from the old flat look gets a painted version.
- **Faces and blood** (2026-12-17): nobody smiles when someone dies. After the first hit, the dolls that are left cry, never look relieved. The blood stays: it is part of the joke. No face on the tram, no confetti at the result, and the home page stays a hub.
- **The answers are "Leave it" and "Pull it"** (2026-12-17), each with a small lever icon in its position. The API field names (`doNothing`, `pullTheLever`) stay.
- **Dolls come from the track label** (2026-12-17): `client/src/components/scene/cast.js` matches words such as "surgeon" or "robbers". No new database field.

- **No license, on purpose** (2026-12-17), like the other portfolio repos. People can read the code and learn from it, but not copy it into their own product. MIT would let anyone copy the game and run it as a competitor.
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

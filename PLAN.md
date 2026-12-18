# Pull the Lever: plan

What comes next. Done work moves to the [devlog](devlog/README.md).

## Now

- **Finish the look, then the README, once** (2026-12-18). The steps that change a picture come first, in this order. No new README pictures before step 4.
  1. **The questions first, then their tracks** (2026-12-18). No special track is drawn before the set is final, so no art is made for a question that goes.
     - What makes a good question: the 6 rules in `CLAUDE.md`.
     - **The set, in this order** (all 21 approved, being built). A text has at most 130 characters, a label at most 16.
       1. Five people, or one person. Credit: Philippa Foot, 1967, and Judith Jarvis Thomson, 1985.
       2. An old lady, or a baby. Credit: based on the Moral Machine, 2018.
       3. The same baby, but now the old lady is your grandma.
       4. Three strangers, or three other strangers. Do you touch the lever at all?
       5. Three railway workers, or three prisoners who work on the track.
       6. Three people who ran across on red, or two who waited for green. Moral Machine.
       7. Two workers, or a teenager on his phone who ignored the signs. Credit: based on Judith Jarvis Thomson, 1976.
       8. A homeless man, or a rich CEO. Moral Machine.
       9. A teacher, a nurse and a firefighter, or one scientist who is close to a cure for cancer.
       10. A mom, a dad and their little kid, or five adults who do not know each other.
       11. Two strangers, or your dog. Moral Machine.
       12. One stranger, or a bag with a million dollars that is yours if it survives.
       13. One stranger, or your ex's new car, parked on the side track.
       14. One stranger, or your boss.
       15. Two people or one. Nobody will ever know that you were here.
       16. Four people who do not see the trolley, or one who looks at you and begs you not to.
       17. Five strangers, or your mom.
       18. The same, but she shouts: "Pull it!"
       19. Three people on the track, or derail the trolley and kill the two passengers. Moral Machine.
       20. Five strangers. The lever is on the side track, and so are you. Credit: based on Judith Jarvis Thomson, 2008. The player stands on the side track with the lever, so "you" are in the picture once.
       21. Question 1 again: the same answer?
     - **Cut, with the reason:** the loop and the trapdoor (need too much explaining), your town or far away (not personal), ten years in prison, ten years of your life and 40 minutes late (not a thing on a track), the man who tied them there (why is he on the other track?), a man who waves (changes nothing), "you told him it was safe" and "someone you saved before" (no context), the person who saved your life (does not hit), photos and messages (not on a track), 10 or 9 and 100 or your mother (more than 5), boxes and coin flips (chance).
     - **The Moral Machine** (2026-12-18) is the MIT study of who a self-driving car should save (Awad and others, Nature, 2018). Its pairs fit the game, in our own words. Not used: men or women, and body weight. Absurd Trolley Problems has some of the same pairs (old people or a baby, the best friend, the worst enemy): no text may be close to it.
     - The tracks, after that: the derailed tram, the parked car, the bag, the dog, and the lever on the side track. Each needs a sprite or its own drive, and the new dolls need their 4 pictures.
  2. **The scene's art.** Paint the night tiles again from the day tiles, with the same flat hill edges: their outlines still jump where two tiles meet. Only the far hills of a tile are used (above row 272). Maybe a few painted daisies and grass tufts as sprites on the plain felt.
     - The hands go up in 3 painted steps between calm and worried (a quarter, half, three quarters), about 0.06 seconds each, and down the same way. Each doll starts a moment after the one next to it. All the dolls get them, and the player on the side track too.
     - New clothes for every doll (see Decisions, "One standard for every doll"): 5 sheets in 7 states.
     - The player gets better clothes than the plain yellow smock: a hoodie with two strings, jeans and white sneakers. The hoodie is light gray: a dark gray one fades into the track at night, and a red one into the lever. The `you` doll (red hair, blue) becomes the same person as the player, so the player dies as itself on the side track: 4 player frames and 4 `you` pictures.
  3. **The page around the scene.**
     - Results timing: the percent on each card shows when the answer comes, before the hit. Show it with the bar? Count the results wait from the click, not from the server's answer, so a slow answer does not add to it.
     - Phones: at 390 x 844 there is free room above and below the scene, and at 320 x 568 the scene is about 113 px tall. Options: a taller crop for phones, or a smaller question font there.
     - The lever icon on the answer cards is busy at small sizes. Maybe a simpler painted icon.
     - A lever that feels good (motion lines, a buzz on a phone, buttons that sink on a tap), the end screen as a train ticket, progress like a metro line map. Maybe, after a mockup: the result percent at the end of each track.
  4. **The README, with one command.** A script (`npm run readme:pictures`) starts the built game with a fresh database in memory and fixed, realistic votes, and takes every picture. So a later change costs one run, and no picture depends on the dev database.
     - The first screen has about 200 words before the first picture, and no picture shows the tram move. Proposal: a GIF of one vote at the top (the lever moves, the tram takes the turnout, then the result), the rules as 3 bullets, and a short list of what is interesting in the code.
  5. **The deploy** (Railway, see Next) adds only the live link and the `og:image` to the README.
- **Database migrations** after the first deploy, at the first model change (decided 2026-12-18). Today a model change means a new database, so all votes are lost. A migration is a script that changes the tables but keeps the data. Tool: umzug, the small library that runs migration scripts in order and records in a table which ones ran (sequelize-cli runs it inside).
  - Why umzug alone and not sequelize-cli: `server.js` and `seed.js` call `sync()`, the tests use `sync({ force: true })`, sequelize-cli needs its own config file, and the project uses ES modules. umzug uses the app's own Sequelize connection and ES files with one small script. ChoreLog can use the same setup later.

## Next

- **Decided in the review of 2026-12-11:**
  - The click frame on a slow phone (1 to 4 frames over 17 ms at a vote, with a 4x slower processor). With the painted scene, see the speed pass below. A real phone showed no hitch.
  - helmet 9 (a major update) on its own. The minor and patch updates went in on 2026-12-11.
  - A vote that fails after the drive keeps the jump back, and a late answer shows "Saving your vote..." after the hit.
  - Shorter rounds of 10 dilemmas the player has not answered, once there are more than about 30 dilemmas.
  - The admin form says that an edit is for fixes and the votes stay.

- **The question rules on the Suggest page** (2026-12-18): show the rules of a good question (`CLAUDE.md`) to the player before they send one in, short and in plain words, with one good and one bad example. Open: a small list above the text box, or behind a "What makes a good question?" line on a phone.

- **Host the game on Railway** (Hobby, picked 2026-12-11). It needs a server, so GitHub Pages does not work.
  - Decided (2026-12-16): move from SQLite to MySQL before the deploy, on the shared database server. Sequelize stays (2026-12-17): only its dialect changes to MySQL (with mysql2), with no raw SQL, so the models keep their code. The cost: the vote code counts on SQLite (no transactions, `create` and not `findOrCreate`), tests on `:memory:`, a MySQL service in CI, and new tests for votes at the same time. It also removes sqlite3, so the `tar` and `node-gyp` overrides go with it.
  - Already in the code: `DATABASE_FILE` sets the SQLite path (an absolute path such as `/data/game.db` on the volume works), `PORT` sets the port, and `npm start` serves the built client from `client/dist`. With `NODE_ENV=production`, cookies get the Secure flag.
  - Still missing: a Dockerfile that installs the packages, builds the client and runs `npm start`. On Railway: the service variables `NODE_ENV=production`, `TRUST_PROXY=1`, `PORT`, `DATABASE_FILE`, `ADMIN_PASSWORD` and `JWT_SECRET`, and the database (a volume for SQLite or a MySQL template: open). One `npm run seed` on the volume after the first deploy. The live link at the top of the README. An `og:image` (1200 x 630) with the live URL.
  - The Dockerfile's base image: `node:24-alpine`, like ChoreLog, once sqlite3 is gone (mysql2 is plain JavaScript). While sqlite3 stays: `node:22-trixie-slim`. Its ready-made Linux file needs glibc 2.38, so `node:22` and `node:22-slim` (Debian 12) fail at start with "GLIBC_2.38 not found", and Alpine can break a native module.
  - Trap: the Dockerfile must also copy `client/src`, because `server/src/app.js` imports `client/src/pagePaths.js`. Without it, the server does not start.
- **The npm overrides** in the root `package.json` (2026-12-16): `tar ^8.0.2` and `node-gyp ^13.2.0` (tar 8 has a new API: node-gyp 12, which sqlite3 asks for, fails with it, and node-gyp 13.2 uses tar 8), and `uuid ^11.1.1` (the newest line with a CommonJS build, which sequelize 6 loads with `require`). Remove `tar` and `node-gyp` when sqlite3 goes, and `uuid` when sequelize takes uuid 11. Trap: a source build of sqlite3 on Windows or macOS is untested. It runs only when the ready-made download fails and a C++ compiler is there, and tar 8 ignores `sync: true` in `sqlite3/deps/extract.js`.
  - Open: semver 7.8.5 (moderate) in the shipped packages. `npm audit fix` moves it to 7.8.6.
- **Speed pass (FPS and size).** The trolley, the switch and the hit must run very clean, with no dropped frames. 60 fps at all times is the floor; the aim is the screen's refresh rate. Also make the download small. Measure first (download size, Lighthouse, Chrome DevTools Performance panel, also with CPU slowdown and on a laptop), fix the biggest cost, then measure again. A limit needs proof (a measurement or the docs).
  - Measured 2026-12-18 with `npm run speed` (a phone screen at 3x density, a 4x slower processor), the staircase scene (round 4), 3 runs: first paint 332 to 336 ms (round 3: 284 to 324). Download: 99 KB of script, 7 KB of CSS, 75 KB of font, and 259 KB of images (round 3: 295). The drives and the hits stay smooth. Vote 1 (a pull) has 3 frames over 17 ms right after the click, the slowest 63 to 83 ms (round 3: 3 frames, 58 to 71 ms). Votes 2 and 3: 29 to 38 ms (round 3: 25 to 33). The click on "Next dilemma" after the first pull is 75 to 83 ms, almost all script (React draws the new scene with 2 tiles of tracks; round 3: 58 to 71 ms), after the second pull 50 to 58 ms, after a leave 37 to 46 ms (round 3: 33 to 42).
  - With the 4 pictures for each doll (2026-12-18, 3 runs): first paint 264 to 280 ms, 302 KB of images (260 right before). The votes and the drives are as smooth as before, but one of the 3 drives after vote 3 had a frame of 75 ms (50 ms at most before). The first time the player points at an answer takes 8 to 13 ms in 8 of 9 runs, and 54 ms in one cold run.
  - Where the click goes (a trace of vote 1 with the first painted scene): script (React and the start of the animations) and one GPU task that draws the painted images at 3x density for the first time in their new place.
  - Next, if the click frame should drop under 17 ms on a slow phone: find out which images the GPU task draws again, and what the frame of about 70 ms 200 ms after a pull is (maybe the decode of the next tile).
- **Demo votes in the dev database** (`npm run seed:votes`). Remove them with `npm run seed:votes -- --remove` when real numbers count.
- **An overhead tram wire:** consider it when the look is stable.
- **Old answer texts:** the existing dev database keeps "Do nothing" and "Pull the lever". A new `npm run seed` has the new ones. A migration (see Now) can rename them.
- **The delete question runs off its card on a phone** (found 2026-12-18): at 390 and 320 px, "Delete this dilemma and its votes?" starts left of the card edge, so its start is cut off. Cause: the question's group in `ConfirmDelete.jsx` uses `rowActions`, which has `shrink-0`, so the text does not wrap.
- **Small items from the review of 2026-12-17:** a "<1%" option shows an empty bar (`OptionCard.jsx`: maybe give it a sliver); 4 submit buttons turn `disabled` while they send, so the keyboard focus drops (`SuggestPage.jsx`, `LoginForm.jsx`, `DilemmaForm.jsx`, `ConfirmDelete.jsx`: check each in a browser first).
- **Smaller choices:** client tests with Vitest and Testing Library (as in ChoreLog), first the vote flow; one root `shared/` folder for `pagePaths.js` and the limits; renames (`services/results.js` to `votes.js`, one name for the end screen).
- **Deeper rewrites from the 2026-12-08 review** (skipped, the current code works):
  - `ConfirmDelete.jsx` finds the next focus by walking the DOM rows. Let the list choose it from its data, so a markup change cannot break it.
- **Not checked yet:** the review fixes with a real screen reader (NVDA) and on a real phone.
- **Ideas** (not planned yet):
  - Pick a set on the home page (2026-12-18): "The classics", or the questions that players sent in and the admin approved. It comes after the new questions. Each dilemma then needs a set in the database and the admin form, the progress ("Dilemma 1 of 8") and the verdict count per set, and a set with few questions does not show.
  - The tram takes both tracks and hits everyone (2026-12-18), like the old "multi-track drifting" meme. Maybe as a secret: pull the lever at the last moment, while the tram is on the switch. Open: does it count as a vote? It needs its own drive, with the tram sideways.
  - Derail the tram (2026-12-18), as one question and not as a third answer: "Pull the lever and the trolley derails. The five live, the driver dies." So the votes keep two answers. After the crash, the wreck stays behind and a new tram drives in at the next switch, so the long track goes on.
  - Party mode: friends join a room with a code, each on their own phone. All vote live on the same dilemma, with a timer (for example 30 seconds), and the majority pulls the lever. Needs live sync between the phones (WebSockets). Open: what happens on a tie.
  - Zoom out: show the real number of people on a track, for example 100, with smaller people when there are many. It waits (see Decisions).

## Decisions

- **One standard for every doll** (2026-12-18), the player and the people on the tracks: real clothes as on the player. A top that ends at the hips, trousers or jeans (shorts on a child), and real shoes with soles. No bell-shaped smock and no bare wooden legs. Every state (calm, the 3 steps of the hands, worried, crying, dead) exists for every doll. A change to the look of one doll goes to all of them. A baby and a dog are the only exceptions. They are dolls, but nothing breaks realism: tears run under the glasses, a mask covers what is behind it, a held thing stays in the hand or falls.
- **At most 5 people on a track, also in the text of a starter question** (2026-12-18). More looks crowded, and a label with 100 over 5 dolls does not match the picture. So "10 people or 9" and "100 people or your mother" go. Both tracks can have 5. Also no chance in a question (a mystery box, a coin flip): the player knows who dies.
- **Short track labels** (2026-12-18): a starter label fits its card at 320 px, such as "1 + your trial". The question above tells the rest. `npm run test:cards` checks every starter label. A label from the admin form can still be cut.

- **Card corners stay as they are** (2026-12-18): a pill in a card corner (Your pick, Delete, the form buttons) keeps the 16 px card radius. The rule "card radius = pill radius + padding + border" would give 28 to 52 px, but the buttons look right as they are.
- **The look: a painted wooden toy world** (2026-12-17). A painted panorama (day and night) with painted sprites on top: the tram in 4 angles, the player doll at a railway lever in 4 frames, peg dolls and dolls for known roles, each calm, worried, crying and dead, with painted blood. Painted beat a flat SVG drawing and a three.js 3D scene on feel.
- **One long track** (2026-12-18): the panorama has 3 tiles that join into a loop, and each dilemma has the next tile. The camera follows the tram, and "Next dilemma" drives it on to the next tile. With reduced motion, each move is an instant cut.
- **Tracks drawn by the scene, not painted into the tiles** (round 4, 2026-12-18): the tiles give only the far hills. The ground is one repeated felt piece, and the tracks are painted parts placed from `geometry.js`: a straight piece of 3 sleepers repeated, a turnout and a buffer stop. The routes in `geometry.js` follow the painted turnout, so the art and the motion match. Why: the staircase moves the tracks, and the tiles then need no new paint.
- **Staircase tracks** (round 4, 2026-12-18): the lower track never joins the main track again (a side track that joined again read as one track), and the tram never reverses. After a pull, the lower track runs on as the main track of the next dilemma, one step lower. The camera steps down with the tram, while the far hills stay: the ground slides under them, and the track not taken goes behind them. That track ends at a buffer stop, which shows only after the vote. The switch is a painted turnout that does not move: its blades would move about 2 px on a screen. The lever and the tram's way show the choice. The player doll stands only at the current switch: the one at the switch the tram leaves fades out.
- **The answers are locked during each drive** (round 4, 2026-12-18): from the vote until the tram waits at the next switch, so a fast click can not skip a drive. `aria-disabled`, not `disabled`, so the keyboard focus stays.
- **The dolls stand around one middle** (round 4, 2026-12-18): the smaller group on one track stands under the middle of the bigger group on the other.
- **The dolls have arms, hands and shoes** (2026-12-18): short arms with sleeves and simple wooden hands. The arms hang down when a doll is calm, and the hands go up when it is worried. Why: a doll is about 90 px tall on a laptop, and raised hands show fear at that size, better than the face alone.
- **The dolls react before the vote** (2026-12-18): calm at first, worried while the player points at the answer that hits them (the mouse, the keyboard focus, or a finger that goes down), and calm again after it. They no longer grow: the raised hands say enough, and bigger dolls would touch in a row of 5.
- **Every doll dies as itself** (2026-12-18): each of the 18 dolls has a calm, a worried, a crying and a dead picture, with no shared dead dolls. A new doll needs all 4. The child and the pregnant doll get only a little blood.
- **No overhead wire, no pantograph** (2026-12-18): the script cuts the pantograph off the tram, like a battery toy. A painted wire would have to follow both tracks and the moving switch.
- **One art style for everything** (2026-12-17): each part of the game follows the painted toy look, also the deaths, the lever and the motion. A part from the old flat look gets a painted version.
- **Faces and blood** (2026-12-17): nobody smiles when someone dies. After the first hit, the dolls that are left cry, never look relieved. The blood stays: it is part of the joke. No face on the tram, no confetti at the result, and the home page stays a hub.
- **The answers are "Leave it" and "Pull it"** (2026-12-17), each with a small lever icon in its position. The API field names (`doNothing`, `pullTheLever`) stay.
- **Dolls come from the track label** (2026-12-17): `client/src/components/scene/cast.js` matches words such as "surgeon" or "robbers". No new database field.

- **No license, on purpose** (2026-12-17), like the other portfolio repos. People can read the code and learn from it, but not copy it into their own product. MIT would let anyone copy the game and run it as a competitor.
- **Zoom out waits** (2026-12-11): a track draws at most 5 people, with the real number in the label. More people in rows only with a sketch first.

- **Fixed layout on the Play page (2026-12-10).** The question box, the answer cards and the results room have fixed heights, so the track keeps one size: before and after a vote, and on every dilemma. A long question gets a smaller font, not a taller box. The track is the main element, so the cards stay small: the percent sits next to the answer, the bar runs along the card's bottom edge, and the track label has one line. Under 390 px wide the cards drop the lever icon, so the answer and "100%" fit in one row (2026-12-18).
- **Review fixes (2026-12-08).** Logout: the server keeps the last logout time in memory and refuses tokens made before it, so a logout ends the admin session on every device. Only a request with a valid admin cookie can log out. After a restart an old token works again until it expires, which is accepted. Text from users loses control and text-direction characters, and a line break becomes a space. The page paths live in `client/src/pagePaths.js`, which the client and the server share. Compression with the `compression` package (MIT, by the Express team). The font is hosted in the app, not by Google: no visitor IP goes to Google. The track label shows as text on each answer card. The waiting trolley stops after 3 rocks (WCAG: motion that runs over 5 s needs a pause). Left out: vote stuffing stays accepted (see the vote limit below), `og:image` waits for the live URL.

- **Pills get optical padding.** Each pill's side padding is the wanted space plus `r × (1 − π/4)`, worked out once and written as a plain Tailwind class. The sum is next to each style in `styles.js`. After a height change, redo it.
- **The admin link shows only to the admin.** The header asks `/api/admin/session` on each page change. Players see no link, so the admin page does not invite password guesses.
- **Hosting: Railway Hobby** (2026-12-11). The game needs a running Node server and a database that lasts between deploys.
- **A vote is a plain `create`, not `findOrCreate`.** The unique key on player and dilemma blocks a second vote, and the server then returns the first one. On SQLite, `findOrCreate` opens a transaction on its own connection, so votes at the same moment locked each other: 500 errors, and a burst froze the server. Without a transaction, all queries share one connection. If a transaction comes back in the server code, test parallel votes again (`server/test/parallel-votes.test.js`).
- **Votes: 60 a minute per IP address.** Without a limit, a script without a cookie is a new player on each request and can fill the results. A real player needs a few seconds for each dilemma. Players behind one shared IP address (a school network) share the limit, so raise it if a class ever hits it.
- **An ID is a whole number or a string of digits.** Anything else gets 400. `Number()` accepted "1e0", "0x1", " 1" and [3], and threw an error on some objects.
- **Prettier `endOfLine: "auto"`, not a `.gitattributes` file.** Git on Windows (`core.autocrlf=true`) checks files out with CRLF line endings. A `.gitattributes` with `eol=lf` needs every file written again in each checkout, on both PCs. With "auto", Prettier keeps the line endings of the checkout, so the check passes on Windows and Linux without changes. Git still stores LF.

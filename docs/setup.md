# Setup, commands and security

Back to the [README](../README.md).

## Get started

You need Node.js 22.22 or newer: React Router 8 asks for it. CI runs on Node.js 22.22 and 24.

1. Install the packages:

   ```bash
   npm install
   ```

2. Copy `.env.example` to `.env`. Fill in `ADMIN_PASSWORD` (at least 12 characters) and `JWT_SECRET` (at least 32 characters). The server does not start with shorter values. The other settings are optional:
   - `NODE_ENV`: set it to `production` on the live server. See [Production](#production).
   - `PORT`: the API port. The default is 3000.
   - `DATABASE_FILE`: where the SQLite file goes, from the `server` folder. The default is `data/game.db`.
   - `TRUST_PROXY`: how many proxies stand in front of the server. Not needed for local work, but the live server does not start without it. See [The first deploy](#the-first-deploy).

3. Add the starter dilemmas to the database:

   ```bash
   npm run seed
   ```

4. Start the server and the client:

   ```bash
   npm run dev
   ```

5. Open http://localhost:5173.

## The admin page

Players see no link to the admin page. Open http://localhost:5173/admin and log in with `ADMIN_PASSWORD` (there is no username). While you are logged in, an Admin link shows in the header of the other pages. The page has four tabs:

- **Dilemmas:** every dilemma in play order. Edit one in its own row: the text and both tracks change, and its votes stay. An edit is for fixes: a starter dilemma with a new track label or another number of people loses its credit and its line on the end screen. Or delete one from the game. This also deletes its votes.
- **Suggestions:** the players' ideas, oldest first. Delete one when you are done with it.
- **Reports:** the problems that players reported, oldest first, each with the facts that came with it. The dilemma number is its place in the list now. Delete one when you are done with it.
- **Add a dilemma:** write the text, then say who is on the "Leave it" track and on the "Pull it" track.

A delete asks first, on its own row.

## Commands

Run these from the project root.

| Command                   | What it does                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| ------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run dev`             | Starts the API on port 3000 and the client on port 5173.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `npm run seed`            | Adds the starter dilemmas, but only if the database is empty.                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `npm run seed:votes`      | Adds demo votes, so the results look like a busy game. Each split lies near a published survey result where one exists, else near an estimate. Run it again for new numbers. `npm run seed:votes -- --remove` removes them. Not in production.                                                                                                                                                                                                                                                                                           |
| `npm test`                | Runs the tests of the server and the client, on separate test databases, never yours.                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| `npm run test:vote`       | Checks keyboard focus (also while a form sends), rare vote shares (“<1%”, “>99%”) and the note when the first dilemma comes back. It needs Google Chrome. Run `npm run build` first. It uses a database in memory.                                                                                                                                                                                                                                                                                                                       |
| `npm run test:pages`      | Checks the pages around the game: where the focus and the scroll go, a server that is slow, down or not ours, what the Play page asks for before the app is there, a browser without cookies, the button of the front page, playing again, sharing the verdict, the forms while they send, and the admin page. It needs Google Chrome. Run `npm run build` first. It uses a database in memory.                                                                                                                                          |
| `npm run test:cards`      | Checks the Play page: a vote never changes the size of the answer cards on phones or of the scene on any screen, with and without a credit. Every word of the answers fits, also on a small window, at a zoom of 200% and with a big browser font. There is no hole between the scene and what is under it, also on the front page. It needs Google Chrome. Run `npm run build` first. It uses a database in memory.                                                                                                                     |
| `npm run test:faces`      | Checks the dolls' faces: calm, scared when you point at their answer (mouse, keyboard, finger), relieved when you point away, with the eyes on the tram from the vote to the hit, and crying or shocked after it, with no jump between them. The faces change one doll after the other, and the hands of the passengers go up and down in steps. Also that a point or a vote before every picture has loaded never shows an empty doll. It needs Google Chrome. Run `npm run build` first. It uses a database in memory.                 |
| `npm run test:acts`       | Checks the one who begs and the mom who shouts: their faces from the first frame to the hit, how much they wriggle, and that they never breathe out. The speech bubble comes after the tram, covers no doll, tram or edge on 7 screen sizes, can be read by day and by night, and goes at the vote. The same tracks in a question from the admin show nothing of it. It needs Google Chrome. Run `npm run build` first. It uses a database in memory.                                                                                    |
| `npm run test:tied`       | Checks the people on the tracks: they lie with the body between the rails and the soles over the near one, on a phone and a laptop. They try to get loose and rest, wriggle much more while they are scared, still harder after the vote, and stop at the hit. With reduced motion they lie still. The player, the passengers and the things are not tied. It needs Google Chrome. Run `npm run build` first. It uses a database in memory.                                                                                              |
| `npm run test:photo`      | Checks the group photo of the end screen: everyone the player hit stands on it, the board counts them, and nobody is cut off on 5 screen sizes. Also when its pictures load, what a screen reader hears, the labels from the admin page and the picture to share. It needs Google Chrome. Run `npm run build` first. It uses a database in memory.                                                                                                                                                                                       |
| `npm run test:turnout`    | Checks the switch blades that turn with the lever: the tram always has both rails under it, the open blade leaves a gap on the other track, the tips move a third of the width of a track, and the blades are in their place before the tram sets off. Also after a vote that failed, on the tile before and with reduced motion. It needs Google Chrome. Run `npm run build` first. It uses a database in memory.                                                                                                                       |
| `npm run test:hit`        | Checks the hit on both tracks, with 1 and 5 dolls, on 5 screen sizes and for every role, thing, the player on the track and the derailed tram: the tram touches each one, the flight ends on its own dead doll, and all of it stays in the scene. It needs Google Chrome. Run `npm run build` first. It uses a database in memory.                                                                                                                                                                                                       |
| `npm run test:tram`       | Checks the change of the trolley, on the front page and on a question: a click, a tap, Enter or Space brings the one of the next city, in the order of the list, and the game has it too. Also that its picture loads only when the player comes near, that no trolley drives over the people, and that it changes at once with reduced motion. An answer in the middle of a change counts, waits for the new trolley, and gets its results at the hit. It needs Google Chrome. Run `npm run build` first. It uses a database in memory. |
| `npm run test:backdrops`  | Checks what lies behind the tracks: the city of the trolley, or the hills, by day and by night, and that no other picture loads. It changes with the trolley on the front page and on a question, after a derail and in a new game, and never before its picture is there. Water and borders never end in a cut where two places meet. It needs Google Chrome. Run `npm run build` first. It uses a database in memory.                                                                                                                  |
| `npm run test:sounds`     | Checks which sound starts and when: the voices (mouse, keyboard, finger), the drive, the derail, the music, the sound button, the volume slider, a hidden tab, and a game without its sound files. Chrome is muted. It needs Google Chrome. Run `npm run build` first. It uses a database in memory.                                                                                                                                                                                                                                     |
| `npm run build`           | Builds the client into `client/dist`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| `npm start`               | Starts the server. It also serves `client/dist` if it exists.                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `npm run format`          | Formats every file with Prettier.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| `npm run lint`            | Checks the code for likely bugs with ESLint.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `npm run speed`           | Measures the speed of the Play page on a slow phone: load, download sizes (also the images of the first dilemma with each trolley, by day and by night) and the frames of 3 votes and of the derailed tram. It needs Google Chrome. Run `npm run build` first.                                                                                                                                                                                                                                                                           |
| `npm run readme:pictures` | Builds the game and takes every picture of the README again, with demo votes in a database in memory. It needs Google Chrome and [ffmpeg](https://ffmpeg.org). Run it after a change to the look.                                                                                                                                                                                                                                                                                                                                        |

On GitHub, every push that changes more than docs runs a security audit of the packages, the lint, the Prettier check, the tests and the build (`.github/workflows/test.yml`). A second job plays the built game in Chrome: `test:vote` and `test:pages`.

## Production

To run it in production: run `npm run build`, then `npm start`, with `NODE_ENV=production`. Then one server on one port serves both the API and the game. It compresses its answers, and browsers keep the built files in `assets/` for a year (their names change with each build).

### With Docker

The `Dockerfile` builds the client and starts the server. To try it on your computer, with the settings from `.env`:

```
docker build -t pull-the-lever .
docker run --env-file .env -e TRUST_PROXY=0 -p 3000:3000 -v lever-data:/app/server/data pull-the-lever
```

The volume holds the whole folder `/app/server/data`, not only `game.db`: see [The files of the database](#the-files-of-the-database). Without a volume, a new container starts with no votes.

A new database has no dilemmas. Fill it once, while the container runs: `docker exec <container> node src/db/seed.js`.

On [Railway](https://docs.railway.com/guides/volumes), put the volume on `/app/server/data` and set `RAILWAY_RUN_UID=0`. Why: Railway gives its volumes to the root user, and this image runs as the user `node`, who then cannot write to it.

### The first deploy

The limits count per IP address, so the server must see the address of each player. A hosting service puts one or more proxies in front of the server, and each proxy adds the address it got the request from at the end of the header `X-Forwarded-For`. `TRUST_PROXY` says how many of them to trust. With `NODE_ENV=production`, the server does not start without it. Set it to 1 first: one proxy is the usual number. Without any proxy, set it to 0.

Then check it once, because a wrong number is not visible in the game:

1. Start the server again, and open the game on a phone with the Wi-Fi off.
2. Open the log of the server. The line `First player: address ..., X-Forwarded-For: ...` shows the address that the server sees for the first player after a start.
3. Look up the address of the phone, for example with a search for "what is my IP". It must be the address in the log line.
4. If it is not, find the address of the phone in the `X-Forwarded-For` list of the same line, and count from the end: the last one is 1, the one before it is 2. Set `TRUST_PROXY` to that number, and check again.

If the number is too low, all players share one limit. If it is too high, a player can make up a new address for each request, and the limits stop nobody.

## The files of the database

While the server runs, the newest votes are in a second file next to the database, `game.db-wal`, with a small helper file, `game.db-shm`. SQLite moves the votes into `game.db` by itself now and then. This makes a vote much cheaper to save. A server that stops loses nothing, but after a power cut the votes of the last moments can be gone. The database itself does not break.

So the three files belong together. To copy or move the database, stop the server first, and take every file whose name starts with `game.db`.

## A new database

The server creates missing tables and indexes at start-up, but it does not add new columns to tables that already exist. So after a change to a model in `server/src/models/`, an old database file does not work: the server starts, but the game shows “Something went wrong on the server” and the log says `no such column`. `npm run seed` does not change a database that has dilemmas.

To get a new database with the newest starter dilemmas:

1. Stop the server.
2. Move `server/data/game.db`, with `game.db-wal` and `game.db-shm` when they are there, to another folder. They keep the old votes, suggestions, reports and your own dilemmas, and the game does not use them.
3. Run `npm run seed`, and start the server again.

## Security

Players do not log in. At its first vote, each browser gets a random player ID in a cookie for a year, and votes are saved under that ID. Who only looks around gets no cookie. Only the admin logs in, with a password from `.env`.

- The admin password and the JWT secret come from `.env`. The server does not start without them, or when they are too short (12 and 32 characters).
- The admin login token is kept in an httpOnly cookie, so page scripts cannot read it. It expires after 8 hours. A new admin password or a new JWT secret ends every session. A logout ends every admin session at once, also a copied token, until the server restarts: the logout time is kept in memory.
- Text from players and the admin loses control and text-direction characters before it is saved. React shows all text as text, never as HTML.
- The font comes from the game's own server, so no visitor data goes to Google Fonts.
- Rate limits count requests per IP address:
  - Admin login: 20 failed attempts per 15 minutes. Over that, also the right password has to wait. Else a script could go on guessing until one works. A browser that logged in as admin before has a count of its own (a signed cookie that stays for a year), so wrong passwords from somebody else on the same address do not lock the admin out. A wrong password goes in the server's log, with the IP address.
  - Suggestions: 10 per hour.
  - Problem reports: 10 per hour.
  - Votes: 60 per minute, and 300 per hour. A real player needs a few seconds for each dilemma, so only a script that fakes new players hits the first one. 300 votes are 14 whole games from one address in an hour.
  - Every request to the API: 600 per minute.
- The limits are kept in memory, so they reset when the server restarts.
- Behind a hosting proxy, every request seems to come from the proxy's IP address. Then one person can use up a limit for everyone. `TRUST_PROXY` prevents that: see [The first deploy](#the-first-deploy).
- Another website cannot send changes to the API: the server refuses them by the browser's `Sec-Fetch-Site` header.
- Browsers and proxies do not store the answers of the API (`no-store`).
- The server sends security headers with [helmet](https://helmetjs.github.io/), for example a Content Security Policy.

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

| Command                   | What it does                                                                                                                                                                                                                                                   |
| ------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run dev`             | Starts the API on port 3000 and the client on port 5173.                                                                                                                                                                                                       |
| `npm run seed`            | Adds the starter dilemmas, but only if the database is empty.                                                                                                                                                                                                  |
| `npm run seed:votes`      | Adds demo votes, so the results look like a busy game. Each split lies near a published survey result where one exists, else near an estimate. Run it again for new numbers. `npm run seed:votes -- --remove` removes them. Not in production.                 |
| `npm test`                | Runs the tests of the server and the client, on separate test databases, never yours.                                                                                                                                                                          |
| `npm run test:browser`    | Runs all the browser tests below, one after the other. It takes about 15 minutes.                                                                                                                                                                              |
| `npm run build`           | Builds the client into `client/dist`.                                                                                                                                                                                                                          |
| `npm start`               | Starts the server. It also serves `client/dist` if it exists.                                                                                                                                                                                                  |
| `npm run format`          | Formats every file with Prettier.                                                                                                                                                                                                                              |
| `npm run lint`            | Checks the code for likely bugs with ESLint.                                                                                                                                                                                                                   |
| `npm run speed`           | Measures the speed of the Play page on a slow phone: load, download sizes (also the images of the first dilemma with each trolley, by day and by night) and the frames of 3 votes and of the derailed tram. It needs Google Chrome. Run `npm run build` first. |
| `npm run readme:pictures` | Builds the game and takes every picture of the README again, with demo votes in a database in memory. It needs Google Chrome and [ffmpeg](https://ffmpeg.org). Run it after a change to the look.                                                              |

### The browser tests

They play the built game in Google Chrome, with a database in memory. Run `npm run build` first, and use the computer for nothing else: they measure motion.

| Command                  | What it checks                                                                                                                                                                                                                                                                                          |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run test:vote`      | A game with only the keyboard, the focus while a form sends, rare vote shares (“<1%”, “>99%”), and the note when the first dilemma comes back.                                                                                                                                                          |
| `npm run test:pages`     | The pages around the game: the front page, how a page opens, a server that is slow, down or not ours, the end screen with playing again and sharing, the forms, and the admin page.                                                                                                                     |
| `npm run test:cards`     | The Play page: a vote never changes the size of the answer cards or of the scene. Every word of the answers fits, also on a small window, at a zoom of 200% and with a big browser font. There is no hole between the scene and what is under it.                                                       |
| `npm run test:hit`       | The hit on both tracks, with 1 and 5 dolls, on 5 screen sizes and for every role, thing, the player on the track and the derailed tram: the tram touches each one, the flight ends on its own dead doll, and all of it stays in the scene. No plant is ever under anything, and no window cuts one off. |
| `npm run test:picture`   | A mouse and a finger on the lever, the trolley, the people, the tracks, the sun and the plants: no vote, no ride, and nothing moves.                                                                                                                                                                    |
| `npm run test:tram`      | The button of the ride, on the front page and on a question: the player rides along and comes back in every city, the trolley of the next city comes, no trolley drives over the people, and no answer counts in the middle of it. After a vote the button is off.                                      |
| `npm run test:backdrops` | What lies behind the tracks, and the sky, by day and by night: it changes with the trolley, and never before its picture is there. Water and borders never end in a cut where two places meet.                                                                                                          |
| `npm run test:turnout`   | The switch blades that turn with the lever: the tram always has both rails under it, and the blades are in their place before it sets off.                                                                                                                                                              |
| `npm run test:tied`      | The people on the tracks: how they lie, and how they wriggle while they are calm, scared and after the vote.                                                                                                                                                                                            |
| `npm run test:photo`     | The group photo of the end screen: who stands on it, what the board says, when its pictures load, what a screen reader hears, and the picture to share.                                                                                                                                                 |
| `npm run test:faces`     | The faces of the dolls, from calm to the hit, and the order in which their pictures load. A point or a vote before every picture is there never shows an empty doll. The hand on the lever: there, back, and 30 times in and out.                                                                       |
| `npm run test:acts`      | The one who begs and the mom who shouts: their faces, how much they wriggle, and the speech bubble on 7 screen sizes.                                                                                                                                                                                   |
| `npm run test:sounds`    | Which sound starts and when: the voices, the drive, the derail, the ride, the music, the sound button, the volume slider, a hidden tab, and a game without its sound files. Chrome is muted.                                                                                                            |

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

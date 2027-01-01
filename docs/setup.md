# Setup, commands and security

Back to the [README](../README.md).

## Get started

You need Node.js 22.22 or newer: React Router 8 asks for it. CI runs on 22.22 and 24.

1. Install the packages: `npm install`
2. Copy `.env.example` to `.env`, and fill in `ADMIN_PASSWORD` (12 characters or more) and `JWT_SECRET` (32 or more). The file explains the other settings, which are optional for local work.
3. Start the server and the client: `npm run dev`. The first start also adds the starter dilemmas.
4. Open http://localhost:5173

## The admin page

Players see no link to it. Open http://localhost:5173/admin and log in with `ADMIN_PASSWORD` (there is no username). While you are logged in, an Admin link shows in the header.

- **Dilemmas:** edit or delete one in its row. After an edit its votes stay, but a starter dilemma with a new track label or number of people loses its credit, the lines about its answers and its line on the end screen, and no longer counts between two friends. It then comes after the starter dilemmas. A delete takes its votes too. A starter dilemma that you deleted or made into another question does not come back.
- **Suggestions** and **Reports:** what players sent, oldest first. Delete one when you're done with it.
- **Add a dilemma:** the text, and who is on each track.

## Commands

Run these from the project root.

| Command                   | What it does                                                                                                                                                                     |
| ------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run dev`             | Starts the API on port 3000 and the client on port 5173.                                                                                                                         |
| `npm run seed`            | Adds the starter dilemmas that the database does not have yet. The server does the same at each start, so you only need it before `seed:votes` in a new database.                |
| `npm run seed:votes`      | Adds demo votes near published survey results or estimates. A new run replaces them, and `npm run seed:votes -- --remove` removes them. Not in production.                       |
| `npm test`                | Runs the tests of the server and the client, on databases of their own.                                                                                                          |
| `npm run lint`            | Checks the code with ESLint.                                                                                                                                                     |
| `npm run format`          | Formats every file with Prettier.                                                                                                                                                |
| `npm run build`           | Builds the client into `client/dist`.                                                                                                                                            |
| `npm start`               | Starts the server. It also serves `client/dist` if it exists.                                                                                                                    |
| `npm run speed`           | Measures the load, the download sizes and the frames of the Play page on a slow phone. Needs Google Chrome, and a build first.                                                   |
| `npm run speed:votes`     | Measures how many votes the server saves in a second, with 100 players who vote at the same time, and checks that no vote got lost. It uses a database of its own.               |
| `npm run readme:pictures` | Builds the game and takes every picture of the README again, with demo votes in memory. Needs Google Chrome and [ffmpeg](https://ffmpeg.org). Run it after a change to the look. |

With `npm run dev`, the Play page has a small button “Skip to the end”: it answers the open dilemmas with random picks. The address `/play?end` does the same. The built game has neither.

To play on a phone in the same Wi-Fi: `npm run dev -w server`, and in a second terminal `npm run dev -w client -- --host`.

### The browser tests

They play the built game in Google Chrome, with a database in memory. Run `npm run build` first, and use the computer for nothing else: they measure motion. `npm run test:browser` runs all of them, in 20 to 25 minutes: first 6 files at the same time, and then alone the ones that measure moments of the motion and the sound (`ALONE` in `scripts/run-browser-tests.js`). A test that fails only on a busy computer belongs there.

`npm run test:browser -- rewind` runs only one part. A part is the start of a path in `browser-tests/`, so `pages/admin` works too.

| Part          | What it checks                                                                                                                                                     |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `vote`        | A game with only the keyboard, and rare vote shares (“<1%”, “>99%”).                                                                                               |
| `rewind`      | A rewind of each kind of question goes back to how it was, and the new vote replaces the old one.                                                                  |
| `pages`       | The pages around the game: how they open, a server that is slow or down, the end screen, one question again from there, two friends, the forms and the admin page. |
| `cards`       | The answers: a vote never changes their size or that of the scene, and every word fits, also on small windows and with a big font.                                 |
| `hit`         | The trolley touches each doll and thing, the flight ends on its own dead doll, and all of it stays in the scene.                                                   |
| `picture`     | A press on the picture does nothing.                                                                                                                               |
| `tram-change` | The change to the trolley of the next city, on the front page and on a question.                                                                                   |
| `drive-on`    | The way from one question to the next, with a lever that nobody stands at.                                                                                         |
| `backdrops`   | The land and the sky change with the trolley and the mode, and two places join with no cut.                                                                        |
| `turnout`     | The switch blades turn with the lever, and the tram always has rails under it.                                                                                     |
| `tied`        | How the people lie on the tracks, and how they wriggle.                                                                                                            |
| `faces`       | The faces from calm to the hit, the lever that leans and swings over, and the order in which the pictures load.                                                    |
| `acts`        | The ones who beg and cry, and the mom who shouts with her speech bubble.                                                                                           |
| `photo`       | The group photo of the end screen, and the picture to share.                                                                                                       |
| `sounds`      | Which sound starts and when, the volume, and a game without its sound files. Chrome is muted.                                                                      |

Run the checks before a push. GitHub can run them too, only by hand: `.github/workflows/test.yml` runs the audit of the packages, the lint, the Prettier check, the tests and the build. `.github/workflows/browser-tests.yml` plays all the browser tests, split over 10 runners, and what failed gets two more tries. The button “Run workflow” in the Actions tab starts them by hand.

## Production

Run `npm run build`, then `npm start` with `NODE_ENV=production`. One server on one port then serves the API and the game.

### With Docker

The `Dockerfile` builds the client and starts the server. To try it on your computer, with the settings from `.env`:

```
docker build -t pull-the-lever .
docker run --env-file .env -e TRUST_PROXY=0 -p 3000:3000 -v lever-data:/app/server/data pull-the-lever
```

- The volume holds the whole folder `/app/server/data`. Without it, a new container starts with no votes.
- On [Railway](https://docs.railway.com/guides/volumes), put the volume on `/app/server/data` and set `RAILWAY_RUN_UID=0`. Why: Railway gives its volumes to the root user, and this image runs as the user `node`.

### The first deploy

The limits count per IP address, so the server must see the address of each player. `TRUST_PROXY` says how many proxies stand in front of it. Set it to 1 first, the usual number, or to 0 without any proxy. In production the server does not start without it.

Then check it once, because a wrong number does not show in the game:

1. Start the server again, and open the game on a phone with the Wi-Fi off.
2. Find the line `First player: address ..., X-Forwarded-For: ...` in the log of the server.
3. The address in it must be that of the phone (search for “what is my IP”).
4. If it is not, find the address of the phone in the `X-Forwarded-For` list and count from the end: the last one is 1. Set `TRUST_PROXY` to that number, and check again.

Too low, and all players share one limit. Too high, and a player can make up a new address for each request.

## The database

- **Its files belong together.** While the server runs, the newest votes are in `game.db-wal`, with a helper file `game.db-shm`. To copy or move the database, stop the server first, and take every file whose name starts with `game.db`. A power cut can lose the votes of the last moments, but it does not break the database.
- **A change to a model needs a new database.** The server creates missing tables and indexes at its start, but no new columns. An old file then gives “Something went wrong on the server”, and `no such column` in the log. Stop the server, move the `game.db` files out of `server/data/`, and start again. The old votes stay in the old files.
- **New starter dilemmas need no new database.** The next start of the server adds them, each in its place in the game, and all votes stay. One that you deleted or made into another question before the server could do this comes back once: delete it then. A new text or label for a starter dilemma with the same key does not get into an old database: change it on the admin page. A starter dilemma that left the game stays there too, after the others, without the line about its answer and its line on the end screen. To take it out, delete it on the admin page.

## Security

- **Settings:** the server does not start without the admin password and the JWT secret, or when they are too short.
- **The admin session** is a token in an httpOnly cookie, for 8 hours. A new password or secret ends every session, and so does a logout, until the server restarts.
- **Players** have no login, only a random ID in a cookie for a year, from their first vote on.
- **Text** loses control and text-direction characters before it is saved. React shows it as text, never as HTML.
- **Other websites** can not send changes to the API (the `Sec-Fetch-Site` header), and nothing stores its answers (`no-store`). [helmet](https://helmetjs.github.io/) sets the security headers, such as a Content Security Policy.
- **Rate limits** count per IP address, in memory:

  | What               | Limit                                                                                                                                                   |
  | ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
  | Admin login        | 20 wrong passwords in 15 minutes. Then the right one has to wait too, but a browser that logged in before has a count of its own. Each goes in the log. |
  | Votes              | 60 a minute and 300 an hour. A real player needs a few seconds for each dilemma.                                                                        |
  | Ideas, and reports | 10 an hour each                                                                                                                                         |
  | Every request      | 600 a minute                                                                                                                                            |

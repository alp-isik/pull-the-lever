# Pull the Lever

[![Tests](https://github.com/alp-isik/pull-the-lever/actions/workflows/test.yml/badge.svg)](https://github.com/alp-isik/pull-the-lever/actions/workflows/test.yml)

A game of trolley problems, inspired by [Absurd Trolley Problems](https://neal.fun/absurd-trolley-problems/). The starter set has 21. It starts with the classic, five people or one person, and then makes it personal: your grandma, your dog, your boss, your mom, and you. The last one is the first one again, and the game tells you if you changed your mind. After the vote, some questions show who thought of them first.

Every dilemma has the same two answers: **Leave it** or **Pull it**. If you leave the lever, the tram goes straight on. If you pull it, the tram takes the bend onto the side track. Each track shows who is on it: 1 to 5 painted peg dolls and a short label, for example "5 strangers" or "Your child". A label with a known role gets its own doll, such as a surgeon, a robber or a child. A label can also be a thing: a car, or a bag of money. The dolls stand calm and know nothing. Point at an answer (on a phone: put a finger on it), and the dolls on its track raise their hands in fear, one after the other, so you see who would die.

The scene is a painted wooden toy world, with a day and a night version. A doll that stands for you works a railway lever. Pick "Pull it", and the lever snaps over and the tram takes the turnout onto the lower track. The tram drives off, the camera follows it, and the dolls it hits fly off and lie dead on the grass, in painted blood, each one as itself: a robber stays a robber. Children and the dog get no blood. The dolls that are left start to cry, or get a shock when only a thing broke. In one question you stand on the track yourself, and in another a pull derails the tram with its passengers. Then you see what share of players chose the same. "Next dilemma" drives the tram on to the next scene, and it never backs up: the tracks are a staircase. After a pull, the lower track runs on as the next main track, one step lower, and the camera steps down with the tram. The track it did not take ends at a buffer stop. The answers stay locked until the tram waits at the next switch. The share counts your own vote too. At the end you get your verdict: a title and a few lines about your own answers, such as “Family first”, and how many of your picks were mainstream, close calls or hot takes. A button copies it to paste in a chat.

The game is closed: only the admin adds dilemmas. Players can send ideas through a suggestion box, and the admin reads them on the admin page.

The game has a light and a dark mode. It follows the device setting, and the wooden slide in the top corner switches it: the sun lies on the left by day, the moon on the right at night.

The page around the scene is painted wood too. The rim of a part says what it is: dark wood (light at night) is a part you can press, light honey (dim at night) is a sign to read, and red is your pick.

![The front page](docs/screenshots/home.webp)

| A vote and its results (dark mode)                           | The end screen                                         |
| ------------------------------------------------------------ | ------------------------------------------------------ |
| ![The tram takes the side track](docs/screenshots/play.webp) | ![The player's verdict](docs/screenshots/results.webp) |

The shares in the pictures come from demo votes (`npm run seed:votes`), not from real players.

## Stack

- **Client:** React, Vite, Tailwind CSS, React Router
- **Scene:** painted WebP images in an SVG, moved with the Web Animations API. `scripts/cut-sprites.js` cuts the source art into the images.
- **Server:** Express 5 JSON API, Sequelize, SQLite
- **Tests:** Vitest and Supertest (API tests)
- **Code checks:** ESLint and Prettier

Players do not log in. Each browser gets a random player ID in a cookie, and votes are saved under that ID. Only the admin logs in, with a password from `.env`.

## Get started

You need Node.js 22.22 or newer: React Router 8 asks for it. CI runs on Node.js 22.22 and 24.

1. Install the packages:

   ```bash
   npm install
   ```

2. Copy `.env.example` to `.env`. Fill in `ADMIN_PASSWORD` (at least 12 characters) and `JWT_SECRET` (at least 32 characters). The server does not start with shorter values. The other settings are optional:
   - `NODE_ENV`: set it to `production` on the live server. See [Commands](#commands).
   - `PORT`: the API port. The default is 3000.
   - `DATABASE_FILE`: where the SQLite file goes, from the `server` folder. The default is `data/game.db`.
   - `TRUST_PROXY`: set it to 1 behind a hosting proxy. See [Security](#security).

3. Add the starter dilemmas to the database:

   ```bash
   npm run seed
   ```

4. Start the server and the client:

   ```bash
   npm run dev
   ```

5. Open http://localhost:5173.

Players see no link to the admin page. Open http://localhost:5173/admin and log in with `ADMIN_PASSWORD` (there is no username). While you are logged in, an Admin link shows in the header of the other pages. The page has three tabs:

- **Dilemmas:** every dilemma in play order. Edit one in its own row: the text and both tracks change, and its votes stay. An edit is for fixes: a starter dilemma with a new track label or another number of people loses its credit and its line on the end screen. Or delete one from the game. This also deletes its votes.
- **Suggestions:** the players' ideas, oldest first. Delete one when you are done with it.
- **Add a dilemma:** write the text, then say who is on the "Leave it" track and on the "Pull it" track.

A delete asks first, on its own row.

## Commands

Run these from the project root.

| Command              | What it does                                                                                                                                                                                                                                                                                                                       |
| -------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run dev`        | Starts the API on port 3000 and the client on port 5173.                                                                                                                                                                                                                                                                           |
| `npm run seed`       | Adds the starter dilemmas, but only if the database is empty.                                                                                                                                                                                                                                                                      |
| `npm run seed:votes` | Adds demo votes, so the results look like a busy game. Each split lies near a published survey result where one exists, else near an estimate. Run it again for new numbers. `npm run seed:votes -- --remove` removes them. Not in production.                                                                                     |
| `npm test`           | Runs the API tests on separate test databases, never yours.                                                                                                                                                                                                                                                                        |
| `npm run test:vote`  | Checks keyboard focus, rare vote shares (“<1%”, “>99%”) and the note when the first question comes back. It needs Google Chrome. Run `npm run build` first. It uses a database in memory.                                                                                                                                          |
| `npm run test:cards` | Checks the Play page: a vote never changes the size of the answer cards on phones or of the scene on any screen, with and without a credit, and every starter track label fits. It needs Google Chrome. Run `npm run build` first. It uses a database in memory.                                                                   |
| `npm run test:faces` | Checks the dolls' faces: calm, worried when you point at their answer (mouse, keyboard, finger), and crying or shocked after the hit, with no jump between them. The hands go up and down in steps, one doll after the other. It needs Google Chrome. Run `npm run build` first. It uses a database in memory.                     |
| `npm run test:hit`   | Checks the hit on both tracks, with 1 and 5 dolls, on 5 screen sizes and for every role, thing, the player on the track and the derailed tram: the tram touches each one, the flight ends on its own dead doll, and all of it stays in the scene. It needs Google Chrome. Run `npm run build` first. It uses a database in memory. |
| `npm run build`      | Builds the client into `client/dist`.                                                                                                                                                                                                                                                                                              |
| `npm start`          | Starts the server. It also serves `client/dist` if it exists.                                                                                                                                                                                                                                                                      |
| `npm run format`     | Formats every file with Prettier.                                                                                                                                                                                                                                                                                                  |
| `npm run lint`       | Checks the code for likely bugs with ESLint.                                                                                                                                                                                                                                                                                       |
| `npm run speed`      | Measures the speed of the Play page on a slow phone: load, download sizes (also images) and the frames of 3 votes. It needs Google Chrome. Run `npm run build` first.                                                                                                                                                              |

On GitHub, every push that changes more than docs runs a security audit of the packages, the lint, the Prettier check, the tests and the build (`.github/workflows/test.yml`).

To run it in production: run `npm run build`, then `npm start`, with `NODE_ENV=production`. Then one server on one port serves both the API and the game. It compresses its answers, and browsers keep the built files in `assets/` for a year (their names change with each build).

The server creates missing tables at start-up, but it does not add new columns to tables that already exist. So after a change to a model in `server/src/models/`, an old database file does not work: the server starts, but the game shows “Something went wrong on the server” and the log says `no such column`. `npm run seed` does not change a database that has dilemmas.

To get a new database with the newest starter dilemmas:

1. Stop the server.
2. Rename `server/data/game.db`, for example to `game-old.db`. It keeps the old votes, suggestions and your own dilemmas, and the game does not use it.
3. Run `npm run seed`, and start the server again.

## Scene images

The scene images in `client/src/assets/scene/` are in git. Their source art is not: large painted PNG sheets on a green background, in `art-source/raw/`, which git ignores. To make the images again, put the sheets there and run `node scripts/cut-sprites.js` (it needs Google Chrome). It cuts each sheet into sprites, removes the green, and writes WebP files at 2x their size on a sharp laptop screen, with their sizes in `sizes.json`.

Each of the 30 dolls has 7 pictures: calm, 3 steps of the hands on their way up (a quarter, half, three quarters), worried, crying and dead. Only the dog has no steps. The script puts the pictures of a doll on one middle line and gives them the same length, so a doll does not jump when its face changes or when it lands. A new doll needs a place in a sheet for each of the 7 (`DOLL_GROUPS` in the script) and a rule in `client/src/components/scene/cast.js`. `StandingDoll.jsx` in the same folder and `client/src/index.css` play the steps. A new kind of thing, like the car, needs its own file and a line in `kinds.js` there.

The far hills are a panorama of 3 tiles that join into one loop, in a day and a night version. The script keeps only the hills of each painted tile, keys out the sky, and blends the colors where two tiles meet. The ground under them is one piece of painted felt, repeated. The tracks are painted parts that the scene places: a straight piece of 3 sleepers, repeated, a turnout, and a buffer stop. Their places and the tram's routes are in `client/src/components/scene/geometry.js`, and the routes follow the painted turnout. After a change there, run the script again. It also cuts the pantograph off the tram, as the scene has no overhead wire. The lever sheet has its signal light on the left, so the script swaps the lamps of the two card levers and mirrors them: the light is on the right, as in the player frames.

The app icon is the "leave" lever on a tile of the day felt, and in dark mode on the night felt. After a new cut, run `node scripts/make-app-icon.js`: it writes the tab icon and the header logo in both versions, and the iPhone Home Screen icon (day only), in `client/public/`. The header logo follows the app's theme, so it switches with the theme toggle. The tab icon follows the system setting.

The scene shows part of the stage through a window with soft edges, and the camera follows the tram. When the camera steps down after a pull, the ground and the tracks move up and the far hills stay, so the old track goes behind them. A visit loads only the tiles of the current mode (day or night): the tile of the current dilemma, and the next one after the vote. It also loads only the pictures of its own dolls, about 4 KB each. The limits: one tile up to 300 KB, and all scene images of the first dilemma up to 350 KB.

## Toy parts

The signs, the answer cards and the sun and moon of the theme switch are painted pictures in `client/src/assets/toy/`, cut by `scripts/cut-toy-parts.js` from the sheets in `art-source/raw/round10/`. CSS draws the rest: the buttons, the fields and the tabs. Both parts of the look are in `client/src/toy.css`, with a plain color under each picture for the moment before it loads. `client/src/components/styles.js` gives the parts their names. A page loads only the pictures it shows in the current mode: at most 17 KB for a whole game.

The colors are at the top of `client/src/index.css`, for day and night. The main button has one color in both modes, `--color-button`, and its lower edge follows it.

## Project structure

```
client/                    React app
  public/theme.js          Sets the light or dark mode before the page draws
  public/*.png             The app icon: tab icon and header logo (day and dark), Home Screen icon (scripts/make-app-icon.js)
  src/api.js               Every call to the API
  src/limits.js            Copy of the server's text limits
  src/pagePaths.js         The page paths, shared with the server
  src/percent.js           Vote shares on the cards and the results page
  src/verdict.js           The verdict title and lines on the end screen, from the player's answers
  src/usePageTitle.js      Sets the browser tab title for each page
  src/announce.js          Reads messages out to screen readers
  src/pressWithEnter.js    Makes a button sink with the Enter key too
  src/index.css            The colors of both modes, the font and the motion of the scene
  src/toy.css              The painted toy look: signs, buttons, fields, tabs and the theme switch
  src/pages/               One file for each page (Home, Play, Suggest, Admin, Not found)
  src/components/          Shared parts: layout, logo, question, option cards, end screen, styles, line icons
  src/components/scene/    The painted scene: hills, ground, tracks, tram, dolls, lever, drive and timing
  src/assets/scene/        The scene images (WebP) and their sizes, made by scripts/cut-sprites.js
  src/assets/toy/          The pictures of the signs and the theme switch, made by scripts/cut-toy-parts.js
  src/components/admin/    The admin page parts: login, tabs, lists, add and edit form, delete confirm
server/                    Express API
  src/app.js               Routes and middleware
  src/server.js            Starts the server
  src/config.js            Every setting from .env
  src/cookies.js           Cookie settings
  src/errors.js            httpError and the error handler
  src/validation.js        Text limits and input checks
  src/middleware/          Player cookie, admin login check, rate limits
  src/models/              Dilemma, Option, Vote and Suggestion tables
  src/routes/              One file for each group of endpoints
  src/services/            Game logic: dilemmas, votes and results, suggestions
  src/db/connection.js     The SQLite connection
  src/db/dilemmas.json     The starter dilemmas, each with its key and sometimes a credit
  src/db/seed.js           Adds the starter dilemmas (npm run seed)
  src/db/seed-votes.js     Adds demo votes for local work (npm run seed:votes)
  src/db/fake-vote-*       The target share of each dilemma, with its source, and the vote math
  test/                    API tests, and tests of the client files without React
.github/workflows/test.yml The checks GitHub runs on every push
scripts/cut-sprites.js     Cuts the source art into the scene images (see below)
scripts/cut-toy-parts.js   Cuts the source art into the signs and the theme switch
scripts/sheet-tools.js     What both cut scripts use: read a sheet, remove the green, find the parts
scripts/make-app-icon.js   Makes the app icon from the scene images
scripts/measure-speed.js   The speed check (npm run speed)
scripts/test-faces.js      The check of the dolls' faces (npm run test:faces)
scripts/test-hit.js        The check of the hit and the dead dolls (npm run test:hit)
scripts/test-phone-cards.js The check of the answer cards and the scene size (npm run test:cards)
scripts/test-vote.js       The keyboard vote check (npm run test:vote)
docs/screenshots/          Images for this README
PLAN.md                    What comes next, and the decisions made
devlog/README.md           What happened in each work session
```

## API

All endpoints start with `/api`. Errors come back as `{ "error": "message" }`.

| Method | Path                     | What it does                                                              |
| ------ | ------------------------ | ------------------------------------------------------------------------- |
| GET    | `/dilemmas`              | Lists every dilemma, with the option this player picked.                  |
| POST   | `/dilemmas/:id/votes`    | Saves a vote: `{ "optionId": 1 }`. Returns the results.                   |
| GET    | `/players/me/summary`    | Lists this player's picks, and how often they agreed with everyone else.  |
| POST   | `/suggestions`           | Sends an idea for a dilemma: `{ "text": "..." }`, up to 300 chars.        |
| POST   | `/admin/login`           | Logs in as admin: `{ "password": "..." }`.                                |
| POST   | `/admin/logout`          | Logs out on every device. Without a valid admin cookie, it does nothing.  |
| GET    | `/admin/session`         | Returns `{ "isAdmin": true }` or `{ "isAdmin": false }`.                  |
| POST   | `/admin/dilemmas`        | Admin only. Adds a dilemma. See the body below.                           |
| PUT    | `/admin/dilemmas/:id`    | Admin only. Changes a dilemma, with the same body as the add. Votes stay. |
| DELETE | `/admin/dilemmas/:id`    | Admin only. Deletes a dilemma and its votes.                              |
| GET    | `/admin/suggestions`     | Admin only. Lists the players' suggestions, oldest first.                 |
| DELETE | `/admin/suggestions/:id` | Admin only. Deletes a suggestion when the admin is done with it.          |

Each option in `/dilemmas` has a `position`: 0 for the top (straight) track, 1 for the bottom (side) track. The client draws each option on its track from this field.

Each dilemma also has a `key` and a `credit`. The `key` is the fixed name of a starter dilemma, such as `"strangers-or-mom"`. The `credit` says who thought of the question first, such as `"Based on the Moral Machine, 2018"`. The seed sets them. Both are `null` for a dilemma from the admin page. A new text keeps them. A new track label or number of people sets both to `null`, because it is then another question.

A player can vote only once on each dilemma. A second vote keeps the first answer. A vote on a dilemma that the admin deleted gets a 404, and the Play page moves on to the next one. An option of another dilemma gets a 400.

A page path that the game does not have gets the Not found page with HTTP status 404.

An ID must be a whole number, sent as a number (`3`) or a string of digits (`"3"`). Any other ID gets a 400 error.

A new or changed dilemma has its text (up to 200 characters) and who is on each track. Each track needs a `trackLabel` (up to 30 characters) and `peopleOnTrack` (1 to 5). The server adds the two answers itself.

```json
{
  "text": "A trolley is heading toward five people. Pull the lever and it hits one person instead.",
  "doNothing": { "trackLabel": "5 people", "peopleOnTrack": 5 },
  "pullTheLever": { "trackLabel": "1 person", "peopleOnTrack": 1 }
}
```

## Results

The end screen starts with a verdict from the player's own answers (`client/src/verdict.js`). It finds them by the `key` and the `pickedPosition` (0 for “Leave it”, 1 for “Pull it”) of each summary pick. The first rule that fits gives the title, and at most 5 lines follow, the most telling first. A line without its answers is left out. With no title, the screen says how many decisions the player made.

The results include your own vote. The API rounds each share to a whole percent. Each summary pick has the vote counts (`agreeVotes`, `totalVotes`) as well as the rounded share (`agreePercent`). If a share rounds to zero but has votes, the card shows “<1%” and the text says “less than 1%”. If a share rounds to 100 while another option has votes, the card shows “>99%” and the text says “more than 99%”.

A pick counts once its dilemma has at least 5 votes:

- **Mainstream:** 60% or more of players agreed.
- **Close call:** between 41% and 59% agreed.
- **Hot take:** 40% or fewer agreed.

## Security

- The admin password and the JWT secret come from `.env`. The server does not start without them, or when they are too short (12 and 32 characters).
- The admin login token is kept in an httpOnly cookie, so page scripts cannot read it. It expires after 8 hours. A logout ends every admin session at once, also a copied token, until the server restarts: the logout time is kept in memory.
- Text from players and the admin loses control and text-direction characters before it is saved. React shows all text as text, never as HTML.
- The font comes from the game's own server, so no visitor data goes to Google Fonts.
- Rate limits count requests per IP address:
  - Admin login: 5 failed attempts per 15 minutes.
  - Suggestions: 10 per hour.
  - Votes: 60 per minute. A real player needs a few seconds for each dilemma, so only a script that fakes new players hits it.
- The limits are kept in memory, so they reset when the server restarts.
- Behind a hosting proxy, every request seems to come from the proxy's IP address. Then one person can use up a limit for everyone. Set `TRUST_PROXY=1` in `.env` when you deploy, so the limits see each player's real IP address.
- The server sends security headers with [helmet](https://helmetjs.github.io/), for example a Content Security Policy.

## License

© 2026 Alp Işık. All rights reserved. No license, on purpose: you can read the code and learn from it, but not reuse it.

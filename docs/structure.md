# Where things are

Back to the [README](../README.md). `client/` is the React app, `server/` the Express API with SQLite, and `shared/` what both need.

## The words in the code

- **dilemma:** one question with its two answers. The database calls an answer an **option**.
- **pick:** the answer that the player chose.
- **The two answers** have a name in each part. “Leave it”: `doNothing` in the API, position 0 in the database, side `top` in the scene, “Main” on its card. “Pull it”: `pullTheLever`, position 1, side `bottom`, “Side” (a phone has no room for these two).
- **main track, side track:** the tram goes straight on over the main track, and a pull sends it to the side track. The code calls the sides `top` and `bottom` (`play/sides.js`), and the scene also says "lower track", because the side track lies lower.
- **tram:** the vehicle. The players read "trolley", as in the trolley problem.
- **turnout:** the place where the side track leaves the main track.
- **doll:** a wooden figure, for a person or an animal. A **thing** is what is not alive: the car or the bag of money.
- **stakes:** the label and the number of people of both tracks. The **lineup** is the dolls and things that this puts on one track, each with its spot.
- **round:** one dilemma in the scene, from the arrival of the tram to the end of its drive.
- **stage, tile, scene unit:** the stage is the whole painted world, and the window shows a part of it. Each dilemma has its own tile of it, 2172 scene units wide (`scene/geometry.js`).
- **backdrop:** what lies behind the tracks: the painting of the tram's place. The **sky** is a layer of its own behind it.

## The client

Paths in this part are inside `client/`.

The files in `src/` that end with `.js` and use no React are plain JavaScript, so the tests can run them without a browser.

| Folder or file                | What it holds                                                                                                                                                      |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `src/main.jsx`, `src/App.jsx` | The start of the app, and the page for each address.                                                                                                               |
| `src/drawFrontPage.jsx`       | Draws the front page as HTML, at the build.                                                                                                                        |
| `src/api.js`                  | Every call to the server.                                                                                                                                          |
| `src/sounds.js`               | How a sound loads and plays, the music and the volume.                                                                                                             |
| `src/pages/`                  | One file for each page.                                                                                                                                            |
| `src/components/`             | Small parts of many pages: a message, a page that is only a message, a button that waits for the server, the icons, `words.js` for lists and counts in a sentence. |
| `src/components/layout/`      | The frame of every page: the header with the trolley, the sound and the light switch, the page of text, and the message for a page that broke.                     |
| `src/components/forms/`       | The form of the Suggest and the report page, the field for a long text, and the messages of every form.                                                            |
| `src/components/delete/`      | The question before every delete, and the delete of the player's own answers.                                                                                      |
| `src/components/play/`        | The game: its rules (`round.js`, start there), what plays them (`useRound.js`), the page (`Game.jsx`) and its parts, the end screen, the verdict (`verdict.js`).   |
| `src/components/photo/`       | The group photo of the end screen, and the picture to share.                                                                                                       |
| `src/components/friend/`      | “Play against a friend”: the link with the answers, the comparison and its words.                                                                                  |
| `src/components/share/`       | What a share button does after a copy: the message under it, or a field with the text.                                                                             |
| `src/components/front/`       | The first screen of the game, for the front page and for the link of a friend.                                                                                     |
| `src/components/scene/`       | The painted scene: [see below](#the-scene).                                                                                                                        |
| `src/components/report/`      | The facts that go with a problem report.                                                                                                                           |
| `src/components/admin/`       | The login, the tabs, the lists and the dilemma form of the admin page.                                                                                             |
| `src/styles/`                 | `index.css` (the colors and the font), the CSS of the toy parts, the scene and the photo, and `classes.js`: the class names that the components share.             |
| `src/browser/`                | Small helpers around the page: the load of its data (`useLoad.js`), the storage, the focus after a new page, texts for screen readers, day or night, double taps.  |
| `src/assets/`                 | The pictures, which are finished files (see [the art](art.md)), and the sounds.                                                                                    |
| `public/`                     | The icons, and the script that runs before the app: `theme.js` (day or night).                                                                                     |
| `vite-plugins/`               | What the build adds: the drawn front page (`front-page.js`) and the title of each page (`page-texts.js`).                                                          |

### The scene

In `src/components/scene/`. One round, step by step: [A round](code-notes.md#a-round).

| To find                                                              | Look in                                                                                                  |
| -------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| The whole scene and its layers                                       | `PaintedScene.jsx`                                                                                       |
| Where everything stands                                              | `geometry.js`, and `route.js` for a point on a way of the tram                                           |
| What differs on a phone: the lever, the camera, the ways of the tram | `stagings.js`, and `useStaging.js` for the staging of this screen                                        |
| Who or what is on a track, how it looks, wriggles and gets hit       | `cast/`: `cast.js` turns a label into dolls, `lineup.js` gives each its spot, `kinds.js` lists the kinds |
| The faces while the player points at an answer                       | `cast/useFaces.js`, `cast/DollPictures.jsx`                                                              |
| The lever at the turnout, and the player on the track                | `cast/Lever.jsx`, `cast/Player.jsx`                                                                      |
| The tram, its 4 views, its cities, its wreck                         | `tram/`                                                                                                  |
| The change to the tram of the next city                              | `tram/useTramChange.js`. The button: `layout/TramButton.jsx`, `tram/tramControl.js`                      |
| The way of the tram to the next question                             | `motion/useArrival.js`                                                                                   |
| The painted place, the sky, the tracks and their blades              | `land/`                                                                                                  |
| The motion after a vote, back, and to the next dilemma, the camera   | `motion/`: start at `useDrive.js`, which plays `drive.js`. The keyframes: `driveFrames.js`               |
| Loading a picture, and drawing one                                   | `pictures/`                                                                                              |
| Which sound comes when, and the voice of each doll                   | `sound/`                                                                                                 |

How these parts work together: [Notes on the code](code-notes.md).

## The server

Paths in this part are inside `server/src/`. A request goes through `app.js` > `middleware/` > `routes/` > `services/` > `models/` > SQLite.

| Folder or file                     | What it holds                                                                                                                      |
| ---------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| `server.js`, `app.js`              | The start of the server, and the app itself. The tests load `app.js` without a port.                                               |
| `config.js`                        | Every setting from `.env`.                                                                                                         |
| `clientFiles.js`                   | Serves the built client.                                                                                                           |
| `routes/`                          | One file for each group of endpoints: read the request, check it, call a service, answer.                                          |
| `services/`                        | The rules of the game: the dilemmas, the votes and their results (`votes.js`), the ideas and the reports (`messages.js`).          |
| `middleware/`                      | What only lets the admin through, and the rate limits.                                                                             |
| `validation.js`, `errors.js`       | The input checks, and what the client gets when something goes wrong.                                                              |
| `cookies.js`, `playerCookie.js`    | The settings of every cookie, and the random ID of a player.                                                                       |
| `adminSession.js`                  | The password, the session and the cookies of the admin.                                                                            |
| `times.js`                         | An hour and a year, for the cookies and the rate limits.                                                                           |
| `models/`                          | The tables.                                                                                                                        |
| `db/`                              | The connection, the starter dilemmas with the lines about their answers (`dilemmas.json`), and the scripts that fill the database. |
| `shared/` (at the top of the repo) | The text limits, and the paths and titles of the pages, for the client and the server.                                             |

## The tests

| Folder           | What it checks                                                                                                                                                                               | Run                                                       |
| ---------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------- |
| `server/test/`   | The API, one file for each part, with a database in memory.                                                                                                                                  | `npm test`                                                |
| `client/test/`   | The parts of the client that need no browser, such as the verdict, and the sizes and colors that a file copies (`copies.test.js`).                                                           | `npm test`                                                |
| `browser-tests/` | The built game in Chrome. A folder or file for each topic, with its own `player.js` when more than one file needs one. The screens, the measures and the steps they share are in `helpers/`. | `npm run test:browser`, or [one topic](setup.md#commands) |

## The scripts

- `scripts/start-game.js`: starts the built game and Chrome, for the browser tests and the README pictures.
- `scripts/run-browser-tests.js`: runs the browser tests, many files at the same time (`npm run test:browser`), or one part of them (`npm run test:browser -- rewind`).
- `scripts/measure-speed.js`: the speed check of the Play page (`npm run speed`).
- `scripts/measure-votes.js`: the speed check of the votes (`npm run speed:votes`).
- `scripts/make-readme-pictures.js`: takes the pictures of the README (`npm run readme:pictures`).

## I want to change ...

- **a question:** `server/src/db/dilemmas.json`, and the next start of the server adds a new one, or the admin page for a running game. A starter question also has a line for each answer (`outcome`) and a share for the demo votes (`fake-vote-targets.json`). A new key also goes at the end of `friend/linkKeys.js`, and into the list of its test, `client/test/friend.test.js`.
- **which doll a label gets:** `cast/cast.js`, with its test `client/test/cast.test.js`.
- **the verdict:** `play/verdict.js` for a title, `play/verdictLines.js` for a line.
- **the sun, the clouds or the stars:** `land/skySpots.js` and `styles/sky.css`.
- **the painting behind the tracks:** its folder in `assets/scene/backdrops/` ([the art](art.md#the-paintings)).
- **a color of the page:** `styles/index.css`. The painted signs have the same colors ([the toy parts](code-notes.md#the-toy-parts)).
- **a button or a sign:** `styles/classes.js` and `styles/toy.css`.
- **the speed of the tram:** `stagings.js` (how fast on each route) and `motion/timing.js` (how it speeds up and brakes).
- **what a player may send:** `shared/limits.js` and `server/src/validation.js`.
- **a page:** `client/src/App.jsx`, `shared/pagePaths.js`, `shared/pageTexts.js` and `demo-pages.json`.

# Where things are

Back to the [README](../README.md). `client/` is the React app, `server/` the Express API with SQLite, and `shared/` what both need.

## The words in the code

- **dilemma:** one question with its two answers. The database calls an answer an **option**.
- **pick:** the answer that the player chose.
- **main track, side track:** the tram goes straight on over the main track, and a pull sends it to the side track. The code calls the sides `top` and `bottom` (`play/sides.js`), and the scene also says "lower track", because the side track lies lower.
- **tram:** the vehicle. The players read "trolley", as in the trolley problem.
- **turnout:** the place where the side track leaves the main track.
- **doll:** a wooden figure, for a person or an animal. A **thing** is what is not alive: the car or the bag of money.
- **stakes:** the label and the number of people of both tracks. The **lineup** is the dolls and things that this puts on one track, each with its spot.
- **round:** one dilemma in the scene, from the arrival of the tram to the end of its drive.
- **stage, tile, scene unit:** the stage is the whole painted world, and the window shows a part of it. Each dilemma has its own tile of it, 2172 scene units wide (`scene/geometry.js`).
- **backdrop:** what lies behind the tracks: the city of the tram, or the hills of the countryside. The **sky** is a layer of its own behind it.

## The client

Paths in this part are inside `client/`.

| Folder or file                | What it holds                                                                                                                                                      |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `src/main.jsx`, `src/App.jsx` | The start of the app, and the page for each address.                                                                                                               |
| `src/drawFrontPage.jsx`       | Draws the front page as HTML, at the build.                                                                                                                        |
| `src/api.js`                  | Every call to the server.                                                                                                                                          |
| `src/sounds.js`               | How a sound loads and plays, the music and the volume.                                                                                                             |
| `src/pages/`                  | One file for each page.                                                                                                                                            |
| `src/components/`             | Small parts of many pages: a message, a page that is only a message, a button that waits for the server, the icons, `words.js` for lists and counts in a sentence. |
| `src/components/layout/`      | The frame of every page: the header with the ride, the sound and the light switch, the page of text, and the message for a page that broke.                        |
| `src/components/forms/`       | The form of the Suggest and the report page, the field for a long text, and the messages of every form.                                                            |
| `src/components/delete/`      | The question before every delete, and the delete of the player's own answers.                                                                                      |
| `src/components/play/`        | The Play page around the scene: the question, the answers, the results, the end screen and its verdict (`verdict.js`).                                             |
| `src/components/photo/`       | The group photo of the end screen, and the picture to share.                                                                                                       |
| `src/components/friend/`      | “Play against a friend”: the link with the answers, the comparison and its words.                                                                                  |
| `src/components/share/`       | What a share button does after a copy: the message under it, or a field with the text.                                                                             |
| `src/components/front/`       | The first screen of the game, for the front page and for the link of a friend.                                                                                     |
| `src/components/scene/`       | The painted scene: [see below](#the-scene).                                                                                                                        |
| `src/components/report/`      | The facts that go with a problem report.                                                                                                                           |
| `src/components/admin/`       | The login, the tabs, the lists and the dilemma form of the admin page.                                                                                             |
| `src/styles/`                 | `index.css` (the colors and the font), the CSS of the toy parts, the scene and the photo, and `classes.js`: the class names that the components share.             |
| `src/browser/`                | Small helpers around the page: the storage, the focus after a new page, texts for screen readers, day or night.                                                    |
| `src/assets/`                 | The pictures and the sounds. Scripts make the pictures: see [the art](art.md).                                                                                     |
| `public/`                     | The icons, and two scripts that run before the app: `theme.js` (day or night) and `early.js` (asks for the first data and pictures of the Play page).              |
| `vite-plugins/`               | What the build adds: the drawn front page (`front-page.js`), the title of each page (`page-texts.js`), links for `early.js` (`backdrop-links.js`).                 |

### The scene

In `src/components/scene/`. The comment at the top of `PaintedScene.jsx` tells one round, step by step.

| To find                                                                 | Look in                                                                                                  |
| ----------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| The whole scene and its layers                                          | `PaintedScene.jsx`                                                                                       |
| Where everything stands                                                 | `geometry.js`                                                                                            |
| What differs on a phone: the player, the camera, the ways of the tram   | `stagings.js`, and `useStaging.js` for the staging of this screen                                        |
| Who or what is on a track, how it looks, wriggles and gets hit          | `cast/`: `cast.js` turns a label into dolls, `lineup.js` gives each its spot, `kinds.js` lists the kinds |
| The faces while the player points at an answer                          | `cast/useFaces.js`, `cast/DollPictures.jsx`                                                              |
| The hand on the lever before a vote                                     | `cast/useReach.js`                                                                                       |
| The tram, its 4 views, its cities, its wreck                            | `tram/`                                                                                                  |
| The ride of the player to the next city, after a press on its button    | `ride/`: start at `rideTimes.js`. The button: `layout/RideButton.jsx`, `tram/rideControl.js`             |
| The player who gets on the tram after a vote, and out at the next lever | `ride/boardPlan.js`. If he does: `ride/useBoarding.js`. The way out starts in `motion/useArrival.js`     |
| The city or the hills, the sky, the tracks and their blades, the plants | `land/`                                                                                                  |
| The motion after a vote, back, and to the next dilemma, the camera      | `motion/`: start at `drive.js`                                                                           |
| Loading a picture, and drawing one                                      | `pictures/`                                                                                              |
| Which sound comes when, and the voice of each doll                      | `sound/`                                                                                                 |

How these parts work together: [Notes on the code](code-notes.md).

## The server

Paths in this part are inside `server/src/`. A request goes through `app.js` > `middleware/` > `routes/` > `services/` > `models/` > SQLite.

| Folder or file                     | What it holds                                                                                                                                            |
| ---------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `server.js`, `app.js`              | The start of the server, and the app itself. The tests load `app.js` without a port.                                                                     |
| `config.js`                        | Every setting from `.env`.                                                                                                                               |
| `clientFiles.js`                   | Serves the built client.                                                                                                                                 |
| `routes/`                          | One file for each group of endpoints: read the request, check it, call a service, answer.                                                                |
| `services/`                        | The rules of the game: the dilemmas, the votes and their results (`votes.js`), the ideas and the reports.                                                |
| `middleware/`                      | The admin login, and the rate limits.                                                                                                                    |
| `validation.js`, `errors.js`       | The input checks, and what the client gets when something goes wrong.                                                                                    |
| `cookies.js`, `playerCookie.js`    | The settings of every cookie, and the random ID of a player.                                                                                             |
| `times.js`                         | An hour and a year, for the cookies and the rate limits.                                                                                                 |
| `models/`                          | The tables.                                                                                                                                              |
| `db/`                              | The connection, the starter dilemmas with the lines about their answers (`dilemmas.json`) and the scripts that put them, or demo votes, in the database. |
| `shared/` (at the top of the repo) | The text limits, and the paths and titles of the pages, for the client and the server.                                                                   |

## The tests

| Folder           | What it checks                                                                                                                                                                               | Run                                                       |
| ---------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------- |
| `server/test/`   | The API, one file for each part, with a database in memory.                                                                                                                                  | `npm test`                                                |
| `client/test/`   | The parts of the client that need no browser, such as the verdict, and the sizes and colors that a file copies (`copies.test.js`).                                                           | `npm test`                                                |
| `browser-tests/` | The built game in Chrome. A folder or file for each topic, with its own `player.js` when more than one file needs one. The screens, the measures and the steps they share are in `helpers/`. | `npm run test:browser`, or [one topic](setup.md#commands) |

## The scripts

- `scripts/art/`: makes the pictures ([The art](art.md)).
- `scripts/start-game.js`: starts the built game and Chrome, for the browser tests and the README pictures.
- `scripts/run-browser-tests.js`: runs all browser tests, many files at the same time (`npm run test:browser`).
- `scripts/measure-speed.js`: the speed check (`npm run speed`).
- `scripts/make-readme-pictures.js`: takes the pictures of the README (`npm run readme:pictures`).

## I want to change ...

- **a question:** `server/src/db/dilemmas.json` for a new database, or the admin page for a running game. A starter question also has a line for each answer (`outcome`) and a share for the demo votes (`fake-vote-targets.json`). A new key also goes at the end of `friend/linkKeys.js`, and into the list of its test, `client/test/friend.test.js`.
- **which doll a label gets:** `cast/cast.js`, with its test `client/test/cast.test.js`.
- **a line of the verdict:** `play/verdict.js`.
- **the sun, the clouds or the stars:** `land/skySpots.js` and `styles/sky.css`.
- **the plants in the grass:** `land/plantSpots.js`.
- **the farms on the hills:** `scripts/art/backdrops/country.js` ([the art](art.md#the-countryside)).
- **a color of the page:** `styles/index.css`. A color in a picture: `scripts/art/palette.js`.
- **a button or a sign:** `styles/classes.js` and `styles/toy.css`.
- **the speed of the tram:** `stagings.js` (how fast on each route) and `motion/timing.js` (how it speeds up and brakes). The times of the ride: `ride/rideTimes.js`.
- **what a player may send:** `shared/limits.js` and `server/src/validation.js`.
- **a page:** `client/src/App.jsx`, `shared/pagePaths.js`, `shared/pageTexts.js` and `demo-pages.json`.

# The code and the art

Back to the [README](../README.md).

## The scene images

The scene images in `client/src/assets/scene/` are in git. Their source art is not: large painted PNG sheets on a green background, in `art-source/raw/`, which git ignores. To make the images again, put the sheets there and run `node scripts/cut-sprites.js` (it needs Google Chrome). It cuts each sheet into sprites, removes the green, and writes WebP files at 2x their size on a sharp laptop screen, with their sizes in `sizes.json`.

The files lie in folders by what they show, and the code finds a picture by its folder and its name, such as `getSprite("dolls/robber/calm")`:

```
dolls/<name>/   the 7 pictures of one doll
player/         the player from rest to the pulled lever, and that lever alone
lever/          the lever icons of the answer cards
tram/           the 4 views of the tram, its wreck and a loose wheel
tracks/         a straight piece, the turnout and the buffer stop
hills/          the far hills: 3 tiles by day and 3 by night
ground/         the felt grass by day and by night
things/         the car, the bag of money and its notes
effects/        the blood and the dust
```

Each of the 33 dolls has 7 pictures: calm, 3 steps of the hands on their way up (a quarter, half, three quarters), worried, crying and dead. Only the dog has no steps. The script puts the pictures of a doll on one middle line and gives them the same length, so a doll does not jump when its face changes or when it lands. A new doll needs a place in a sheet for each of the 7 (`DOLL_GROUPS` in the script) and a rule in `client/src/components/scene/cast.js`. `StandingDoll.jsx` in the same folder and `client/src/index.css` play the steps. A new kind of thing, like the car, needs its own file and a line in `kinds.js` there.

The far hills are a panorama of 3 tiles that join into one loop, in a day and a night version. The script keeps only the hills of each painted tile, keys out the sky, and blends the colors where two tiles meet. The ground under them is one piece of painted felt, repeated. The tracks are painted parts that the scene places: a straight piece of 3 sleepers, repeated, a turnout, and a buffer stop. Their places and the tram's routes are in `client/src/components/scene/geometry.js`, and the routes follow the painted turnout. After a change there, run the script again. It also cuts the pantograph off the tram, as the scene has no overhead wire. The lever sheet has its signal light on the left, so the script swaps the lamps of the two card levers and mirrors them: the light is on the right, as in the player frames.

The sheets keep the colors they were painted in, and the script gives the parts other colors: the grass and the hills, the tram, the car, the skin of the dolls and the lever. All these colors are in `scripts/palette.js`, each as a "from" and a "to". A lighter or darker spot of a part stays lighter or darker, so the light and the grain of the paint stay. At night the water and the clouds have almost the same blue-green as the land, so the cut script knows where they are in each tile (`BLUE_PLACES`) and keeps them blue. New tiles need new places there. To change a color, change its "to" there and run the cut scripts and `make-app-icon.js` again. At night the sprites get darker in the browser (`moonlight.js`), so they need no second picture. The hills and the grass have their own night pictures.

The app icon is the "leave" lever on a tile of the day felt, and in dark mode on the night felt. After a new cut, run `node scripts/make-app-icon.js`: it writes the tab icon and the header logo in both versions, and the iPhone Home Screen icon (day only), in `client/public/`. The header logo follows the app's theme, so it switches with the theme toggle. The tab icon follows the system setting.

The scene shows part of the stage through a window with soft edges, and the camera follows the tram. After the drive it shows the whole round when the window is wide enough, and else it stops past the player, so the edge never cuts through a doll at the lever. When the camera steps down after a pull, the ground and the tracks move up and the far hills stay, so the old track goes behind them. A visit loads only the tiles of the current mode (day or night): the tile of the current dilemma, and the next one after the vote. It also loads only the pictures of its own dolls, about 4 KB each. The limits: one tile up to 300 KB, and all scene images of the first dilemma up to 350 KB by day and 400 KB by night.

## The toy parts

The signs, the answer cards and the sun and moon of the theme switch are painted pictures in `client/src/assets/toy/`, cut by `scripts/cut-toy-parts.js` from the sheets in `art-source/raw/round10/`. CSS draws the rest: the buttons, the fields and the tabs. Both parts of the look are in `client/src/toy.css`, with a plain color under each picture for the moment before it loads. `client/src/components/styles.js` gives the parts their names. A page loads only the pictures it shows in the current mode: at most 17 KB for a whole game.

The colors are at the top of `client/src/index.css`, for day and night. The main button has one color in both modes, `--color-button`, and its lower edge follows it. The painted signs get their faces and rims from `SIGN_COLORS` in `scripts/palette.js`, and `toy.css` has the same colors for the moment before a picture loads: change both together.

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
scripts/cut-sprites.js     Cuts the source art into the scene images (see "The scene images")
scripts/cut-toy-parts.js   Cuts the source art into the signs and the theme switch
scripts/sheet-tools.js     What both cut scripts use: read a sheet, remove the green, find the parts
scripts/palette.js         The colors of the painted pictures
scripts/paint-tools.js     Gives the parts of a sheet the colors of the palette
scripts/make-app-icon.js   Makes the app icon from the scene images
scripts/measure-speed.js   The speed check (npm run speed)
scripts/test-faces.js      The check of the dolls' faces (npm run test:faces)
scripts/test-hit.js        The check of the hit and the dead dolls (npm run test:hit)
scripts/test-phone-cards.js The check of the answer cards and the scene size (npm run test:cards)
scripts/test-vote.js       The keyboard vote check (npm run test:vote)
scripts/make-readme-pictures.js Takes the pictures of the README (npm run readme:pictures)
docs/                      This file, and how the game, the setup and the API work
docs/screenshots/          The pictures of the README
PLAN.md                    What comes next, and the decisions made
devlog/README.md           What happened in each work session
```

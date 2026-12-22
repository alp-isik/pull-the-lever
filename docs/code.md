# The code and the art

Back to the [README](../README.md).

## The words in the code

- **dilemma:** one question with its two answers. The database calls an answer an **option**.
- **pick:** the answer that the player chose.
- **main track, side track:** the tram goes straight on over the main track, and a pull sends it to the side track. The code calls the sides `top` and `bottom` (`play/sides.js`), and the scene also says "lower track" for the side track, because it lies lower.
- **tram:** the vehicle. The players read "trolley", as in the trolley problem.
- **turnout:** the place where the side track leaves the main track.
- **lever:** what the player pulls to set the turnout.
- **doll:** a wooden figure, for a person or an animal. A **thing** is what is not alive: the car or the bag of money.
- **stakes:** the label and the number of people of both tracks. The **lineup** (`lineup.js`) is the dolls and things that this puts on one track, each with its spot.
- **scene unit:** the length that all places in the scene are counted in (`geometry.js`).
- **tile:** the part of the scene that belongs to one dilemma, 2172 units wide. The tiles join side by side, and the tram drives from one to the next.
- **round:** all that moves on one tile: the dolls, the things and the player. The last round stays in the scene until the tram has driven on.
- **backdrop:** what lies behind the tracks: the city of the tram, or the green hills. 3 tiles that join into one loop.
- **sheet:** a large painting with many pictures. The art scripts cut it into **sprites**, one picture each.

## The scene images

The scene images in `client/src/assets/scene/` are in git. Their source art is not: large painted PNG sheets on a green background, in `art-source/raw/`, which git ignores. To make the images again, put the sheets there and run `node scripts/art/cut-sprites.js` (it needs Google Chrome). It cuts each sheet into sprites, removes the green, and writes WebP files at 2x their size on a sharp laptop screen, with their sizes in `sizes.json`. That file also has the painted outline of the tram's front and of the side of each doll that the tram comes from, so the drive knows when they touch.

The files lie in folders by what they show, and the code finds a picture by its folder and its name, such as `getSprite("dolls/robber/calm")`:

```
dolls/tied/     the 33 dolls on the tracks, a folder with 7 pictures each
dolls/untied/   the player and the 5 passengers, a folder with 8 pictures each
player/         the player from rest to the pulled lever, and that lever alone
lever/          the lever icons of the answer cards
tram/<city>/    the 4 views of that city's tram, and its wreck
tracks/         a straight piece, the turnout, its two switch blades, and the buffer stop
backdrops/      what lies behind the tracks: hills/ and a folder for each city, with 3 tiles by day and 3 by night
ground/         the grass: its blades and its waves of sun and shade by day and by night, one soft light, and the shade around the tracks
grass-blades/   short grass blades in front of what lies on the grass, and along the gravel of tracks/
plants/         the single flowers and the wild plants in the grass, a folder with a picture by day and by night each
things/         the car, the bag of money and its notes
effects/        the blood and the dust
```

Each of the 33 dolls on the tracks lies on its back, tied up with rope, and has 7 pictures: calm, scared, relieved (it breathes out), watching (it sees the tram come), crying, dead, and standing (dead too, for [the group photo](#the-group-photo)). It looks at the player in all of them, and only to the left, at the tram, in watching. The rope is 3 pairs of coils: on the upper chest with a small knot in front, at the elbows over the arms, which hang straight down at the sides, and at the ankles. The hands show below the elbow pair. Dead, it keeps the same rope, with X eyes and its blood under it. They are painted from the feet, as the camera sees them, so most of a body is between the rails and the soles are over the near one. The player at the lever and the passengers of the derailed tram have their hands free, and 8 pictures: calm, 3 steps of the hands on their way up (a quarter, half, three quarters), scared, crying, dead and standing. The script puts the pictures of a doll on one middle line and gives them the same length, so a doll does not jump when its face changes. A new doll needs a place in a sheet for each of its pictures (`DOLL_GROUPS` in `scripts/art/sheet-map.js`; the script makes the standing one from the dead one), a rule in `client/src/components/scene/cast.js` and a word in `client/src/components/photo/photoText.js`. `DollPictures.jsx` in the same folder and `client/src/scene.css` show the faces and the hands, and `wriggle.js` moves the body: one try after the other to get loose, with a rest between them, much more and without a rest while the doll is scared, and a fight with the rope that grows until the hit. A new kind of thing, like the car, needs its own file and a line in `kinds.js` there.

Two starter questions say what a person does, so the picture shows it too (`acts.js`, by the key of the question). The one who begs has the crying picture from the first frame, and the mom who shouts has the scared one and a speech bubble (`Shout.jsx`, `.toy-bubble` in `toy.css`). Both keep that face until the vote, wriggle a little more than the calm dolls, wriggle a lot when the player points at them, and never breathe out. The bubble is HTML over the sprites, so its words stay sharp and at least 14 px. It lies left of the head, over the grass between the tracks and the rails, because the five people of the main track lie right above her. It comes a moment after the tram, with a CSS delay of the length of the drive, and goes at the vote. `npm run test:acts` checks all of this.

The grass is a summer meadow, made by `scripts/art/ground.js` (`GROUND` in `sheet-map.js`) as three small pictures that repeat and lie on top of each other (`.scene-ground` in `scene.css`): the blades, over them broad waves of sun and shade across a tile, and over both a soft light across the stage, so no two tiles look the same. The upper two only make the blades darker (`background-blend-mode: multiply`). The blades come from two painted sheets, an even lawn and a finer grass of mixed lengths. The script divides each pixel by the soft light around it, so only the blades stay, and gives them the green of the hills (`GROUND_COLOR`). The waves have ragged edges, because a light blade gets the sun of its root. The night is the same picture with the light off, but its light tips stand out more. `PaintedScene.jsx` tells the ground how far the game has come (`--ground-x`, `--ground-y`), so the waves stay in their place when the stage moves on to the next tile. The grass of the land behind the tracks gets the same grass at half the size, blades and waves (`growGrass` in `cut-backdrops.js`; which colors count as grass: `LAND_GRASS` in the palette), so it looks like the same grass further away. Around the gravel lies a soft shade (`ground/shade/`, `TrackShades` in `Tracks.jsx`), under the plants, so the tracks lie in the grass and not on it.

A backdrop is a panorama of 3 tiles that join into one loop. For the hills, `scripts/art/cut-backdrops.js` keeps only the land above the tracks of each painted tile, keys out the sky, and blends the colors where two tiles meet. Each tram drives in front of its own city, and a tram without a city in front of the hills (`backdrops.js`). Real grass hides the bottom of what stands in it, so short blades stand in front of the base of the player and the lever, the derailed tram, and the things that the tram throws, and along the edges of the gravel (`grass-blades.js`, `GRASS_BLADES` in `sheet-map.js`). Along the gravel they grow in clumps with thin spots between them, from a few soft waves of different lengths, and some short ones creep into the gravel, so the edge has no straight top. The picture along the straight tracks is as wide as a tile, so its clumps never repeat in sight. The flowers get no blades, because those hide their leaves and make a flower look like a tuft of grass. Each blade has a color of the ground. A thing gets a strip of blades of about its width (`GrassFringe.jsx`), and a thing that the tram throws gets it only when it lies still, so nothing flies or slides behind the grass. A dead doll gets none, so its blood shows in full. The backdrop lies 86 units higher on the stage than the ground (`FAR_LIFT` in `geometry.js`), so a band of grass lies between the city and the main track, and what the tram throws off the main track lands on it. Single flowers stand in the grass, each with its own leaves: 8 kinds (daisy, buttercup, poppy, cornflower, cosmos, violet, marigold and tulip), a few on each tile with open grass between them, mostly one alone and now and then 2 or 3 close together, some mirrored, at slightly different sizes. Their spots are in `geometry.js` (`FLOWER_SPOTS`), with a list for each of the 3 tiles, so two tiles side by side do not look copied, and each tile has all 8 kinds. The far ones are drawn first, so a near flower stands in front. They stand only where nothing else ever comes, and `npm run test:hit` checks that in every frame of every kind of round. The script cuts the 8 flowers off one green-screen sheet of 4 by 2 (`FLOWER_SHEET` and `FLOWERS` in `sheet-map.js`), each to its paint, at one scale with the daisy 28 pixels tall, and makes their night pictures with the light off, like the grass. Like the backdrop, they are CSS backgrounds, so only the pictures of the current mode load (`Flowers.jsx`). The tracks are painted parts that the scene places: a straight piece of 3 sleepers, repeated, a turnout, and a buffer stop. Their places and the tram's routes are in `client/src/components/scene/geometry.js`, and the routes follow the painted turnout. After a change there, run the script again. The turnout is a real one: fixed stock rails, a frog, and two switch blades that the script cuts out of the painting as their own pictures (`turnout-blades.js`, `TURNOUT_ART` in `sheet-map.js`). Where the blades lay, it paints the turnout again: the main track from further right, the ground from the turnout painted without rails, and the top of the rail that a blade hid. When the player pulls the lever, both blades turn on their heel, in the same steps as the arm (`BLADES` in `geometry.js`, `animateBlades` in `Tracks.jsx`): the curved blade closes on the far rail, and the straight one opens a gap at the near rail. They move about a third of the width of the track, much farther than real ones, so a player sees it. The lever sheet has its signal light on the left, so the script swaps the lamps of the two card levers and mirrors them: the light is on the right, as in the player frames.

The sheets keep the colors they were painted in, and the script gives the parts other colors: the grass and the hills, the tram, the car, the skin of the dolls and the lever. All these colors are in `scripts/art/palette.js`, each as a "from" and a "to". A lighter or darker spot of a part stays lighter or darker, so the light and the grain of the paint stay. To change a color, change its "to" there and run the cut scripts and `make-app-icon.js` again.

The night is the day with the light off. The cut script makes the night pictures of the hills, the grass, the grass blades and the plants from the day ones: the same hues, only darker (`NIGHT_LAND` in the palette). The wild plants keep a little more light (`NIGHT_PLANTS`), or their dark green is lost on the dark grass. By day the windows of the houses are dark glass (`WINDOW_PAINTS`), and at night they keep their light: `HILLS` in `sheet-map.js` knows where they are on the hills, and also where the clouds are. In a city every window keeps its light, because only the windows are that light and that yellow. At night the sprites get darker in the browser (`moonlight.js`), so they need no second picture. The grass blades are the one exception: they must match the ground, so they have a night picture, and `client/src/browser/useTheme.js` tells the SVG which one to load.

The tram has one painted sheet, and the script paints it once for each city (`TRAM_PAINTS` in the palette), so every city has the same shape: two equal wagons with a cab at each end, inspired by the SL79 of Oslo. The places of its windows and wheels are in `client/src/components/scene/tram-pose.js`. `client/src/components/scene/trams.js` picks the tram of a game and saves it in the browser under the key `tram`. On the front page, and on every question before the vote, a click on the waiting tram changes it to the next city of the list (`TramButton.jsx`, one hook and one button for both pages). An answer that comes while the next tram still loads goes with the old one. An answer that comes while a tram drives out or in counts at once, and `PaintedScene.jsx` holds the drive back until the new tram stands there with all its pictures. `PlayPage.jsx` gets a promise of that time, so the results still come at the hit. The browser checks and the README pictures save a city there first, so they always show the same tram. A new city needs its colors in the palette, its name in `trams.js` and a run of the cut script.

The plants in the grass, single flowers and wild ones, are set by hand as one picture for each of the 3 tiles: `PLANT_SPOTS` in `geometry.js`, drawn by `Plants.jsx`. They stand only where nothing else ever comes, and `npm run test:hit` plays every kind of round to check it. A new plant needs a cell in a sheet of `PLANT_SHEETS` (`sheet-map.js`), a run of the cut script and a spot.

### The cities

A city is not one painting. Each thing in it is a painted toy of its own: the landmarks, the ordinary houses of the city, the trees, the water and the boats. The script places the toys in rows on one empty land with hills (`art-source/raw/cities/land.png`), from far to near: a far row of small, pale houses on the hills, a middle row, and the near row with the landmarks. The far rows go a little into the haze. Each toy gets a soft shadow, and its night version keeps the light in its windows.

The rows of each city are in `scripts/art/cities.js`. `scripts/art/city-layout.js` places them and stops the script when a city could not be real: a house in the water, a boat on land, a bridge whose deck does not meet the land at both ends, water that ends in a straight cut, water that stops at the edge of a tile where the next tile has none, sand that runs past its water, a mirrored landmark, a landmark behind the waiting tram, a tree that does not grow in the city, the same toy twice side by side, two toys in one spot, or a near toy that hides the one behind it. Its message names the toy and its place.

In every city a river with a low quay runs through all 3 tiles, from edge to edge (`through`), so the water never stops, also from the last tile to the first. It is the same strip at the same height in every city, so the tiles of two such cities join too. A tile with water lies a little higher (`RIVER_LIFT` in `cities.js`), with all its toys, so a wide river shows between the city and the border, and its painted water is stretched down behind the border, without its quay (`deepenWater`). A city has no clouds, because its roofs reach up to them. At the end the script makes the whole backdrop paler and softer, as far things are in the air (`FAR_AIR` in the palette), and the border half as much (`BORDER_AIR`). The land fades out at the bottom of the tile, but the water and what is on it stay whole down behind the border. Other water ends in a shore: rocks or a quay, cut from `shore-ends`. Where an end lies over the water, its own painted water is cleared, so the water of the strip shows with no seam, and its grass fades into the land. Where a bay or a beach meets the river (`mouth`), the quay of the river stops with a round end, and only its water is drawn. A bridge spans the bay. The beach of Melbourne is a strip of sand on the river, with round ends under the ends of the quay. Trees of the city (`EDGE_TREES`) fill the free ends of the rows up to the edges of the tile. The seams of the land are blended before the toys are drawn, so a toy at an edge keeps its colors.

To add a city:

1. **Paint the toys** in sheets on a flat magenta background, each toy alone, in the style of the others, and cut each sheet into one PNG per toy in `art-source/raw/cities/<sheet>/<number>.png`.
2. **Add its rows** to `CITIES` in `scripts/art/cities.js`, with its name from `trams.js`. A wide but low window shows only the rows of a tile from about 150 down, and the waiting tram hides x 279 to 661 below its roof, so the landmarks of the near and middle rows stand between x 661 and 1500, where a phone shows them too. Mark each landmark with `landmark` in `TOY_FACTS`. A bridge needs the height of its road (`deck`).
3. **Run** `node scripts/art/cut-sprites.js`, and look at each tile in the game, by day and by night, zoomed in. `npm run test:backdrops` checks that the new tiles join with all others, also their water.

The outer edges of every tile are those of the hills, apart from the river, so after a derail the next tram drives from the land of the old one into its own without a seam. Where only one of the two tiles has the river at their join, a quay end (`water-end` in `client/src/assets/scene/`) lies over the join and closes it (`getJoinWater` in `backdrops.js`). It loads with the tile of the new tram. When the player changes the tram, the new backdrop blends in while no tram is in sight, at the tile of the question, and the tile before keeps the city that the last tram drove through. So this join gets its quay end and its pillar the same way as after a derail.

A border splits each backdrop from the band of grass in front of it (`BORDERS` in `cities.js`, `scripts/art/cut-borders.js`): a quay along the water, and a wall on land. Istanbul has a stone quay with an iron railing, Lisbon a stone quay with the black and white wave pavement and bollards, Melbourne a bluestone wall with an iron railing, the hills a dry stone wall, and Oslo a granite quay with iron bollards. Each look is a painted strip (`BORDER_STRIPS` in `sheet-map.js`). The script cuts one period of it along the path where its end and its start agree best, so the period repeats with no seam, and repeats it a whole number of times across a tile, so the border runs on over each join. A period starts on a post, a bollard or a gap between two blocks, so the mirrored first tile meets the next one with no seam too. The border is not part of the tile picture: it is a second background of the tile, sharper than the city (`BORDER_ROWS` and `BORDER_FOOT` in `geometry.js`). The land of a tile starts 1 unit after its left edge (`scene.css`), so the river under the border never shows through it at a join. The dolls, the tram and the tracks are in front of the backdrop, so the border never hides them. After a derail into another place, or a change of the trolley, a stone pillar stands on the join between the two borders (`hasBorderPillar` in `backdrops.js`). `npm run test:backdrops` checks that each border has no gap, and no seam or step at a join.

The app icon is the "leave" lever with nothing behind it, so one picture works in light and dark mode. After a new cut, run `node scripts/art/make-app-icon.js`: it writes the tab icon, the header logo and the iPhone Home Screen icon (on the page color of the day, because iOS paints see-through pixels black) in `client/public/`.

The box of the scene takes the free height of the page, but at most what the scene can fill at that width (`.scene-box` in `scene.css`). What is left over is shared above and below the whole page. The scene shows part of the stage through a window with soft edges, and the camera follows the tram. After the drive it shows the whole round when the window is wide enough, and else it stops past the player, so the edge never cuts through a doll at the lever. When the camera steps down after a pull, the ground and the tracks move up and the backdrop stays, so the old track goes behind it. A visit loads only the tiles of the current mode (day or night): the tile of the current dilemma, and the next one after the vote. A visit that starts on the Play page always starts with the first tile, so `client/public/early.js` asks for it before the app is there, in the city of the saved tram (`client/backdrop-links-plugin.js` puts the addresses in the page). A player whose game is finished then loads this one picture for nothing. It also loads only the pictures of its own dolls, about 4 KB each, and of its own tram. On the Play page the pictures that show load first, and then the hidden ones that can show before a hit, such as the scared faces of the dolls (`isHidden` in `Sprite.jsx`). The ones for after a hit, such as the dead dolls (`isAfterHit`), and the grass blades along the tracks, load when the player first points at an answer. A doll reacts, and the tram starts, only when the pictures for it are there, also after a very early vote (`client/src/components/play/usePictureOrder.js`). The limits: one tile up to 300 KB, and all scene images of the first dilemma up to 350 KB by day and 400 KB by night.

## The group photo

The end screen starts with a class photo of everyone the player hit (`client/src/components/photo/`):

1. **Who is on it** (`hits.js`): the summary has the label and the number of people of each picked track. `cast.js` turns them into dolls and things, as in the scene, so the photo shows the same ones.
2. **What the board says** (`photoText.js`): the rules are at the top of the file. The same file writes the description for screen readers.
3. **Where everyone stands** (`photoLayout.js`): in as many rows as show them the biggest, the ones the player knows in front, and never two of the same doll side by side. The tram and the lever stand next to the group, but not on a phone. The land is one tile of the hills, mirrored on both sides.
4. **The page** (`GroupPhoto.jsx`, `photo.css`) shows these places as HTML images. The photo comes when all its pictures are there, and the last vote asks for them already (`preloadPhoto` in `PlayPage.jsx`).
5. **The picture to share** (`photoFile.js`) draws the same places on a canvas of 1200 x 630, always by day, as a JPEG of about 230 KB.

The standing dolls come from the painted dead ones (`scripts/art/stand-up.js`): the script turns each one upright and puts a mirror of its clean side over the side that lies in blood. They have more pixels than the other dolls, because a small group is bigger here than in the scene. One is about 6 KB, and the photo of a whole game loads about 240 to 270 KB by day and 50 KB less at night.

## The toy parts

The signs, the answer cards and the sun and moon of the theme switch are painted pictures in `client/src/assets/toy/`, cut by `scripts/art/cut-toy-parts.js` from the sheets in `art-source/raw/round10/`. CSS draws the rest: the buttons, the fields and the tabs. Both parts of the look are in `client/src/toy.css`, with a plain color under each picture for the moment before it loads. `client/src/components/styles.js` gives the parts their names. A page loads only the pictures it shows in the current mode: at most 17 KB for a whole game.

The colors are at the top of `client/src/index.css`, as pairs for day and night: black, white and gray, and red for danger. `toy.css` uses only these, so a part has the same rules in both modes. The painted signs get their faces and rims from `SIGN_COLORS` in `scripts/art/palette.js`, and `index.css` has the same colors (`--color-face`, `--color-main`, `--color-quiet`): change both together.

## How sound works

The browser has its own sound tools, the Web Audio API, so the game needs no library. `client/src/sounds.js` holds all of it, and `client/src/components/scene/sceneSounds.js` says when the scene makes which sound.

1. **Load:** the page fetches each MP3 from `client/src/assets/sounds/`, one after the other, and decodes it once into a buffer: the sound itself, as a long list of numbers. A file that does not load is asked for again the next time that the game needs it.
2. **Play:** each play makes a new source that reads the buffer. The source goes through a gain (its own volume) to the master gain (the volume of everything), and from there to the speakers. A fade moves the number of a gain softly.
3. **The volume:** a phone has only the sound button, because it has its own volume keys. The slider and the sound button move only the master gain, so they count for everything at once. The gain is the square of the slider, because the ear hears half the gain as only a bit softer. At 100 it is `MAX_GAIN`, the loudest that the game gets.
4. **Blocked at first:** a browser gives a page no sound before the first click, tap or key. So the `AudioContext`, which runs all of this, starts just after that moment (`wakeUp`): a slow phone needs about 30 ms to make it, and the click gets its frame first. The very first tap therefore makes no click sound, but the lever, the tram and the voices after it are heard.
5. **Loops:** an MP3 has a moment of silence at its ends. So the rails and the music repeat only a part inside the file, and no gap is heard.
6. **When:** the scene asks `timing.js` when the tram starts and hits, the same times that the motion uses, and plays each sound with a timer. Each sound starts with its motion. The sound of a thing is over with it, or at most about 0.1 seconds later, and a voice speaks to its end. The music goes through a gain of its own: it fades away at the vote and comes back after the last hit (`hushMusic`, `returnMusic`). `npm run test:sounds` checks this against the real animations.
7. **The voices:** `client/src/components/scene/voices.js` is a table with the voice of each doll: which files it speaks with, and its pitch. A higher pitch plays the file faster, so the voice also gets shorter and sounds like a smaller person. Five people are five voices at once. They start almost at once, because bigger steps sound like a stutter, and each one is softer than a voice alone, so together they are not louder. When one doll fills more places, each place gets its own pitch. One touch gives one fright and one release gives one "phew", and a voice that still speaks then goes softly into the next one. The "phew" waits until the mouse is away from both answers for 300 ms (`SETTLE_MS` in `sceneSounds.js`), and until the fright is over (half a second after its start). So a mouse that sweeps over the answers gets a fright for each new answer, at most one every 200 ms, and no "phew" until it stops. The people who were heard in fear last say it, but not somebody who begs or shouts until the vote. Until then their faces stay in fear, and `relievePeople` tells `PaintedScene.jsx` when the "phew" plays, so the faces breathe out with the sound. While a doll breathes out, `--breath` in `scene.css` holds the picture with the mouth of the "phew", for the length of its own voice (`getReliefSeconds`).

A new version of a sound needs only a file with the next number, such as `hit-4.mp3`. The volume of a file is in the file, and `MAX_GAIN` sets all of them together. A new kind of doll needs a line in `voices.js`.

## Project structure

```
Dockerfile                 The game for a hosting service (see setup.md)
client/                    React app
  front-page-plugin.js     Draws the front page at the build (src/drawFrontPage.jsx), so it shows before the app
  backdrop-links-plugin.js Puts the addresses of the first backdrop tiles in index.html, for public/early.js
  public/theme.js          Sets the light or dark mode before the page draws
  public/early.js          Asks for the dilemmas and the first backdrop tile of the Play page while the app still loads
  public/icon.png and more The app icon: tab icon, header logo, Home Screen icon (scripts/art/make-app-icon.js)
  src/api.js               Every call to the API
  src/sounds.js            Every sound: loading, playing, the music, the volume (see "How sound works")
  src/index.css            The colors of both modes, the font, and the small motions of the pages
  src/scene.css            The layout and the motion of the painted scene
  src/photo.css            The look of the group photo on the end screen
  src/toy.css              The painted toy look: signs, buttons, fields, tabs, the theme switch, the sound button and the volume slider
  src/browser/             Small helpers for the browser around the pages
    announce.js            Reads messages out to screen readers
    pageStart.js           Where the keyboard focus and the scroll go when another page shows
    sinkOnEnter.js         Makes a button sink with the Enter key too
    storage.js             Keeps small things in the browser: the theme, the volume, the tram, the last dilemma, a text that is not sent yet
    useIsAppRunning.js     Says if the app runs, or if the build draws the front page
    usePageTitle.js        Sets the browser tab title for each page
    useTheme.js            Says if the page shows the day or the night
  src/pages/               One file for each page (Home, Play, Suggest, Report, What we save, Admin, Not found)
  src/components/          Parts that several pages share: layout, logo, the message for a page that broke, the button that waits for the server, the question before a delete, the delete of the player's answers (useDeleteAnswers.js), text form, styles, line icons
  src/components/play/     The parts of the Play page: the question, the answer cards and their tracks (sides.js), the results in words (voteTexts.js, percent.js), the order in which the pictures load (usePictureOrder.js), the end screen and its verdict (verdict.js)
  src/components/photo/    The group photo of the end screen and the picture to share (see "The group photo")
  src/components/report/   What a problem report adds to the player's text: the last dilemma, the window and the browser
  src/components/admin/    The admin page parts: login, tabs, lists, add and edit form, delete confirm
  src/components/scene/    The painted scene: backdrop, ground, plants, grass blades, tracks, tram, dolls, lever, drive, timing, the moments of the sounds and the voice of each doll
  src/assets/scene/        The scene images (WebP) and their sizes, made by scripts/art/cut-sprites.js
  src/assets/toy/          The pictures of the signs and the theme switch, made by scripts/art/cut-toy-parts.js
  src/assets/sounds/       The voices, the things and the music (MP3)
  test/                    Tests of the client files without React: the sounds, the dolls, the ones who beg and shout, the trams, the verdict, the group photo
server/                    Express API
  src/app.js               Routes and middleware
  src/server.js            Starts the server
  src/config.js            Every setting from .env
  src/cookies.js           Cookie settings
  src/playerCookie.js      The random ID of a player, in a cookie from the first vote on
  src/errors.js            httpError and the error handler
  src/validation.js        Input checks
  src/middleware/          Admin login check, rate limits
  src/models/              Dilemma, Option, Vote, Suggestion and Report tables
  src/routes/              One file for each group of endpoints
  src/services/            Game logic: dilemmas, votes and results, suggestions, reports
  src/db/connection.js     The SQLite connection, and the settings that make a vote fast to save
  src/db/dilemmas.json     The starter dilemmas, each with its key and sometimes a credit
  src/db/seed.js           Adds the starter dilemmas (npm run seed)
  src/db/seed-votes.js     Adds demo votes for local work (npm run seed:votes)
  src/db/fake-vote-*       The target share of each dilemma, with its source, and the vote math
  test/                    Tests of the API and the server
shared/                    What the client and the server both need
  pagePaths.js             The paths of the pages
  limits.js                The text limits, and how many people fit on a track
.github/workflows/test.yml The checks GitHub runs on every push
scripts/art/               Makes the pictures of the game from the source art
  cut-sprites.js           Cuts the source art into the scene images (see "The scene images")
  cut-backdrops.js         Makes the backdrops: the hills, and each city out of its toys
  cut-borders.js           Makes the border of each backdrop along the grass band: a quay or a wall
  cities.js                The rows of toys of each city
  city-layout.js           Places the toys of a city, and stops on a city that could not be real
  cut-toy-parts.js         Cuts the source art into the signs and the theme switch
  make-app-icon.js         Makes the app icon from the scene images
  sheet-map.js             What lies where on the sheets, and how big each picture gets
  stand-up.js              Stands the dead dolls up for the group photo
  turnout-blades.js        Cuts the switch blades out of the painted turnout, and paints the turnout again without them
  ground.js                Makes the grass of the ground and the shade around the tracks
  grass-blades.js          Paints the grass blades in front of what lies on the grass and along the tracks
  palette.js               The colors of the painted pictures
  sheet-tools.js           What these scripts share: read a sheet, remove the green, find the parts, save
  paint-tools.js           Gives the parts of a sheet the colors of the palette
scripts/browser-tests/     Check the built game in Chrome, with a database in memory
  test-vote.js             A game with only the keyboard, and rare vote shares (npm run test:vote)
  test-pages.js            The pages around the game (npm run test:pages)
  test-phone-cards.js      The answer cards and the size of the scene (npm run test:cards)
  test-hit.js              The hit and the dead dolls, and the plants that nothing covers (npm run test:hit)
  hit-measures.js          How test-hit.js measures the scene, in the page
  test-photo.js            The group photo of the end screen (npm run test:photo)
  test-faces.js            The faces of the dolls (npm run test:faces)
  test-acts.js             The one who begs and the mom who shouts (npm run test:acts)
  test-tied.js             The people tied up on the tracks, and how they wriggle (npm run test:tied)
  test-tram-change.js      A click on the waiting tram, on the front page and on a question (npm run test:tram)
  test-backdrops.js        What lies behind the tracks, and how it changes with the tram (npm run test:backdrops)
  test-turnout.js          The switch blades that turn with the lever (npm run test:turnout)
  test-sounds.js           The sounds (npm run test:sounds)
  watch-sounds.js          How test-sounds.js notes each sound, in the page
scripts/start-game.js      Starts the built game and Chrome for the checks and the README pictures
scripts/measure-speed.js   The speed check (npm run speed)
scripts/make-readme-pictures.js Takes the pictures of the README (npm run readme:pictures)
docs/                      This file, the decisions, the speed, and how the game, the setup and the API work
docs/screenshots/          The pictures of the README
PLAN.md                    What comes next
devlog/README.md           What happened in each work session
```

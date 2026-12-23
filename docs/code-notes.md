# Notes on the code

Back to [where things are](structure.md). How the parts work together, which no single file can say. Paths are inside `client/src/components/`.

## The scene

- **The window and the stage.** The box of the scene takes the free height of the page, but at most what the scene can fill at that width (`.scene-box` in `scene.css`). The camera (`motion/camera.js`) shows a part of the stage. The sky stands in the window and not on the stage, so the sun does not move with the camera.
- **The sky goes up behind the text above the scene** (`--sky-room` in `scene.css`, `skyRoom` in `classes.js`), so a low window has room for the sun over the roofs. Only sky lies behind the text, never a roof or a hill: where the sky is low, `--text-room` says how much of the window the text takes, and the land starts under it.
- **Two stagings** (`stagings.js`): on a phone, upright or on its side, the player stands nearer to us, the dead lie closer together, and the camera stands still until the next dilemma. A screen that changes from one to the other mounts the scene again, and it cuts to where it was.
- **An upright phone has another order** (`max-sm:` in `PlayPage.jsx`): the question is on the sky, and after the hit the result takes its place. The land starts under both (`--text-room`).
- **A step down.** After a pull, the lower track is the main track of the next tile, one step lower. The ground and the tracks move up, and the backdrop stays, so the old track goes behind it.
- **The drives are worked out once,** when the page loads (`motion/drive.js`), and play as Web Animations with `transform` and `opacity` only. `motion/timing.js` knows when the tram sets off and hits. The scene, the sounds and the results all ask there, so they stay together.
- **A rewind** turns those same animations around, on one clock (`rewindDrive` in `motion/drive.js`). The pick stays until they are back, and then `clearAnswer` in `PlayPage.jsx` opens the question, as it does for each new one. How a question ends is in one place too: `getRoundEnd` in `cast/lineup.js`.
- **The hit comes when the paint touches.** `sizes.json` has the painted outline of the tram's front and of the side of each doll, and `getTouchDistance` in `tram/tramPose.js` compares them.
- **Two places meet** after a derail or a ride. A pillar stands between their borders, and a quay end closes the river where only one side has it (`getJoinWater` and `hasBorderPillar` in `land/backdrops.js`).

## The pictures load in an order

A visit loads only the pictures of the current mode, of its own dolls and of its own tram.

1. `client/public/early.js` asks for the first backdrop while the app still loads, in the city of the saved tram.
2. The pictures that show.
3. The hidden ones that can show before a hit, such as the scared faces (`isHidden` in `pictures/Sprite.jsx`).
4. The ones for after a hit (`isAfterHit`), when the player first points at an answer.

A doll reacts, and the tram starts, only when the pictures for it are there, also after a very early vote (`play/usePictureOrder.js`). The wait ends after 10 seconds. After 2 seconds the page says in words what it waits for: `onWait` of the scene, from `pictures/useSlowPictures.js` and `tram/useTramChange.js`. It counts only pictures that should show (`data-hidden` marks the others). The front page keeps its scene out of sight until all of those are there (`pictures/useArePicturesThere.js`), with `EmptyScene.jsx` in its place. That one and its line of text are in the built page, so they work before the app is there: the 2 seconds run in `index.css`. The limits: one tile up to 300 KB, and all pictures of the first dilemma up to 385 KB by day and 360 KB by night. `browser-tests/pages/weight.test.js` guards that, and `npm run speed` counts them too: every WebP file of the Play page until it is quiet, also the hidden faces and the 25 KB around the scene.

**A picture that does not load** is the job of one file, `pictures/missingPictures.js`. It hides every picture until it has loaded, tries again what failed (after 2 seconds, then after longer waits, when the browser is back online, and at the next vote), and turns the light of the scene after a flip of the theme switch, when all the pictures of the new mode are there. So `<html>` has two marks: `data-theme` for the page, and `data-pictures` for the light of the scene, the photo and their styles. A picture in a style sheet must stand in a custom property, such as `--day`: Chrome never asks again for a failed `url()` in a normal rule.

## The dolls

- **Faces.** `data-face` on a group around a doll says how it looks, and `scene-people.css` shows the pictures on the way there. While a doll says “phew”, `--breath` holds the open mouth for the length of its own voice (`getReliefSeconds` in `sound/voices.js`).
- **The hand on the lever** (`cast/useReach.js`) is one number, the frame of the player that shows. It goes one step at a time, so a change of mind only turns its way, and a vote starts the pull from that frame.
- **Three starter questions say what a person does** (`cast/acts.js`): the brother and his husband both cry, one begs, and the mom shouts in a speech bubble (`cast/Shout.jsx`).
- **A new doll** needs its pictures ([The art](art.md)), a rule in `cast/cast.js`, a voice in `sound/voices.js` and a word in `photo/photoText.js`. A doll can also play somebody else: `roles` in its rule says who (the ex is an influencer). A new kind of thing, like the car, needs its own file and a line in `cast/kinds.js`.

## The ride

`tram/trams.js` picks the tram of a game and saves it in the browser. The button (`layout/RideButton.jsx`) is outside of the page with the scene, and `tram/rideControl.js` joins the two: the scene offers what it can do now, and without an offer the button is off. `tram/useTramChange.js` then loads the ride and the next tram.

`ride/ride.js` is a part of the app of its own: its code, pictures and sounds load when the player comes near the button.

1. **The times and the way** are plain numbers in `rideTimes.js`, and what moves at each time is in `ridePlan.js`, in two parts: away with the old tram, and back with the new one. Between them no tram is in sight. Both parts are made of smaller ones, such as `getGetInPlan`, that the ride after a vote uses too.
2. **One clock:** in `playRide.js` every element has one animation that is as long as its part, also each sound (an empty animation that ends at its moment). So a hurry only changes the speed of all of them. A tab in the background stops them, and a sound that it missed is left out (`isLate` in `clock.js`).
3. **Four places for one doll:** on the grass, in the door, at the window, and in the painted picture with the lever. In each frame one of them shows, or none. The painted picture hides as a whole group (`scene-hands-down`): its frames have the opacity of the pull already. A hidden one is not in the picture at all: only its last frames before it shows are nearly clear, so Chrome has it ready (`getPictureOpacity` in `ridePlan.js`).
4. **The door** is two halves of the tram's own picture that fold away, so each city has its own door with no new art.
5. **The feet:** a step is a jump and a landing (`getSteps` in `rideTimes.js`). He moves on only in the air. Then the body leans on over the shoe that stands (`getRunMoves` in `ridePlan.js`), so no shoe slides.
6. **The ride along** (`boardPlan.js`, played by `playAlong.js`) has the same parts, in two halves.
   - After a vote he gets on. `useBoarding.js` decides at the start of the drive if he does, for the whole round, and the times of the drive and of the results count with it (`isBoarding` in `motion/timing.js`). His animations are a part of the drive, so a rewind turns them around with the rest.
   - In the next scene he gets out. `motion/useArrival.js` starts it when the scene mounts, and drives the tram on alone when he did not get on. Here one clock runs all of it, so a press can hurry it.
   - The code and the pictures load when the player points at the first answer. The tram waits for them for a short time (`play/usePictureOrder.js`). They are in the scene before he leaves (`RiderInWaiting` in `Rider.jsx`), or Chrome shows nothing in the first frames.

## The group photo

1. **Who is on it** (`photo/hits.js`): the summary has the label and the number of people of each picked track, and `cast.js` turns them into the same dolls as in the scene.
2. **What the board says** (`photo/photoText.js`), also the description for screen readers.
3. **Where everyone stands** (`photo/photoLayout.js`): in as many rows as show them the biggest, with room for the whole trolley and the car next to them, or on a phone for the broken things in front of them. The player and the small dolls stand in the front row, and never two of the same doll side by side.
4. **The page** (`photo/GroupPhoto.jsx`) shows these places as HTML images. The last vote asks for them already (`photo/preloadPhoto.js`).
5. **The picture to share** (`photo/photoFile.js`) draws the same places on a canvas of 1200 x 630.

## Two friends

In `friend/`. `friendLink.js` turns the answers into the letters of a link and back, by the places in `linkKeys.js`. `pages/FriendPage.jsx` reads the link and picks what to show: the first screen of the game, the comparison, or why the link compares nothing. `savedFriend.js` keeps the last link in the browser until the end of the game, where `FriendSign.jsx` uses it. During the game, `gameAgainstFriend.js` only counts. The own answers always come from the server, so the page and the end screen agree.

## The toy parts

The signs, the answer cards, the sun and the moon are painted pictures in `client/src/assets/toy/`. CSS draws the rest: the buttons, the fields and the tabs. `toy.css` uses only the colors of `index.css`, which come in pairs for day and night. The painted signs get the same colors from `SIGN_COLORS` in `scripts/art/palette.js`: change both together.

## The sound

The game uses the browser's own Web Audio API. `client/src/sounds.js` holds how a sound plays, and `scene/sound/sceneSounds.js` when.

1. **Load:** the page fetches each MP3 of `client/src/assets/sounds/`, one after the other. A file that does not load is asked for again the next time.
2. **The volume** moves only the master gain. The gain is the square of the slider, because the ear hears half the gain as only a bit softer.
3. **Blocked at first:** a browser gives a page no sound before the first click. The `AudioContext` starts just after it (`wakeUp`), so the click gets its frame first.
4. **Loops:** an MP3 has a moment of silence at its ends, so the rails and the music repeat only a part inside the file.
5. **The voices** (`scene/sound/voices.js`): each doll has a file and a pitch. A higher pitch plays the file faster, so it also sounds like a smaller person.

A new version of a sound needs only a file with the next number, such as `hit-4.mp3`.

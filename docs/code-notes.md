# Notes on the code

Back to [where things are](structure.md). What the code cannot say in one place: how the parts work together, and why. Paths are inside `client/src/components/`.

## The scene

- **The window and the stage.** The box of the scene takes the free height of the page, but at most what the scene can fill at that width (`.scene-box` in `scene.css`). The window has soft edges, and the camera follows the tram (`motion/camera.js`). After the drive it shows the whole round when the window is wide enough. Else it stops past the player, so the edge never cuts through the doll at the lever.
- **The sky goes up behind the text above the scene** (`--sky-room` in `scene.css`, `skyRoom` in `classes.js`). So a low window has room for the sun over the roofs, and on low laptop screens the toys are 2 to 9% smaller for it on the Play page, and 3 to 11% on the front page. Every wide window shows the 700 rows from -55 to 645. Only sky lies behind the text, never a roof or a hill.
- **Two stagings** (`stagings.js`): on a phone, upright or on its side, the player stands in front of the turnout and bigger, the dead lie closer together, a pull ends with the tram in the picture, and the camera stands still until the next dilemma. `getStaging()` in `useStaging.js` says which one the screen has, by the same media as in `scene.css`. A screen that changes from one to the other mounts the scene again, and it cuts to where it was.
- **An upright phone has another order** (`max-sm:` in `PlayPage.jsx`): the question is over the scene, on its sky, and after the hit the result takes its place. So one room does two jobs, and the scene gets the other one. `--text-room` says how much of the window the text takes, and the land starts under it.
- **The sky stands in the window, not on the stage** (`land/Sky.jsx`): the sun does not move with the camera. A new dilemma mounts the scene again, so each cloud works out from the clock how far it is.
- **A step down.** After a pull, the lower track is the main track of the next tile, one step lower. The ground and the tracks move up, and the backdrop stays, so the old track goes behind it.
- **The grass stays in its place** when the stage moves on to the next tile: `PaintedScene.jsx` tells the ground how far the game has come (`--ground-x`, `--ground-y`).
- **The drives are worked out once,** when the page loads (`motion/drive.js`), and play as Web Animations with `transform` and `opacity` only. `motion/timing.js` knows when the tram sets off and hits. The scene, the sounds and the results all ask there, so they stay together.
- **The hit comes when the paint touches.** `sizes.json` has the painted outline of the tram's front and of the side of each doll, and `getTouchDistance` in `tram/tramPose.js` compares them.
- **The turnout is a real one:** two switch blades turn on their heel in the same steps as the arm of the lever (`BLADES` in `geometry.js`, `animateBlades` in `land/Tracks.jsx`).

## Buttons and the picture

Nothing in the scene takes a press (`docs/decisions.md`). What the player does comes in from outside, as props of `PaintedScene.jsx` and through `tram/rideControl.js`, and `npm run test:picture` presses on everything that looks like a button.

## The pictures load in an order

A visit loads only the pictures of the current mode (day or night), of its own dolls and of its own tram.

1. `client/public/early.js` asks for the first backdrop while the app still loads, in the city of the saved tram.
2. The pictures that show.
3. The hidden ones that can show before a hit, such as the scared faces (`isHidden` in `pictures/Sprite.jsx`).
4. The ones for after a hit (`isAfterHit`), and the grass along the tracks, when the player first points at an answer.

A doll reacts, and the tram starts, only when the pictures for it are there, also after a very early vote (`play/usePictureOrder.js`). The limits: one tile up to 300 KB, and all pictures of the first dilemma up to 350 KB by day and 400 KB by night.

## The dolls

- **The label picks the doll** (`cast/cast.js`), so a dilemma from the admin page needs no extra field.
- **Faces.** `data-face` on a group around a doll says how it looks, and `scene-people.css` shows the pictures on the way there. A tied doll changes in one step, and an untied one raises its hands in steps.
- **The "phew" and the faces go together.** While a doll breathes out, `--breath` holds the picture with the open mouth for the length of its own voice (`getReliefSeconds` in `sound/voices.js`).
- **The hand on the lever** (`cast/useReach.js`): one number, the frame of the player that shows, goes one step at a time to the grip or back, so a change of mind only turns its way. A vote starts the pull from that frame, and the lever still moves at the same moment.
- **Wriggling** (`cast/wriggle.js`): a try and a rest while the doll is calm, no rest while it is scared, and a fight with the rope that grows from the vote to the hit.
- **Two starter questions say what a person does,** so the picture shows it (`cast/acts.js`, by the key of the question): one begs, and the mom shouts in a speech bubble (`cast/Shout.jsx`). Both keep that face until the vote, and never breathe out.
- **A new doll** needs its pictures ([The art](art.md)), a rule in `cast/cast.js`, a voice in `sound/voices.js` and a word in `photo/photoText.js`. A new kind of thing, like the car, needs its own file and a line in `cast/kinds.js`.

## The tram

- `tram/trams.js` picks the tram of a game and saves it in the browser under the key `tram`. After a derail another one takes over.
- **The ride** to the next city (`tram/useTramChange.js`) starts with a button in the header (`layout/RideButton.jsx`), which is outside of the page with the scene. `tram/rideControl.js` joins the two: the scene offers what it can do now, and without an offer the button is off. It works on the front page and on every question before the vote. An answer that comes while the next tram still loads goes with the old one. During the ride `PlayPage.jsx` has `ride`, and takes no answer.
- **Two places meet** after a derail or a ride. A pillar stands between their borders, and a quay end closes the river where only one side has it (`getJoinWater` and `hasBorderPillar` in `land/backdrops.js`).

## The ride

In `scene/ride/`. `ride.js` is a part of the app of its own: its code, pictures and sounds load when the player comes near the tram.

1. **The times and the way** are plain numbers in `rideTimes.js`, and what shows and moves at each time is in `ridePlan.js`, in two parts: away with the old tram, and back with the new one. Between them no tram is in sight, and React gives it the next picture.
2. **One clock:** in `playRide.js` every element has one animation that is as long as its part, also each sound (an empty animation that ends at its moment). So a hurry only changes the speed of all of them, and nothing can get out of step.
3. **Four places for one doll:** on the grass, in the door, at the window, and in the painted picture with the lever. In each frame one of them shows, or none. During the ride the lever stands alone.
4. **The door** is the painted one: two halves of the tram's own picture fold away, so each city has its own door with no new art. The doll in it is cut to the frame.
5. **The feet:** a step is a jump and a landing (`getSteps` in `rideTimes.js`). He moves on only in the air. Then the shoe stands on its spot, and the body goes on over it by a lean around that shoe (`getRunMoves` in `ridePlan.js`), so no shoe slides. Each step gets shorter by the same share as the doll gets smaller.

## The group photo

1. **Who is on it** (`photo/hits.js`): the summary has the label and the number of people of each picked track, and `cast.js` turns them into the same dolls as in the scene.
2. **What the board says** (`photo/photoText.js`), also the description for screen readers.
3. **Where everyone stands** (`photo/photoLayout.js`): in as many rows as show them the biggest, the ones the player knows in front, and never two of the same doll side by side. On a phone the tram and the lever are not there.
4. **The page** (`photo/GroupPhoto.jsx`) shows these places as HTML images, when all of them are there. The last vote asks for them already (`photo/preloadPhoto.js`).
5. **The picture to share** (`photo/photoFile.js`) draws the same places on a canvas of 1200 x 630, always by day.

## The toy parts

The signs, the answer cards, the sun and the moon are painted pictures in `client/src/assets/toy/`. CSS draws the rest: the buttons, the fields and the tabs. `toy.css` uses only the colors of `index.css`, which come in pairs for day and night, so a part has the same rules in both modes. The painted signs get the same colors from `SIGN_COLORS` in `scripts/art/palette.js`: change both together.

## How sound works

The game uses the browser's own Web Audio API, so it needs no library. `client/src/sounds.js` holds how a sound plays, and `scene/sound/sceneSounds.js` when.

1. **Load:** the page fetches each MP3 of `client/src/assets/sounds/`, one after the other, and decodes it once. A file that does not load is asked for again the next time that the game needs it.
2. **Play:** each play makes a new source. It goes through its own gain to the master gain, and from there to the speakers.
3. **The volume** moves only the master gain. The gain is the square of the slider, because the ear hears half the gain as only a bit softer. A phone has no slider, because it has its own volume keys.
4. **Blocked at first:** a browser gives a page no sound before the first click, tap or key. The `AudioContext` starts just after that moment (`wakeUp`), so the click gets its frame first.
5. **Loops:** an MP3 has a moment of silence at its ends, so the rails and the music repeat only a part inside the file.
6. **When:** each sound starts with its motion (`motion/timing.js`). The music fades away at the vote and comes back after the last hit.
7. **The voices** (`scene/sound/voices.js`): each doll has a file and a pitch. A higher pitch plays the file faster, so it also sounds like a smaller person. One touch gives one fright, and one release gives one "phew", but only when the mouse is away from both answers for 300 ms and the fright is over. So a mouse that sweeps over the answers gets no "phew" until it stops.

A new version of a sound needs only a file with the next number, such as `hit-4.mp3`.

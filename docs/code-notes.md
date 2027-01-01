# Notes on the code

Back to [where things are](structure.md). How the parts work together, which no single file can say. Paths are inside `client/src/components/`.

## A round

One round goes from the open question to the drive, the hit and the next question, and `play/` splits it over three files:

1. **The rules** (`play/round.js`): one pure function, `play(game, event)`, takes the game and what happened, and returns the game after it. The comment at its top lists the phases of a round and what can happen in each. The tests of the rules: `client/test/round.test.js`.
2. **The outside** (`play/useRound.js`): sends the vote, runs the timer of the hit, loads the pictures of the next round and keeps the tram in the browser. It tells the rules what happened.
3. **The page** (`play/Game.jsx`) only shows the game. The scene reports back through it: the tram has arrived, the rewind is over, the city has changed.

The vote and the drive run at the same time, so the answer of the server can come before the hit or after it. The results show when both are there.

## The scene

- **The window and the stage.** The box of the scene takes the free height of the page, but at most what the scene can fill at that width (`.scene-box` in `scene.css`). The camera (`motion/camera.js`) shows a part of the stage. The sky stands in the window and not on the stage, so the sun does not move with the camera.
- **The sky goes up behind the text above the scene** (`--sky-room` in `scene.css`, `skyRoom` in `classes.js`), so a low window has room for the sun over the roofs. Only sky lies behind the text, never a roof or a hill: where the sky is low, `--text-room` says how much of the window the text takes, and the land starts under it.
- **Two stagings** (`stagings.js`): on a phone, upright or on its side, the lever stands nearer to us, the dead lie closer together, and the camera stands still until the next dilemma. A screen that changes from one to the other mounts the scene again, and it cuts to where it was.
- **An upright phone has another order** (`max-sm:` in `play/Game.jsx`): the question is on the sky, and after the hit the result takes its place. The land starts under both (`--text-room`). On its side, the result takes the place of the question too, over the answers (`inQuestionRoom` in `classes.js`).
- **A step down.** After a pull, the lower track is the main track of the next tile, one step lower. The ground and the tracks move up, and the backdrop stays, so the old track goes behind it.
- **The drives are worked out once,** when the page loads (`motion/driveFrames.js`), and play as Web Animations (`motion/drive.js`) with `transform` and `opacity` only. `motion/timing.js` knows when the tram sets off and hits. The scene, the sounds and the results all ask there, so they stay together.
- **A rewind** turns those same animations around, on one clock (`rewindDrive` in `motion/drive.js`, called by `motion/useDrive.js`). The pick stays until they are back, and then “rewind ended” in `play/round.js` opens the question. How a question ends is in one place too: `getRoundEnd` in `cast/lineup.js`.
- **The hit comes when the paint touches.** `sizes.json` has the painted outline of the tram's front and of the side of each doll, and `getTouchDistance` in `tram/tramPose.js` compares them.
- **Two places meet** after a derail or a change of the tram. The one before goes on into the tile of the next one, and they blend there (`Lands` in `land/Backdrop.jsx`).

## The pictures load in an order

A visit loads only the pictures of the current mode, of its own dolls and of its own tram.

1. The pictures that show.
2. The hidden ones that can show before a hit, such as the scared faces (`isHidden` in `pictures/Sprite.jsx`).
3. The ones for after a vote (`isAfterHit`), such as the dead and the green lamp of the lever, when the player first points at an answer.

A doll reacts, and the tram starts, only when the pictures for it are there, also after a very early vote (`play/usePictureOrder.js`). The wait ends after 10 seconds. After 2 seconds the page says in words what it waits for: `onWait` of the scene, from `pictures/usePictureWait.js`, and from `tram/useTramChange.js` for the next city, also when that one does not load. It counts only pictures that should show (`data-hidden` marks the others). The same file says when the first scene of the front page and of the Play page can come in sight: when all of those are there, or after 10 seconds. Until then `PaintedScene.jsx` shows `EmptyScene.jsx` in its place, and no tram drives. On the front page that one and its line of text are in the built page, so they work before the app is there: the 2 seconds run in `index.css`. The limits: one tile up to 300 KB, and all pictures of the first dilemma up to 305 KB by day and 280 KB by night. `browser-tests/pages/weight.test.js` guards that, and `npm run speed` counts them too: every WebP file of the Play page until it is quiet, also the hidden faces and the 25 KB around the scene.

**A picture that does not load** is the job of one file, `pictures/missingPictures.js`. It hides every picture until it has loaded, tries again what failed (after 2 seconds, then after longer waits, when the browser is back online, and at the next vote), and turns the light of the scene after a flip of the theme switch, when all the pictures of the new mode are there. So `<html>` has two marks: `data-theme` for the page, and `data-pictures` for the light of the scene, the photo and their styles. A picture in a style sheet must stand in a custom property, such as `--day`: Chrome never asks again for a failed `url()` in a normal rule.

## The dolls

- **Faces.** `data-face` on a group around a doll says how it looks, and `scene-people.css` shows the pictures on the way there.
- **The lever at the turnout** (`cast/Lever.jsx`) has a picture of its own for the box and for the arm, so the arm can turn around the axle. While the player points at “Pull it” a CSS transition leans it, and the pull starts from where it is then. The blades of the turnout turn with it (`land/Tracks.jsx`).
- **The player** (`cast/Player.jsx`) is only in the question with “You” on the lower track, with painted frames of the pull.
- **Three starter questions say what somebody does** (`cast/acts.js`): the brother and his husband both cry, the two who say they are the human beg, and the mom shouts in a speech bubble (`cast/Shout.jsx`). A robot has no tears in any picture: its crying one begs, and the one who looks like the dad (`LOOKS_LIKE` in `cast/cast.js`) shows the scared one in its place.
- **A new doll** needs its pictures ([The art](art.md)), a rule in `cast/cast.js`, a voice in `sound/voices.js` and a word in `photo/photoText.js`. A doll can also play somebody else: `roles` in its rule says who (the ex is an influencer). A new kind of thing, like the car, needs its own file and a line in `cast/kinds.js`.

## The change of the tram

`tram/trams.js` picks the tram of a game and saves it in the browser. The button (`layout/TramButton.jsx`) is outside of the page with the scene, and `tram/tramControl.js` joins the two: the scene offers what it can do now, and without an offer the button is off. `tram/useTramChange.js` loads the next tram and its land when the player comes near the button. A press sets the city that it waits for, a later press sets another one, and an answer takes it away. When its pictures are there, `PaintedScene.jsx` gives both cities to `land/Backdrop.jsx` and `tram/Tram.jsx` until one CSS animation is over (`is-fading` in `scene.css`). It loads every picture of the tram first, so an answer can start the drive in the middle of the fade.

## The group photo

1. **Who is on it** (`photo/hits.js`): the summary has the label and the number of people of each picked track, and `cast.js` turns them into the same dolls as in the scene.
2. **What the board says** (`photo/photoText.js`), also the description for screen readers.
3. **Where everyone stands** (`photo/photoLayout.js`, and `photo/photoRows.js` for who stands next to whom): in as many rows as show them the biggest, with room for the whole trolley and the car next to them, or on a phone for the broken things in front of them. The player and the small dolls stand in the front row, and never two of the same doll side by side.
4. **The drawing** (`photo/photoDrawing.js`): the sky, the land, the rails and everyone on their places, on a canvas of any size, by day or by night. Both the page and the picture to share show it.
5. **The page** (`photo/GroupPhoto.jsx`) puts the board and the name of the player over the drawing as HTML, so they grow with the text size of the browser. It also holds the pictures of the drawing as hidden `<img>`: so `missingPictures.js` knows them, and the photo is drawn again when a late one comes. The last vote asks for them already (`photo/preloadPhoto.js`).
6. **The picture to share** (`photo/photoFile.js`) is 1200 x 630, always by day, and has its words on the canvas.

## Two friends

In `friend/`. `friendLink.js` turns the answers into the letters of a link and back, by the places in `linkKeys.js`. `pages/FriendPage.jsx` reads the link and picks what to show: the first screen of the game, the comparison, or why the link compares nothing. `savedFriend.js` keeps the last link in the browser until the end of the game, where `FriendSign.jsx` uses it. During the game, `gameAgainstFriend.js` only counts. The own answers always come from the server, so the page and the end screen agree.

## The toy parts

The signs, the answer cards, the sun and the moon are painted pictures in `client/src/assets/toy/`. CSS draws the rest: the buttons, the fields and the tabs. `toy.css` uses only the colors of `index.css`, which come in pairs for day and night. The painted signs have the same `face`, `main` and `quiet`, and the iPhone icon has the `paper` of the day: after a change of one of these, they need new pictures.

## The sound

The game uses the browser's own Web Audio API. `client/src/sounds.js` holds how a sound plays, and `scene/sound/` when: `peopleSounds.js` for the voices, and `driveSounds.js` for the tram.

1. **Load:** the page fetches each MP3 of `client/src/assets/sounds/`, one after the other. A file that does not load is asked for again the next time.
2. **The volume** moves only the master gain. The gain is the square of the slider, because the ear hears half the gain as only a bit softer.
3. **Blocked at first:** a browser gives a page no sound before the first click. The `AudioContext` starts just after it (`wakeUp`), so the click gets its frame first.
4. **Loops:** an MP3 has a moment of silence at its ends, so the rails and the music repeat only a part inside the file.
5. **The rewind** is two files: `rewind` speeds up, and `rewind-stop` drops from the top speed. After a short rewind the stop starts further on in its file, at the speed that the tape has then (`getTapeStopOffset` in `sound/driveSounds.js`).
6. **The voices** (`scene/sound/voices.js`): each doll has a file and a pitch. A higher pitch plays the file faster, so it also sounds like a smaller person.

A new version of a sound needs only a file with the next number, such as `hit-4.mp3`.

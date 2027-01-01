# The art

Back to [where things are](structure.md). The pictures of the game, and what a new one needs.

The finished pictures are in `client/src/assets/`. They are cut from large paintings outside this repo, so **never edit a picture here**. `assets/scene/sizes.json` comes with them: the size of each picture, and the painted outline of what the trolley can hit.

## The scene images

The code finds a picture by its folder and its name, such as `getSprite("dolls/tied/robber/calm")`:

```
dolls/tied/     the 36 dolls on the tracks, a folder with 6 pictures each (robot-3 has 2)
dolls/untied/   the player and the 5 passengers, a folder with 8 pictures each
player/         the player on the track from rest to the pulled lever, and that lever alone, left and pulled
turnout-lever/  the lever at the turnout: its box with a red and with a green lamp, and its arm
lever/          the lever icons of the answer cards
tram/<city>/    the 4 views of that city's tram, and its wreck
tracks/         a straight piece, the turnout, its two switch blades, and the buffer stop
backdrops/      what lies behind the tracks: a folder for each place, with 3 tiles by day and 3 by night
sky/            the sun, the moon, the stars, and 3 clouds by day and by night
ground/         the grass: its blades and its waves by day and by night, one soft light, and the shade around the tracks
grass-blades/   short grass blades in front of what lies on the grass, and along the gravel of tracks/
things/         the car, the bag of money and its notes
effects/        the blood and the dust
```

- **Colors.** A lighter or darker spot of a part stays lighter or darker, so the light and the grain of the paint stay.
- **Night** is the day under the moon: darker, calmer and a little cooler. The grass has a night picture, and each painting comes with one. The sprites get darker in the browser (`pictures/moonlight.js`).
- **Dolls.** A doll on a track lies on its back, seen from its feet, tied up with 3 pairs of coils, and looks at the player. Its 6 pictures: calm, scared, watching (it sees the tram), crying, dead, and standing for the group photo. The player and the passengers have their hands free, and 3 steps of the hands in place of watching. The pictures of a doll have one middle line and one length, so it does not jump when its face changes. The standing one is made from the dead one: turned upright, with a mirror of its clean side over the blood.
- **Robots.** `robot` and the dirty `robot-2` beg in their crying picture, without tears, and lie in dark oil in place of blood. `robot-3` uses the pictures of the dad until the hit, so it has only a dead and a standing one, with its cables. At night the light in a robot's face keeps its glow (`cast/RobotNight.jsx`), so a new painting needs its eyes and its mouth at the same place.
- **The tram** is one painting in the colors of each city. The places of its windows and wheels are in `tram/tramViews.js`. Its steel wheels look out under the dark skirt by their lower half, and their lowest point stands on the rail, so a new painting keeps that line.
- **The turnout.** The two switch blades are pictures of their own, cut out of the turnout, so they can turn.
- **The grass has one color,** near the trees and meadows of the paintings, and all blades come from it. The last rows of the paintings go over into that color, by day and by night.
- **The grass** is three small pictures that repeat and lie on top of each other: the blades, broad waves of sun and shade, and a soft light over the whole stage. Together they are less than half as big as one large picture with all of it.
- **The field goes back.** Behind the main track the same grass lies over the ground twice more, with blades of half and a quarter of the size, each with a soft edge, and paler to the top (`.scene-far-grass` in `scene.css`, and `FAR_GRASS` in `photo/photoLayout.js` for the group photo). The light and the waves stay in their place, so no band shows.

The pictures are cut to the numbers of `geometry.js`, such as `TURNOUT`, `STEP` and `GROUND_SIZES`: after a change there, they need to be made again.

## The paintings

A place behind the tracks is one long painting, in 3 tiles that go on into each other in a circle: 1, 2, 3, 1. There are five: the four cities, and `town` for the trolley of the countryside.

The files are `day-1.webp` to `day-3.webp` and `night-1.webp` to `night-3.webp`, all of one size. After a new one: `npm run build` and `npm run test:browser -- backdrops`, which checks that each tile goes on into the next.

- **No line between two tiles.** Each picture ends with the first 4 units of the next one, and lies under it there (`PAINTING_OVERLAP` in `geometry.js`). Both show the same, so a join on a part of a pixel shows nothing.
- **No wall in front.** The lowest rows of a painting are a pale meadow, from about row 256 on. There it fades out over the far grass of the ground (`MEADOW_FADE`), which is as pale. It is one mask over all tiles, because half clear pixels would show twice where two tiles lie over each other.
- **Two places side by side,** after a derail or a change of the trolley, blend over 150 units (`Lands` in `land/Backdrop.jsx`): the first one goes on into the tile of the next one and fades out there.
- **Leave the middle of the sky free:** the number of the dilemma stands there, so a tower goes to its left or its right.
- **The flag of the country** is painted on a roof of the first tile of each city, so it comes, slides and gets dark with it.
- **The group photo** shows the first tile of the town, with its church in sight on every screen (`CHURCH` in `photo/photoLayout.js`).

A new city also needs its trolley: its pictures in `assets/scene/tram/`, its name and country in `tram/trams.js`, and its flag in the painting.

## The sky

`land/Sky.jsx` draws it behind every place. The sun and the moon are cut from the same painting as those of the theme switch. Where everything is: `land/skySpots.js`. The colors: `styles/sky.css`.

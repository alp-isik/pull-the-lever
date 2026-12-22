# The art

Back to [where things are](structure.md). How the pictures of the game are made.

## Make the pictures again

The pictures in `client/src/assets/` are in git. Their source art is not: large painted PNG sheets, in `art-source/raw/`, which git ignores. **Never edit a picture:** change the script or its data and run it again. The scripts need Google Chrome, which does the pixel work.

| Script                              | What it makes                                                           |
| ----------------------------------- | ----------------------------------------------------------------------- |
| `node scripts/art/cut-sprites.js`   | Everything in `assets/scene/`, with the sizes in `sizes.json`           |
| `node scripts/art/cut-toy-parts.js` | The signs, the sun and the moon in `assets/toy/`                        |
| `node scripts/art/make-app-icon.js` | The icons and the logo in `client/public/`, from the lever of the scene |

| Folder in `scripts/art/` | What it holds                                                                                 |
| ------------------------ | --------------------------------------------------------------------------------------------- |
| `palette.js`             | The colors. Each one is a "from", as in the source art, and a "to".                           |
| `sheet-map/`             | What lies where on the sheets, and how big and sharp each picture gets.                       |
| `cut/`                   | Cuts the tram, the player, the things, the dolls, the plants and the tracks off their sheets. |
| `paint/`                 | Makes the grass, the shade of the tracks on it, and the grass blades.                         |
| `backdrops/`             | Makes the hills and the cities behind the tracks, with their borders.                         |
| `tools/`                 | What they share: read a sheet, remove the green, find the parts, change a color.              |

## The scene images

The code finds a picture by its folder and its name, such as `getSprite("dolls/tied/robber/calm")`:

```
dolls/tied/     the 33 dolls on the tracks, a folder with 7 pictures each
dolls/untied/   the player and the 5 passengers, a folder with 8 pictures each
player/         the player from rest to the pulled lever, and that lever alone
player/ride/    the player on the ride: the run away and back, the hops, and the face and the arm at the window
lever/          the lever icons of the answer cards
tram/<city>/    the 4 views of that city's tram, and its wreck
tracks/         a straight piece, the turnout, its two switch blades, and the buffer stop
backdrops/      what lies behind the tracks: hills/ and a folder for each city, with 3 tiles by day and 3 by night
borders/        the quay or the wall in front of each backdrop, and the pillar between two of them
water-end/      the quay end that closes a river where the next tile has land
ground/         the grass: its blades and its waves by day and by night, one soft light, and the shade around the tracks
grass-blades/   short grass blades in front of what lies on the grass, and along the gravel of tracks/
plants/         the single flowers and the wild plants, a folder with a picture by day and by night each
things/         the car, the bag of money and its notes
effects/        the blood and the dust
```

- **Colors.** A lighter or darker spot of a part stays lighter or darker, so the light and the grain of the paint stay.
- **Night** is the day with the light off: the same hues, only darker (`NIGHT_LAND` in the palette). The land, the grass and the plants have a night picture. The sprites get darker in the browser (`pictures/moonlight.js`). By day the windows of the houses are dark glass, and at night they keep their light.
- **Dolls.** A doll on a track lies on its back, seen from its feet, tied up with 3 pairs of coils, and looks at the player. Its 7 pictures: calm, scared, relieved, watching (it sees the tram), crying, dead, and standing for the group photo. The player and the passengers have their hands free and 3 steps of the hands in place of relieved and watching. The script puts the pictures of a doll on one middle line and gives them the same length, so a doll does not jump when its face changes. The standing one is made from the dead one: turned upright, with a mirror of its clean side over the blood.
- **The run** is 6 frames each way, two steps, seen from behind on the way to the tram and from the front on the way back. The script gives the frames of a run the same height and one middle line through the head (`sameHeight` and `middles` in `sheet-map/sprites.js`), so a foot in the air stays in the air.
- **The tram** has one painted sheet, and the script paints it once for each city (`TRAM_PAINTS`). The places of its windows and wheels are in `tram/tramPose.js`.
- **The turnout.** The script cuts the two switch blades out of the painting (`TURNOUT_ART` in `sheet-map/tracks.js`), and paints the rails and the ground that they covered.
- **The grass** is three small pictures that repeat and lie on top of each other: the blades, broad waves of sun and shade, and a soft light over the whole stage. The land behind the tracks gets the same grass at half the size.
- **Grass blades** stand in front of the bottom of what stands on the grass, and in clumps along the gravel. The plants get none, because the blades hide their leaves. A dead doll gets none, so its blood shows in full.
- **Plants** have one hand-made picture for each of the 3 tiles (`land/plantSpots.js`). They stand only where nothing else ever comes, and `npm run test:hit` plays every kind of round to check it. A new plant needs a cell in `sheet-map/plants.js`, a run of the script and a spot.

After a change in `geometry.js`, run `cut-sprites.js` again: the script reads the places from there.

## The cities

A city is not one painting. Each thing in it is a painted toy of its own, and `backdrops/cities.js` has the rows of toys of each city, from far to near. `city-layout.js` places them, and `city-mistakes.js` stops the script when a city could not be real, such as a house in the water, a bridge that does not meet the land, or a landmark behind the waiting tram. The message names the toy and its place.

- **Every tile joins every other tile.** The outer edges of a tile are those of the hills, and in every city the same river with a low quay runs through all 3 tiles at the same height.
- **A border** splits each backdrop from the grass (`BORDERS` in `cities.js`, `cut-borders.js`): a quay along water, and a wall on land. The script repeats one period of a painted strip a whole number of times across a tile, so it runs on over each join.
- **Far things are paler and softer** (`FAR_AIR`, and `BORDER_AIR` for the border).

To add a city:

1. **Its tram:** the colors in `TRAM_PAINTS` and the name in `tram/trams.js`.
2. **Its toys:** paint them in sheets on a flat magenta background, each toy alone, in the style of the others. Cut each sheet into one PNG for each toy: `art-source/raw/cities/<sheet>/<number>.png`.
3. **Its rows** in `CITIES`, with its trees and its border. A low, wide window shows only the rows of a tile from about 150 down, and the waiting tram hides x 279 to 661 below its roof. So the landmarks of the near and middle rows stand between x 661 and 1500, where a phone shows them too. Mark each landmark in `TOY_FACTS`. A bridge needs the height of its road (`deck`).
4. **Run** `cut-sprites.js`, and look at each tile in the game, by day and by night, zoomed in. `npm run test:backdrops` checks that the new tiles join with all others.

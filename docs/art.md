# The art

Back to [where things are](structure.md). How the pictures of the game are made.

## Make the pictures again

The pictures in `client/src/assets/` are in git. Their source art is not: large painted PNG sheets, in `art-source/raw/`, which git ignores. **Never edit a picture:** change the script or its data and run it again. The scripts need Google Chrome, which does the pixel work.

| Script                              | What it makes                                                           |
| ----------------------------------- | ----------------------------------------------------------------------- |
| `node scripts/art/cut-sprites.js`   | Everything in `assets/scene/`, with the sizes in `sizes.json`           |
| `node scripts/art/cut-toy-parts.js` | The signs, the sun and the moon in `assets/toy/`                        |
| `node scripts/art/make-app-icon.js` | The icons and the logo in `client/public/`, from the lever of the scene |

| Folder in `scripts/art/` | What it holds                                                                                          |
| ------------------------ | ------------------------------------------------------------------------------------------------------ |
| `palette.js`             | The colors. Each one is a "from", as in the source art, and a "to".                                    |
| `sheet-map/`             | What lies where on the sheets, and how big and sharp each picture gets.                                |
| `cut/`                   | Cuts the tram, the player, the things, the dolls, the plants, the sky and the tracks off their sheets. |
| `paint/`                 | Makes the grass, the shade of the tracks on it, and the grass blades.                                  |
| `backdrops/`             | Makes the countryside and the cities behind the tracks, with their borders.                            |
| `tools/`                 | What they share: read a sheet, remove the green, find the parts, change a color.                       |

## The scene images

The code finds a picture by its folder and its name, such as `getSprite("dolls/tied/robber/calm")`:

```
dolls/tied/     the 33 dolls on the tracks, a folder with 7 pictures each
dolls/untied/   the player and the 5 passengers, a folder with 8 pictures each
player/         the player from rest to the pulled lever, and that lever alone
player/ride/    the player on the ride: the start, the sprint away and back, the slide to a stop, the hops, and the face and the arm at the window
lever/          the lever icons of the answer cards
tram/<city>/    the 4 views of that city's tram, and its wreck
tracks/         a straight piece, the turnout, its two switch blades, and the buffer stop
backdrops/      what lies behind the tracks: hills/ and a folder for each city, with 3 tiles by day and 3 by night
moving/         what moves in the countryside: the sails of the mill, and a sheep with its head up
sky/            the sun, the moon, the stars, and 3 clouds by day and by night
borders/        the quay or the wall in front of each backdrop, and the pillar between two of them
water-end/      the quay end that closes a river where the next tile has land
ground/         the grass: its blades and its waves by day and by night, one soft light, and the shade around the tracks
grass-blades/   short grass blades in front of what lies on the grass, and along the gravel of tracks/
plants/         the single flowers, a dandelion, a toadstool and a stone, a folder with a picture by day and by night each
things/         the car, the bag of money and its notes
effects/        the blood and the dust
```

- **Colors.** A lighter or darker spot of a part stays lighter or darker, so the light and the grain of the paint stay.
- **Night** is the day with the light off: the same hues, only darker (`NIGHT_LAND` in the palette). The land, the grass and the plants have a night picture. The sprites get darker in the browser (`pictures/moonlight.js`). By day the windows of the houses are dark glass, and at night they keep their light.
- **Dolls.** A doll on a track lies on its back, seen from its feet, tied up with 3 pairs of coils, and looks at the player. Its 7 pictures: calm, scared, relieved, watching (it sees the tram), crying, dead, and standing for the group photo. The player and the passengers have their hands free and 3 steps of the hands in place of relieved and watching. The script puts the pictures of a doll on one middle line and gives them the same length, so a doll does not jump when its face changes. The standing one is made from the dead one: turned upright, with a mirror of its clean side over the blood.
- **The sprint** is 8 frames each way, two steps, seen from behind on the way to the tram and straight from the front on the way back. The bodies and the heads are painted apart: the head is the same picture in every frame, so it stays on its aim while the body works. Only one half of the run is painted, and the other half is its mirror, but the head is never mirrored. The script gives the frames of a run the same height and one middle line through the neck (`sameHeight` and `middles` in `sheet-map/sprites.js`), so a foot in the air stays in the air.
- **The tram** has one painted sheet, and the script paints it once for each city (`TRAM_PAINTS`). The places of its windows and wheels are in `tram/tramViews.js`.
- **The turnout.** The script cuts the two switch blades out of the painting (`TURNOUT_ART` in `sheet-map/tracks.js`), and paints the rails and the ground that they covered.
- **The grass** is three small pictures that repeat and lie on top of each other: the blades, broad waves of sun and shade, and a soft light over the whole stage. The land behind the tracks gets the same grass at half the size.
- **Grass blades** stand in front of the bottom of what stands on the grass, and in clumps along the gravel. A dead doll gets none, so its blood shows in full.
- **Plants** come from one painting, so all of them have the same painted wood, the same light and one scale. `cut/plants.js` puts each one into the grass: its foot goes into the ground, a few blades of the grass around it stand in front of its bare stem and never in front of a leaf, and its shadow falls to the right. Where they stand, and which flowers belong to which place: `land/plantSpots.js`. The row gives the size. They stand only where nothing else ever comes, and `npm run test:hit` plays every kind of round to check it, and that no window cuts one off. A new plant needs a cell in `sheet-map/plants.js`, a run of the script and a spot.

After a change in `geometry.js`, run `cut-sprites.js` again: the script reads the places from there.

## The countryside

The hills are built like the cities: single painted toys on an empty land. But nothing there stands in rows, so its layout has other rules.

- **`backdrops/country.js`** has the 3 tiles: the sheep farm with the church behind the hills, the mill with the harvest, and the cows at the pond with two small houses. Each thing has only a spot. Its size comes from that spot: the higher on the hill, the further away and the smaller.
- **One painted land, three shapes.** `country-land.js` moves the columns of the same empty land up, down and sideways, so each tile has hills of its own, and its outer edges stay the same.
- **The fields and the paths** are not toys. A painted square of a crop, seen from straight above, lies on its hill like a cloth (`paint-fields.js`), so its rows run away from us. A path runs from the door of its house to another path, or over the top of a hill.
- **`country-mistakes.js` stops the script** when the place could not be real: a house in the air or without a path to its door, a sheep in the wheat or in the pond, a tractor on the grass, a tree in front of a door, a path that ends in the grass, two copies side by side, a tree that reaches up to the sun, or too many things for a calm place. `client/test/country.test.js` runs it without the pictures.
- **The shadows** fall to the right, away from the sun in the sky. The toys of the cities have only a soft shadow under them, because they stand in close rows.
- **Two things move:** the sails of the mill turn, and one sheep lifts its head from time to time. The sheep is a small picture of the same place, over the tile (`cut-country.js`).

To add a toy: its picture in `art-source/raw/country/`, a line in `COUNTRY_TOYS` with its height next to the wall, and a spot in a tile. Then run `cut-sprites.js`.

## The sky

`land/Sky.jsx` draws it behind every place, and it stands still while the camera moves. The sun and the moon are cut from the same painting as those of the theme switch (`sheet-map/sky.js`), so they are the same toys. A flip of the switch lets one go down behind the land and the other one come up. Where everything is: `land/skySpots.js`. The colors: `styles/sky.css`.

## The cities

A city is not one painting. Each thing in it is a painted toy of its own, and `backdrops/cities.js` has the rows of toys of each city, from far to near. `city-layout.js` places them, and `city-mistakes.js` stops the script when a city could not be real, such as a house in the water, a bridge that does not meet the land, a roof that reaches up to the sun, or a landmark behind the waiting tram. The message names the toy and its place.

- **Every tile joins every other tile.** The outer edges of a tile are those of the countryside, and in every city the same river with a low quay runs through all 3 tiles at the same height.
- **A border** splits each backdrop from the grass (`BORDERS` in `cities.js`, `cut-borders.js`): a quay along water, and a wall on land. The script repeats one period of a painted strip a whole number of times across a tile, so it runs on over each join.
- **Far things are paler and softer** (`FAR_AIR`, and `BORDER_AIR` for the border).

To add a city:

1. **Its tram:** the colors in `TRAM_PAINTS` and the name in `tram/trams.js`.
2. **Its toys:** paint them in sheets on a flat magenta background, each toy alone, in the style of the others. Cut each sheet into one PNG for each toy: `art-source/raw/cities/<sheet>/<number>.png`.
3. **Its rows** in `CITIES`, with its trees and its border. A low, wide window shows only the rows of a tile from about 150 down, and the waiting tram hides x 279 to 661 below its roof. So the landmarks of the near and middle rows stand between x 661 and 1500, where a phone shows them too. Mark each landmark in `TOY_FACTS`. A bridge needs the height of its road (`deck`).
4. **Run** `cut-sprites.js`, and look at each tile in the game, by day and by night, zoomed in. `npm run test:backdrops` checks that the new tiles join with all others.

# Speed

Back to the [README](../README.md).

Measured on 2026-12-20 on a phone screen at 3x density, with a 4x slower processor, slow 4G and an empty cache: the middle of 3 to 7 runs. `npm run speed` measures the load and the frames of three votes.

| What                                        | Before        | Now             | The floor                                                                  |
| ------------------------------------------- | ------------- | --------------- | -------------------------------------------------------------------------- |
| The Play page shows its scene               | 5.2 s         | 2.6 s           | 0.7 s for an empty page, 2.2 s with only the files of this view and no app |
| The answers can be clicked                  | 3.6 s         | 2.5 s           | the same                                                                   |
| Every picture that shows is there (HTTP/2)  | 5.6 s         | 3.6 s           | 150 KB of pictures take 0.9 s on this line                                 |
| The front page shows its title              | 2.5 s         | 0.7 s           | 0.7 s for an empty page                                                    |
| The slowest frame at a first vote           | 105 ms        | 66 ms           | one frame of the screen (12 ms for an empty click)                         |
| The same at the derail                      | 95 ms         | 71 ms           | the same                                                                   |
| 100 players vote at once                    | 234 answers/s | 1,218 answers/s | 15,800 for a route that only says “ok”                                     |
| 500 players at once                         | 240 answers/s | 1,480 answers/s | 30,900 for the same route                                                  |
| 100 players at once, with 200,000 old votes | 69 answers/s  | 513 answers/s   | 15,800                                                                     |

No vote was lost in any run.

Since then the scene got a sky, plants and borders. Measured on 2026-12-22: all the people are there after 4.2 s, and the first words of the page after 2.1 s, not 1.2. Why later: the backdrop and the dilemmas load next to the script and take a part of the line. That trade is fine, because the first words were only “Loading the tracks…”.

## What made it faster

- **The first request leaves early.** `client/public/early.js` asks for the dilemmas and the first backdrop while the app still loads.
- **The build draws the front page,** with its styles inside (`client/vite-plugins/front-page.js`).
- **The pictures that show come first,** and then the hidden ones, such as the scared faces (`usePictureOrder.js`).
- **The pictures are only as good as a person can see:** a lower WebP quality for all but the land, the grass and the dolls looks the same. That took about 60 KB from the first question (the heaviest city: 446 to 382 KB), and its pictures are there 0.3 s sooner.
- **SQLite writes to a log** and waits for the disk less often (`setFastWrites` in `server/src/db/connection.js`), and an index counts the votes.
- **The sound starts just after the first click,** so the click gets its frame first.

## Where the rest goes

- **The load** waits for the script: 134 KB, most of it React and its router.
- **The sounds** share the line with the pictures, and do not wait for them: the first pull needs its sounds.
- **A vote on the server** waits for Sequelize, with 4 queries for each vote. Fewer queries are harder code, and only worth it with many players at once.
- **The first frame of a vote** is React, the styles, and the first paint of the pictures in their new place.

Tried and left out: a higher priority for the pictures that show (no gain), and a smaller picture of the tracks (0.15 s, but the wood gets softer). A trap: a `box-shadow` on a part of the first paint cost about 50 ms.

# Speed

Back to the [README](../README.md).

Measured on 2027-01-01.

| What                                                                       | Result       |
| -------------------------------------------------------------------------- | ------------ |
| The front page shows its title, on a phone screen with slow 4G             | 0.4 s        |
| The answers of the first question can be pressed, on the same phone        | 2.3 s        |
| The whole scene is there, on the same phone                                | 3.3 s        |
| The slowest frame of a vote, with a 4x slower processor                    | 75 to 110 ms |
| The slowest frame when the next trolley comes, with a 4x slower processor  | 90 to 175 ms |
| 100 players vote at the same time: votes that the server saves in a second | about 1,000  |
| The same: 95 of 100 answers come within                                    | 126 ms       |
| The same: votes that got lost                                              | 0 of 10,139  |

Measure again with `npm run speed` (the frames, and the size of the pictures) and `npm run speed:votes` (the server). Slow 4G is 1.6 Mbit a second with a delay of 150 ms, with a 4x slower processor and an empty cache.

## What made it faster

- **The build draws the front page,** with its styles inside (`client/vite-plugins/front-page.js`).
- **The pictures that show come first,** and then the hidden ones, such as the scared faces (`usePictureOrder.js`).
- **The pictures are only as good as a person can see:** a lower WebP quality for all but the land, the grass and the dolls looks the same. That took about 60 KB from the first question (the heaviest city: 446 to 382 KB), and its pictures are there 0.3 s sooner.
- **SQLite writes to a log** and waits for the disk less often (`setFastWrites` in `server/src/db/connection.js`), and an index counts the votes.
- **The sound starts just after the first click,** so the click gets its frame first.

## Where the rest goes

- **The load** waits for the script: 141 KB, most of it React and its router.
- **The sounds** share the line with the pictures, and do not wait for them: the first pull needs its sounds.
- **A vote on the server** waits for Sequelize, with 4 queries for each vote. Fewer queries are harder code, and only worth it with many players at once.
- **The first frame of a vote** is React, the styles, and the first paint of the pictures in their new place.

Tried and left out: a script that asks for the dilemmas and the first backdrop while the app still loads. Measured on 2027-01-01 on a phone screen, the middle of 5 runs: the whole scene comes at the same time without it (3.6 s with a delay of 150 ms for each request, 6.6 s and not 6.3 s with Chrome’s slow 4G, 560 ms). The question and the answers come later: 2.1 s and not 1.8 s, and 3.6 s and not 2.5 s on Chrome’s slow 4G. Also left out: a higher priority for the pictures that show (no gain), and a smaller picture of the tracks (0.15 s, but the wood gets softer). A trap: a `box-shadow` on a part of the first paint cost about 50 ms.

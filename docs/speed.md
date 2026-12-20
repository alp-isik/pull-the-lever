# Speed

Back to the [README](../README.md).

Measured on 2026-12-20: a phone screen at 3x density, a 4x slower processor, slow 4G and an empty cache for the loads, and the middle of 3 to 7 runs. `npm run speed` measures the load and the frames of three votes.

| What                                        | Before        | Now             | The floor                                                                  |
| ------------------------------------------- | ------------- | --------------- | -------------------------------------------------------------------------- |
| The Play page shows its scene               | 5.2 s         | 2.6 s           | 0.7 s for an empty page, 2.2 s with only the files of this view and no app |
| The answers can be clicked                  | 3.6 s         | 2.5 s           | the same                                                                   |
| Every picture that shows is there (HTTP/2)  | 5.6 s         | 3.6 s           | 150 KB of pictures take 0.9 s on this line                                 |
| The front page shows its title              | 2.5 s         | 2.4 s           | 0.7 s for an empty page                                                    |
| The slowest frame at a first vote           | 105 ms        | 66 ms           | one frame of the screen (12 ms for an empty click)                         |
| The same at the derail                      | 95 ms         | 71 ms           | the same                                                                   |
| 100 players vote at once                    | 234 answers/s | 1,218 answers/s | 15,800 for a route that only says “ok”                                     |
| 500 players at once                         | 240 answers/s | 1,480 answers/s | 30,900 for the same route                                                  |
| 100 players at once, with 200,000 old votes | 69 answers/s  | 513 answers/s   | 15,800                                                                     |

No vote was lost in any run.

## What made it faster

- **The first request leaves early.** `client/public/early.js` asks for the dilemmas and the first hills while the app still loads.
- **The pictures that show come first,** and then the hidden ones, such as the scared faces (`usePictureOrder.js`). Only a vote before they are there waits, with the trolley, for 10 seconds at most.
- **SQLite writes to a log** and waits for the disk less often (`setFastWrites` in `server/src/db/connection.js`), and an index counts the votes.
- **The sound starts just after the first click,** so the click gets its frame first.

## Where the rest goes

- **The load** waits for the script: 113 KB, two thirds of it React and its router.
- **A vote on the server** waits for Sequelize, with 4 queries for each vote.
- **The first frame of a vote** is React, the styles, and the first paint of the pictures in their new place.

## What could come next

- **The front page drawn at the build,** without the scene: the title after 0.9 seconds, measured on a copy. It costs a build step, a page of its own on the server and a hash in the Content Security Policy, and the text of the button (“Continue (12 of 21)”) changes when the app is there.
- **Fewer queries for each vote:** harder code, and only worth it with many players at once.
- **Tried and left out:** a higher priority for the pictures that show (no gain), and a smaller picture of the tracks (0.15 s, but the grain of the wood gets softer).
- **A trap:** a `box-shadow` on a part of the first paint, such as the theme switch, cost about 50 ms.

# Pull the Lever: project rules

Read [docs/structure.md](docs/structure.md) first: the folders, the words in the code, and where to change what. How the parts work together: [docs/code-notes.md](docs/code-notes.md). The commands: [docs/setup.md](docs/setup.md#commands).

## The code

- Plain JavaScript (ES modules), not TypeScript.
- The client calls the API only through `client/src/api.js`. The one exception is `client/public/early.js`, which asks for the dilemmas while the app still loads.
- Shared Tailwind classes go in `client/src/styles/classes.js`. Do not write a new button style in a page. Tailwind also reads the comments: a word such as "ring" there makes a class.
- Game logic goes in `server/src/services/`. Route files only read the request, check it, call a service and send the response.
- Throw `httpError(status, message)` for client errors. Express 5 sends errors from async routes to the error handler.
- What the client and the server both need is in `shared/`: the text limits, and the paths and titles of the pages.
- No transaction around a vote: see [docs/decisions.md](docs/decisions.md#votes-and-players).
- `demo-pages.json` has the app's main pages, for a live demo. Change it when a page is added, moved or removed.

## The look

- The page is black, white and gray, and the night is the mirror of the day: what is black by day is white at night. No part has a hue in one mode that it does not have in the other. Red only means danger (delete, error, blood). Other colors are only in the scene and on the toys (the tram, the lever, the sun and the moon).
- The page colors are in `client/src/styles/index.css`. The colors of the pictures are in `scripts/art/palette.js`: change them there and run the cut scripts, never edit a WebP file ([docs/art.md](docs/art.md)).
- Check the contrast in both modes: 4.5:1 for text, 3:1 for parts.
- After a change to the look, run `npm run readme:pictures`, look at the new pictures, and check that the README still says what they show.

## Before a commit

- `npm run format`, `npm run lint` and `npm test`. An API test in `server/test/` for every new endpoint.
- After a change to a page or the scene: `npm run build`, then its browser test (`npm run test:...`).

## What makes a good question

Check every new starter question, and every question that a player sends in, with these rules.

1. Everything on a track is really there: a person, an animal, a thing. Never an idea, such as ten years of life, a prison sentence or a delay.
2. It is clear at the first read, with no story before it. Who is there must make sense.
3. It is about a relation or a feeling: your mom, age, a person who begs.
4. The two sides are a fair comparison: a job against a job, not a scientist against strangers.
5. 1 to 5 on each track, as the question needs. Not always five against one.
6. No chance: no boxes, no coin flips, no "maybe".

A second question can make the one before it deeper: your mom, then she shouts "Pull it!".

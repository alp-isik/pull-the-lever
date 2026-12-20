# Pull the Lever: project rules

Read the README, and `docs/` for the setup, the commands, the API and the project structure.

- Use plain JavaScript (ES modules), not TypeScript.
- The client calls the API only through `client/src/api.js`. The one exception is `client/public/early.js`, which asks for the dilemmas while the app still loads.
- Put shared Tailwind classes in `client/src/components/styles.js`. Do not write a new button style in a page.
- The server keeps game logic in `server/src/services/`. Route files only read the request, check it, call a service and send the response.
- Throw `httpError(status, message)` for client errors. Express 5 sends errors from async routes to the error handler.
- `demo-pages.json`: the app's main pages, for a live demo. Change it when a page is added, moved or removed.
- What the client and the server both need is in `shared/`: the text limits and the page paths.
- Add an API test in `server/test/` for every new endpoint. Run `npm test` before you commit.
- Run `npm run format` and `npm run lint` before you commit.
- Colors: the page is black, white and gray, and the night is the mirror of the day: what is black by day is white at night. No part has a hue in one mode that it does not have in the other. Red only means danger (delete, error, blood). Other colors are only in the scene and on the toys (the tram, the lever, the sun and the moon). The colors of the pictures are in `scripts/art/palette.js`: change them there and run the cut scripts, never edit a WebP file. The page colors are in `index.css` and `toy.css`. Check the contrast in both modes: 4.5:1 for text, 3:1 for parts.
- After a change to the look, run `npm run readme:pictures`, look at the new pictures, and check that the README still says what they show.

## What makes a good question

Check every new starter question, and every question that a player sends in, with these rules.

1. Everything on a track is really there: a person, an animal, a thing. Never an idea, such as ten years of life, a prison sentence or a delay.
2. It is clear at the first read, with no story before it. Who is there must make sense.
3. It is about a relation or a feeling: your mom, age, a person who begs.
4. The two sides are a fair comparison: a job against a job, not a scientist against strangers.
5. 1 to 5 on each track, as the question needs. Not always five against one.
6. No chance: no boxes, no coin flips, no "maybe".

A second question can make the one before it deeper: your mom, then she shouts "Pull it!".

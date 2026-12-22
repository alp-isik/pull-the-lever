# Pull the Lever

[![Tests](https://github.com/alp-isik/pull-the-lever/actions/workflows/test.yml/badge.svg)](https://github.com/alp-isik/pull-the-lever/actions/workflows/test.yml)

A browser game of trolley problems in a painted toy world, inspired by [Absurd Trolley Problems](https://neal.fun/absurd-trolley-problems/). Pick a track, and see how many players chose the same.

<img src="docs/screenshots/vote.webp" alt="One vote: the player pulls the lever, the trolley takes the turnout to the side track and hits your ex's car. The stranger on the main track lives, and almost everyone agrees." width="800">

- **Pick a track.** Leave the lever, and the trolley goes straight on. Pull it, and the trolley takes the side track.
- **See the split.** After each vote you see what share of players chose the same.
- **Five trolleys.** Each new game gets one in the colors of the trams of Istanbul, Oslo, Lisbon or Melbourne, or a dark blue one for the countryside. Its shape is inspired by the SL79, the light blue tram of Oslo. Press the small trolley at the top, and you run over, hop in and come back with the next one.
- **Hear it.** The people get a fright when you point at their track, and they are relieved when you point away. One button turns the sound off, and on a computer a slider sets the volume.
- **Meet everyone you hit.** After 21 dilemmas they all stand for a group photo, and you can share it. Under it is your verdict: a title and a few lines about your own answers, and how many of your picks were mainstream, close calls or hot takes. “Play again” deletes your answers and starts over.

| A vote at night                                                                       | The end: everyone you hit, and your verdict                                                 |
| ------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| ![The trolley took the side track and hit a bag of money](docs/screenshots/play.webp) | ![A group photo of everyone the player hit, and the verdict](docs/screenshots/results.webp) |

The shares in the pictures come from demo votes, not from real players. More about the game: [How the game works](docs/features.md).

## Interesting in the code

- **Votes at the same moment are safe.** A unique key in the database blocks a second vote, with no transaction, because on SQLite parallel transactions locked each other ([results.js](server/src/services/results.js), [its test](server/test/parallel-votes.test.js)).
- **It is measured, not guessed.** With 100 players who vote at once, the server answers 1,200 requests a second on one PC, 5 times as many as before the last round of work, and no vote is lost. Each number has its floor next to it ([Speed](docs/speed.md)).
- **Players need no account.** A random ID in a cookie keeps their answers, and it comes only with the first vote. “Play again” deletes both, and so does a button on the page “What we save” ([playerCookie.js](server/src/playerCookie.js)).
- **Smooth motion:** the trolley's whole drive is worked out when the page loads, and plays with the Web Animations API. It moves only `transform` and `opacity`, so the browser can play it off the main thread ([drive.js](client/src/components/scene/motion/drive.js), [timing.js](client/src/components/scene/motion/timing.js)).
- **The label picks the doll:** a track with the label "Your boss" gets the boss, and "Bag of money" the bag. So a new dilemma from the admin page needs no extra field ([cast.js](client/src/components/scene/cast/cast.js)).
- **The verdict is a list of rules** in one file without React, so the tests run it without a browser ([verdict.js](client/src/components/play/verdict.js)).
- **Browser checks that measure:** a script steps through the drive in Chrome and checks that the trolley really touches each doll, on 5 screen sizes ([browser-tests/hit](browser-tests/hit)).
- **The pictures above come from one command,** with a clock that the script controls, so the animation skips no frame ([make-readme-pictures.js](scripts/make-readme-pictures.js)).

## Stack

- **Client:** React, Vite, Tailwind CSS, React Router
- **Scene:** painted WebP images in an SVG, moved with the Web Animations API. `scripts/art/cut-sprites.js` cuts the source art into the images.
- **Server:** Express 5 JSON API, Sequelize, SQLite
- **Tests:** Vitest and Supertest (the API and the game's rules), and checks in real Chrome (a vote, the pages, the motion, the faces, the sound)
- **Code checks:** ESLint and Prettier

## Run it

You need Node.js 22.22 or newer.

```bash
npm install
cp .env.example .env   # then fill in ADMIN_PASSWORD (12 characters or more) and JWT_SECRET (32 or more)
npm run seed           # adds the starter dilemmas
npm run dev
```

Open http://localhost:5173. `npm test` runs the tests. All settings, commands and the admin page: [Setup, commands and security](docs/setup.md).

## More

- [How the game works](docs/features.md): the vote, the results and the look
- [Setup, commands and security](docs/setup.md)
- [API](docs/api.md)
- [Where things are](docs/structure.md): the folders and the words of the code. Then [notes on the code](docs/code-notes.md) and [the art](docs/art.md)
- [Speed](docs/speed.md): the numbers, and what made it faster
- [Decisions](docs/decisions.md): what was decided, and why
- [Plan](PLAN.md): what comes next
- [Devlog](devlog/README.md): what happened in each work session

## Credits

Game design and art direction by Alp Işık. The pictures and the sound effects are made with AI tools, over many rounds of feedback.

Music: ["Marty Gots a Plan"](https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1500015) by Kevin MacLeod ([incompetech.com](https://incompetech.com)), under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Here it is softer, in mono, and cut to a loop.

## License

© 2026 Alp Işık. All rights reserved. No license, on purpose: you can read the code and learn from it, but not reuse it.

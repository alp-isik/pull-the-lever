# Pull the Lever

A browser game of trolley problems in a painted toy world, inspired by [Absurd Trolley Problems](https://neal.fun/absurd-trolley-problems/). Pick a track, and see how many players chose the same.

<img src="docs/screenshots/vote.webp" alt="One vote: the player pulls the lever, the trolley takes the turnout to the side track and hits your ex's car. The stranger on the main track lives, and almost everyone agrees." width="800">

- **Pick a track.** Leave the lever, and the trolley goes straight on. Pull it, and the trolley takes the side track.
- **See the split.** After each vote you see what share of players chose the same. A wrong press? Rewind the scene, and pick again.
- **Five trolleys, five places.** Istanbul, Oslo, Lisbon, Melbourne and an old town. Press the small trolley at the top, and the next trolley and its city fade in.
- **Hear it.** People get a fright when you point at their track, each in a voice of their own.
- **Meet everyone you hit.** After 20 dilemmas they all stand for a group photo that you can share. Under it is your verdict: a title and a few lines about your own answers.
- **Play against a friend.** Send a link. Your friend plays blind, and then you both see where you differ. The answers are in the link itself, so nobody needs an account.

| A vote at night                                                                       | The end: everyone you hit, and your verdict                                                 |
| ------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| ![The trolley took the side track and hit a bag of money](docs/screenshots/play.webp) | ![A group photo of everyone the player hit, and the verdict](docs/screenshots/results.webp) |

The shares in the pictures come from demo votes, not from real players.

## Interesting in the code

- **Votes at the same moment are safe.** A player has one vote on each dilemma, and a new pick replaces it in one statement on a unique key. There is no transaction, because on SQLite parallel transactions locked each other ([votes.js](server/src/services/votes.js), [its test](server/test/parallel-votes.test.js)).
- **It is measured, not guessed.** With 100 players who vote at the same time, the server saves about 1,000 votes a second on one PC, and no vote is lost ([measure-votes.js](scripts/measure-votes.js), [Speed](docs/speed.md)).
- **Players need no account.** A random ID in a cookie keeps their answers, and it comes only with the first vote ([playerCookie.js](server/src/playerCookie.js)).
- **Smooth motion.** The trolley's whole drive is worked out when the page loads, and moves only `transform` and `opacity`, so the browser can play it off the main thread ([driveFrames.js](client/src/components/scene/motion/driveFrames.js)).
- **The admin page** has a login of its own: a signed cookie for 8 hours, a limit on wrong passwords, and a logout that ends every session. There the admin adds, edits and deletes dilemmas, and reads what players send ([adminSession.js](server/src/adminSession.js)).
- **The label picks the doll.** A track with the label "Your boss" gets the boss, so a new dilemma from the admin page needs no extra field ([cast.js](client/src/components/scene/cast/cast.js)).
- **Browser checks that measure.** A script steps through the drive in Chrome and checks that the trolley really touches each doll, on 5 screen sizes ([browser-tests/hit](browser-tests/hit)).
- **The pictures above come from one command,** with a clock that the script controls, so the animation skips no frame ([make-readme-pictures.js](scripts/make-readme-pictures.js)).

## Stack

- **Client:** React, Vite, Tailwind CSS, React Router. The scene is painted WebP images in an SVG, moved with the Web Animations API.
- **Server:** Express 5, Sequelize, SQLite
- **Tests:** Vitest and Supertest, and checks in real Chrome with Playwright
- **Code checks:** ESLint and Prettier

## Run it

You need Node.js 22.22 or newer.

```bash
git clone https://github.com/alp-isik/pull-the-lever.git
cd pull-the-lever
npm install
cp .env.example .env   # then fill in ADMIN_PASSWORD (12 characters or more) and JWT_SECRET (32 or more)
npm run dev            # the first start also adds the starter dilemmas
```

Open http://localhost:5173. `npm test` runs the tests.

## More

- [How the game works](docs/features.md)
- [Setup, commands and security](docs/setup.md), and the [API](docs/api.md)
- [Where things are](docs/structure.md), then [notes on the code](docs/code-notes.md) and [the art](docs/art.md)
- [Speed](docs/speed.md): the numbers, and what made it faster
- [Decisions](docs/decisions.md): what was decided, and why
- [Plan](PLAN.md): what comes next, and [Devlog](devlog/README.md): how it grew

## Credits

Game design and art direction by Alp Işık. The pictures and the sound effects are made with AI tools, over many rounds of feedback.

Music: ["Marty Gots a Plan"](https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1500015) by Kevin MacLeod ([incompetech.com](https://incompetech.com)), under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Here it is softer, in mono, and cut to a loop.

## License

© 2026 Alp Işık. All rights reserved. No license, on purpose: you can read the code and learn from it, but not reuse it.

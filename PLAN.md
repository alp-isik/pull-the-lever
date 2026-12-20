# Pull the Lever: plan

What comes next. Done work moves to the [devlog](devlog/README.md).

## Now

The game goes live. In this order:

1. **Listen and play:** one full game on a computer and on a real phone, also in Safari and Firefox, and one with a screen reader (NVDA).
2. **The deploy** on Railway (Hobby). `npm start` serves the built client already.
   - Missing: a Dockerfile that installs the packages, builds the client and runs `npm start`. It must copy `shared/` too, or the server does not start.
   - Settings: `NODE_ENV=production`, `TRUST_PROXY=1`, `PORT`, `DATABASE_FILE`, `ADMIN_PASSWORD`, `JWT_SECRET`. The volume holds the whole folder of the database, because `game.db-wal` lies next to it. Then one `npm run seed`.
   - Check `TRUST_PROXY` with the line in the log ([docs/setup.md](docs/setup.md#the-first-deploy)), and if the host keeps IP addresses in a log of its own. If it does, correct the page “What we save”.
3. **After it:** the live link and an `og:image` (1200 x 630) in the README and the page, then one full game on the live site.

## Next

- **MySQL instead of SQLite**, on the shared database server. Only the dialect of Sequelize changes, with no raw SQL. It needs a MySQL service in the CI, new tests for votes at the same moment, and another base image (`node:24-alpine`; with sqlite3 it is `node:22-trixie-slim`, because sqlite3 needs glibc 2.38). `sqlite3`, the `tar` and `node-gyp` overrides and `setFastWrites` go. Speed is no reason for it: see [Speed](docs/speed.md).
- **Database migrations** with umzug, at the first change of a model after the deploy. Today such a change means a new database, so all votes are lost. Why umzug and not sequelize-cli: it uses the app's own connection and ES modules, with one small script.
- **The front page drawn at the build:** its title after 0.9 seconds, not 2.4 ([Speed](docs/speed.md)).
- **Google Translate on the whole game**, in Norwegian and German. Look for a crash when a translated text changes, for texts that no longer fit, and for dolls that change.
- **The phone:** use the free room above and below the game, and look again at the view after a pull, where the player and half of the trolley are out of the picture.
- **The rules of a good question on the Suggest page,** short, with one good and one bad example.
- **Shorter rounds** of 10 dilemmas, when there are more than about 30.
- Small: helmet 9, a sliver in the bar for “<1%”, client tests of the vote flow with Testing Library, and the next focus in `ConfirmDelete.jsx` from the data, not from the DOM. `npm run seed:votes -- --remove` when real numbers count. The `uuid` override goes when Sequelize takes uuid 11.

## Ideas

- **Party mode:** friends join a room with a code, vote live on the same dilemma, and the majority pulls the lever.
- **Sets to pick:** the classics, or the questions that players sent in.
- **Both tracks at once:** pull the lever at the last moment, and the trolley goes sideways and hits everyone.
- **Zoom out:** the real number of people on a track, also 100.
- A lever that feels good (a buzz on a phone), a few painted daisies, a second crash with the trolley on its side.

## Decisions

The ones that shape the most. All of them, with the reasons: [docs/decisions.md](docs/decisions.md).

- **A vote is a plain insert, and a unique key blocks the second one.** Why: with transactions, votes at the same moment locked each other on SQLite.
- **No account.** A random ID in a cookie keeps the answers, and it comes with the first vote. “Play again” deletes both. Why: a game needs no names.
- **The doll comes from the label of the track,** so a new question needs no extra field.
- **Day and night are one design,** mirrored. Colors are only in the scene.
- **The tracks are a staircase,** and the trolley never backs up. Why: a side track that joins again reads as one track.
- **No license, on purpose:** read the code and learn from it, but do not reuse it.

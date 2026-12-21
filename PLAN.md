# Pull the Lever: plan

What comes next, in this order. Done work moves to the [devlog](devlog/README.md).

## 1. In progress

- **Faces that fit the text:** the one who “looks right at you and begs” and the mom who shouts “Pull it!” look calm. The first one begs from the start, and the mom shouts in a speech bubble.
- **An end screen with toys:** a class photo of everyone the player hit, with a sign that counts them. The photo is also the picture to share.

## 2. The scenes

- **Change the trolley inside a question:** a click on the trolley works on every question, as on the front page: it backs out, the trolley of the next city rolls in, and the city behind it changes. Not while a trolley drives, and not after the vote. The running player comes later (part 3).
- **Plants near the tracks,** not only flowers: small bushes, tall grass, ferns and such along the tracks, so the ground is not empty.
- **The far hills are empty:** add life to them, such as trees, fields, small houses or paths.
- **A sun, a moon and clouds in a sky of their own:** the sun by day and the moon at night, painted in the same look as the sun and moon of the theme switch, with the clouds, as one layer behind the city. The window cuts the sky off on most screens (1600 x 900 shows none), so it needs more height or smaller toys first.
- **The phone:** use the free room above and below the game, and look again at the view after a pull, where the player and half of the trolley are out of the picture.
- **Look at every scene together,** one place at a time, day and night, and note what still looks off.

## 3. The player moves

One build, because both parts share the painted running frames:

- **The player fetches the new trolley:** a click on the trolley makes the player run to it, get in and ride away with it. The next one rolls in, and the player gets out and runs back to the lever.
- **"You drive the tram" questions:** on some questions the player runs from the lever into the tram and drives it. A small window shows the player in the cab, who switches the track from inside. Real trams can set some switches from the cab, and the first trolley problem had a driver. The other questions keep the player at the lever: the game is "pull the lever", and a bystander who steps in is the harder choice.

## 4. The review

The whole game once: code, looks, speed, words, phone, keyboard. Then:

- **Google Translate on the whole game**, in Norwegian and German. Look for a crash when a translated text changes, for texts that no longer fit, and for dolls that change.
- **The rules of a good question on the Suggest page,** short, with one good and one bad example.
- Small: helmet 9, a sliver in the bar for “<1%”, client tests of the vote flow with Testing Library, and the next focus in `ConfirmDelete.jsx` from the data, not from the DOM.

## 5. Go live

In this order:

1. **Listen and play:** one full game on a computer and on a real phone, also in Safari and Firefox, and one with a screen reader (NVDA).
2. **The deploy** on Railway (Hobby). `npm start` serves the built client already.
   - The `Dockerfile` is there and tested on a computer: [docs/setup.md](docs/setup.md#with-docker).
   - Settings: `TRUST_PROXY=1`, `ADMIN_PASSWORD`, `JWT_SECRET`, `RAILWAY_RUN_UID=0`, and a volume on `/app/server/data`. Then seed once.
   - Check `TRUST_PROXY` with the line in the log ([docs/setup.md](docs/setup.md#the-first-deploy)), and if the host keeps IP addresses in a log of its own. If it does, correct the page “What we save”.
3. **After it:** the live link and an `og:image` (1200 x 630) in the README and the page, then one full game on the live site.

## Later, with real players

- **Database migrations** with umzug, at the first change of a model after the deploy. Today such a change means a new database, so all votes are lost. Why umzug and not sequelize-cli: it uses the app's own connection and ES modules, with one small script.
- **Shorter rounds** of 10 dilemmas, when there are more than about 30.
- `npm run seed:votes -- --remove` when real numbers count. The `uuid` override goes when Sequelize takes uuid 11.

## Ideas

- **Pick your character:** the player picks who stands at the lever, from the dolls the game has already. Each one needs its own painted frames: the reach and the pull of the lever, and the run to the tram once that is built. Paint them only for the characters that are offered, as a few at first.
- **A cat:** a cat walks along the bottom of the scene on its own and does cat things, such as licking itself. The grass shows where it steps (the blades bend under its paws). It needs a set of painted frames for each action.
- **Party mode:** friends join a room with a code, vote live on the same dilemma, and the majority pulls the lever.
- **Sets to pick:** the classics, or the questions that players sent in.
- **Both tracks at once:** pull the lever at the last moment, and the trolley goes sideways and hits everyone.
- **A car:** the player drives a car whose brakes fail, and people cross the road. Nobody needs a reason to stand still.
- **Zoom out:** the real number of people on a track, also 100.
- A lever that feels good (a buzz on a phone), a second crash with the trolley on its side.

## Decisions

The ones that shape the most. All of them, with the reasons: [docs/decisions.md](docs/decisions.md).

- **A vote is a plain insert, and a unique key blocks the second one.** Why: with transactions, votes at the same moment locked each other on SQLite.
- **SQLite, not MySQL.** Why: one small app on one server. It saves over 1,000 votes a second, and there is no second server to run and pay for. MySQL only if more than one server must share the votes.
- **No account.** A random ID in a cookie keeps the answers, and it comes with the first vote. “Play again” deletes both. Why: a game needs no names.
- **The doll comes from the label of the track,** so a new question needs no extra field.
- **Day and night are one design,** mirrored. Colors are only in the scene.
- **The tracks are a staircase,** and the trolley never backs up. Why: a side track that joins again reads as one track.
- **No license, on purpose:** read the code and learn from it, but do not reuse it.

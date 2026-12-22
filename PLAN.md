# Pull the Lever: plan

What comes next, in this order. Done work moves to the [devlog](devlog/README.md).

## 1. The scenes

- **Look at every scene together,** one place at a time, day and night, and note what still looks off.

## 2. The player moves

- **Rewind and choose again:** next to "Next dilemma", a button that runs the same question backwards in real time (the trolley back up the track, the dolls up, the lever back) and lets the player choose again, for a wrong press. Decide first: the new vote takes the place of the old one, so a player still counts once, and the result stays hidden or shown after the rewind. Less motion: a plain cut back.
- **"You drive the tram" questions:** on some questions the player runs from the lever into the tram and drives it. A small window shows the player in the cab, who switches the track from inside. Real trams can set some switches from the cab, and the first trolley problem had a driver. The other questions keep the player at the lever: the game is "pull the lever", and a bystander who steps in is the harder choice. The run, the hop and the door of the ride (`client/src/components/scene/ride/`) are there to use. It still needs: a painted cab with the player at the controls, seen from inside (calm, and a hand on the switch, by day and by night), a place for that window on a phone, a mark on the question that says who decides, the words of the two answers (nobody pulls a lever there), and what the player does after the hit.

## 3. The review

The whole game once: code, looks, speed, words, phone, keyboard. Then:

- **Google Translate on the whole game**, in Norwegian and German. Look for a crash when a translated text changes, for texts that no longer fit, and for dolls that change.
- **The pictures of the first dilemma are over their limit:** 436 to 469 KB by day (the limit is 350 KB) and 389 to 418 KB at night (400 KB), measured with `npm run speed`. Make them lighter, or set another limit.
- Small: helmet 9, a sliver in the bar for “<1%”, client tests of the vote flow with Testing Library, and the next focus in `ConfirmDelete.jsx` from the data, not from the DOM.

### Hard to follow in the code

Rewrite these so they read from top to bottom, or say why they can not be simpler:

- `pickOption` in `client/src/pages/PlayPage.jsx`: one function for a vote, a slow answer, a vote from another tab, the next trolley after a derail, a removed dilemma and a failed vote.
- `client/src/components/scene/tram/tramPose.js`: how the 4 painted views of the trolley turn, tilt and shift, so its front never jumps, and how the hit is found from their outlines.
- `openMouth` and `placeShoreEnds` in `scripts/art/backdrops/city-layout.js`: the crops and shares that close a river and open it to a bay.

## 4. Go live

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

- **Real recordings for the ride:** the steps on grass, the folding door, the landing in the tram and the slide to a stop are made in code. The steps would gain the most.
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

# Pull the Lever: plan

What comes next. Done work moves to the [devlog](devlog/README.md).

## Now

The game goes live. In this order:

1. **Listen and play:** one full game on a computer and on a real phone, also in Safari and Firefox, and one with a screen reader (NVDA).
2. **The deploy** on Railway (Hobby). `npm start` serves the built client already.
   - The `Dockerfile` is there and tested on a computer: [docs/setup.md](docs/setup.md#with-docker).
   - Settings: `TRUST_PROXY=1`, `ADMIN_PASSWORD`, `JWT_SECRET`, `RAILWAY_RUN_UID=0`, and a volume on `/app/server/data`. Then seed once.
   - Check `TRUST_PROXY` with the line in the log ([docs/setup.md](docs/setup.md#the-first-deploy)), and if the host keeps IP addresses in a log of its own. If it does, correct the page “What we save”.
3. **After it:** the live link and an `og:image` (1200 x 630) in the README and the page, then one full game on the live site.

## A fuller scene (before the live steps)

The scene looks bare. Fix all of these together:

- **Plants near the tracks,** not only flowers: small bushes, tall grass, ferns and such along the tracks, so the ground is not empty.
- **A border between the city and the grass band:** with the band of grass above the top track, the water of the harbor and the river fades right into the grass, so the boats seem to float on it. Something must split the city's water from the grass of the tracks: a low stone bank, a fence or a hedge, painted as a toy. Each place gets a border that fits it (decided 2026-12-21): a bank or quay along water, a softer edge on land. Picked (2026-12-21): Istanbul a stone quay with an iron railing; Oslo a granite quay on the harbor tile and a low granite kerb on land; Lisbon a stone quay with the black and white wave pavement and bollards; Melbourne a bluestone wall with an iron railing; the countryside a dry stone wall. The border runs along the whole band, on every tile and across each join, so it reads as one piece. Not picked: the tulip boxes, old city wall, boardwalk and picket fence, rock shore, azulejo tiles, whitewashed wall, timber wharf, bluestone with plants, split-rail fence, hedge, and the plain stone bank.
- **A sun and a moon in the sky:** the sun by day and the moon at night, painted in the same look as the sun and moon of the theme switch, and placed so the clouds and the window do not cut them.
- **The lights of the houses only at night:** by day the windows of the city strip shine yellow. By day they are dark glass, and only at night they light up.
- **The far hills are empty:** add life to them, such as trees, fields, small houses or paths.
- **Redraw the dead picture of every tied doll (all 33):** alive, a doll wears thick coils of rope around its body and ankles. Dead, the coils are gone, and only 2 or 3 small rope bits lie on it, which look like bones. So the rope seems to vanish. Each dead doll must show what happened to its rope: torn, with frayed ends, in the same thick rope as when alive. Decided (2026-12-21, after 2 tests of torn rope that all looked wrong): the rope does not come off. A dead doll looks just like the tied doll, with the same coils around the body and ankles and the same arms, but dead (X eyes, lying still) with blood under it (no blood for children and the dog). This replaces the decision "Where they land, the rope is torn" in docs/decisions.md: change it with the build. The test with the rope kept on (round 22) looked good. Next test, on one doll first: 3 coils on the torso, right above the hands, so the hands show a little, and 2 at the ankles (not 2 on the chest, 2 at the waist, 2 at the ankles). It may become the look of the living tied dolls too. Round 23 test: the hands in front of the belly looked wrong. The arms must hang straight down at the sides, as on the untied dolls, with the coils over them so they are held tight to the body, and the hands showing at the sides. Round 24 did that and looked good ("fantastic"), only a little loose. Round 25 pulled the coils into the body, and that was too much: "looks like her bones broke". So the guide is round 24, with no squeeze. Next try (his idea): 3 pairs of 2 coils, on the upper chest, on the arms at elbow height, and at the ankles, with the hands showing. Or: 2 at the ankles and 3 on the torso, a little lower than round 24, right above the hands. Round 26 tried both. Round 27 tried 5 coils with a knot: "too much rope". Picked (2026-12-21): 2 coils on the upper chest, 2 at the elbows over the arms, 2 at the ankles (round 26 A), with the hands showing at the sides. Round 28 (`doll-6`, crying and dead, from its clean sheets): "much better". Round 29 showed every state of doll-6 in this look. Decided (2026-12-21): this look for every tied doll, alive and dead, with a small knot at the front of the chest pair. Repaint all of them now.
- **A hill band between the city and the tracks:** the city backgrounds sit right on the grass band, busy and crowded, and they annoy. The countryside has soft green hills with trees between the tracks and the far land, and that space looks right. Give every city about that much room: a small band of hills between the grass band and the city. If the cities still look worse, going back to the countryside look for every game (as at the start, with the dark blue tram) is an option. Mockup 1 (2026-12-21, two rows of hills in front of the city, plus the far hills behind it): too many hills. He wants one line of hills. Mockup 2 (one line, city at 70%): the hill is too big. He wants the city about as now, moved higher so it looks a bit farther away, with more space and a small, mild hill in front of it. Decided after mockup 3 (2026-12-21): no hills. Keep the scene as now, and only make the grass band where the dead dolls lie a little taller, with the city moved up by the same amount. Built on `city-borders` with the borders (FAR_LIFT 100), and liked. Next on that branch: the water band of the river and harbor tiles a bit taller, stretched upward.

## Next

- **The player runs to the tram** (decided 2026-12-21: right after "A fuller scene"), both parts in one build, because they share the painted running frames:
  - **The player fetches the new tram:** a click on the tram makes the player run to it and get in, and ride away with it as it backs out. The tram of the next city rolls in, the player gets out and runs back to the lever. This works on every question, not only on the front page. Block the click while the tram drives after a vote.
  - **"You drive the tram" questions:** on some questions the player runs from the lever into the tram and drives it. A small window shows the player in the cab, who switches the track from inside. Real trams can set some switches from the cab, and the first trolley problem had a driver. The other questions keep the player at the lever: the game is "pull the lever", and a bystander who steps in is the harder choice.
- **Database migrations** with umzug, at the first change of a model after the deploy. Today such a change means a new database, so all votes are lost. Why umzug and not sequelize-cli: it uses the app's own connection and ES modules, with one small script.
- **Google Translate on the whole game**, in Norwegian and German. Look for a crash when a translated text changes, for texts that no longer fit, and for dolls that change.
- **The phone:** use the free room above and below the game, and look again at the view after a pull, where the player and half of the trolley are out of the picture.
- **The rules of a good question on the Suggest page,** short, with one good and one bad example.
- **Shorter rounds** of 10 dilemmas, when there are more than about 30.
- Small: helmet 9, a sliver in the bar for “<1%”, client tests of the vote flow with Testing Library, and the next focus in `ConfirmDelete.jsx` from the data, not from the DOM. `npm run seed:votes -- --remove` when real numbers count. The `uuid` override goes when Sequelize takes uuid 11.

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

# Pull the Lever: plan

What comes next. What was decided, and why: [Decisions](docs/decisions.md). Done work moves to the [devlog](devlog/README.md).

## Now

- **Rewind and choose again:** next to “Next dilemma”, a button that runs the same question backwards in real time (the trolley back up the track, the dolls up, the lever back) and lets the player choose again, for a wrong press. The new vote takes the place of the old one, so a player still counts once. The result hides again until the new vote. Less motion: a plain cut back.

## Next

1. **The player catches the trolley to the next question, after each one,** in place of the slide: it stops, he sprints, squeezes in, waves, and hops out at the next lever. The run, the door and the wave of the ride are there to use. About 2.5 seconds, and a press makes him hurry, so 21 of them never feel like waiting. Not when he lies on the track himself, after a derail or with less motion.
2. **The result says what you did:** “The car is gone. 95% would do the same.”
3. **5 better questions** in place of the 5 weakest.
4. **“Play against me”:** a link to a friend, who plays blind. Then both see where they agree.
5. **A cat** sits in the grass next to the lever and does not care: people scream, and it licks its paw. Never on the rails, and nobody can press it. It needs painted frames: sit, lick, look, tail.
6. **Look at every scene together,** one place at a time, day and night, and note what still looks off.
7. **“You drive the tram” questions:** on some questions the player runs from the lever into the tram and drives it. A small window shows the player in the cab, who switches the track from inside. Real trams can set some switches from the cab, and the first trolley problem had a driver. The other questions keep the player at the lever, because a bystander who steps in is the harder choice. The run, the hop and the door of the ride (`client/src/components/scene/ride/`) are there to use. It still needs: a painted cab seen from inside (calm, and a hand on the switch, by day and by night), a place for that window on a phone, a mark on the question that says who decides, the words of the two answers, and what the player does after the hit.
8. **The review** of the whole game once: looks, speed, words, phone, keyboard. Then:
   - **Google Translate on the whole game,** in Norwegian and German. Look for a crash when a translated text changes, for texts that no longer fit, and for dolls that change.
   - **The pictures of the first dilemma are over their limit:** 436 to 469 KB by day (the limit is 350 KB) and 389 to 418 KB at night (400 KB), measured with `npm run speed`. Make them lighter, or set another limit.
   - Small: a sliver in the bar for “<1%”, client tests of the vote flow with Testing Library, and the next focus in `ConfirmDelete.jsx` from the data, not from the DOM.
9. **Go live:**
   1. One full game on a computer and on a real phone, also in Safari and Firefox, and one with a screen reader (NVDA).
   2. The deploy on Railway (Hobby), with the `Dockerfile`: [the settings](docs/setup.md#with-docker), and [the check of `TRUST_PROXY`](docs/setup.md#the-first-deploy). Look if the host keeps IP addresses in a log of its own. If it does, correct the page “What we save”.
   3. The live link and an `og:image` (1200 x 630) in the README and the page, then one full game on the live site.

## Later, with real players

- **Database migrations** with umzug, at the first change of a model after the deploy. Today such a change means a new database, so all votes are lost. Why umzug and not sequelize-cli: it uses the app's own connection and ES modules, with one small script.
- **Shorter rounds** of 10 dilemmas, when there are more than about 30.
- `npm run seed:votes -- --remove` when real numbers count. The `uuid` override goes when Sequelize takes uuid 11.

## Ideas

- **Real recordings for the ride:** the steps, the door, the landing and the slide to a stop are made in code. The steps would gain the most.
- **Pick your character** from the dolls the game has already. Each one needs its own painted frames for the lever and the run, so only a few at first.
- **Party mode:** friends join a room with a code, vote live, and the majority pulls the lever.
- **Sets to pick:** the classics, or the questions that players sent in.
- **Both tracks at once:** pull the lever at the last moment, and the trolley goes sideways and hits everyone.
- **A car:** the player drives a car whose brakes fail, and people cross the road. Nobody needs a reason to stand still.
- **Zoom out:** the real number of people on a track, also 100.
- A lever that feels good (a buzz on a phone), a second crash with the trolley on its side.

# Devlog

One short entry per work session, newest first, with a picture when the look changed. Open work is in [PLAN.md](../PLAN.md).

## 2026-12-22, a review of the code

- After a very early vote on a slow line, the people stay in fear until the trolley goes. Before, they said "phew" and looked happy, just after the player chose to hit them.
- A question about a passenger car opens now. Before, the page broke: the car had no face to show in a window of the trolley.
- A double click on "Play again" without cookies starts one game. Before, a second one could start in the middle of the first.
- The three hardest places in the code read from top to bottom: the vote on the Play page, the pose of the trolley (its painted views are in `tram/tramViews.js` now), and the river of the cities. All numbers of the trolley and the cities are the same as before.

## 2026-12-22, only buttons do something

- The picture takes no press any more, not on the trolley and not on the lever. Every action has a real button.
- The ride to the next city has a button of its own in the header, a small trolley next to the sound and the light, on the front page and on the Play page. A second press makes the player hurry. It is off after a vote and never moves.
- On a phone narrower than 344 px the header shows only the logo without the name, so the three buttons have room.
- A new check presses on everything in the picture that looks like a button, with a mouse and with a finger: no vote, no ride, nothing moves.

![The three buttons in the header, by day and by night, and the one of the ride while it is off](images/2026-12-22-ride-button.webp)

## 2026-12-22, a sprint and a meadow of toys

- The player no longer trots to the trolley: he sprints. He winds up on one leg, shoots off with stiff flat hands and his knees up to his chest, and dust flies at each step. On the way back he runs straight at us, digs his heels into the grass, slides to a stop and stands next to the lever, out of breath.
- The whole ride takes 3.2 seconds, before it was 4.5. The run there takes 0.4 seconds, and the run back 0.6 with the slide.
- While the player points at “Pull it”, he lays his hand on the lever, and takes it back when the player points away. A mouse that only passes moves nothing.
- A shoe that stands on the grass no longer moves: he goes forward only in the air, and his body leans on over the shoe.
- The plants come from one toy box with the dolls now: single painted flowers, and now and then a toadstool, a stone or a dandelion. The wild tufts, ferns, bushes and mats are gone. Each one stands in the grass, with a few blades around its stem and a shadow away from the sun, and what stands nearer to us is bigger.
- Each place has flowers of its own, and those of the next place grow when its trolley comes. No window cuts a plant off any more.

![The sprint to the trolley and back](images/2026-12-22-sprint.webp)

![Tulips in Istanbul by day, poppies in the hills, and cosmos in Melbourne at night](images/2026-12-22-toy-flowers.webp)

## 2026-12-22, a bigger picture on a phone

- On an upright phone the scene was a low strip with an empty page above and below. Now it goes from the header down to the answers: the question stands on the sky, and after the hit the result takes its place. The question, both answers and the next button are on one screen, also at 360 x 640.
- The player stands in front of the turnout now, 41 to 64% bigger than before, and the people and the trolley are 8 to 26% bigger.
- The picture stands still from the question to the result. Before, it moved to the right with the trolley, 180 px in less than a second, and the player and half of the trolley were gone. Now the trolley brakes next to what it hit, and the player, the trolley and the dead are all in the picture.
- On a phone on its side, the front page has the scene next to the title and the buttons. Before, the scene there was 124 px high.
- The big buttons of the end screen are as wide as each other on a phone, as on the front page.
- A turn of the phone in the middle of a drive never plays it twice. On a computer nothing changed, checked picture by picture.
- Four small faults are gone. A faint line went through the sky of a phone. After a turn of the phone, the bubble of the mom who shouts was away for 2 seconds. With less motion, the clouds jumped a little at each new question. And after a ride, a screen reader read out an error from before it again.
- The check of the five trolleys failed now and then: one slow frame of the browser was enough to end its wait in the middle of a ride. Now it asks if the trolley still moves.

![A phone: the question, the turn after a pull, the result, and an answer at night](images/2026-12-22-phone.webp)

## 2026-12-22, along for the ride

- A click on the waiting trolley is a small trip now. The player looks up, runs to it over the grass and squeezes in through the front door. Then the player waves from the window and rides away. The trolley of the next city rolls in with the same face at the window, and the player hops out, runs back and puts a hand on the lever. It takes 4.5 seconds, on the front page and on every question.
- The people on the tracks stare after the player. No answer counts in that time: the cards turn gray, and the line under them says why. A second press on the trolley, or a press on a card, makes the rest go at double speed.
- In the question where you stand on the track yourself, the trolley still changes without you: you can not leave the track there. With less motion set on the device, it changes at once.
- 18 new pictures (54 KB) and 5 new sounds (8 KB). They load with their code only when the player comes near the trolley, so the first view loads just 1 KB more.

![The player looks up, runs, squeezes in and waves, and comes back with the trolley of Oslo](images/2026-12-22-ride.webp)

## 2026-12-22, farms on the hills and a sky over every place

- The hills behind the dark blue trolley are no longer empty: a sheep farm with a red barn and a church behind the hills, a mill with the harvest around it, and cows at a pond with two small houses. Everything is a single painted toy with a reason to be there: a path to each door, the tractor on the ploughed field, the scarecrow over the cabbages, the hens near their house.
- Each of the 3 scenes has hills of its own, all shaped from one painted land. The fields lie on them like a cloth, with rows that run away from us. A thing gets its size from its place, so what stands higher on a hill is smaller.
- A check refuses what could not be real, such as a sheep in the wheat, a house without a path or a tree in front of a door. It runs with the tests, without the pictures.
- The sails of the mill turn, and one sheep lifts its head from time to time.
- Every place has one sky now: a soft blue that comes out of the page, a sun by day, a moon and a few stars at night, and wooden clouds that drift. The sun and the moon are the same toys as those of the theme switch. A flip of the switch lets one go down behind the land and the other one come up.
- The sky uses the room behind the number of the dilemma, so the sun shows over the roofs on every screen. On low laptop screens, such as 1280 x 800, the toys got 2 to 9% smaller for it on the Play page and 3 to 11% on the front page, and in return the whole skyline shows there. Before, the edge cut the roofs.
- The hills load less than before, although there is much more on them. The sky adds about 12 KB by day and 11 KB at night.

![The countryside by day and by night, with the sun and the moon](images/2026-12-22-countryside.webp)

![The switch from day to night](images/2026-12-22-day-to-night.webp)

## 2026-12-22, a tidy house

- The folders say what is in them: the scene is in `cast/`, `tram/`, `land/`, `motion/`, `pictures/` and `sound/`, the styles are in one folder, and the art scripts are split into what lies on the sheets, the cutting, the grass and the backdrops. No code file is much longer than 400 lines now. The game looks and works the same, checked picture by picture, and the art scripts make every picture byte for byte as before.
- The browser tests have a folder of their own, `browser-tests/`, with a file for each topic, and `npm run test:browser` runs them all.
- The dilemma form of the admin keeps a long paste whole and says how much too long it is. Before, it was cut without a word.
- An error of the server never moves the button of the login or of the dilemma form.
- A player who left the Play page during a vote on a question that was just removed keeps the focus and the scroll of the other page.
- The browser check that failed twice with no known cause ("the player shows not at all on 1280 x 1024") has one: a new build that ran at the same time took the pictures and the styles away under the test. Both failures came back that way. The checks now play a copy of the build.
- The docs start with one page that says [where things are](../docs/structure.md).

## 2026-12-22, a summer meadow

- The grass is a summer meadow now: small painted blades under broad, soft waves of sun and shade, with a soft shade along the gravel and a darker front.
- It is one grass everywhere: the ground, the blades along the gravel, at the feet and in front of the buffer stop, the band under the border, the land behind the tracks (at half the size, as it is further away) and the group photo, also in the picture to share.
- The night is the same grass, blade by blade, with the light off. Only the tips of the blades stay lighter, so the grass does not turn into a flat dark area.
- The blades, the waves and the light are three small pictures that repeat. The first view loads about 25 KB more than with the old even grass.
- The thin white line in the city where two tiles meet is gone. In a small scene, the overlap of the two tiles was less than a pixel. It now has 2 real pixels more, and a check looks for a gap.

![The meadow by day and by night](images/2026-12-22-meadow.webp)

## 2026-12-22, a form that keeps your text

- The Suggest page and the report page keep a text that was not sent, also after a look at another page or a reload. It goes when it is sent, or with the tab.
- A text that is too long stays whole, and the form says by how much. Before, a long paste was cut without a word.
- Everything the form says comes in one line under the field, with its room there from the start. Before, a message pushed “Send it” down, on a small phone by 108 px.
- A button that waits for the server keeps its width, in the whole game.
- Under the form, the Suggest page says what makes a good question, in five short rules with a good and a bad example.
- For the keyboard and screen readers: after Escape the focus never lands on the hidden volume slider, and a message that was read goes away after 7 seconds.

![The thanks by day, and a text that is too long at night](images/2026-12-22-form-messages.webp)

## 2026-12-22, wild plants in the grass

- The grass near the tracks is no longer empty: 13 kinds of wild plants (ferns, tall grass, small bushes, clover, heather, stones with moss and more) stand there with the 8 single flowers, each on a soft shadow.
- All spots are new. Each of the 3 tiles is one picture with its own character: tall grass and poppies, ferns and stones, clover and daisies. Low plants lie far away under the border, one or two bigger ones stand left of the turnout, and the tallest frame the bottom edge.
- No plant stands where a doll, a thing or the player ever is, and none is closer to the player and the lever than the width of a doll. After a pull, the plants under the border fade out with the old track.
- At night the wild plants keep a little more light than the grass, so their dark green still shows.
- The speech bubble stands a little further from the head, and lower on the smallest phones: a hard wriggle brought the hair to its edge.

![Tall grass and poppies by day, and ferns and stones at night](images/2026-12-22-wild-plants.webp)

## 2026-12-22, another trolley inside a question

- A click on the waiting trolley now works on every question before the vote, as on the front page: it backs out, the trolley of the next city rolls in, and the city behind it changes at the same part of the panorama. The question, the answers, the people and the speech bubble stay as they are.
- An answer in the middle of it counts at once. The people on its track stay in fear, and the new trolley takes the track when it is there. While the next trolley still loads, the old one drives.
- In the question with two passengers, they sit in the new trolley too, and that one derails.
- Where the scene before is of another city, a quay end closes the river and a pillar stands between the two borders, as after a derail.

![A trolley of Oslo with two passengers backs out, and one of Lisbon rolls in with them](images/2026-12-22-trolley-change.webp)

## 2026-12-22, the last question is you

- The question with you on the side track is the last one now, with a new text: “Last stop.” Before, a player could die in it and stood at the lever again in the next. The first question comes back right before it.

## 2026-12-21, everyone you hit on one photo

- The end screen starts with a group photo now: everyone the player hit stands in rows, tied up and with X eyes, behind a wooden board that counts them. “You hit 39 people, a dog and yourself. Also your ex's car and a million dollars.” The broken car and the burst bag lie next to them. A player who was hit too stands in front. Any other player stands next to the lever, alive.
- The photo shows the same dolls as the tracks did, also for a dilemma from the admin page. It fits every number from 1 to 61, on a phone and on a big screen.
- The verdict, its lines and the three numbers are next to each other under it, so a screen of 1600 x 900 shows all of them without a scroll.
- The button shares the photo as a picture of 1200 x 630. A browser that cannot share a picture saves it and copies the text.
- The dead dolls stand up without new paintings: the script turns each one upright and covers its blood with a mirror of its clean side.
- A trap: `image.decode()` sometimes never answers in Chrome when the page draws the same pictures into a canvas again, and the share button then hung. The drawing waits for `onload` instead.

![The end screen by day and by night, and the picture to share](images/2026-12-21-group-photo.webp)

## 2026-12-21, one begs and one shouts

- The one who “looks right at you and begs” now cries from the start of the round, and the mom who shouts “Pull it!” has an open mouth and a speech bubble. In the question before it she is still calm and silent.
- Both keep that face until the vote, wriggle a little more than the others, and never say “phew” when the player points away.
- The bubble is a round comic bubble, on the right of her head, and on a phone on the left, where there is room. It pops in after the trolley has arrived, goes at the vote, and stays clear of the dolls, the trolley and the edges on every screen, by day and by night.

![One person begs in tears by day, and the mom shouts in a speech bubble at night](images/2026-12-21-begs-and-shouts.webp)

## 2026-12-21, a border for each place

- A border now splits each place from the band of grass, so the water of a city no longer fades into the grass of the tracks. Istanbul has a stone quay with an iron railing, Lisbon a stone quay with the black and white wave pavement and bollards, Melbourne a bluestone wall with an iron railing, and the countryside a dry stone wall. Oslo has a granite quay along its harbor, and a low granite kerb on land comes out from under the last block of the quay as a step.
- The border runs along the whole band as one piece: across each tile, over each join and into the mirrored tile before the first one, with no gap, seam or jump in height. It lies behind the dolls, the trams and the tracks. After a derail into another place, a stone pillar stands where the two borders meet.
- The river is a real river now: a city with water lies 28 units higher on that tile, and its water reaches down behind the border, with the boats on it. The thin light line where two tiles meet is gone.
- The river of Oslo runs through all its scenes now, with the granite quay along it.
- The far land lies 86 units higher instead of 70. A doll thrown off the main track lies close to the rails, on the grass and below the border, so nothing seems to float.
- Everything behind the tracks is paler and softer, as far things are in the air, so the toys on the tracks stand out. By day the windows of the houses are dark glass, and only at night the light is on. At night the toys are a little brighter.
- The cities have no clouds: their roofs reach up to them.

![The river of Oslo by day and of Lisbon at night](images/2026-12-21-city-borders.webp)

## 2026-12-21, the dead keep their rope

- Every doll on a track has a new rope: 2 coils on the upper chest with a small knot in front, 2 at the elbows over both arms, and 2 at the ankles. The arms hang straight down at the sides, and the small hands show below the elbow pair. The dog wears the same 3 pairs, around its chest, its belly and front legs, and its hind legs.
- The dead keep the same rope. The 2 or 3 small rope bits that looked like bones are gone: a dead doll lies there tied up as it was, with X eyes, in its blood. Children, the baby and the dog get no blood.
- All 33 dolls got new pictures in all 6 states, and their faces, hair, clothes and poses stay as before.

![A family dead after the hit and 5 tied people crying, by day and by night](images/2026-12-21-tied-rope.webp)

## 2026-12-21, grass behind the main track

- The city lies 70 units higher now, so a band of grass lies between it and the main track. The dolls, the car and the bag that the tram throws off the main track land on that grass, and no longer lie on the city as big as its houses. They fly a little higher on the way, and the wreck of the car and the burst bag get grass blades in front, like on the other side.
- The view shows 70 more rows at the top, so the city is as whole as before. On a phone, the free sky over the hills shows the whole cloud.

![A hit on the main track, by day in Oslo and by night in Lisbon](images/2026-12-21-grass-band.webp)

## 2026-12-21, the voices of a fast mouse

- A mouse that swept over both answers made a fright and a "phew" again and again, and the pair sounded like a rude word. Now the "phew" waits until the mouse is away from both answers for 300 ms, and until the fright is over. A sweep gets a fright on each new answer, at most one every 200 ms, and one "phew" soon after it stops. At first the frights went quiet too, and then a count of 3 frights in 3 seconds held the "phew" back for a second after the sweep.
- The dolls stay in fear until their "phew", and breathe out with it.

## 2026-12-21, single flowers

- The flower clumps are gone: 8 kinds of single toy flowers with their own leaves (daisy, buttercup, poppy, cornflower, cosmos, violet, marigold and tulip) stand here and there in the free grass, mostly alone and now and then 2 or 3 together, with open grass between them, and all 8 kinds on each tile.

![The single flowers by day and by night](images/2026-12-21-single-flowers.webp)

## 2026-12-21, a real turnout and soft grass edges

- The turnout is a real one now, cut from its painting: fixed stock rails, the frog where the rails cross, and two switch blades. A pull of the lever turns both blades on their heel, in step with the arm: the curved blade closes on the far rail, and a gap opens at the straight one. The blades move about a third of the width of the track, far more than real ones, so the gap is easy to see.
- The grass along the gravel grows in clumps with thin spots between them, and some short blades creep into the gravel, so the edge is soft and has no straight top. Along the straight tracks the clumps never repeat in sight.
- The flowers have no grass blades in front of them any more, so their leaves show. The tuft of grass among them is gone.

![The turnout set for the main track, and after a pull](images/2026-12-21-turnout-blades.webp)

## 2026-12-21, flowers in small groups

- The flowers stand in small groups of 2 to 4 now, over all the free grass of each tile: some of one kind, some mixed, some mirrored, a little bigger or smaller. Open grass stays between the groups.
- Each of the 3 tiles has its own groups, so two tiles side by side do not look copied.
- A near clump stands in front of a far one, and each keeps its grass blades in front of its base, also at night.
- They still stand only where nothing ever comes, and `npm run test:hit` checks it in every frame of every kind of round.

![The flower groups by day and by night](images/2026-12-21-flower-groups.webp)

## 2026-12-21, the toys stand in the grass

- Short grass blades stand in front of the shoes of the player, the box of the lever, the flowers, the wreck of the trolley, and the things that lie in front of the side track, like real grass hides feet. The dead get none, so their blood shows in full. A thing in the air never goes behind them: they grow when it lies still.
- Blades grow along the edges of the gravel too, so the tracks lie in the grass and not on it.
- The blades have the colors of the grass under them, also at night.
- The grass in front of the hills and the cities has the same small blades as the ground now, so the grass looks the same all over.

![The grass by day and by night](images/2026-12-21-grass.webp)

## 2026-12-20, four cities behind the trolley

- Each trolley drives through its own city now, built from single painted toys: Oslo with the Opera House, the Munch museum, the City Hall and Holmenkollen; Istanbul with Hagia Sophia, the Blue Mosque, the Bosphorus bridge and the Galata Tower; Lisbon with the Belem Tower, the red bridge and Alfama; Melbourne with Flinders Street Station, the bridge over the Yarra and the bathing boxes. Between them stand the ordinary houses of each city, and smaller houses and forest on the hills behind. At night the windows glow.
- The script that places the toys stops on a city that could not be real, such as a house in the water or a bridge that ends in the air. Water always ends in rocks or a quay, or runs on into the next tile, never in a straight cut.
- Trees of the city fill the ends of every row, so no tile ends in bare grass.
- Where a bridge stands, a river runs along the whole city, and the bridge spans a bay that flows into it. The trolley that waits at the start never hides a landmark.
- In Istanbul, Lisbon and Melbourne the river runs through all 3 tiles, so the water never stops after the first dilemma: along the Golden Horn and Karakoy, past the square of Baixa, and along the Yarra to a beach on the bay. The harbor of Oslo ends in a quay on both sides, and after a derail a quay end closes the river where the next city has none.
- A wide screen shows the whole city behind the tracks, from the hills down, not only a thin strip of it.
- A fifth trolley, dark blue and cream, drives through the green hills of the countryside.
- The questions fit the people tied to the tracks: nobody is fixing a track or filming any more, and "You" has a foot stuck in the rail.
- The speed check now loads the first dilemma with each trolley, by day and by night, as each city has its own backdrop.
- The backdrop changes with the trolley. On the front page it blends in while no trolley is in sight, and after a derail the next trolley drives from the old land into its own.
- A few small painted flowers and plants stand in the grass now, a little different on each tile, and never where a doll, a thing, the player or the trolley comes.
- The ground is a carpet of small painted grass blades now, even everywhere, by day and by night.

![The four cities by day](images/2026-12-20-cities.webp)

## 2026-12-20, new music

- The calm waltz is gone. A sneaky tune on plucked strings and a marimba plays on the Play page: "Marty Gots a Plan" by Kevin MacLeod. It is almost 3 minutes long, so it repeats much later. The front page and the README name him.
- The music stays low. It fades away when you answer and comes back after the hit, so the hit is heard alone.

## 2026-12-20, green money

- The notes of the money bag are green like dollars, also in the air and on the grass.

## 2026-12-20, click the trolley for another city

- On the front page, a click on the trolley makes it back out to the left, and the trolley of the next city rolls in from there. The game then uses that one, also a game you continue. It works with a tap and with the keyboard too.
- The front page stays as light as before: the next trolley loads when you get near it.
- `npm run test:tram` checks it.

## 2026-12-20, the lever turns the track

- When you pull the lever, a piece of the track swings from the main track to the side track before the trolley moves. Before that, the side track has a gap. So you see what the lever does, also on a phone.
- The track behind you stays as your answer left it, and each new dilemma starts on the main track.
- `npm run test:turnout` checks it.

![The track before and after the lever, by day and by night](images/2026-12-20-turnout.webp)

## 2026-12-20, everyone on the tracks is tied up

- With free legs, the people on the tracks could walk away. Now they lie on their back across the rails, tied up with rope from the shoulders to the ankles. All 33 dolls have new pictures, also the baby and the dog.
- They look at you and try again and again to get loose. Point at their answer, and they look at you in fear and wriggle much more. Point away, and they breathe out. From the vote until the hit, they look at the trolley and fight harder and harder. With reduced motion they lie still.
- The trolley throws them off the track, and the rope tears: the dead lie with their arms and hands out. The others stay on the rails and cry.
- You at the lever and the passengers of the trolley are not tied.
- The first dilemma is a bit lighter: the pictures for after a hit load when you first point at an answer.
- `npm run test:tied` checks how they lie and how they move.

![The people on the tracks by day, and after a pull by night](images/2026-12-20-tied-up.webp)

## 2026-12-20, the game is faster

- On a slow phone line the Play page shows its scene after 2.6 seconds, not 5.2, and all that shows in it is there after 3.6, not 5.6. The hidden pictures, such as the scared faces, load after that. A vote before they are there waits with the trolley, so no doll is ever gone. The first vote stutters less, because the sound starts just after it. The server answers 5 times as many players at once, and it stays quick with 200,000 votes. The numbers: [Speed](../docs/speed.md).
- The plan is one page now. The decisions have [a page of their own](../docs/decisions.md).

## 2026-12-20, play again, and a front page that knows your game

- "Play again" on the end screen asks first, deletes your answers and starts a new game with another trolley.
- The main button of the front page says "Play", "Continue (12 of 21)" or "See your verdict", and keeps its size.
- The verdict is shared as its title, one line and the address of the game, with the share menu of the device when it has one.
- A player who never pulled gets lines about doing nothing, not "You chose your dog". The first players no longer see three zeros.
- The cookie with the player's ID comes with the first vote. A short page says what the game saves, and the front page says who made it.
- The code is easier to find your way in: clearer folders, the longest files split, and a short list of the words in [the code map](../docs/structure.md).

## 2026-12-20, the game has sound

- Point at an answer, and the people on its track get a fright. Point away, and they let out a "phew". Each of the 33 dolls has a voice of its own, five people are heard as five voices at once, and nobody says the same thing twice in a row.
- The mouth stays open until the "phew" of that doll ends. The player at the lever has the same body on both sides, and only the arm moves.
- A drive has the clank of the lever, the bell, the wheels on the rails, and the hit or the crash. Each sound starts with its motion. Buttons click softly. A calm waltz plays on the Play page.
- A speaker button next to the theme switch turns it all on or off, and on a computer a volume slider comes out under it. The browser keeps the volume. The sound is on at the first visit, and starts with the first click, because browsers block it before that.
- The sounds are our own. They load after the page, 702 KB in total, 456 KB of it the music. With the sound off, they do not load at all.
- `npm run test:sounds` checks which sound starts and when.

## 2026-12-20, a round of fixes before the game goes live

- The front page shows its title after 0.7 seconds on a slow phone line, not 2.4: the build draws it, and the app takes it over.
- GitHub also plays the game in Chrome on each push: the votes, and the pages around them.
- A `Dockerfile` for the host. The server answers the open requests before it stops, so a new version of the game cuts off no vote.
- A button on the page “What we save” deletes your answers, also in the middle of a game.
- A grandma sounds like a woman: every grown woman speaks higher than every man. Before, the young men were the highest.
- The empty space between the scene and the buttons is gone: on the front page, "Play" stands right under the scene, and the scene is as big there as in the game.
- A quick tap on a new dilemma counts at once. The answer cards say "Main" and "Side", as in the questions.
- A slow vote says "Saving your vote…", and after 15 seconds you can pick again. When a page breaks, or the Wi-Fi answers in place of the server, a message says what to do. Before, the screen stayed white.
- A first visit no longer loses its first votes, and a game without cookies says why there is no verdict.
- A new page opens at its top, with the focus on its heading. Small windows, big fonts and a phone on its side cut no more words.
- Nothing is lost in the forms: the fields wait while they send, and what the admin was writing is still there after a new login.
- The two shares of a question always add up to 100%.
- Safer for the live server: the login limit stops guessing but not the admin, there is a limit for every request, and the server does not start without the number of proxies in front of it.
- `npm run test:pages` checks the pages around the game.

## 2026-12-19, the same things look and work the same

- The keyboard focus stays on a button while it sends, saves, deletes or logs out, and a second press does nothing. After a login and a logout, it goes to the heading of the new page.
- "Try again" works the same on every page: it says "Trying again…", and it stays in its place when the server is still down.
- When a delete fails far down the admin list, the error stays in view at the top. Before, it was out of sight.
- A blank password gets the app's own message under the field, like every other field.
- The loading texts, the errors and the empty notes start at the same place on every page.
- One arrow icon for what opens: "All your answers" and the fields with a list of numbers. The focus ring of a link has round corners, like the rings of the buttons.
- One word for one thing in the game: trolley, dilemma, main track and side track, and people who are split.

## 2026-12-19, players can report a problem

- A small "Something broken?" link on the home page and on the end screen opens a page with one text box. It shows what goes with the text: the page before, the last dilemma, the window size, the browser, and day or night mode. It saves no name, no email and no IP address.
- The admin page has a new tab, Reports, with a count, the facts of each report in one line, and delete.

## 2026-12-19, a white and black page, and trams from 4 cities

- The page is white and black, with no cream and no blue: the buttons, signs, answer cards, fields, tabs and the theme switch.
- The logo is the lever of the game with no green tile behind it, the same picture by day and night.
- Day and night are one design. What is black by day is white at night, with the same rims and edges. The scene at night has the hues of the day, only darker, because the cut script now makes its night pictures from the day ones.
- A new tram. Its shape is inspired by the SL79, the light blue articulated tram of Oslo, built as our own toy version that can drive both ways: two equal wagons, with a cab and a door at each end.
- The tram is much bigger, and now higher than the people next to it. The people are a bit smaller. The passengers are easy to see in the windows.
- The four paints follow the trams of Istanbul, Oslo, Lisbon and Melbourne. Each new game gets another one, and it stays for the whole game, also after a reload. After a derail, a tram of another city drives in.
- The wreck is new too: the rear wagon stands on the grass, and the front one is tipped over.
- On the curve the wheels stay on the rails, and the people fly off when the painted front touches them.
- After a quick tap on "Pull it", the player on the track no longer disappears for a moment.
- The car of your ex is purple, a color that no tram has.
- The result bar on the answer cards is a bit thinner, so it does not touch the wide rim of your pick. "Leave it" stays on one line on a phone.

![A pull by day and by night, and the four trams on the curve and after the derail](images/2026-12-19-four-trams.webp)

## 2026-12-19, the influencers, and a scene without cut-off parts

- A new question: three influencers film a video on the main track, and one worker is fixing the side track. It replaces the one about the people who ran on red, because its picture did not show who ran and who waited.
- After a vote, the scene shows the whole player, the whole tram and the buffer stop, also at 1440 x 900 and 1920 x 1080. The scene is wider for it, and almost as big as before. On a phone there is no room for all of it, so the camera stops past the player.
- The top edge no longer cuts through a cloud: a window without room for the clouds shows none.
- The gravel under the turnout ends in one clean line with the straight track. Two thin lines are gone: between two parts of the hills, and between the turnout and the track.
- Passengers who lived fade out when the tram drives on.

![After a pull at 1440 x 900, before and after, and the influencers](images/2026-12-19-whole-scene.webp)

## 2026-12-19, the player reaches for the lever

- The player stands next to the lever with the arms down. On "Pull it", the hand reaches out, takes the grip and pulls the lever over, in 7 painted frames. On "Leave it", nothing moves. The tram does not wait longer than before.
- After a pull, the whole player stays in view at 1280 x 800. The camera waits a bit more to the left, and the scene keeps its size.
- The hills roll over the places where two parts of the panorama meet. Before, they ended there in a flat cut. The pond, the brook and the clouds are blue at night, not green.
- Three new dolls, each with a phone: the influencers. A track with the label "3 influencers" gets them, by the same rule as every other doll.
- The first question loads 12 KB more pictures by day and 7 KB more at night, because the player has 3 more frames.

![A pull before and after, by day and by night, and the steps of the reach](images/2026-12-19-reach-for-the-lever.webp)

## 2026-12-19, one blue palette for day and night

- Blue is the one main color now: the main button, your pick, the station signs and the tram. Red only means danger, such as a delete button, an error or blood.
- The grass is a calm green by day, not yellow-green. The night is the same world with the light off, not a blue-green one, and the faces keep their warm color.
- The lever looks like a real railway lever: a black arm with white stripes, a grip of polished steel, and a lamp that turns from red to green. The car of your ex is yellow, so it does not look like a part of the blue tram.
- The colors of all painted pictures are in one file, `scripts/palette.js`. The cut scripts paint the parts with them, so a new color needs no new paint.
- The front page shows the whole tram on a wide screen. At 1280 x 800, the left edge cut off half of it.
- The scene pictures are in folders by what they show, such as `dolls/robber/calm.webp`.

![A result before and after, by day and by night](images/2026-12-19-blue-palette.webp)

## 2026-12-19, a short README that shows the game

- The README starts with a moving picture of one vote: the lever goes over, the tram takes the turnout, and the result comes in. Below it are the rules in 3 points. The details moved to `docs/`: how the game works, the setup, the API, and the code with the art.
- `npm run readme:pictures` takes all 4 pictures again, so they always show the last version. It plays the built game on its own database in memory, with the same demo votes each time. It stops the page's clock between two frames, so the animation is smooth.
- The animation is a WebP: less than 1.5 MB and full color. A GIF was bigger at a smaller size, with 256 colors.

## 2026-12-18, the toy look around the scene

- Every page is painted wood now, like the scene: the buttons, signs, answer cards, fields, tabs and messages, by day and by night. The night page is blue-green, like the night scene.
- The rim says what a part is: dark wood is a part to press, light honey is a sign to read, and red is your pick.
- A button sinks on a press, with the mouse, a finger or a key. The theme switch is a wooden slide: the sun rolls to the moon.
- The page has its own color from the first moment, so a night page never starts white.
- On the first question, the track and the hills fade out at the left edge like the grass. On a wide, low window they ended there with a hard cut.
- The delete question on the admin page fits on a phone. With text at 200%, no page scrolls sideways.
- A page loads at most 17 KB of new pictures. The numbers are in `PLAN.md`.

![The result page before and after, by day and by night](images/2026-12-18-toy-look.webp)

## 2026-12-18, new clothes and hands in steps

- All 28 people on the tracks have new clothes: a knitted sweater, jeans with a belt, a cardigan, trousers and real shoes with soles. The held things, the hats and the glasses are painted again too. The player and the dog stay as they were.
- The hands no longer jump up. They go up in 3 painted steps, and each doll starts a moment after the one next to it, like a wave. They go down the same way, also from halfway. With reduced motion they change at once.
- After a hit, the dolls that are left raise their hands in the same steps, and then they cry.
- On the side track you let go of the lever and raise your hands. When you pull, your hand is back on the lever.
- The dead dolls are as long as the standing ones. The child's dead doll comes from the same sheet as the others.
- `cut-sprites.js` cuts 7 pictures for each doll. Old pictures are gone. Speed and sizes are in `PLAN.md`.
- `npm run test:faces` checks the steps, the order of the dolls and the way back from halfway.

![Five dolls raise their hands one after the other, then they stand worried](images/2026-12-18-new-clothes.webp)

## 2026-12-18, the 21 questions and your verdict

- 21 new starter questions in a fixed order. They start with the classic and get personal. The last is the first again, and the game says if your answer changed. After the vote, some show who thought of them first, and the scene keeps its size.
- The end screen starts with a verdict from your own answers: one of 11 titles and at most 5 lines. The share text starts with the title.
- 12 new dolls, a parked car and a bag of money that break, and you on the track with the lever. With passengers in the tram, a pull derails it: the wreck stays, and the next tram comes.
- The player wears a light gray hoodie, jeans and white sneakers, and dies as the same person.
- The scene is in smaller files: what stands on a track (`lineup.js`), and one file per kind of thing (`kinds.js`).
- An old database does not work with this version: the README says how to get a new one.
- Checks in Chrome: the hit 62, the faces 19, the answer cards 15, the keyboard vote 9. API tests: 219.

![Question 20: you stand on the side track with the lever, then you pulled it](images/2026-12-18-you-on-the-track.webp)

## 2026-12-18, the new people

- Every doll has short arms with sleeves, hands, legs and shoes, also the player at the lever. The lever and the player's grip stay where they were.
- The dolls react before the vote. They stand calm, and the dolls on the track of the answer the player points at raise their hands in fear. It works with the mouse, the keyboard and a finger, and a scroll on a phone makes them calm again. The hit dolls stay worried until the tram touches them, and the others cry from the first hit.
- Every doll dies as itself: a robber lands as a robber. All 18 dolls have 4 pictures. The plain dead dolls that stood in for others are gone.
- `scripts/cut-sprites.js` puts the 4 pictures of a doll on one middle line at one size, so a change of face does not jump, and the flight still ends on the dead doll. The green key no longer eats holes in green clothes.
- The tram touches the hand or side that a viewer sees. The dead dolls lie a little further apart, as they are longer now. Narrow screens show 4% more of the scene, so the raised hands at the edges fit.
- `npm run test:faces` is new. `npm run test:hit` checks all 12 roles, each with 1 and 5 dolls on both tracks, and measures the painted bodies.
- A dilemma loads only its own dolls: 302 KB of images on the first visit (260 before). The speed is the same.

## 2026-12-18, the hit and the dead dolls

- The tram now touches each doll before it flies off: the touch comes from the painted width of the doll and of the tram's view, also on the curve.
- A hit doll flies in an arc around its middle, makes a small hop, and ends exactly where its dead doll lies: the same middle, angle and size (`flight.js`). Before, it jumped about 90 scene units at the end.
- 5 dead dolls lie in a loose row with a small tilt each, so every one can be counted. They lie on the grass behind the main track or in front of the lower one. Dolls on the lower track now fly in front of the tram, as they are nearer to the viewer.
- To make room, the tram stops 85 units further on, the camera follows it 70 units more, and the scene shows 20 more rows at the bottom. So at 1280 x 800 and 320 x 568 the scene is drawn 4% smaller.
- `npm run test:hit` checks it all on both tracks with 1 and 5 dolls on 5 screen sizes. The drives and the hits stay smooth. The slow moment after the first click is as long as before, but now in 3 slow frames and not 2.

## 2026-12-18, answer cards on small phones

- The page no longer jumps at a vote on phones under 390 px wide. "Leave it" went to 2 lines when the percent came, so the cards grew 21 px. Now the lever icon is gone there, and the card keeps room for "100%" from the start.
- 10 starter track labels are shorter, so none is cut off at 320 px: "1 person, and you on trial" is "1 + your trial". An existing database keeps its old labels.
- `npm run test:cards` checks both on 7 phone sizes.

## 2026-12-18, app icon and one lever look

- One lever look: the levers on the answer cards have their signal light on the right, far from the player, as in the player frames. The cut script swaps the lamps of the two card levers and mirrors them, so "Leave it" keeps its handle to the right and its red light, and "Pull it" its handle to the left and its green light. No new painting.
- A new app icon: the "leave" lever on a rounded tile of the ground felt, in place of the flat `favicon.svg`. `scripts/make-app-icon.js` makes the tab icon (48 px), the header logo (144 px) and the iPhone Home Screen icon (180 px, a full square). The dark mode ring around the old dark logo is gone.
- A dark mode icon: the same lever on a tile of the night felt (`icon-dark.png`, `logo-dark.png`). The header logo (`AppLogo.jsx`) follows the app's theme, so it switches with the theme toggle. The tab icon follows the system setting. The lever keeps its day colors: in the scene's moonlight it was too dim at 16 px. The iPhone Home Screen icon stays the day one.
- The player's hand: new player frames, painted from the old ones, where the hand holds the handle with fingers and a thumb. Before, the closed hand looked like a lump of clay when the pulled lever was close to the body.
- The main button of each form sits on the right ("Send it" on Suggest, and in the admin form with Cancel to its left).

## 2026-12-18, icon buttons

- Small buttons whose word an icon says just as well show the icon: a pencil for Edit and a trash can for Delete on the admin rows, an eye for Show and Hide password. Each keeps its word as its accessible name and tooltip. Main actions and the delete question stay words.
- One icon style: line icons drawn in `client/src/components/icons.jsx` (24 grid, line of 2, 20px). The round icon buttons share `iconButton` in `styles.js`, also the light and dark mode switch. The arrow on "Next dilemma" is a drawn icon now, not a text character. Its middle sits within 0.25px of the middle of the capital letters.

## 2026-12-18, the painted scene, round 4

- Staircase tracks: the tram never backs up, so it no longer drives over the dolls it spared. After a pull, the lower track runs on as the next dilemma's main track, one step lower. The camera steps down with the tram, and the far hills stay, so the old track goes behind them. The track not taken ends at a buffer stop.
- New painted track: gravel, wooden sleepers with bolts and steel rails, and a real turnout with switch blades and a frog. The scene places the parts itself: one straight piece repeated, the turnout and the buffer stop. The panorama tiles give only the far hills now, over a repeated felt ground.
- The answer cards stay locked from the vote until the tram waits at the next switch, so a fast click can not skip a drive. `npm run test:vote` checks it.
- The dolls on the two tracks stand around one middle: 1 person under the middle of 5.
- The drive on takes about 1.3 seconds after both answers (4.8 after a pull before). Images: 259 KB (295 before). Speed numbers in `PLAN.md`.

## 2026-12-18, the painted scene, round 3

- New panorama tiles (day and night): the side track ends at a buffer stop and never joins the main track again. No building stands near the rails.
- The switch moves: a short piece of rails swings with the lever, so the tram visibly takes the other track. From the side track the tram backs out, the switch swings back, and it drives on to the next dilemma.
- The player doll stands only at the current switch. The one at the switch the tram leaves fades out.
- The tram has no pantograph now: the scene has no overhead wire.
- The day tiles have low, flat hills at both edges, so their outlines join. The night ones still jump (PLAN).
- `npm run speed` takes a free port, and waits long enough for the drive on after a pull. Results in `PLAN.md`: 295 KB of images (329 before), and one frame of about 70 ms after a pull, as before, now split from the click.

## 2026-12-18, the painted scene, round 2

- One long track: a panorama of 3 painted tiles that join into a loop. The camera follows the tram, and "Next dilemma" drives it on to the next tile. With reduced motion, each move is an instant cut.
- The hard edge on the left is gone. Its cause was a fixed crop that cut through the painted board. The scene window now fades at its edges.
- Metal rails on wooden sleepers, laid by `scripts/cut-sprites.js` along the routes in `geometry.js`. The player is a doll at a railway lever with a signal, in 4 frames, played fast in both directions.
- A hit leaves painted dead dolls (role dolls where the art exists, plain ones otherwise) and painted blood. The flat splat is gone. The dolls that are left cry.
- The page fits from 320 px wide to wide desktops. On short wide screens (844 x 390) the scene and the choices sit side by side.
- The scene draws no wire now: the new panorama has none.
- `npm run speed` also measures the drive on to the next dilemma.

## 2026-12-17, the painted scene

- The Play page and the home page show a painted wooden toy world (day and night) in place of the SVG track drawing. A three.js 3D scene was tried first: painted art looked better.
- The tram has 4 painted angles and turns on the bend. Its pole stretches, so it touches the overhead wire at every angle. The scene draws its own wire on the bend.
- The dolls come from the track label: plain peg dolls, or a role doll (villain, worker, selfie, child, prisoner, robber, surgeon, scientist, old, pregnant, mother, you). After the first hit, the dolls that are left cry. The blood stays.
- The answers are now "Leave it" and "Pull it", each card with a lever icon.
- New `scripts/cut-sprites.js` makes the WebP images from the painted sheets (not in git). `npm run speed` reports image KB too.
- On short wide screens, each round starts with the scene in view.
- New README pictures with the demo votes.

## 2026-12-17, the fixes go to main

- Tested by hand in Chrome: a keyboard vote, the locked cards, a phone over Wi-Fi, and "<1%" and ">99%" on the cards and the end screen in light and dark. All passed, so the fixes moved to `main`.
- Picked the new look: a wooden toy train set in a little world, drawn in 3D with three.js. A test scene comes first.
- `npm run seed:votes` now gives realistic results. Each dilemma has a target share in `server/src/db/fake-vote-targets.json`, with its source: a published survey for the switch, the loop and the child case, else an estimate. Each run draws the split within 4 points of the target, and about 1500 votes on the first dilemma down to about 300 on the last.

## 2026-12-16, vote and request fixes

- A vote that rounds to zero now reads “less than 1%”. Keyboard focus stays on the chosen card until the results appear.
- Local HTTP pages keep their files on HTTP. Production still upgrades requests to HTTPS.
- Broken JSON and oversized requests get plain error messages.
- Added API checks and a Chrome check for a keyboard vote with one supporter out of 301.
- A share that rounds up to 100 while another option has votes now reads “more than 99%” (“>99%” on the card). Every parser error (also an unknown charset or content encoding) gets a plain message.

## 2026-12-16

- Dependabot: npm `overrides` lift tar to 8, node-gyp to 13.2 and uuid to 11.1.1. The 22 high tar alerts are gone. A clean install, the tests and a source build of sqlite3 in Linux all work.
- CI stops after 10 minutes and runs `npm audit --omit=dev --audit-level=high`.
- Decided: the game moves from SQLite to MySQL before the deploy.

## 2026-12-11, review

- Reviewed and merged the work of the day before. What comes next is in `PLAN.md`. The game works on a phone over Wi-Fi (`npm run dev -w client -- --host`).
- Package updates from Dependabot: 10 minor and patch updates, and actions/checkout and actions/setup-node v7 in CI.

## 2026-12-11

- New `npm run speed`: the load and the frames of 3 votes (Bottom, Top, Bottom) on a phone screen with a 4x slower processor. It runs its own server on a seeded database in the temp folder, and stops with a clear message when its port is in use. Results in `PLAN.md`: the drive is clean, each click has one frame of 18 to 42 ms (most often 24 ms).
- Checked the audit again: no new release of sqlite3 or sequelize fixes tar or uuid.
- User test in Chrome (all pages, a phone and a desktop screen, the keyboard, less motion, dark and light, a slow and a stopped server): no console errors. Fixed: during a slow vote the line under the cards still said "Pick a track." while the trolley drove; it now shows only before a pick.
- New on the end screen: "Copy my verdict" copies "My Pull the Lever verdict: 12 mainstream, 4 close calls, 9 hot takes." (from the ideas list). When the browser blocks the copy, the text shows to select by hand.
- Fixed: the text fields had no focus outline in Windows High Contrast (`focus:outline-none`); now `focus:outline-hidden`, the same look elsewhere.
- New on the admin page: Edit on each dilemma opens the form in its row, filled in. Save changes the text and both tracks, and the votes stay (`PUT /api/admin/dilemmas/:id`). The add form and the edit form are one component, `DilemmaForm.jsx` (from the ideas list).
- Fixed: on the admin page a screen reader heard "No suggestions yet." from the hidden Suggestions tab at login. The empty-list notes are now page text, not read out.
- CI runs on Node.js 22.22 and 24, so the oldest supported version is tested too.
- Fixed (code review): a late save could close another row's edit form; after a delete the focus could land on an edit form's Cancel; a delete that returned after a logout blanked the admin page.

## 2026-12-10, review

- The Play page keeps every part the same size all the time (PLAN Decisions). New `Question.jsx`: a fixed box, and a long question gets a smaller font. The cards are smaller: the percent next to the answer, the bar along the bottom edge, one line for the track label, and the "Your pick" pill in place of the side label. The "first pick counts" note moved into the vote count line. Checked in Chrome from 360x740 to 1707x842, with a 200-character question and a 30-letter label: no part changes height at the vote or between dilemmas. The track on a laptop: 357px, was 372px before a vote and 311px after.
- Fixed: CI failed, because Prettier wanted blank lines in a note.
- New `npm run seed:votes`: fake votes (20 to 400 per dilemma, a random split), so the results can be seen as in a busy game. Fake players have IDs that start with `fake-`, so a new run replaces them and `--remove` removes them.

## 2026-12-10

- Tests: `api.test.js` resets the vote limit before each test (`voteLimit.resetKey`), so new vote tests there never get a 429. Each test file had its own limits already.
- Tidy: the train timing works out the bottom curve's length from its 4 points (148.3, was 148 measured by hand), and makes the reduced-motion query once, not on every call. Checked in Chrome with and without reduced motion.
- From the 2026-12-08 review: the results show after a timer from `getResultsDelaySeconds()`, not at the end of the fade-in, so a missing animation can never keep the player from going on. The Next button comes with them and takes the focus, and screen readers hear the result as before. A track label waits for the web font only while it still loads. Checked in Chrome with and without reduced motion. Until the hit the results are invisible but take their room, so the track does not shrink at the hit when the sentence takes 2 lines (code review; measured on a 360px phone: 153.5 to 137.5px before the fix, no change at the hit after).

## 2026-12-10

- Fixed: when the server kept an older vote (a vote in a second tab), the trolley jumped to the other track mid-drive, and the result spoke of a pick the player had not made. Now the trolley starts again on the track of the kept vote, and a note says "You answered this one before, so your first pick counts." Checked with two tabs in Playwright, before and after.
- A GitHub Actions workflow (`.github/workflows/test.yml`) runs the lint, the Prettier check, the tests and the build on every push. Its first run on GitHub passed.
- New README screenshots: the front page, a vote with its results (dark mode, the track label on each card) and the end screen.
- Fixed (code review): with reduce motion on, screen readers now read the note and the results together. `announce()` adds a new message to one that still waits, and no longer drops it. Checked with two tabs in Playwright. Tried: a 176px room under the answers, so the note fits, but it made the track drawing 48px smaller in every vote on a laptop, so it was undone (PLAN Next). Fixed: Dark Reader repainted the page, which has its own dark mode (`darkreader-lock`).

## 2026-12-09

- A port in use now stops the server with code 1 and the reason. Before, it said "Server runs" and quit with code 0, so nothing listened (Express 5 passes the listen error to the callback). Checked on a used port and a free one.
- `deleteDilemma` works like `deleteSuggestion` now: one delete by id, and the database deletes the options and votes.
- `castVote` throws the reason itself: 404 when the dilemma is gone, 400 for an option of another dilemma (was 404). The vote route no longer asks the database a second time, and `dilemmaExists` is gone.

## 2026-12-08

- Ran a full review with 4 checks at once: code review, security, UI and accessibility, and a user test in the browser. It found 6 bugs, 5 security risks and about 25 UI and accessibility problems. Every README feature worked.
- Fixed the bugs: a vote while the admin deletes the dilemma gave a 500 (20 of 20 tries), a player got stuck on a deleted dilemma, a deleted dilemma came back on the admin page after an add, a long word broke the Play page, there was no "Try again" when loading failed, and "1 of your picks have".
- Security: secrets must be at least 12 and 32 characters, a logout ends every admin session (also a copied token), only a logged-in admin can log out, and control and text-direction characters are removed from text.
- Accessibility: red text in dark mode and the field borders pass contrast now, the focus goes to the new question after "Next dilemma", screen readers hear the vote result and every message, each page has its own tab title, and each form error shows next to its field.
- Look: the track label shows on each answer card, the waiting trolley stops after 3 rocks, and the theme switch no longer fades the rails.
- Speed and privacy: the server compresses its answers, the built files are cached for a year, and the font comes from the app instead of Google Fonts. Unknown pages get a Not found page with status 404.
- Cleanup with `/simplify`: shared `LoadError`, `FieldError` and test helpers, one `parseText` check, and one page path list for the client and the server.
- Checks: 58 tests (39 before), lint, Prettier and the build pass, and a browser run of every page passed. Not checked: a real screen reader and a real phone.
- Later that day: an Admin link in the header that only a logged-in admin sees. Every pill button got optical side padding (`r × (1 − π/4)` added for the round ends), and the solid and outlined buttons have the same height now.

## 2026-12-07

- New admin page. The login is a centered card with a show and hide button for the password and clear messages for a wrong password and too many tries.
- After login, three tabs: Dilemmas, Suggestions and Add a dilemma. A delete asks first, on its row. A new dilemma goes into the list from the server answer, so both lists no longer reload.
- Split the admin page into `client/src/components/admin/`, one file per part.
- Fixed 8 findings from a code review.
- Admin page polish: the tabs fit on one line down to 320 px ("Add" on small screens), the page no longer moves sideways when a scroll bar comes or goes, and after a delete the focus goes to the next Delete button, not the top of the page.
- Votes have a rate limit: 60 a minute per IP address. Before, a script could stuff the results, because each request without a cookie is a new player.
- The admin page shows the login form when the session ends during an action, and a "Try again" button when the session check fails.
- Each option in the API has its track `position`. The Play page draws the options by it, not by array order.
- The results after a vote wait for the trolley: the delay comes from the train timing, not a copied 1.2 s.
- Split `TrackFork.jsx` (941 lines) into `client/src/components/track/`, one file per part. The drawing is the same (checked with a render before and after).
- New API tests: resume after a reload, vote categories with 5 or more votes, bad dilemma bodies, expired and wrong-role admin tokens. The rate-limit tests have their own file, so each limit starts at zero.
- README: a new structure tree, the share text, and Node.js 22.9 or newer.

## 2026-12-04

- Removed 7 comments that only repeat the code, and fixed one that named a Submit button the front page does not have. Only comments changed: tests, lint and build pass.

## 2026-12-02

- Ran a full test of the app: API, browser, hostile input, load and a server that is down.
- Fixed votes at the same moment. They failed with 500 errors, and 300 players at once froze the server until a restart. A vote is now a plain create, and the unique key on player and dilemma keeps the first vote. Added `server/test/parallel-votes.test.js`.
- IDs now must be a whole number or a string of digits. A hostile body such as `{"optionId":{"toString":1}}` gave 500 and now gives 400.
- The client shows "Could not reach the server. Try again." when the server is down, not "Failed to fetch".
- Ran `npm audit fix`: react-router 8.5.3. tar and uuid are left (see the plan).
- Prettier now keeps the line endings of the checkout, so `prettier --check .` passes on Windows too.
- Added this devlog and `PLAN.md`. Moved the open work from `IDEAS.md` to the plan.

## 2026-11-11

- Moved the open items to `IDEAS.md`.

## 2026-10-27

- Drew the lever operator from the side, with an arm that bends when it pulls.

## 2026-10-26

- Made it a closed game: only the admin adds dilemmas, and players send ideas through a suggestion box.
- Every dilemma has the same two answers, "Do nothing" and "Pull the lever". Added 25 serious starter dilemmas.
- New drawing: people tied to the tracks, X eyes and blood when hit, a trolley with a wagon, a lever operator and a switch.
- Fixed the replay of answered dilemmas and the text "1 decisions".
- Added ESLint, README screenshots, and `IDEAS.md`.

## 2026-10-21

- Rebuilt the project as Pull the Lever: a trolley-problem voting game with a React and Tailwind client and an Express 5 API with Sequelize and SQLite. API tests with Vitest and Supertest.
- Fixed the review issues: game logic moved into services, more API tests, the `TRUST_PROXY` setting, helmet headers and a JWT algorithm check.
- Added a light and dark mode and a new front page.

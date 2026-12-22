# Decisions

Back to the [README](../README.md). What was decided, and why. What comes next is in the [plan](../PLAN.md).

## The game

- **The answers are “Leave it” and “Pull it”,** each with a small lever in its position. The question above the cards tells the rest, so the labels of the tracks are short and fit a card at 320 px.
- **At most 5 people on a track,** also in the text. Why: more looks crowded, and “100 people” over 5 dolls does not match the picture. No chance in a question either: the player knows who dies.
- **What stands on a track comes from its label** (`cast.js`): “Your boss” gets the boss. So a question from the admin page needs no extra field.
- **A question with a new label or number is another question:** it loses its credit and its line in the verdict.
- **The verdict comes from the player's own answers.** The rules are in one file without React (`verdict.js`), and the API sends the key of a question and the place, the label and the people of the picked track.
- **An answer counts at once,** also while the trolley still drives to the question: the card shows it, and the trolley arrives first. Why: a quick tap got lost for more than a second with no sign. After a vote the cards use `aria-disabled`, so the keyboard focus stays.
- **A slow or failed vote:** the results come at the hit. With no answer by then, the game says “Saving your vote…”, and after 15 seconds the player can pick again.
- **The influencers come far from the teenager on his phone,** because both questions are about a phone and about blame.
- **The Moral Machine** (MIT, Nature, 2018) has pairs that fit the game. They are here in our own words, and no text is close to Absurd Trolley Problems. Not used: men or women, and body weight.

## Votes and players

- **A vote is a plain `create`, not `findOrCreate`.** The unique key on player and dilemma blocks a second vote, and the server returns the first one. Why: on SQLite, `findOrCreate` opens a transaction on a connection of its own, so votes at the same moment locked each other and froze the server. If a transaction comes back, run `server/test/parallel-votes.test.js`.
- **A new dilemma is saved without a transaction too:** the dilemma, then both options in one insert, and the dilemma goes again when they fail. Players never see a dilemma without 2 options. Only the seed uses a transaction, because nobody votes then.
- **The cookie with the player's ID comes with the first vote.** Accepted: when the answer to the very first vote gets lost, that vote stays, and the next try counts as a new player.
- **“Play again” deletes the player's answers and the cookie.** Why: one person has one vote on each dilemma. A player who stops halfway does it with the button on “What we save”.
- **60 votes a minute and 300 an hour for each IP address.** Why: a script without a cookie is a new player on each request. A school class behind one address shares the limit, so raise it if one ever hits it.
- **20 wrong admin passwords in 15 minutes,** for each address, or for each browser that logged in before. Why: without the second part, others could lock the admin out.
- **A logout ends the admin session on every device.** The server keeps the last logout time in memory, so after a restart an old token works until it expires. Accepted.
- **An ID is a whole number or a string of digits.** `Number()` also takes “1e0”, “0x1” and [3].
- **Text from users** loses control characters and characters that turn the text direction.
- **The admin link shows only to the admin,** so the page does not invite password guesses.

## The look

- **A realistic miniature of painted wood:** a toy, but with real weight, and everything touches the ground. Painted pictures beat a flat drawing and a 3D scene on feel. Every part follows this look.
- **The page is white and black,** real white and not cream. The colors of the scene are the only ones on the page. The car is purple, because no trolley has that color. The notes are green like dollars, but cooler and darker than the grass they land on.
- **Day and night are one design:** what is black by day is white at night. The night pictures of the backdrops and the grass come from the day ones, so no hue can drift. Red only means danger, and toys may be red.
- **The rim of a part says what it is.** Black: press it. Gray: read it. Wide and black: your pick. Why: every part has the same shape, so a sign would look like a button.
- **CSS draws the buttons, and only the signs and the theme switch are pictures.** A part sinks at once on a press, and lifts 2 px on a hover.
- **A form says everything in one line, with its room there from the start,** not on a sign. Why: a sign needs so much room that it pushes the button down, or leaves a hole while there is no message.
- **The Play page has a fixed layout:** the question, the cards and the results have fixed heights, so the scene keeps its size. A long question gets a smaller font. The scene is never higher than it can fill, and the free room is above and below the page.
- **A lever like a real one:** a black arm with white stripes, a steel grip, a lamp that turns from red to green.

## The trolley and the tracks

- **The colors of 4 cities and the countryside** on one shape, inspired by the SL79 of Oslo. Why one shape: the hit, the windows and the wreck have one set of numbers. Each new game gets another city, and after a derail a trolley of another city comes. There is no row of colors to pick from, because the trolley is a surprise. But a click on the trolley of the front page, or of a question before the vote, brings the next city, and the game takes it. Why there: it is play, not a setting, and it needs no more text or buttons on the page. The old trolley backs out the way it came, because nobody picked a track, so it must never drive at the people. The two are never in sight together.
- **The player rides along with the trolley.** Why: a change of the trolley that the player fetches is a joke and not a setting, and it says who the doll at the lever is. The whole ride takes 4.5 seconds, 2.7 more than the trolley alone. It is as short as it can be with every beat still readable: look, run, squeeze, wave, back.
- **No answer counts during the ride.** Why: nobody stands at the lever. The cards say so, and a press on one makes the player hurry, so it never feels broken. Before the ride, an answer counted at once and waited for the new trolley. While the next one still loads, an answer wins: the old trolley drives, and nothing changes.
- **A second press goes at double speed, and does not skip.** Why: a cut would lose the player in the middle of the grass. A press in the first 0.4 seconds is the second half of a double click, and changes nothing.
- **The player on the track stays there.** Why: a “You” who can walk away for a ride and comes back to lie in front of the trolley makes the question a joke.
- **The player gets smaller on the way to the trolley,** to the size of a passenger, and is still too round for the door. So the hop makes the doll thin for a moment. Why: a door as big as the doll would need another trolley.
- **The two passengers sit in the new trolley too.** Why: they belong to the question, not to a city, and its text must stay true. The click works on every question, so there is no exception to find out.
- **For the keyboard, the trolley comes right before the question.** Why: that is where it stands on the page, and each new question has the focus already, so the next Tab goes to the first answer. Shift and Tab goes to the trolley.
- **A trolley drives through its own city,** and the one of the countryside through green hills. Each city is a panorama of 3 tiles with the same outer edges as the hills, so any two tiles join, and a new city is only new pictures. The things people know are small and stand low, because a low wide screen shows only a low strip of the land.
- **It is about 1.2 times as high as a doll.** Smaller looks wrong, and bigger covers the people on the upper track.
- **It hits where a person sees it:** the cut script saves the painted outlines, and the drive compares them (`getTouchDistance` in `tramPose.js`).
- **A new shape** changes `TRAM_VIEWS_JOB` and `WRECK_JOB` in `sheet-map/sprites.js`, `TRAM_VIEWS`, `WHEEL_BASE` and `NEAR_RAIL` in `tramPose.js`, the shadows in `Tram.jsx` and `Wreck.jsx`, and the places in `geometry.js`.
- **The tracks are a staircase.** The lower track never joins the main one again: after a pull it is the main track of the next dilemma, one step lower. The track not taken ends at a buffer stop.
- **A real turnout:** fixed stock rails, a frog and two switch blades, cut from the painted turnout. A pull turns the blades on their heel, in step with the arm of the lever, so they lead to the lower track. Why: the track looks like a real one, and it shows how a lever really sets the way. The blades move about a third of the width of the track, much farther than real ones, because a real blade would move 2 px on a screen, and the player must see the gap close on one side and open on the other. There is no overhead wire, which would have to follow both tracks.
- **The grass is a summer meadow: small painted blades under broad, soft waves of sun and shade.** Why: an even grass looked like a carpet. The waves are wide and flat, so they never look like spots, also on a small window. The lighter and darker areas of the painted blades themselves are taken out, because they showed as blotches where the picture repeats.
- **By night it is the same grass, blade by blade, with the light off, but the tips of the blades stay lighter.** Why: by day calm blades look best, and in the dark the same calm blades disappear. Two different pictures would make the grass jump when the theme changes.
- **The blades, the waves and the soft light are three pictures.** Why: the blades repeat often, and the waves are soft, so together they are less than half as big as one large picture with both.
- **The grass looks the same all over, and it hides the bottom of what stands in it.** The grass of the backdrops gets the blades and the waves of the ground at half the size, as it is further away, and short blades of its colors stand in front of the feet, the lever, the wreck and the things that the tram throws, and along the gravel, in clumps with thin spots, so the edge is soft and not a line. The plants get none: the blades hid their leaves and made them look like tufts of grass. Why: real grass hides feet, so the toys stand in it and not on it. A thing in the air never goes behind the blades: they show when it lies still.
- **The plants are one set picture for each tile, not a scatter:** low ones far away under the border, one or two bigger ones left of the turnout with a flower near them, and the tallest along the bottom edge as a frame. Each tile has its own character: tall grass and poppies, ferns and stones, clover and daisies. Why: plants spread by chance looked like a pattern or like a garden. The right half has only a few, because the dolls and things land there, and nothing may cover them. When in doubt, one plant less: the dolls come first.
- **A derailed trolley lands on the grass,** so the lower track stays free for the next one.
- **A band of grass behind the main track, about as high as a dead doll:** the backdrop lies 86 units higher than the ground (`FAR_LIFT`), and a hit doll comes to rest close to the rails, below the border. Every window shows the whole skyline and the dolls and the blood at the bottom: a low one makes everything a little smaller. Why: a doll that lay on the city looked as big as its houses, and one that lay over the border seemed to float. A taller band kept them free too, but left the river too thin and the space above the trolley empty.
- **A border of its own for each place, all along the grass band:** a quay along water, and a wall on land. Istanbul has a stone quay with an iron railing, Lisbon a stone quay with the wave pavement and bollards, Melbourne a bluestone wall with an iron railing, the hills a dry stone wall, and Oslo a granite quay with iron bollards. It runs on over every join, so it reads as one piece. Why: without it, the water of the city faded into the grass of the tracks, and the boats seemed to float on the grass. Not picked: tulip boxes, an old city wall, a boardwalk, a picket fence, a rock shore, azulejo tiles, a whitewashed wall, a timber wharf, bluestone with plants, a split-rail fence, a hedge, and a plain stone bank.
- **A wide river in front of the cities with water:** a tile with a river or a harbor lies 28 units higher than one without, and its painted water is stretched down behind the border, without its quay. Why: the river was a thin strip under the quay.
- **The river of Oslo runs through all its scenes,** as in the other cities. Why: a harbor at the Opera House only ended in sight in the scene next to it, and looked cut off.
- **What is behind the tracks is paler and softer** (`FAR_AIR` and `BORDER_AIR` in `palette.js`), as far things are in the air. Why: a city as bright and sharp as the dolls took the eye away from them. It is painted into the pictures, so it costs nothing in the game. At night the toys are a little brighter instead.
- **The countryside is a calm place with farms:** 3 scenes with fields, a few small houses, sheep, cows and a mill, and a lot of free grass. Why: the empty hills looked unfinished next to the cities. Everything there has its reason: a path to each door, the tractor on the ploughed field, the scarecrow over the cabbages, the hens near their house. Only the sails of the mill and one sheep move, and only a little, so they never take the eye away from the dolls.
- **One sky behind every place, with a soft blue that comes out of the page.** By day it fades up into the white page, at night into the black one, so it has no edge. Not picked: only the sun and the clouds on the plain page. There the roofs and the hills looked cut out of paper, and white clouds got lost on the white page. The page itself stays without color: the blue is part of the scene.
- **The sun and the moon are those of the theme switch,** from the same painting, and stand in the same place. A flip of the switch changes the sky with it in 1.2 seconds. With less motion it changes at once.
- **The sun is on the left,** because the light on the dolls, the houses and the plants comes from the upper left, and their shadows fall to the right. It stands over the roofs on every screen, never behind a tower, and beside the text. The far towers of Melbourne and Istanbul are lower for it. Accepted: the dolls are painted with light on their front, though the sun hangs behind them, and the waves of sun and shade on the grass do not follow it.
- **The clouds are painted wood, not felt.** Why: they hang next to a wooden sun. Felt ones looked like another toy box.
- **The windows of the houses are dark by day** and lit at night.
- **After a vote, the player shows whole or not at all.** On a narrow window the camera stops past the player. Why: showing everything on a phone makes the faces too small.

## The dolls

- **Everyone on a track is tied up.** Why: with free legs, each of them could walk away. The rope goes around the body and the ankles, not around the rail, so the trolley can throw them off the track. 3 pairs of coils: on the upper chest with a small knot in front, at the elbows over both arms, and at the ankles. The arms hang straight down at the sides, and the hands show below the elbow pair. Why: more rope looked like too much, and coils pulled into the body looked like broken bones.
- **The dead keep their rope.** A dead doll lies just like the tied doll, with the same coils and the same arms, but with X eyes, still, and in its blood. Why: torn rope looked wrong in two tests, and 2 or 3 small rope bits on a body looked like bones, as if the rope had vanished. With the hands at the sides, a tied dead doll no longer looks like a barrel without hands. No chains and no locks: nothing that does not fly off with the doll makes sense. The player at the lever and the passengers are free, because nobody tied them.
- **On the track, the arms are pinned under the rope, and nobody holds a thing, also not when dead.** Why: a free hand could untie the rope. What a doll wears says who it is, such as a hat, headphones or a chain.
- **They lie on their back across the rails,** the head at the far one and the soles over the near one, seen from the feet. Why: so the camera sees every face, and five of them fit next to each other.
- **One standard for every doll on a track:** real clothes and shoes, the same rope, and all 6 pictures. A change to one doll goes to all.
- **They look at the player, because the player decides:** calm, in fear while the player points at the answer that hits them, and with a “phew” when the player points away. Only after the vote they look at the trolley that comes.
- **The picture shows what the text says.** The one who “looks right at you and begs” cries from the start, and the mom who shouts “Pull it!” has an open mouth and a speech bubble. Until the vote they never look calmer than that, and there is no “phew” from them: pointing away does not end their fear. Why tears for the one who begs: the scared face with a wide mouth looks like a scream, and tears read as begging, also on a phone.
- **The key of the question says who begs or shouts** (`acts.js`), not the label or a new field in the database. Why: “Your mom” is also the label of the question before it, where she is silent, and a question from the admin page has no key, so nobody acts there by accident.
- **The speech bubble is the round bubble of a comic with a gray rim,** because it is there to read, not to press. It lies on the right of the head and not above it, where five people lie. A phone has no room on the right, so there it lies on the left.
- **They wriggle all the time:** a try to get loose and a rest while they are calm, much more while they are scared, and harder and harder after the vote. Why: a doll is small on a phone, and a move shows fear better than a face. A phone has no pointing, so there the calm wriggle is what people see. The rests keep the question easy to read. Each one has a rhythm of its own, and with reduced motion they lie still.
- **Every doll dies as itself.** The others cry, and nobody is ever happy. Children and animals get no blood. A crash without a death only shocks them.
- **The player is one person** in a light gray hoodie, at the lever and on the track. A dark one fades into the track at night, and a red one looks like blood. The player takes the lever only for a pull: to leave it is to do nothing, and the picture shows that.

## The end screen

- **Everyone you hit stands for a class photo, dead, with X eyes.** Why: it shows what the player did at one look, it is funny and not gross, and it is a picture that people want to share. Up to 61 bodies in blood would be gross, and living faces would look as if they were saved.
- **The board counts, and says who was spared only when no thing was hit:** “You hit 52 people. The money is fine.” One dry line is enough.
- **You on the track is the last question,** after the first one came back. Why: it is the strongest one, and a player who dies in it would else stand at the lever again in the next.
- **Yourself counts apart, and so does the dog,** because they are not “people” like the others: “39 people, a dog and yourself”.
- **It is always in the hills, with the countryside trolley,** also after a game in a city. Why: the end of the line lies out of town, and behind up to 61 dolls a city looks crowded.
- **The strangers are the same few dolls many times,** as on the tracks. They stand apart, so it does not look like a mistake.
- **The shared picture is drawn in the browser and always by day.** Why: the server needs no image tools, and a day picture shows well in a light and a dark chat.

## The sound

- **All of it is soft,** and the top of the slider is the normal level, so the game never gets louder. No limiter, because it makes soft sounds louder.
- **Music only on the Play page and its end screen.** The other pages are for reading and writing. It is sneaky and dark, because people are about to die, and almost 3 minutes long, so it does not get old in one game. It stays low, and it is away from the answer until after the hit: the hit is heard alone, and the breaks keep the tune fresh.
- **The bell rings after a vote, and when the player calls the trolley for a ride.** Not when the trolley arrives at the next question: twice for each dilemma gets annoying.
- **Each doll has a voice of its own,** and people together are single voices at once, not a recording of a crowd. They start almost together, because steps of 35 ms sound like a stutter. In a row, only the first hit is loud. Every grown woman speaks higher than every man.
- **One touch is one fright, and one release is one “phew”:** each starts with its face and speaks to its end, and the mouth of the “phew” is open for exactly that long.
- **No “phew” while the mouse sweeps, and one soon after it stops:** the “phew” comes when the mouse is away from both answers for 300 ms, and at least half a second after the fright, so the fright is over. Why: a fast mouse over both answers gave a fright and a “phew” in pairs, and together they sounded like a rude word. A count of the frights (3 in 3 seconds) kept the “phew” quiet until the mouse rested for a second, so after a sweep it came late or not at all. 300 ms: a mouse that sweeps from side to side is away for at most about 250 ms at a turn past the cards (measured in Chrome), and a longer wait feels slow. The frights go on in a sweep, one for each new answer, at most one every 200 ms, so the scene still reacts to the mouse without a stutter. Until the “phew” the faces stay in fear, and they breathe out with the sound: an earlier calm face made the hands of the passengers go down and up again.

## The code

- **The build draws only the front page.** Why: it is the first thing a visitor sees, and its texts are the same for everybody. The server allows its one inner script by a hash, so the security rule against other scripts stays.
- **Prettier `endOfLine: "auto"`, not a `.gitattributes` file,** so the check passes on Windows and Linux with no new checkout.
- **The font comes from the app itself,** so no address of a visitor goes to Google.
- **The npm overrides:** `tar` and `node-gyp` for sqlite3, `uuid` for Sequelize 6, which loads it with `require`. A build of sqlite3 from source is untested: it runs only when the ready-made file does not download.
- **No license, on purpose.** People can read the code and learn from it, but not copy it into a product of their own.

# Decisions

Back to the [README](../README.md). What was decided, and why. What comes next is in the [plan](../PLAN.md).

## A question, from the press to the next one

- **An answer changes only when the player opens its question again:** with “Rewind”, with the arrow to the question before, or with “Play it again” on the end screen. The new vote takes the place of the old one, so a player still counts once. Why: a wrong press happens, people change their mind, and before, only a new game could undo it. All three ways look the same: “Last pick” on the old answer, and that vote stays until there is a new one. Without such a way the first vote counts, also when a second one comes from another tab. A vote that failed on the page is no first vote: the page asks again, so the next pick counts, also when the server did save the lost one.
- **The rewind plays the drive itself backwards,** a bit faster and at most 2.6 seconds, with one soft sound. Why: every kind of question then goes back the way it came, with no second set of motions. With less motion it cuts back.
- **The arrows go one question at a time, and only over answered ones.** Why: a list of all questions to jump to would show the ones that still come. “Play it again” is that list, at the end. Such a jump has no drive: the scene opens at the lever. The arrows wait while the trolley moves.
- **After a new pick on an old question, “Next dilemma” goes to the first open one.** Why: nobody has to walk through the answered ones again.
- **An answer counts at once,** also while the trolley still drives to the question: the card shows it, and the trolley arrives first. Why: a quick tap got lost with no sign.
- **A slow or failed vote:** the results come at the hit. With no answer by then, the game says “Saving your vote…”, and after 15 seconds the player can pick again.
- **The end of a question on a computer:** the camera follows the trolley. The lever then shows whole or not at all. Why: showing everything on a narrow window makes the faces too small.
- **The end of a question on a phone:** the picture stands still from the question to the result, with the lever, the trolley and everyone it hit in it. Why: a camera that moves over a small screen makes some people feel sick. After “Leave it” the trolley drives on out of sight with him, or it would hide the dead behind it.
- **The player gets on the trolley after the vote, before it leaves.** Why: he is the one who chooses each time, and he sees from the front window what he did. Before, he ran after a trolley that had left, got in and got out again at once, and that looked wrong. The hit comes 0.6 seconds later for it: he takes four long steps, and the trolley rolls as soon as he has landed in it.
- **“Next dilemma” drives on with him inside,** and he hops out at the next lever when the wheels stand. The question can be read from the start, and any press makes the rest go at double speed.
- **He stays at the lever, and the trolley drives alone:** when “You” are on a track in this question or in the next one, when the trolley derails (whoever is in it dies), and with less motion. He stands at the first lever from the start, and after the last question the group photo comes at once.
- **Buttons decide, the picture only reacts.** Nothing in the scene takes a press. Why: when one thing in it can be pressed, people press the tracks, the people and the sun too. And on a phone, a stray tap would be a real vote.

## The questions

- **The answers are “Leave it” and “Pull it”.** The question tells the rest, so the labels of the tracks are short and fit a card at 320 px.
- **At most 5 people on a track,** also in the text, and no chance: the player knows who dies. Why: more looks crowded, and “100 people” over 5 dolls does not match the picture.
- **What stands on a track comes from its label** (`cast.js`): “Your boss” gets the boss. So a question from the admin page needs no extra field.
- **Who begs, cries or shouts comes from the key of the question** (`acts.js`), not from the label. Why: “Your mom” is also in the question before it, where she is silent.
- **A question with a new label or number is another question:** it loses its credit, the lines about its answers and its line in the verdict. So a key always means the same question, and a new question gets a new key.
- **The result starts with what the answer did,** and how many would do the same is small below it. Why: the big percent is on the card already, and the line is the joke. Not picked: both in one big sentence, which takes 3 rows on a phone. A question from the admin page has no such line, so it says how many agree.
- **The lines about the answers come from `dilemmas.json` and not from the database.** Why: a better line then needs no new database.
- **You on the track is the last question,** after the first one came back. Why: it is the strongest one, and a player who dies in it would else stand at the lever again in the next.
- **Two questions with one plain stranger never follow each other.** Why: the same doll on the same spot looks like the same question. The ex comes right after the car of the ex, with another face than the stranger before.
- **Nobody has the doll of somebody else** in the starter questions. Why: when your ex is also one of five strangers, or your mom the mom of a family, the picture says something wrong. So the ex, the brother, his husband, the dog hater and the mom of the family borrow the doll of a selfie taker, a teacher or an influencer. The old lady is your grandma, because the question after hers says so. Two dolls still have two parts, because there is no other one: the kid the firefighter saved is also the kid of the family, and your dog is also one of the five dogs.
- **The Moral Machine** (MIT, Nature, 2018) has pairs that fit the game, here in our own words. No text is close to Absurd Trolley Problems. Not used: men or women, and body weight.

## Votes and players

- **A vote is a plain `create`, not `findOrCreate`,** and a unique key on player and dilemma blocks the second one. Why: on SQLite, `findOrCreate` opens a transaction on a connection of its own, so votes at the same moment locked each other and froze the server. If a transaction comes back, run `server/test/parallel-votes.test.js`. A changed vote is one statement too, an `upsert`.
- **A new dilemma is saved without a transaction too.** When its options fail, it goes again. Only the seed uses a transaction, because nobody votes then.
- **SQLite, not MySQL.** Why: one small app on one server. It saves over 1,000 votes a second, and there is no second server to run and pay for. MySQL only if more than one server must share the votes.
- **No account.** A random ID in a cookie keeps the answers, and it comes with the first vote. Accepted: when the answer to the very first vote gets lost, that vote stays, and the next try counts as a new player. A browser that blocks cookies is a new player at each vote, so there a rewind adds a vote.
- **“Play again” deletes the answers and the cookie.** A player who stops halfway does it with the button on “What the game saves”. The delete waits for a vote that is still on its way, and a new vote waits for the delete (`client/src/api.js`). Why: the server saved the old vote after the delete, or deleted the new one with the others. Accepted: with two tabs, one can delete while the vote of the other one is on its way. That vote then stays in the counts under an ID that no browser has any more. Why: it takes two tabs and a slow line in the same second, and the vote says nothing about anyone.
- **60 votes a minute and 300 an hour for each IP address.** Why: a script without a cookie is a new player on each request. A school class behind one address shares the limit: raise it if one ever hits it.
- **20 wrong admin passwords in 15 minutes,** for each address, or for each browser that logged in before. Why: without the second part, others could lock the admin out.
- **A logout ends the admin session on every device.** The logout time is only in memory, so after a restart an old token works until it expires. Accepted.
- **The admin link shows only to the admin,** so the page does not invite password guesses.

## The look

- **A realistic miniature of painted wood:** a toy with real weight, and everything touches the ground. A flat drawing and a 3D scene were tried, and painted pictures feel better.
- **The page is white and black,** real white and not cream. The colors of the scene are the only ones on it. Red only means danger, but toys may be red. The car is purple, because no trolley has that color.
- **After a flip of the theme switch the page changes at once, and the scene when its pictures are there.** Until then it keeps the old light. Why: on a weak line the land was a white field, and a day in a dark page looks better than that. Not picked: load both modes from the start, because it doubles the pictures of a visit.
- **The front page shows its scene all at once.** Until its pictures are there, it shows the colors of the sky and the grass, with “Loading the pictures…” after 2 seconds. Why: on a slow line loose pieces came for 10 seconds, and that looked broken.
- **Day and night are one design:** what is black by day is white at night. The night pictures come from the day ones, so no hue can drift.
- **The rim of a part says what it is.** Black: press it. Gray: read it. Wide and black: your pick. Why: every part has the same shape, so a sign would look like a button.
- **A form says everything in one line, with its room there from the start.** Why: a sign pushes the button down, or leaves a hole while there is no message.
- **The Play page has a fixed layout,** so the scene keeps its size at a vote. A long question gets a smaller font.
- **On an upright phone the question is on the sky, and the result takes its place.** Why: with both under the scene, the scene was a low strip with an empty page around it. Not picked: more sky and grass, which made nobody bigger.
- **On a phone the player is bigger than the people on the tracks:** he stands nearer to us, and he is the one who decides.

## The trolley

- **The colors of 4 cities and the countryside on one shape,** inspired by the SL79 of Oslo. Why one shape: the hit, the windows and the wreck have one set of numbers. A new shape changes `TRAM_VIEWS_JOB` and `WRECK_JOB` in `sheet-map/sprites.js`, `TRAM_VIEWS` in `tramViews.js`, `WHEEL_BASE` and `NEAR_RAIL` in `tramPose.js`, the shadows in `Tram.jsx` and `Wreck.jsx`, and the places in `geometry.js`.
- **It is about 1.2 times as high as a doll.** Smaller looks wrong, and bigger covers the people on the upper track.
- **Each new game gets another city, and so does the trolley after a derail.** No row of colors to pick from, because the trolley is a surprise.
- **It hits where a person sees it:** the painted outlines touch.
- **A derailed trolley lands on the grass,** so the lower track stays free for the next one.

## The ride to the next city

- **The player rides along.** Why: a change of the trolley that the player fetches is a joke and not a setting, and it says who the doll at the lever is. It takes 3.2 seconds, just long enough to read each beat.
- **The trolley backs out the way it came.** Why: nobody picked a track, so it must never drive at the people. The old and the new one are never in sight together.
- **The button is in the header, next to the sound and the light.** Why: it belongs to no question, and there it takes no room from the scene. When it is off it keeps its place, so nothing jumps. On a phone narrower than 344 px the name of the game gives way to it.
- **No answer counts during the ride,** because nobody stands at the lever. The cards say so. While the next trolley still loads, an answer wins, and nothing changes.
- **A second press goes at double speed, and does not skip.** Why: a cut would lose the player in the middle of the grass. A press in the first 0.4 seconds is a double click, and changes nothing.
- **He sprints with far too much power for a small round toy,** focused and a little worried, never angry. Why: all that effort for a few meters is the joke. A shoe that stands never moves, so the steps look heavy and do not slide. He gets smaller on the way, and thin for the hop through the door. Why: a door as big as the doll would need another trolley.
- **The player on the track stays there.** Why: a “You” who can walk away and comes back to stand in front of the trolley makes the question a joke.
- **The passengers look out until their trolley leaves, and then sit down.** Why: people who vanish from the windows of a trolley that stands look like a fault.
- **The front window is the one of the player,** and passengers sit behind him. Why: he gets in at the front door, and nobody has to move for him.
- **The two passengers sit in the new trolley too,** because the text of the question must stay true.

## The tracks and the lever

- **The tracks are a staircase,** and the trolley never backs up at a vote. After a pull, the lower track is the main track of the next question, one step lower. Why: a side track that joins again reads as one track.
- **A real turnout,** cut from its painting, with two switch blades that turn with the lever. They move much farther than real ones, because a real blade would move 2 px on a screen. No overhead wire: it would have to follow both tracks.
- **You stand on the track with your lever, so the trolley throws the lever too.** Why: nothing may stand whole on the rails while the trolley drives through it.
- **A lever like a real one:** a black arm with white stripes, a steel grip, a lamp that turns from red to green.
- **While the player points at “Pull it”, the doll lays his hand on the grip, and he never pulls before the click.** Why: the doll is the player, so he does what the player thinks about. He waits a tenth of a second, so a mouse that passes moves nothing. To leave it is to do nothing, and the picture shows that.

## The land

- **Each trolley drives through its own city,** and the one of the countryside through green hills. Each place has 3 tiles with the same outer edges, so any two join.
- **A band of grass behind the main track, about as high as a dead doll,** for what the trolley throws there. Why: a doll that lay on the city looked as big as its houses.
- **A border of its own for each place:** a quay along water, a wall on land. Why: without it the water faded into the grass. Not picked: tulip boxes, a boardwalk, fences, a rock shore, tiles, a hedge.
- **What is behind the tracks is paler and softer,** as far things are. Why: a city as bright as the dolls took the eye away from them. The windows of the houses are dark by day and lit at night.
- **The countryside is a calm place with farms, and everything in it has its reason:** a path to each door, the tractor on the ploughed field. Only the sails of the mill and one sheep move.
- **One sky behind every place, with a soft blue that comes out of the page.** Not picked: only the sun and the clouds on the plain page, where the roofs looked cut out of paper.
- **The sun and the moon are those of the theme switch.** The sun is on the left, because the painted light comes from there, and it stands over the roofs on every screen. Accepted: the dolls have light on their front, though the sun hangs behind them. The clouds are painted wood: felt ones looked like another toy box.
- **The grass is small painted blades under broad, soft waves of sun and shade.** Why: an even grass looked like a carpet. At night the tips of the blades stay lighter, or the grass turns into a flat dark area.
- **Short blades hide the bottom of what stands in the grass,** because real grass hides feet. A dead doll gets none, so its blood shows, and a thing in the air never goes behind them.
- **The plants are single toy flowers, a few on each tile,** with now and then a stone, a toadstool or a dandelion. Each place has flowers of its own. Why: they come from the same toy box as the dolls. Not used any more: wild tufts, ferns, bushes, clover and reeds, which were too real next to a wooden boy. When in doubt, one plant less: the dolls come first.
- **A plant shows whole or not at all,** and what stands nearer to us is bigger. None is mirrored, because of the light.

## The dolls

- **Everyone on a track is tied up,** on the back across the rails, seen from the feet. Why: with free legs they could walk away, and this way the camera sees every face. The rope goes around the body and not around the rail, so the trolley can throw them. Nobody holds a thing: a free hand could untie the rope.
- **3 pairs of coils:** on the upper chest, at the elbows and at the ankles. Why: more rope looked like too much, and coils pulled into the body looked like broken bones.
- **The dead keep their rope,** with X eyes, in their blood. Why: torn rope looked like bones. Children and animals get no blood.
- **One standard for every doll:** real clothes and shoes, the same rope, the same set of pictures. A change to one doll goes to all.
- **They look at the player, because the player decides,** and only after the vote at the trolley.
- **The picture shows what the text says.** The one who begs cries from the start, and the mom who shouts has a speech bubble. They never look calmer than that until the vote. Tears read as begging, also on a phone: a wide mouth looks like a scream.
- **The speech bubble has a gray rim,** because it is there to read. It lies on the right of the head, and on a phone on the left, where there is room.
- **They wriggle all the time,** more in fear, and most after the vote. Why: a doll is small on a phone, and a move shows fear better than a face. The rests keep the question easy to read.
- **Every doll dies as itself.** The others cry, and nobody is ever happy. A crash without a death only shocks them.
- **The player is one person** in a light gray hoodie, at the lever and on the track. A dark one fades into the track at night, and a red one looks like blood.

## The end screen

- **The verdict comes from the player's own answers,** by rules in one file without React (`verdict.js`).
- **The first title that fits wins, so the order counts.** A rare title stands before a wide one, such as “Certified psycho” (kept the money and the car) before “Open to offers” (kept the money). “Just here for the crash” stands near the top, because few people pull at three strangers or three strangers. Why: a wide title at the top hides the ones behind it. After a change, count the titles over every mix of answers.
- **There is a title for every kind of player, kind or mean.** Why: a kind player gets a cool title too.
- **The line that explains the title always comes first.** Why: a title without its reason looks random, and the shared text takes only the first line.
- **Everyone you hit stands for a class photo, dead, with X eyes.** Why: it shows what the player did at one look, and it is funny and not gross. Up to 58 bodies in blood would be gross, and living faces would look saved.
- **Yourself and the dog count apart,** because they are not “people” like the others. The board says who was spared only when no thing was hit. The car of the ex is on two tracks but is one car: the photo shows one wreck, and the board says “twice”.
- **Everybody is as tall as on the track, and the small ones stand in front.** Why: a child in the second row is only hair. The whole trolley and the whole car show, so the group gets a little smaller next to them.
- **It is always in the hills, with the countryside trolley.** Why: the end of the line lies out of town, and a city behind up to 58 dolls looks crowded.
- **The shared picture is drawn in the browser, always by day.** Why: the server needs no image tools, and a day picture shows well in a light and a dark chat.

## Play against a friend

- **The answers are in the link itself,** as a few letters and digits after the `#`, the part that a browser never sends to a server. Why: no account, no name and no new table. Accepted: somebody who reads the code can read the answers before playing.
- **Each question has its own place in the link** (`linkKeys.js`), and the list only grows. Why: the order and the questions may change, and an old link must not say something wrong. Not picked: a version for the whole set, because one new question would end every link. A question from the admin page has no key, so it does not count.
- **The link says how many letters it has, and two more letters check the others,** so a link that a chat cut or changed is refused, and never shown as other answers. Why both: the check alone let 1 of 729 cut links through.
- **The biggest fights are about your own people first,** then where one of the two is the most alone. Why: your mom is a better fight than three strangers, and this needs no list of questions.
- **The texts come from the labels of the tracks:** “You hit the stranger to save your ex's car.” So a new question needs no text of its own.
- **The photo goes out with this link too,** and the text says so. Why: who laughs at the photo wants to play, and then there is somebody to play against. Without a starter question to compare, it is the front page.
- **The friend's link goes with the answers,** at “Play again” and at “Delete my answers”. Why: a second game is not blind.

## The sound

- **All of it is soft,** and the top of the slider is the normal level. No limiter, because it makes soft sounds louder.
- **A sneaky tune, not a calm waltz.** Why: people are about to die.
- **Music only on the Play page and its end screen.** The other pages are for reading and writing. It is away from the answer until after the hit, so the hit is heard alone.
- **The bell rings after a vote and for a ride,** not when the trolley arrives: twice for each question gets annoying.
- **Each doll has a voice of its own,** and people together are single voices at once, not a recording of a crowd. In a row, only the first hit is loud. Every grown woman speaks higher than every man.
- **One touch is one fright, and one release is one “phew”,** with the mouth open for exactly that long.
- **The “phew” waits until the mouse is away from both answers for 300 ms.** Why: a fast mouse made a fright and a “phew” in pairs, and together they sounded like a rude word. A mouse that sweeps turns back within about 250 ms, and a longer wait feels slow.

## The code

- **The build draws only the front page.** Why: it is the first thing a visitor sees, and its texts are the same for everybody. The server allows its one inner script by a hash, so the rule against other scripts stays.
- **Prettier `endOfLine: "auto"`, not a `.gitattributes` file,** so the check passes on Windows and Linux with no new checkout.
- **The packages are updated by hand,** and there is no `.github/dependabot.yml`. Why: its pull requests are more work than they save here. The security alerts of GitHub are off too: `npm audit` shows the same when the packages are updated.
- **The font comes from the app itself,** so no address of a visitor goes to Google.
- **The npm overrides:** `tar` and `node-gyp` for sqlite3, `uuid` for Sequelize 6, which loads it with `require`. A build of sqlite3 from source runs only when the ready-made file does not download: it worked on Linux, and is untested on Windows.
- **No license, on purpose.** People can read the code and learn from it, but not copy it into a product of their own.

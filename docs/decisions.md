# Decisions

Back to the [README](../README.md). What was decided, and why. What comes next is in the [plan](../PLAN.md).

## A question, from the press to the next one

- **The newest pick counts, always.** It takes the place of the old one, so a player still counts once. Why: what you pressed last is what you meant, and one rule fits every case: a rewind, a second tab, and a vote whose answer got lost. Not kept: the first vote counts unless the player opened the question again. Why: it took a second way to save a vote, and told a player in a second tab that the press did not count.
- **The player opens a question again with “Rewind”, or with “Play it again” on the end screen.** Why: a wrong press happens, people change their mind, and before, only a new game could undo it. Both ways look the same: “Last pick” on the old answer, and that vote stays until there is a new one.
- **The rewind plays the drive itself backwards,** a bit faster and at most 2.6 seconds. Why: every kind of question then goes back the way it came, with no second set of motions. With less motion it cuts back.
- **During the game, “Rewind” is the only way back: one question, the one just answered.** Why: small arrows next to “Dilemma 3 of 20” opened the question before with no film, so it looked as if nothing happened. A list of all questions to jump to would show the ones that still come. “Play it again” is that list, at the end.
- **“Play it again” has no drive:** the scene opens at the lever. A new pick leads back to the verdict, and so does “Back to your verdict” without one. Why: nobody has to answer again, or walk through the other questions.
- **An answer counts at once,** also while the trolley still drives to the question: the card shows it, and the trolley arrives first. Why: a quick tap got lost with no sign.
- **A slow or failed vote:** the results come at the hit. With no answer by then, the game says “Saving your vote…”, and after 15 seconds the player can pick again.
- **The end of a question on a computer:** the camera follows the trolley. The lever then shows whole or not at all. Why: showing everything on a narrow window makes the faces too small.
- **The end of a question on a phone:** the picture stands still from the question to the result, with the lever, the trolley and everyone it hit in it. Why: a camera that moves over a small screen makes some people feel sick. After “Leave it” the trolley drives on out of sight, or it would hide the dead behind it.
- **Only the lever stands at the turnout.** Why: the hand on it is the one of the person who plays. The same doll at every new lever makes no sense, and one that runs after the trolley or rides along makes every question wait for him.
- **The trolley drives at once after a vote,** after a pull when the lever is over. “Next dilemma” drives it on to the next lever, and the question can be read from the start.
- **Buttons decide, the picture only reacts.** Nothing in the scene takes a press. Why: when one thing in it can be pressed, people press the tracks, the people and the sun too. And on a phone, a stray tap would be a real vote.
- **The second tap of a double tap presses nothing new** (`client/src/browser/secondTap.js`). Why: the second tap on “Play” voted. No button has a pause for it: only a button or a link that was not under the finger at the first tap waits, for half a second after the newest tap, so three or more quick taps press nothing new either. After two seconds of tapping a tap counts again: who still taps wants what is there. An empty press on “Send it” in the two seconds after a text was sent keeps the thanks, for the same reason.

## The questions

- **The answers are “Leave it” and “Pull it”.** The question tells the rest, so the labels of the tracks are short and fit a card at 320 px.
- **A card says what the answer does:** “Kills 5 people”, and “Wrecks” for a car or a bag of money (`trackWords.js`). A robot is killed too: if that is the right word is what its questions ask. On a phone the verb has a small row of its own, in the place of “Main” and “Side”. Why: with only “the bag of money” under “Pull it”, a player thought of getting it.
- **At most 5 people on a track,** also in the text, and no chance: the player knows who dies. Why: more looks crowded, and “100 people” over 5 dolls does not match the picture.
- **What stands on a track comes from its label** (`cast.js`): “Your boss” gets the boss. So a question from the admin page needs no extra field.
- **Who begs, cries or shouts comes from the key of the question** (`acts.js`), not from the label. Why: “Your mom” is also in the question before it, where she is silent.
- **A question with a new label or number is another question:** it loses its credit, the lines about its answers and its line in the verdict. So a key always means the same question, and a new question gets a new key.
- **The result starts with what the answer did,** and how many would do the same is small below it. Why: the big percent is on the card already, and the line is the joke. Not picked: both in one big sentence, which takes 3 rows on a phone. A question from the admin page has no such line, so it says how many agree.
- **The lines about the answers come from `dilemmas.json` and not from the database.** Why: a better line then needs no new database.
- **You on the track is the last question,** after the first one came back. Why: it is the strongest one, and the first time that the player is seen.
- **Two questions with only one or two plain strangers never follow each other.** Why: the same doll on the same spot looks like the same question. So the five dogs come between the stranger with the robot and the two strangers with your dog. The ex comes right after the car of the ex, with another face than the stranger before.
- **Nobody has the doll of somebody else** in the starter questions. Why: when your ex is also one of five strangers, or your mom the mom of a family, the picture says something wrong. So the ex, the brother, his husband, the dog hater and the robot hunters borrow the doll of a teacher, an influencer, a villain or a worker. The old lady is your grandma, because the question after hers says so. One doll still has two parts, because there is no other one: your dog is also one of the five dogs.
- **Three questions are about a robot that gets more human:** a girl calls it “Mom”, another one ran away to be free, and the last one says that it is the human. Why: each one asks a bit more if a robot is somebody. The game has 20, so the best question at the end stays in reach. Not used any more: the same robot against the girl's real mom, because three questions about robots are enough, and four older ones: three strangers or three strangers, the family or five strangers, the one who begs, and the workers and the teenager, which needed a story first.
- **The robot mom comes before the dogs, and the other two robots after them,** and no two questions with tears follow each other. Why: the second half then changes its mood all the time.
- **A robot never has tears.** It begs with its face and its words, also when the others cry after a hit. Why: it is the clue of “Who is the human?”. There both look like people and say the same, and only the human cries. So that question keeps the rule “no chance”: who looks closely knows who dies, and the line of the result tells it to the others. The human is on the main track, so who does not look and does nothing loses the human.
- **The Moral Machine** (MIT, Nature, 2018) has pairs that fit the game, here in our own words. No text is close to Absurd Trolley Problems. Not used: men or women, and body weight.

- **A new starter question does not cost the votes:** the server adds it at its next start, and `dilemmas.json` gives the order. The questions of the admin come after the starter ones. Why: a new question in the middle of the file must not end up after “You on the track”.
- **A starter question that the admin deleted leaves its key in the database,** without its answers and votes, and so does one that became another question. Why: else the next start adds it again. Not picked: a new table or column for it, because a question without answers was not in the game before either.

## Votes and players

- **A vote is one statement, an `upsert`** on the unique key of player and dilemma, not `findOrCreate` or a delete and a `create`. Why: on SQLite, `findOrCreate` opens a transaction on a connection of its own, so votes at the same moment locked each other and froze the server. If a transaction comes back, run `server/test/parallel-votes.test.js`.
- **A new dilemma is saved without a transaction too.** When its options fail, it goes again. Only the starter questions use a transaction: the server adds them before it takes requests, so nobody votes then.
- **SQLite, not MySQL.** Why: one small app on one server. It saves over 1,000 votes a second, and there is no second server to run and pay for. MySQL only if more than one server must share the votes.
- **No account.** A random ID in a cookie keeps the answers, and it comes with the first vote. Accepted: when the answer to the very first vote gets lost, that vote stays, and the next try counts as a new player. A browser that blocks cookies is a new player at each vote, so there a rewind adds a vote.
- **“Play again” deletes the answers and the cookie.** A player who stops halfway does it with “Start over” on the front page. The delete waits for a vote that is still on its way, and a new vote waits for the delete (`client/src/api.js`). The list of dilemmas and the verdict wait for both. Why: the server saved the old vote after the delete, or deleted the new one with the others. Accepted: with two tabs, one can delete while the vote of the other one is on its way. That vote then stays in the counts under an ID that no browser has any more. Why: it takes two tabs and a slow line in the same second, and the vote says nothing about anyone.
- **60 votes a minute and 300 an hour for each IP address.** Why: a script without a cookie is a new player on each request. A school class behind one address shares the limit: raise it if one ever hits it.
- **20 wrong admin passwords in 15 minutes,** for each address, or for each browser that logged in before. Why: without the second part, somebody on the same address could lock the admin out.
- **A logout ends the admin session on every device.** The logout time is only in memory, so after a restart an old token works until it expires. Accepted.
- **The admin link shows only to the admin,** so the page does not invite password guesses.

## The look

- **A realistic miniature of painted wood:** a toy with real weight, and everything touches the ground. A flat drawing and a 3D scene were tried, and painted pictures feel better.
- **The page is white and black,** real white and not cream. The colors of the scene are the only ones on it. Red only means danger, but toys may be red. The car is purple, because no trolley has that color.
- **After a flip of the theme switch the page changes at once, and the scene when its pictures are there.** Until then it keeps the old light. Why: on a weak line the land was a white field, and a day in a dark page looks better than that. Not picked: load both modes from the start, because it doubles the pictures of a visit.
- **The front page and the Play page show their first scene all at once.** Until its pictures are there, for 10 seconds at most, they show the colors of the sky and the grass, with “Loading the pictures…” after 2 seconds. Why: on a slow line loose pieces came for 10 seconds, and that looked broken. Not kept: a script that asked for the dilemmas and the backdrop while the app still loads. Why: the whole scene came no sooner, and it was a second way to load the same things.
- **Day and night are one design:** what is black by day is white at night. The night pictures come from the day ones, so no hue can drift. The land gets the cool light of the moon, clear enough to see the city and its bridges. Why: a night that is only darker hid the city, and its grass looked warm next to it.
- **The rim of a part says what it is.** Black: press it. Gray: read it. Wide and black: your pick. Why: every part has the same shape, so a sign would look like a button.
- **A form says everything in one line, with its room there from the start.** Why: a sign pushes the button down, or leaves a hole while there is no message.
- **The Play page has a fixed layout,** so the scene keeps its size at a vote. A long question gets a smaller font, and so does every question in a low window. Why: on a small laptop the scene was a low strip under big letters.
- **On an upright phone the question is on the sky, and the result takes its place.** Why: with both under the scene, the scene was a low strip with an empty page around it. Not picked: more sky and grass, which made nobody bigger.
- **On a phone on its side the result takes the place of the question too,** over the answers. Why: with its own room under them, the page was higher than the screen and jumped up at the hit.
- **On a phone the lever is bigger than on a computer:** it stands nearer to us, and it is what the player moves.

## The trolley

- **The colors of 4 cities and the countryside on one shape,** inspired by the SL79 of Oslo. Why one shape: the hit, the windows and the wreck have one set of numbers. A new shape changes the pictures in `assets/scene/tram/`, `TRAM_VIEWS` in `tramViews.js`, `WHEEL_BASE` and `NEAR_RAIL` in `tramPose.js`, the shadows in `Tram.jsx` and `Wreck.jsx`, and the places in `geometry.js`.
- **Small steel wheels, half behind the skirt.** Why: a tram runs on rails, and wide brown wheels outside the body looked like the tires of a car.
- **It is about 1.2 times as high as a doll.** Smaller looks wrong, and bigger covers the people on the upper track.
- **Each new game gets another city, and so does the trolley after a derail.** A new game from the front page starts in the city that stands there, because the player can pick it there. No row of colors to pick from, because the trolley is a surprise.
- **It hits where a person sees it:** the painted outlines touch.
- **A derailed trolley lands on the grass,** so the lower track stays free for the next one.

## The change to the next city

- **The next city and its trolley fade in together,** in half a second. Why: it is a change of the scenery, and the question should not wait for it. Not picked: the old trolley backs out of sight and the next one rolls in, because that was a lot of code for a small moment.
- **The button is in the header, next to the sound and the light.** Why: it belongs to no question, and there it takes no room from the scene. When it is off it keeps its place, so nothing jumps. On a phone narrower than 344 px the name of the game gives way to it.
- **An answer counts at once during the change too,** and the trolley that is there takes it. While the next city still loads, an answer wins, and nothing changes.
- **Of quick presses the last one wins.** Why: who looks for a city does not wait for those before it.
- **When its pictures do not come, the old city stays,** and one short line says so until the next press or answer. Why: without it the button looks broken. A new press tries again.
- **The player on the track stays there** when the trolley changes. Why: a “You” who can walk away makes the question a joke.
- **The passengers look out until their trolley leaves, and then sit down.** Why: people who vanish from the windows of a trolley that stands look like a fault.
- **The two passengers sit in the new trolley too,** because the text of the question must stay true.

## The tracks and the lever

- **The tracks are a staircase,** and the trolley never backs up at a vote. After a pull, the lower track is the main track of the next question, one step lower. Why: a side track that joins again reads as one track.
- **A real turnout,** cut from its painting, with two switch blades that turn with the lever. They move much farther than real ones, because a real blade would move 2 px on a screen. No overhead wire: it would have to follow both tracks.
- **You stand on the track with your lever, so the trolley throws the lever too.** Why: nothing may stand whole on the rails while the trolley drives through it.
- **A lever like a real one:** a black arm with white stripes, a steel grip, a lamp that turns from red to green.
- **While the player points at “Pull it”, the lever leans a little, and it never goes over before the click.** Why: it answers the hand of the player. It waits a tenth of a second, so a mouse that passes moves nothing. To leave it is to do nothing, and the picture shows that.

## The land

- **Each trolley drives through its own city,** and the one of the countryside through an old town. On the way from one place into another the line over the scene has no name, because both are in sight.
- **One small line over the scene: “Istanbul, Turkey · Dilemma 1 of 20”.** Why one: with a big name over the number, the lower line nearly touched the minarets. Why the country: a child may not know the city, and it says whose flag that is. In a game against a friend on a phone the country goes, because the line has no room for it.
- **A small, pale flag of the country on a roof of the city.** It is in the painting itself. Why: a picture of its own came a moment after its city. Why so quiet: it only says where you are, and the dolls stay the first thing to see. In Istanbul it is on a house, never on or next to the mosque, and in Oslo between the towers of the City Hall, because on a tower it came too close to the line. In Lisbon it is on the wall of the castle, next to the left tower, because on the tower the front page cut it off. The old town is no real place, so it has no country and no flag.
- **Each place is one long painting that slides by.** Why: a place glued together from parts always had a part that was wrong, such as a join or a bridge.
- **No wall, fence or quay in front of it:** its pale meadow goes over into the front grass. Why: it is calmer, and reads as one meadow that goes on far away.
- **Two places side by side blend into each other.** Why: it is the simplest thing that fits any two pictures.
- **A band of grass behind the main track, about as high as a dead doll,** for what the trolley throws there. Why: a doll that lay on the city looked as big as its houses. To the town its blades get smaller, finer and paler. Why: with blades of one size it stood upright like a hedge, and a blade was as tall as a house door.
- **What is behind the tracks is paler and softer,** as far things are. Why: a city as bright as the dolls took the eye away from them. The windows of the houses are dark by day and lit at night.
- **One sky behind every place, with a soft blue that comes out of the page.** Not picked: only the sun and the clouds on the plain page, where the roofs looked cut out of paper.
- **The sun and the moon are those of the theme switch.** The sun is on the left, because the painted light comes from there, and it stands over the roofs on every screen. On a phone it is a little further left, or it was behind the towers of Oslo and the castle of Lisbon, and in the group photo it is between the two towers. Accepted: the dolls have light on their front, though the sun hangs behind them. The clouds are painted wood: felt ones looked like another toy box.
- **The grass is small painted blades under broad, soft waves of sun and shade.** Why: an even grass looked like a carpet. At night the tips of the blades stay lighter, or the grass turns into a flat dark area. Its green is calm and near that of the painted trees, so the land and the front are one picture. Not picked: a bright yellow-green, which made a hard line under each city.
- **Short blades hide the bottom of what stands in the grass,** because real grass hides feet. A dead doll gets none, so its blood shows, and a thing in the air never goes behind them.
- **No flowers in the grass for now.** Why: on each tile they were one more thing to look at, next to the dolls. The commit “Take the flowers out of the grass” has all of them: the pictures, their script and their tests. Not used before them: wild tufts, ferns, bushes, clover and reeds, which were too real next to a wooden boy.

## The dolls

- **Everyone on a track is tied up,** on the back across the rails, seen from the feet. Why: with free legs they could walk away, and this way the camera sees every face. The rope goes around the body and not around the rail, so the trolley can throw them. Nobody holds a thing: a free hand could untie the rope.
- **3 pairs of coils:** on the upper chest, at the elbows and at the ankles. Why: more rope looked like too much, and coils pulled into the body looked like broken bones.
- **The dead keep their rope,** with X eyes, in their blood. Why: torn rope looked like bones. Children and animals get no blood.
- **One standard for every doll:** real clothes and shoes, the same rope, the same set of pictures. A change to one doll goes to all.
- **They look at the player, because the player decides,** and only after the vote at the trolley.
- **The picture shows what the text says.** The brother and his husband cry from the start, the robot begs without tears, and the mom who shouts has a speech bubble. They never look calmer than that until the vote. Tears read as begging, also on a phone: a wide mouth looks like a scream.
- **The speech bubble has a gray rim,** because it is there to read. It lies on the right of the head, and on a phone on the left, where there is room.
- **They wriggle all the time,** more in fear, and most after the vote. Why: a doll is small on a phone, and a move shows fear better than a face. The rests keep the question easy to read.
- **Every doll dies as itself.** The others cry, and nobody is ever happy. A crash without a death only shocks them.
- **The player is one person** in a light gray hoodie, and only stands on the track, in the last question. A dark hoodie fades into the track at night, and a red one looks like blood.

## The end screen

- **The verdict comes from the player's own answers,** by rules without React (`verdict.js`).
- **The first title that fits wins, so the order counts.** A rare title stands before a wide one, such as “Certified psycho” (kept the money and the car) before “Open to offers” (kept the money). “Just here for the crash” stands near the top, because few people leave five people on the track and then derail a trolley for three. Why: a wide title at the top hides the ones behind it. After a change, count the titles over every mix of answers.
- **There is a title for every kind of player, kind or mean.** Why: a kind player gets a cool title too.
- **The line that explains the title always comes first.** Why: a title without its reason looks random, and the shared text takes only the first line.
- **Everyone you hit stands for a class photo, dead, with X eyes.** Why: it shows what the player did at one look, and it is funny and not gross. Up to 48 bodies in blood would be gross, and living faces would look saved.
- **Yourself, the dog and the robots count apart,** because they are not “people” like the others. The board says who was spared only when no thing was hit. The car of the ex is on two tracks but is one car: the photo shows one wreck, and the board says “twice”.
- **Everybody is as tall as on the track, and the small ones stand in front.** Why: a child in the second row is only hair. The whole trolley and the whole car show, so the group gets a little smaller next to them.
- **It is always in the old town, and on a computer with the dark blue trolley.** Why: a big city behind up to 48 dolls looks crowded.
- **The photo is one drawing on a canvas, for the page and for the picture to share.** Why: drawn twice, with CSS and on a canvas, each change of the look had to be made in two places. On the page the board and the name stay HTML, so they grow with the text size. The price: a slow phone needs about half a second to draw it.
- **The shared picture is drawn in the browser, always by day.** Why: the server needs no image tools, and a day picture shows well in a light and a dark chat.

## Play against a friend

- **The answers are in the link itself,** as a few letters and digits after the `#`, the part that a browser never sends to a server. Why: no account, no name and no new table. Accepted: somebody who reads the code can read the answers before playing.
- **Each question has its own place in the link** (`linkKeys.js`), and the list only grows. Why: the order and the questions may change, and an old link must not say something wrong. Not picked: a version for the whole set, because one new question would end every link. A question from the admin page has no key, so it does not count.
- **The link says how many letters it has, and two more letters check the others,** so a link that a chat cut or changed is refused, and never shown as other answers. Why both: the check alone let 1 of 729 cut links through.
- **Against a friend, a question with under 5 votes does not show its split.** Why: with two votes it tells what the friend picked, and the game promises to keep that for the end.
- **The biggest fights are about your own people first,** then where one of the two is the most alone. Why: your mom is a better fight than three strangers, and this needs no list of questions.
- **The texts come from the labels of the tracks:** “You hit the stranger to save your ex's car.” So a new question needs no text of its own.
- **The photo goes out with this link too,** and the text says so. Why: who laughs at the photo wants to play, and then there is somebody to play against. Without a starter question to compare, it is the front page.
- **The friend's link goes with the answers,** at “Play again” and at “Delete my answers”. Why: a second game is not blind.

## The sound

- **All of it is soft,** and the top of the slider is the normal level. No limiter, because it makes soft sounds louder.
- **A sneaky tune, not a calm waltz.** Why: people are about to die.
- **Music only on the Play page and its end screen.** The other pages are for reading and writing. It is away from the answer until after the hit, so the hit is heard alone.
- **The bell rings after a vote and when the trolley changes,** not when the trolley arrives: twice for each question gets annoying.
- **A rewind sounds like a tape:** a band on a tape that gets faster and faster, and drops to a dead stop when the trolley is back. The climb and the stop are two files. Why: a rewind can take less than a second or more than two, and each one ends with the stop. A player who leaves in the middle hears no stop.
- **Each doll has a voice of its own,** and people together are single voices at once, not a recording of a crowd. In a row, only the first hit is loud. Every grown woman speaks higher than every man.
- **One touch is one fright,** and a release makes no sound: the people are simply calm again. Why: they let out a “phew” with a relieved face before, and that was a lot of parts (files, pictures, a time to wait) for a moment that few notice.

## The code

- **The build draws only the front page.** Why: it is the first thing a visitor sees, and its texts are the same for everybody. The server allows its one inner script by a hash, so the rule against other scripts stays.
- **Prettier `endOfLine: "auto"`, not a `.gitattributes` file,** so the check passes on Windows and Linux with no new checkout.
- **The packages are updated by hand,** and there is no `.github/dependabot.yml`. Why: its pull requests are more work than they save here. The security alerts of GitHub are off too: `npm audit` shows the same when the packages are updated.
- **The font comes from the app itself,** so no address of a visitor goes to Google.
- **The npm overrides:** `tar` and `node-gyp` for sqlite3, `uuid` for Sequelize 6, which loads it with `require`. A build of sqlite3 from source runs only when the ready-made file does not download: it worked on Linux, and is untested on Windows.
- **No license, on purpose.** People can read the code and learn from it, but not copy it into a product of their own.

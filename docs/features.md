# How the game works

Back to the [README](../README.md).

![The front page by day](screenshots/home.webp)

## The dilemmas

The starter set has 21 dilemmas. It starts with the classic, five people or one person, and then makes it personal: your grandma, your dog, your boss, your mom, and you. The last one is the first one again, and the game tells you if you changed your mind. After the vote, some questions show who thought of them first.

Every dilemma has the same two answers: **Leave it** or **Pull it**. If you leave the lever, the trolley goes straight on. If you pull it, the trolley takes the bend onto the side track. Each track shows who is on it: 1 to 5 painted peg dolls and a short label, for example "5 strangers" or "Your child". A label with a known role gets its own doll, such as a surgeon, a robber or a child. A label can also be a thing: a car, or a bag of money. The people lie on their back across the rails, tied up with rope. They look at you and try again and again to get loose. Point at an answer (on a phone: put a finger on it), and the ones on its track look at you in fear and wriggle hard in their ropes, so you see who would die. Point away, and they breathe out. When the question says that somebody begs or shouts, the picture shows it from the start: she cries, or she shouts in a speech bubble until you vote.

You can stop at any time: the game goes on where you were. The main button of the front page says where that is: “Play”, then “Continue (12 of 21)”, and “See your verdict” when you answered them all.

The game is closed: only the admin adds dilemmas. Players can send ideas through a suggestion box, which says in short what makes a good question, and the admin reads them on the admin page. See [the admin page](setup.md#the-admin-page).

## The vote

The scene is a painted wooden toy world, with a day and a night version. The trolley has the colors of the trams of Istanbul, Oslo, Lisbon or Melbourne, or the dark blue of the countryside: each new game gets another one. A doll that stands for you waits next to a railway lever, with the arms down. Pick "Pull it", and it reaches out, takes the grip and pulls the lever over. The switch blades of the turnout turn with it to the lower track, and the trolley takes the bend. Pick "Leave it", and neither of them moves. The trolley drives off, the people on its track look at it and fight harder with the rope the closer it comes, and the camera follows it. The dolls it hits fly off and lie dead on the grass, still tied up, in painted blood, each one as itself: a robber stays a robber. Children and the dog get no blood. The dolls that are left stay tied up on the other track and start to cry, or get a shock when only a thing broke.

In one question you stand on the track yourself, the only one who is not tied up, and in another a pull derails the trolley with its passengers. After that, a trolley in the colors of another city takes over. After each vote you see what share of players chose the same. If the server is slow, the game says that it saves your vote, and after 15 seconds you can pick again.

"Next dilemma" drives the trolley on to the next scene, and it never backs up: the tracks are a staircase. After a pull, the lower track runs on as the next main track, one step lower, and the camera steps down with the trolley. The track it did not take ends at a buffer stop. You can answer at once: the trolley drives there first, and then takes your track.

The share counts your own vote too. At the end, everyone you hit stands in rows for a group photo, with X eyes, behind a board that counts them: “You hit 39 people, a dog and yourself.” What you broke lies next to them, and if you hit yourself, you stand in front. Under it is your verdict: a title and a few lines about your own answers, such as “Family first”, and how many of your picks were mainstream, close calls or hot takes. A button shares the photo as a picture, with the title, its first line and the address of the game. It opens the share menu of the device. Where that takes no pictures, such as in some browsers on a computer, it saves the picture and copies the text to paste in a chat.

“Play again” on the end screen starts a new game with another trolley. One person has one vote on each dilemma, so it first deletes your answers from the server, and it asks before it does.

## Results

Everyone on the group photo comes from the labels of the picked tracks, so a dilemma from the admin page counts too. How it works: [The group photo](code-notes.md#the-group-photo).

The verdict under it comes from the player's own answers (`client/src/components/play/verdict.js`). It finds them by the `key` and the `pickedPosition` (0 for “Leave it”, 1 for “Pull it”) of each summary pick. The first rule that fits gives the title, and at most 5 lines follow, the most telling first. A line without its answers is left out. A player who never pulled gets lines of their own, about doing nothing, because “You chose your dog” is not true for somebody who did not act. With no title, the screen says how many decisions the player made. Without any answer it says why: the browser blocks the cookie that the answers are saved under. “Play again” then starts at once, because there is nothing to delete.

The results include your own vote. The API rounds each share to a whole percent, and the two always add up to 100. If a share rounds to zero but has votes, the card shows “<1%” and the text says “less than 1%”. If a share rounds to 100 while another option has votes, the card shows “>99%” and the text says “more than 99%”.

A pick counts once its dilemma has at least 5 votes:

- **Mainstream:** 60% or more of players agreed.
- **Close call:** between 41% and 59% agreed.
- **Hot take:** 40% or fewer agreed.

While none of the player's dilemmas has 5 votes, the end screen leaves these three numbers out, and says that the player is one of the first.

The links at the bottom of the front page say who made the game, where its code is, and which game inspired it.

## What the game saves

A small “What we save” link on the front page and on the end screen opens a page (`client/src/pages/PrivacyPage.jsx`) that says it in plain words: the answers under a random ID in a cookie, what stays in the browser, what comes with an idea or a report, and what the server's log holds. Its button “Delete my answers” deletes the answers and the cookie at any moment, also in the middle of a game, and it asks first. Change its text when the code saves something else.

## Report a problem

A small "Something broken?" link on the home page and on the end screen opens a page with one text box. What the player writes there, or as an idea, stays in the browser until it is sent or the tab closes. With the text go the page the player came from, the last dilemma they saw, the size of the browser window, the name of the browser, and day or night mode. The page shows each of them before the player sends the report. It saves no name, no email and no IP address. The admin reads the reports on the admin page.

## The sound

Point at an answer, and the people on its track get a fright, together with their faces: one short "oh!". Point away, and they are relieved: one "phew", with the breath that goes out, and the mouth closes when it is over. A mouse that sweeps over both answers gets a fright on each answer, and one "phew" soon after it stops. Each person has a voice of their own: a deep one for the boss, an older one for a grandma, a young one for a teenager, and a baby cries. Five people are heard as five people at once. A car and a bag of money have no voice. A ride with the trolley has the bell, small steps on the grass, the folding door and the wheels on the rails. After an answer come the clank of the lever, the bell, the wheels on the rails, and the hit or the crash. On the Play page a sneaky tune on plucked strings and a marimba plays low under it. It fades away at the answer and comes back after the hit.

The speaker button in the header, next to the theme switch, turns all of it on or off. A volume slider comes out under it while the mouse or the keyboard focus is there, and Escape closes it. A phone has no slider, because it has its own volume keys. At 0 the sound is off. The first visit starts at the top of the slider, which is still soft, and the browser keeps the volume. Browsers let a page make sound only after the first click, tap or key, so the game is silent until then. A hidden tab is silent too.

## The look

The game has a light and a dark mode. It follows the device setting, also when that changes while the game is open, until you pick a mode: the wooden slide in the top corner switches it. The sun lies on the left by day, the moon on the right at night. The browser keeps the choice. The same sun and moon stand in the sky over the tracks: when you flip the slide, one goes down behind the land and the other one comes up.

The page around the scene is painted wood too, in black and white. The night is the mirror of the day: what is black by day is white at night, and the scene is the same world with the light off. The rim of a part says what it is: black (white at night) is a part you can press, gray is a sign to read, and a wide black one (white at night) is your pick. Red only means danger: a delete button or an error.

Press the button with the small trolley at the top, on the front page or on any question before you answer, and the doll that stands for you runs to the trolley, squeezes in through the front door, and waves from the window while it backs out to the left. The trolley of the next city rolls in from there with you at the window, and you hop out and run back to the lever. The people on the tracks look after you. What lies behind the tracks changes with it: each city behind its own trolley, and hills with farms, sheep and a mill behind the one of the countryside. The question, the answers and the people on the tracks stay as they are. It is the one of your game from then on, also of a game that goes on. You can answer when you are back: until then the cards are gray, and the line under them says why. Another press on the button, or on a card, makes the rest go at double speed. After an answer the button is off until the next question. The picture itself takes no press: only buttons do something. In the question with two passengers, they sit in the new trolley too, and you wave from the window behind them. In the question where you stand on the track, the trolley changes without you. With less motion set on your device, it changes at once.

How the pictures are made: [The art](art.md).

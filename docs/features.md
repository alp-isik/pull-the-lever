# How the game works

Back to the [README](../README.md). What a player sees and can do. Why it is so: [Decisions](decisions.md).

![The front page by day](screenshots/home.webp)

## The dilemmas

The starter set has 21 dilemmas. It starts with the classic, five people or one person, and then makes it personal: your grandma, your dog, your boss, your mom. Near the end the first one comes back, and the game tells you if you changed your mind. In the last one, you stand on the track yourself. After the vote, some show who thought of them first.

Every dilemma has the same two answers. **Leave it**, and the trolley goes straight on. **Pull it**, and it takes the bend onto the side track. Each track has 1 to 5 painted peg dolls and a short label, such as “5 strangers” or “Your child”. A label with a known role gets its own doll, and a label can also be a thing: a car, or a bag of money.

You can stop at any time. The main button of the front page says where you are: “Play”, then “Continue (12 of 21)”, and “See your verdict” at the end.

Only the admin adds dilemmas, on [the admin page](setup.md#the-admin-page). Players can send ideas through a suggestion box.

## The vote

The people lie tied up across the rails, look at you and try to get loose. Point at an answer (on a phone: put a finger on it), and the ones on its track look at you in fear. Point away, and they breathe out. The doll that stands for you waits at the lever, and lays its hand on it while you point at “Pull it”.

After the vote you pull the lever or leave it, run to the trolley that waits, and hop in. It drives over the picked track, with your face at the front window. The dolls it hits fly off and lie dead on the grass, each one as itself: a robber stays a robber. The others start to cry. In one dilemma a pull derails the trolley with its two passengers, and a trolley of another city takes over.

At the hit you see what share of players chose the same, and with “Next dilemma” the trolley takes you to the next one, where you hop out at the lever. You can answer at once, and any press makes you hurry. When you stand on a track yourself, or the trolley derails, it drives without you.

A wrong press? “Rewind” runs the scene backwards: the trolley goes back up the track, the dolls get up again, you get out backwards and the lever swings back. Then you pick again, and only the new vote counts.

Changed your mind about an earlier one? The small arrow next to “Dilemma 5 of 21” opens the question before, and the other arrow goes back towards the open one. Your last pick is marked, and it stays until you pick again.

## Results

The big line says what your answer did: “Your boss is gone. So is your wallet.” Below it: “Only 34% would do the same. 1262 votes.” A dilemma from the admin page has no line of its own, so there the big line says how many agree.

The results include your own vote. The API rounds each share to a whole percent, and the two always add up to 100. A share that rounds to 0 but has votes shows as “<1%”, and one that rounds to 100 while the other answer has votes as “>99%”.

A pick counts once its dilemma has at least 5 votes:

- **Mainstream:** 60% or more of players agreed.
- **Close call:** between 41% and 59% agreed.
- **Hot take:** 40% or fewer agreed.

## The end screen

Everyone you hit stands in rows for a group photo, with X eyes, behind a board that counts them: “You hit 32 people, a dog and yourself.” What you broke lies next to them.

Under it is your verdict: a title from your own answers, such as “Family first”, at most 5 lines, and how many of your picks were mainstream, close calls or hot takes. Without any answer it says why: the browser blocks the cookie that the answers are saved under.

- **Play it again,** next to each line of “All your answers”, opens that one question. After the new pick you are back at the end, with new numbers and a new photo.
- **Share the photo** opens the share menu of the device with a picture, the title and the link of “Play against a friend”, so who sees the photo can play too. A browser that can not share a picture saves it and copies the text.
- **Play against a friend** sends a link. Your friend plays blind, and then sees where you differ: see below.
- **Play again** asks first, and says when a comparison with a friend goes too. It deletes your answers from the server, and starts a new game with another trolley.

## Play against a friend

1. **You send a link** from the end screen. A phone opens its share menu, and a computer copies the link.
2. **Your friend opens it:** “A friend wants to know: would you do the same?” The friend plays blind. A small line on the Play page and the front page says that it is against a friend, and how many are left (“18 to go”), but until the last answer nothing tells what you picked.
3. **Both see the same page:** “You agree on 13 of 21”, and your 3 biggest fights, each with whom you hit, whom your friend hit, and who has the other players behind them. With more than 3, a closed list has every difference in one line. For the friend, the end screen leads to it. “Send your answers” sends a link back, and then you see it from your side.

A friend who played before sees the page at once. A link that lost a letter says so, and so does one from a game with only other dilemmas. When a few dilemmas changed, only the ones that you both answered count.

## The trolley

Each new game gets a trolley in the colors of the trams of Istanbul, Oslo, Lisbon or Melbourne, or the dark blue one of the countryside. It drives through its own place.

The small trolley in the header changes the trolley and the city. Press it on the front page or before you answer, and you ride to the next city: a line of text says which one. You run over, squeeze in through the front door and wave from the window while it backs out. The trolley of the next city rolls in with you, and you run back to the lever. Until then no answer counts. Another press makes the rest go at double speed. In the dilemma where you stand on the track, the trolley changes without you. With less motion set on your device, it changes at once.

On a slow line, the same line of text says what you wait for: “Loading the pictures…”, “The next trolley is late…”, or “No trolley now. Try again.” The front page shows its scene all at once, and only the colors of the sky and the grass until then. The Play button works all the time.

## The sound

People get a fright when you point at them and let out a “phew” when you point away, each in a voice of their own. An answer brings the clank of the lever, the bell, the wheels on the rails, and the hit or the crash. A sneaky tune plays low on the Play page, and is away from the answer until after the hit.

The speaker button in the header turns all of it on or off. On a computer a volume slider comes out under it, and Escape closes it. The browser keeps the volume. The game is silent until the first click, because browsers block sound before it, and in a hidden tab.

## Day and night

The game follows the setting of the device until you pick a mode with the wooden slide in the header. The browser keeps the choice. The same sun and moon stand in the sky over the tracks: flip the slide, and one goes down behind the land while the other one comes up.

## What the game saves

The page “What the game saves” says it in plain words: the answers under a random ID in a cookie, what stays in the browser, what is in a link to a friend, what comes with an idea or a report, and what the server's log holds. Its button deletes your answers and the cookie at any moment. Change its text (`client/src/pages/PrivacyPage.jsx`) when the code saves something else.

## Report a problem

“Report a problem” on the front page and on the end screen opens a page with one text box. With the text go the page before, the last dilemma, the size of the window, the browser, and day or night mode. The page shows each of them first. It saves no name, no email and no IP address. A text that is not sent yet stays in the browser until the tab closes.

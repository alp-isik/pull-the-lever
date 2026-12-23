# Devlog

How the game grew, newest first. Open work is in the [plan](../PLAN.md), and the choices with their reasons are in [Decisions](../docs/decisions.md).

## 2026-12-23, on board before it leaves

- The player gets on the trolley before it moves: he pulls the lever or leaves it, takes four long steps and hops in while it still stands. He sees the hit from the front window, and “Next dilemma” takes him along to the next lever.
- He no longer runs after a trolley that has left. A rewind lets him out backwards, and the passengers sit behind him.

![From the lever into the trolley that waits, and his face at the hit](images/2026-12-23-on-board.webp)

## 2026-12-23, a way back

- Small arrows next to the number of the dilemma open an earlier question, with your last pick marked. At the end, “Play it again” opens any of them, and the photo and the verdict follow the new pick.
- “Rewind” and “Next dilemma” stand in the middle as one pair, and lines part the credits on the front page.
- Every text got a second read: shorter, less stiff, and as one person says it.

![Back on an earlier question, and the two buttons in the middle](images/2026-12-23-way-back.webp)

## 2026-12-23, clearer words

- A game by the link of a friend says so, with how many are left, and at the end a closed list has every difference. “Play again” says when the comparison goes too.
- The trolley button and the ride say what they do, the photo says what goes out, and the friend link says that the friend plays blind. On a phone on its side the line about the friend keeps off the sun.
- The first question is 60 KB lighter. When the pictures or the next trolley still take long, a quiet line says so. The front page then shows its scene all at once, and no loose pieces. After an answer, a trolley that still loads never leaves by itself later.
- A rewind of the last question showed the player twice: at the lever, and dead on the grass. Now he lies there until the trolley has gone back over his place.

![Against your friend, and off to Oslo](images/2026-12-23-against-your-friend.webp)

## 2026-12-23, one look

- The far trees and houses of the cities stood on the sky, and half of the waves were cut off. Now they stand on grass, and every wave is whole.
- The end is called “your verdict” everywhere, and a broken link, a page that is not there and a game without a verdict look the same.

![Oslo from close by, before and after](images/2026-12-23-one-look.webp)

## 2026-12-23, every picture makes sense

- In the last question you stand on the track with your lever. The trolley drove straight through that lever, and now it throws it into the grass.
- In the group photo the whole trolley, the car and everybody show, also with 58 on it. The two passengers were giants, and are as tall as the rest now. Children and dogs stand in front.
- Your ex, your brother and his husband were also strangers in other questions. Now each has a doll of their own, and the old lady of question 2 really is your grandma in question 3.
- On the ride to the next question, the player had a ghost in the grass and lost his feet at the lower edge. Both are fixed, and the passengers look out until their trolley leaves.
- In a low window the number of the dilemma lay on the roofs. It has its own piece of sky now.

![The trolley throws the lever, and the group photo shows everybody](images/2026-12-23-right-pictures.webp)

## 2026-12-23, a weak line

- When the line drops for a moment, no broken pictures stand in the scene any more. What is missing comes by itself, and the trolley waits for it at the next vote.
- Flip day and night without a line, and the scene keeps its light until the other pictures are there. Before, the land was a white field and the switch was empty.
- When the answer to a vote gets lost, the pick that the game asks for again counts. A new game waits until the old answers are gone.
- A held Enter sends a form once, and a friend link that a chat cut is always refused.

![Without a line, before and after: the first answer, and a flip to the night](images/2026-12-23-weak-line.webp)

## 2026-12-23, a clean-up that nobody sees

- The game plays the same, and the code says fewer things twice: one copy button for both links, one long text field, one helper for lists in a sentence, and one place for the votes on the server.
- Sizes and colors that must be in two files have a test now, which fails when one of them changes alone. A typo in `PORT` stops the server with a clear message.

## 2026-12-23, small fixes before the first players

- While the server starts again, its host answers in its own form. The pages then said “Loading the tracks…” for good. Now they say that the server is away, with “Try again”.
- “Delete my answers” waits for a vote that is still on its way. Before, that one vote could stay.
- A held Enter key ran past the result to the next question. Now one press presses one button.
- After a look at another tab in the middle of a ride, all the steps and doors that you missed came at once. Now they stay away.
- `/play/` and `/PLAY` have the button for the ride too.

## 2026-12-23, catch the trolley to the next question

- “Next dilemma” is a sprint now: the player runs to the trolley, squeezes in, waves from the window and hops out at the next lever. It takes about 3 seconds, and any press makes him hurry.
- The percent on the answers waits for the hit, like the words of the result.

![The sprint, the wave from the window, the hop out and the next lever](images/2026-12-23-next-ride.webp)

## 2026-12-22, five new questions, and a line about what you did

- The five weakest questions are gone. In their place: your ex or your ex's car, a robber or your boss, your brother or his husband, a firefighter or the kid he saved, and five dogs or one person who hates dogs.
- After a vote, the big line now says what your answer did: “The dog hater is gone. Five dogs want to lick your hand.” How many would do the same is in the small line under it.

![Five dogs are safe, and your ex's car is not](images/2026-12-22-new-questions.webp)

## 2026-12-22, rewind and choose again

- A wrong press is no problem any more: “Rewind” plays the question backwards, like a film. The wreck gets whole, the dead get up, the lever swings back, and only the new vote counts.

![A derail that runs back: the wreck, the dust, the bend, and the open question](images/2026-12-22-rewind.webp)

## 2026-12-22, play against a friend

- The end screen has a link for a friend, who plays blind. Then both see “You agree on 13 of 21” and their 3 biggest fights, each with whom they hit.
- The answers are in the link itself, in a few letters and digits that never reach the server. The shared photo has that link too.

![Two friends: how often they agree, and their biggest fights](images/2026-12-22-two-friends.webp)

## 2026-12-22, a trip to the next city

- Press the small trolley in the header, and the player sprints to it, squeezes in, waves from the window and comes back with the trolley of the next city. The whole trip takes 3.2 seconds, and all that effort for a few meters is the joke.
- The picture itself takes no press any more. When one thing in it could be pressed, people pressed everything, and on a phone a stray tap was a vote that nobody could take back.
- While you point at “Pull it”, the player lays his hand on the lever.

![The sprint to the trolley and back](images/2026-12-22-sprint.webp)

## 2026-12-22, farms, a sky and a meadow

- The empty hills became a countryside with farms, a mill and a pond. A script refuses what could not be real, such as a sheep in the wheat or a house without a path.
- Every place has a sky now, with the sun and the moon of the theme switch. Flip the switch, and one goes down behind the land while the other one comes up.
- The flat green carpet became a meadow with waves of sun and shade. Single toy flowers stand in it, others in each city. Wild plants were tried first, but they looked too real next to a wooden boy.

![The countryside by day and by night, with the sun and the moon](images/2026-12-22-countryside.webp)

![Tulips in Istanbul by day, poppies in the hills, and cosmos in Melbourne at night](images/2026-12-22-toy-flowers.webp)

## 2026-12-22, made for a phone

- On a phone the scene was a low strip with an empty page around it. Now the question stands on the sky, the people are bigger, and the question, the answers and the next button fit on one screen.
- The picture stands still from the question to the result. Before, it moved with the trolley, and the player was gone at the moment that counts.

![A phone: the question, the turn after a pull, the result, and an answer at night](images/2026-12-22-phone.webp)

## 2026-12-22, forms that keep your text

- A text that you did not send yet is still there after a reload. One that is too long stays whole, and the form says by how much.
- The Suggest page says what makes a good question.

## 2026-12-21, everyone you hit on one photo

- The end screen starts with a group photo of everyone you hit, behind a board that counts them, and you can share it as a picture.
- No new paintings were needed: a script turns each dead doll upright and covers its blood with a mirror of its clean side.
- The last question is the one where you stand on the track yourself. Before, you could die in it and then stand at the lever again.

![The end screen by day and by night, and the picture to share](images/2026-12-21-group-photo.webp)

## 2026-12-21, one begs and one shouts

- When the text says that somebody begs or shouts, the picture shows it: one cries from the start, and the mom shouts “Pull it!” in a speech bubble.
- A mouse that swept over both answers made a fright and a “phew” in pairs, and together they sounded like a rude word. Now the “phew” waits until the mouse rests.

## 2026-12-21, a border for each place

- The water of a city faded into the grass of the tracks, and the boats seemed to float on it. Now each city with water has a quay, and the land ends in a wall.
- What lies behind the tracks is paler and softer, so the dolls stand out.
- The turnout is a real one, with two blades that turn with the lever.

![The river of Oslo by day and of Lisbon at night](images/2026-12-21-city-borders.webp)

## 2026-12-21, everyone is tied up

- With free legs, the people on the tracks could walk away. Now all 33 dolls lie across the rails in ropes, look at you and try to get loose, and they fight harder when you point at them.
- The dead keep their rope. Torn rope was tried first, and the small bits looked like bones.

![A family dead after the hit and 5 tied people crying, by day and by night](images/2026-12-21-tied-rope.webp)

## 2026-12-20, four cities behind the trolley

- Each trolley drives through its own city: Oslo with the Opera House, Istanbul with Hagia Sophia, Lisbon with the red bridge, Melbourne with Flinders Street Station. A fifth one drives through green hills.
- Each city is built from single painted toys, and a script stops when it could not be real, such as a bridge that ends in the air.

![The four cities by day](images/2026-12-20-cities.webp)

## 2026-12-20, the game has sound

- Every doll has a voice, with a fright when you point at it and a “phew” when you point away. A drive has the lever, the bell, the wheels and the hit.
- A sneaky tune took the place of the first calm waltz, because people are about to die. It stops for the hit, so the hit is heard alone.

## 2026-12-20, faster, and ready for a host

- On a slow phone line the Play page shows its scene in half the time, and the server answers 5 times as many players at once: [Speed](../docs/speed.md).
- The build draws the front page, so its title shows before the app has loaded.
- “Play again” and “Delete my answers” delete what the server keeps, and a page says in plain words what the game saves.
- A slow or lost vote says what happens, and lets you pick again.

## 2026-12-19, white and black, and trams from 4 cities

- The page became white and black, so all the color is in the scene. The night is the same design with the light off. Cream, a red button and a blue one were tried on the way.
- The new trolley is inspired by the SL79 of Oslo, and wears the colors of Istanbul, Oslo, Lisbon or Melbourne. A new game gets another one.
- Players can report a problem, with no name and no email.
- The README starts with a moving picture of one vote. A script takes it, so it always shows the last version.

![A pull by day and by night, and the four trams on the curve and after the derail](images/2026-12-19-four-trams.webp)

## 2026-12-18, 21 questions and a verdict

- The questions start with the classic and get personal: your grandma, your dog, your mom, and you. At the end you get a title and a few lines about your own answers.
- New dolls came with them, also a car and a bag of money that break, and a trolley that derails.
- The dolls react before the vote, and each one dies as itself: a robber stays a robber.

![Question 20: you stand on the side track with the lever, then you pulled it](images/2026-12-18-you-on-the-track.webp)

## 2026-12-18, a painted toy world

- Painted wood took the place of the flat drawing. A 3D scene was tried first, and painted pictures felt better.
- The tracks became a staircase: after a pull, the lower track is the main track of the next question. So the trolley never backs up over the people it spared.
- The buttons, signs and cards around the scene are painted wood too.

![The result page before and after, by day and by night](images/2026-12-18-toy-look.webp)

## 2026-12-02 to 12-16, votes that hold

- 300 votes at the same moment froze the server. Now a vote is one plain insert, and a unique key in the database keeps the first one.
- A new admin page adds, changes and deletes dilemmas, and shows the ideas of the players.
- A full review made the game safer and easier to use with a keyboard and a screen reader. The tests run on GitHub.

## 2026-10-21 to 11-11, the first version

- A trolley-problem voting game with React, Express and SQLite, people tied to a drawn track, and a light and a dark mode.
- It became a closed game: only the admin adds dilemmas, and players send ideas.

The long version of this devlog, with every detail, is in the git history: `git show c5102e5:devlog/README.md`.

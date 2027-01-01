# Devlog

Pull the Lever is a browser game of trolley problems: pick a track, and see how many players chose the same. This is the road from a line drawing to a painted toy world.

## A drawn track (October 21 to November 11)

The first version was a voting game with stick people on a drawn track, in a light and a dark mode. At first players wrote dilemmas themselves, and an admin approved them. After a few days it became a closed game: only the admin adds them, and players send in ideas.

![The front page of October: a line drawing of a trolley, a lever and people on two tracks](images/2026-10-26-drawn-track.webp)

## Votes that hold (December 2 to 16)

A test with 300 votes at the same moment froze the server. The votes opened transactions that locked each other. Now a vote is one plain insert, and a unique key in the database blocks a second one. An admin page came too, and the game learned to work with a keyboard and a screen reader.

## A painted toy world (December 17 to 19)

Painted wood took the place of the flat drawing. I tried a 3D scene too, and the painted pictures felt better: a toy with real weight.

The tracks were the puzzle. After a pull, the trolley had to back up over the people it had just spared. So the tracks became a staircase: the lower track is the main track of the next question. The questions got personal too, with your grandma, your dog, your mom, and at last you on the track. The page around it turned white and black, so all the color is in the scene.

![A pull by day and by night, and the trolley in the colors of four cities](images/2026-12-19-four-trams.webp)

## People, voices and cities (December 20 to 22)

With free legs, the people on the tracks could simply walk away. So now everyone is tied up, looks at you and tries to get loose. Each one has a voice, with a fright when you point at the track.

Each trolley drives through its own place: Oslo, Istanbul, Lisbon, Melbourne or the countryside. A script builds them from single painted toys, and stops when something could not be real, such as a bridge that ends in the air.

![The four cities by day](images/2026-12-20-cities.webp)

## Everyone you hit (December 21 to 23)

At the end, everyone you hit now stands for one group photo that you can share, with your verdict under it. You can also send a link to a friend, who plays blind, and then you both see where you differ. The answers are in the link itself, so nobody needs an account.

![The last question, where the trolley hits you and your lever, and the group photo of everyone you hit](images/2026-12-23-right-pictures.webp)

## A way back (December 22 to 23)

People press the wrong track, or change their mind. So “Rewind” plays the scene backwards like a film. Small arrows opened an earlier question too, but with no film it looked as if nothing happened, so they went again.

For some days a doll stood at the lever, pulled it and rode along with the trolley. It looked busy, and every question waited for it. Now the lever stands alone, because the hand on it is yours, and you see yourself for the first time on the track, in the last question. What comes next is in the [plan](../PLAN.md).

![The game with the arrows: an earlier question with the last pick marked, and the result after a new one](images/2026-12-23-way-back.webp)

## Places in one painting (December 31)

The cities of single toys never looked right: a bridge that missed its shore, hills like paper, a city louder than the trolley. So all of them went, with the script that built them. Now each place is one long, calm painting that goes on into itself, and it lies where the real one does: Oslo at its fjord, Lisbon at the Tagus, Melbourne at the Yarra. The grass gets smaller towards the town, and the name of the place stands over the question.

![The five places by day: Istanbul, Oslo, Lisbon, Melbourne and the old town](images/2026-12-31-painted-places.webp)

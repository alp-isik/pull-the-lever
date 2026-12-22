# API

Back to the [README](../README.md).

All endpoints start with `/api`. Errors come back as `{ "error": "message" }`. Too many requests from one address get a 429 (the limits: [Security](setup.md#security)). A change that a browser sends from another website gets a 403.

| Method | Path                     | What it does                                                               |
| ------ | ------------------------ | -------------------------------------------------------------------------- |
| GET    | `/dilemmas`              | Lists every dilemma, with the option this player picked.                   |
| POST   | `/dilemmas/:id/votes`    | Saves a vote: `{ "optionId": 1 }`. Returns the results.                    |
| PUT    | `/dilemmas/:id/votes`    | The same, but the new vote takes the place of the player's old one.        |
| GET    | `/players/me/summary`    | Lists this player's picks, and how often they agreed with everyone else.   |
| DELETE | `/players/me`            | Deletes every vote of this player, and the player's cookie.                |
| POST   | `/suggestions`           | Sends an idea for a dilemma: `{ "text": "..." }`, up to 300 chars.         |
| POST   | `/reports`               | Reports a problem: a text and some facts. See the body below.              |
| POST   | `/admin/login`           | Logs in as admin: `{ "password": "..." }`.                                 |
| POST   | `/admin/logout`          | Logs out on every device. Without a valid admin cookie, it does nothing.   |
| GET    | `/admin/session`         | Returns `{ "isAdmin": true }` or `{ "isAdmin": false }`.                   |
| POST   | `/admin/dilemmas`        | Admin only. Adds a dilemma. See the body below.                            |
| PUT    | `/admin/dilemmas/:id`    | Admin only. Changes a dilemma, with the same body as the add. Votes stay.  |
| DELETE | `/admin/dilemmas/:id`    | Admin only. Deletes a dilemma and its votes.                               |
| GET    | `/admin/suggestions`     | Admin only. Lists the players' suggestions, oldest first, 500 at most.     |
| DELETE | `/admin/suggestions/:id` | Admin only. Deletes a suggestion when the admin is done with it.           |
| GET    | `/admin/reports`         | Admin only. Lists the players' problem reports, oldest first, 500 at most. |
| DELETE | `/admin/reports/:id`     | Admin only. Deletes a report when the admin is done with it.               |

Each option in `/dilemmas` has a `position`: 0 for the top (straight) track, 1 for the bottom (side) track. The client draws each option on its track from this field.

Each option also has an `outcome`, the line that says what this answer did, such as `"Your dog is gone. Two strangers say sorry."`. It is `null` for a dilemma without a `key`.

Each dilemma also has a `key` and a `credit`. The `key` is the fixed name of a starter dilemma, such as `"strangers-or-mom"`. The `credit` says who thought of the question first, such as `"Based on the Moral Machine, 2018"`. The seed sets them. Both are `null` for a dilemma from the admin page. A new text keeps them. A new track label or number of people sets both to `null`, because it is then another question.

The first vote gives the browser a cookie with a random player ID. Before it, the dilemmas have no picks and the summary is empty.

A player has one vote on each dilemma. A second `POST` keeps the first answer, and a `PUT` replaces it, or saves the vote when there is none yet. After a `DELETE` on `/players/me`, the player starts again. A vote on a dilemma that the admin deleted gets a 404, and the Play page moves on to the next one. An option of another dilemma gets a 400.

A page path that the game does not have gets the Not found page with HTTP status 404.

An ID must be a whole number from 1 to 2147483647, sent as a number (`3`) or a string of digits (`"3"`). Any other ID gets a 400 error.

A new or changed dilemma has its text (up to 200 characters) and who is on each track. Each track needs a `trackLabel` (up to 30 characters) and `peopleOnTrack` (1 to 5). The server adds the two answers itself.

```json
{
  "text": "A trolley is heading for five people. Pull the lever, and it hits one person instead.",
  "doNothing": { "trackLabel": "5 people", "peopleOnTrack": 5 },
  "pullTheLever": { "trackLabel": "1 person", "peopleOnTrack": 1 }
}
```

A report has its text (up to 300 characters) and facts that help to find the problem. Only the text is required. A fact that is missing or wrong is saved as `null`, and never stops the report. The server saves nothing else about the player.

```json
{
  "text": "I pulled the lever, and the trolley stopped.",
  "page": "results",
  "dilemmaId": 7,
  "windowSize": "390 x 844",
  "browser": "Chrome 142 on Android",
  "theme": "dark"
}
```

- `page`: where the player came from, `"home"` or `"results"` (the end screen).
- `dilemmaId`: the last dilemma the player saw.
- `browser`: up to 60 characters.
- `theme`: `"light"` or `"dark"`.

## Shares

The results include the player's own vote. The API rounds each share to a whole percent, and the two shares of a dilemma always add up to 100. Each summary pick has the vote counts (`agreeVotes`, `totalVotes`) as well as the rounded share (`agreePercent`), and who was on the picked track (`trackLabel`, `peopleOnTrack`). What the game shows for them, and when a pick is mainstream, a close call or a hot take: [Results](features.md#results).

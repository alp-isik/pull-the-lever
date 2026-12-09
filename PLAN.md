# Pull the Lever: plan

What comes next. Done work moves to the [devlog](devlog/README.md). Ideas that are not planned yet are in [IDEAS.md](IDEAS.md).

## Now

- **README screenshots** show the look before the 2026-12-08 fixes: the answer cards now show the track label, and the red text in dark mode is lighter. Take new ones with the `write-readme` skill.
- **Database migrations** before the first real deploy. Today a model change means a new database, so all votes are lost. A migration is a script that changes the tables but keeps the data.

## Next

- **Fix: `app.listen` with no error callback** in `server/src/server.js`. In Express 5 a failed listen (port in use) goes to the callback, so today the log says "Server runs" and nothing listens. Fix as in ChoreSync's `backend/server.js`. This is the second repo with the mistake, so add a check that catches it (see `code-mistakes.md`).
- **Host the game (shelved on 2026-12-02).** It needs a server, so GitHub Pages does not work. Fly.io with a 1 GB volume for the SQLite file was the pick, but the owner wants a stack they trust first. Look again after the ChoreSync frontend.
  - Already in the code: `DATABASE_FILE` sets the SQLite path (an absolute path such as `/data/game.db` on the volume works), `PORT` sets the port, and `npm start` serves the built client from `client/dist`. With `NODE_ENV=production`, cookies get the Secure flag.
  - Still missing: a Dockerfile that installs the packages, builds the client and runs `npm start`. A `fly.toml` that mounts the volume and sets `NODE_ENV=production`, `TRUST_PROXY=1`, `PORT` and `DATABASE_FILE`. `ADMIN_PASSWORD` and `JWT_SECRET` as Fly secrets. One `npm run seed` on the volume after the first deploy. The live link at the top of the README. An `og:image` (1200 x 630) with the live URL.
  - Start the Dockerfile from my bed-2 file `1st-semester/13-ci-class-demo/class-demo/Dockerfile` and its `.dockerignore`. Use `node:22-slim`, not Alpine: sqlite3 is a native module, and Alpine can break it.
  - Trap: the Dockerfile must also copy `client/src`, because `server/src/app.js` imports `client/src/pagePaths.js`. Without it, the server does not start.
- **CI.** A GitHub Actions workflow that runs `npm run lint`, `npm test`, `npm run build` and `prettier --check .` on every push. Add a status badge to the README.
- **Fix: the drawing can jump** to the other track mid-drive when the server keeps an older vote, for example after a vote in a second tab.
- **Audit.** `npm audit --omit=dev` still lists tar (high, through sqlite3) and uuid (moderate, through sequelize). `npm audit fix` only moves tar to 7.5.24, and the high stays: the fix is tar 8, which sqlite3 does not take yet. tar runs only at install, never in the server. `npm audit fix --force` would install sequelize 3, which breaks the app. Check again when sqlite3 or sequelize has a new release.
- **Tidy:** `deleteDilemma` and `deleteSuggestion` do the same job in two different ways.
- **Tidy (small):** the vote tests in `api.test.js` count toward the vote limit of 60 a minute. Many more vote tests there would get a 429. Move new vote tests to their own file, or reset the limit between files.
- **Tidy (small):** the curve length 148 is measured by hand, and `matchMedia` runs many times per render.
- **Deeper rewrites from the 2026-12-08 review** (skipped that night, the current code works):
  - `castVote` returns one `null` for "wrong option" and "dilemma deleted", so the vote route runs a second query (`dilemmaExists`) for the message. Return the reason instead, and give a wrong option 400.
  - `ConfirmDelete.jsx` finds the next focus by walking the DOM rows. Let the list choose it from its data, so a markup change cannot break it.
  - `PlayPage.jsx` keeps the results `inert` until the fade-in animation ends. If `.fade-up` ever gets `animation: none`, the player is stuck. Mount the results after a JS timer from `getResultsDelaySeconds()` instead.
  - `Stake.jsx` measures the label again after `document.fonts.ready` on every label change. Wait only while the font is still loading.
- **Open choice: concentric card corners.** Where a pill sits in a card corner (Your pick, Delete, the form buttons), the card radius should be pill radius + padding + border (28 to 52 px instead of 16). Either make those cards rounder, or move the buttons off the corners. Not decided.
- **Not checked yet:** the review fixes with a real screen reader (NVDA) and on a real phone.

## Decisions

- **Review fixes (2026-12-08).** Logout: the server keeps the last logout time in memory and refuses tokens made before it, so a logout ends the admin session on every device. Only a request with a valid admin cookie can log out. After a restart an old token works again until it expires, which is accepted. Text from users loses control and text-direction characters, and a line break becomes a space. The page paths live in `client/src/pagePaths.js`, which the client and the server share. Compression with the `compression` package (MIT, by the Express team). The font is hosted in the app, not by Google: no visitor IP goes to Google. The track label shows as text on each answer card. The waiting trolley stops after 3 rocks (WCAG: motion that runs over 5 s needs a pause). Left out: vote stuffing stays accepted (see the vote limit below), `og:image` waits for the live URL.

- **Pills get optical padding.** Each pill's side padding is the wanted space plus `r × (1 − π/4)`, worked out once and written as a plain Tailwind class. The sum is next to each style in `styles.js`. After a height change, redo it.
- **The admin link shows only to the admin.** The header asks `/api/admin/session` on each page change. Players see no link, so the admin page does not invite password guesses.
- **Hosting is shelved.** The game needs a running Node server and a disk that keeps the SQLite file between deploys. Fly.io with a volume fits, but the owner does not know it yet and wants a stack they trust first.
- **A vote is a plain `create`, not `findOrCreate`.** The unique key on player and dilemma blocks a second vote, and the server then returns the first one. On SQLite, `findOrCreate` opens a transaction on its own connection, so votes at the same moment locked each other: 500 errors, and a burst froze the server. Without a transaction, all queries share one connection. If a transaction comes back in the server code, test parallel votes again (`server/test/parallel-votes.test.js`).
- **Votes: 60 a minute per IP address.** Without a limit, a script without a cookie is a new player on each request and can fill the results. A real player needs a few seconds for each dilemma. Players behind one shared IP address (a school network) share the limit, so raise it if a class ever hits it.
- **An ID is a whole number or a string of digits.** Anything else gets 400. `Number()` accepted "1e0", "0x1", " 1" and [3], and threw an error on some objects.
- **Prettier `endOfLine: "auto"`, not a `.gitattributes` file.** Git on Windows (`core.autocrlf=true`) checks files out with CRLF line endings. A `.gitattributes` with `eol=lf` needs every file written again in each checkout, on both PCs. With "auto", Prettier keeps the line endings of the checkout, so the check passes on Windows and Linux without changes. Git still stores LF.

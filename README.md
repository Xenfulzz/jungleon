# Jungleon

A daily browser trivia game: seven categories, 25 seconds each, name everything you can.

## Ways to play

- **Daily Challenge**: the same seven categories for everyone, once a day. Counts towards streaks, records, rank and the leaderboard.
- **Unlimited**: random sets of seven for as long as you like, with separate records. Finished sets count towards rank.
- **Party**: up to eight people play the same categories together, with a code or from the list of open parties. Needs the server.
- **Practice**: any single category. Only the best score for that category is kept.
- **Past challenges**: replay earlier days as practice.

The next round never starts until the player asks for it.

## Play it on your computer

You need [Node.js](https://nodejs.org) 22.13 or newer. There is nothing else to install.

```
npm start
```

Then open http://localhost:4173. Press Ctrl+C in the window to stop it.

## Useful commands

| Command | What it does |
| --- | --- |
| `npm start` | Runs the game and its leaderboard |
| `npm test` | Checks the questions, scoring, game modes, ranks and server |
| `npm run preview-days -- 14` | Lists the next 14 daily challenges |
| `npm run reports` | Lists missing answers that players reported |
| `npm run rarity` | Recalculates rarity after you change an answer list |

## Where things are

- `public/js/config.js`: the name, launch date, timings, points and rank levels
- `public/js/data/questions/`: the categories and accepted answers
- `public/js/data/gems.js`: each category's GEM and why it was picked
- `public/js/core/`: the rules (daily picks, matching, scoring, clock, rating, statistics), shared by the browser and the server
- `public/js/session.js`: runs a game in any mode and saves it
- `public/js/ui/`: the screens, one file each
- `public/js/audio/`: jungle ambience, button sounds and gameplay sounds, all made in code
- `public/js/scene/`: the pixel jungle, drawn in code and kept off the main thread where the browser allows it
- `public/img/`: still pictures of the jungle, shown while the moving one loads. If you change the scene, replace them too
- `server/`: the website, leaderboard and missing-answer reports
- `server/party.js`: parties. They live in memory, so restarting the server ends them, and the game must run as a single server
- `public/js/core/avatars.js`: party characters and colours, and how each is unlocked
- `data/game.db`: scores and reports. Back this file up once the game is online.

## Turning on Google sign-in

Signing in keeps a player's streak, rank, statistics and GEMs on every device. It is optional, and off until you add a client ID. It is free.

1. Open https://console.cloud.google.com/auth/clients and sign in. Create a project if it asks for one, and fill in the app name and contact email.
2. Choose **Create client**, then **Web application**.
3. Under **Authorized JavaScript origins**, add `http://localhost` and `http://localhost:4173`. Once the game is online, add its address too, such as `https://example.com`.
4. Create it and copy the **client ID**, which ends in `.apps.googleusercontent.com`.
5. Paste it into `GOOGLE_CLIENT_ID` in `public/js/config.js`, then restart the game.
6. Before other people use it, check the **Audience** page there. While the app is in "Testing", Google may only let in people you list.

The client ID is public, so it is fine for it to be on GitHub. Google may also show a client **secret**: the game doesn't use it, so never put it in these files. Only Google's ID number for each player is stored, not their name or email. Sign-in needs the game's server.

## Changing the questions

Each category is a block of text:

```
@food-herbs|M|Cooking herbs|ref=Curated list|asof=2026-12
basil, parsley, mint // tarragon, dill // lovage, chervil=french parsley
```

- The first line is the id, the difficulty (E, M or H), the prompt, the source and the date it was checked.
- Answers go from common to uncommon to rare, separated by `//`.
- `=` adds another accepted name for the same answer.

After editing, run `npm run rarity` and then `npm test`. A new category also needs a line in `gems.js`.

Adding or removing whole categories changes which ones come up on which day, **including days people have already played**. Saved results keep their own copy, so they are safe, but do it just after midnight UTC and never in the middle of a challenge. Adding answers to an existing category is safe between days.

## Putting it online

The website is on GitHub Pages, which can't run the server. The server (leaderboard, parties, players online, Google sign-in) goes on Railway:

1. On railway.com, sign in with GitHub, choose New Project, then this repository.
2. Add a volume to the service with the mount path `/data`. Scores are kept there. Without it they are lost at every update.
3. In the service's Settings, under Networking, choose Generate Domain.
4. Paste that address into `SERVER.url` in `public/js/config.js` and upload.

If the server stops, the website carries on without those features. No other settings are needed on Railway.

To run everything on another host instead, pick one that runs Node.js and keeps files on disk, because the leaderboard is a file. Set:

- `NODE_ENV=production`
- `PORT`: most hosts set this for you
- `DATABASE_FILE`: a path on the host's permanent storage

- `TRUST_PROXY=1`: only if the host passes visitors' addresses in `X-Forwarded-For`, as most do. Without it, all players share one limit on how often they can send scores.

Before going online, fill in `OWNER` in `public/js/config.js`. The privacy, terms and safety pages (`public/js/ui/legal.js`) show it. Those pages are a starting draft, not legal advice.

If only the `public` folder is hosted, for example on GitHub Pages, the game still works, but it tells players the global leaderboard isn't connected, the players-online count is hidden, and Google sign-in and missing-answer reports don't work.

## Good to know

- The server marks every answer again and checks the timing, so a made-up score is refused. The answer lists are sent to the browser, though, so someone determined could look them up.
- Players are remembered by browser. There are no accounts or passwords, so clearing the browser's data starts a new player.
- Streaks, ranks, statistics, GEMs and Unlimited records are also kept in the browser. Google sign-in also saves them on the server.
- Rude names are kept off the leaderboard by `server/names.js`, including common disguises such as swapped numbers. No filter catches everything: add words to the lists there, then run `npm test` and restart.
- Browsers block sound until the first click or key press, so the jungle starts then.
- Rarity uses Wikipedia language counts from Wikidata (public domain) and the SUBTLEX-US word frequency list, from the npm package `subtlex-word-frequencies`.
- The fonts are Jersey 15 and Figtree, both under the SIL Open Font License. The licences are in `public/fonts`.

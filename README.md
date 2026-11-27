# SuperNerds Trivia

A small self-hosted trivia game: one shared screen, one phone per player or team,
SQLite persistence, and host controls protected by a PIN. No accounts or paid
backend. Questions and event data stay on your computer.

## Start on your computer

**Windows and Mac:** install Docker Desktop, download and extract this repository,
then double-click **Setup Trivia** and **Start Trivia** (`.cmd` on Windows,
`.command` on Mac). No Git, Node installation or Ubuntu terminal is required.

**[Windows/Mac step-by-step guide](docs/DESKTOP.md)** covers same-Wi-Fi access,
a domain through Cloudflare Tunnel, and a temporary public demo without a domain.
**Stop Trivia** keeps saved games; Start resumes them.

**Linux or manual terminal setup:** install Docker Engine with Compose and Git:

```sh
git clone https://github.com/OmiroAI/supernerds-trivia.git
cd supernerds-trivia
docker run --rm --user "$(id -u):$(id -g)" -v "$PWD":/app -w /app node:24-bookworm-slim node scripts/setup.mjs
docker compose up -d --build
```

Open **http://localhost:3100/screen**. Expand **Host settings** and enter the
six-digit `HOST_PIN` from your local `.env` file. Try the player view at
**http://localhost:3100/play**. The supplied quiz is a short mechanical demo,
not an official event's question bank.

`localhost` only works on this computer. To let people join from phones, follow
**[Deployment: LAN, reverse proxy, domain or no domain](docs/DEPLOYMENT.md)**.

## Write your questions

Edit **`local/game.json`** in a text editor. This file is ignored by Git and is
mounted into Docker read-only. You can also add a question interactively:

```sh
docker run --rm -it --user "$(id -u):$(id -g)" -v "$PWD":/app -w /app node:24-bookworm-slim node scripts/add-question.mjs
docker compose run --rm trivia node scripts/check-quiz.mjs local/game.json
```

An individual question looks like this:

```json
{
  "prompt": "Replace this with your question",
  "options": ["First option", "Second option", "Third option", "Fourth option"],
  "answer": "B",
  "revealFact": "Explain the answer in one or two sentences.",
  "timerSeconds": 30,
  "points": 1
}
```

**[Complete question guide](docs/QUESTIONS.md)** covers images, a warm-up,
leaderboard breaks, two-option questions, and safely starting the next event.

## Run the event

1. Use **Setup Trivia** to choose how phones connect, then **Start Trivia**.
   For manual installations, set `PUBLIC_URL` and use the appropriate Compose
   files from the deployment guide. The QR code points to that address.
2. Open `/screen`, unlock the host controls, and tap **Sound** to enable audio.
3. Players scan the QR code, register, and keep their recovery codes.
4. Tap **Start**. Voting opens immediately; music plays during the first ten seconds.
5. Timer expiry locks and reveals automatically. Tap **Next** when everyone is ready.
6. Rankings appear at configured breaks and after the last question.

Refreshing or restarting keeps saved answers and progress. The timer keeps its
original deadline unless paused. Host corrections recompute scores without double
awards. A recovery code transfers the player session and revokes the old device.

## What belongs in Git?

| Tracked source | Local only, ignored by Git and Docker builds |
| --- | --- |
| App code, tests, deployment examples, sample quiz | `local/`: your questions and media |
| Documentation and dependency lock file | `data/` / Docker volume: players, answers, consent, archives |
| | `backups/`, `reports/`, `.env`, `.tunnel.env` |

The repository does **not** include official question banks, event photos, player
registrations, results or production credentials. Game JSON is never served as a
public static file. Revealed content reaches players only in the appropriate phase.
Media under `local/media/` is publicly retrievable by URL; do not put private
records there. PIN-protected reports use the separate `data/reports/` directory.

**[Backups, restore and event-day operations](docs/OPERATIONS.md)**

## Development and limits

Node **24** or newer is required for built-in SQLite. With Node installed:

```sh
npm ci
npm run setup
npm run quiz:check
npm test
npm start
```

One application process, one active event. Maximum 250 registrations. Tests include
200 players, recovery, scoring, retries and restart; this is not a guarantee about
any particular mobile carrier or venue network. Every question reveals individually;
the older batch-reveal round format is not part of this release.

Registration asks for email and a no-searching promise; optional update consent is
stored but no email is sent. Email is not a recovery credential. Review the checkbox
wording/default in `public/client.js` and `game.mjs` for your own event.
Tab-background signals only show a reminder; they never disqualify a player and
are not proof of cheating. Answer response times are not currently recorded.

Code and included sample assets: [MIT](LICENSE). Bring your own question content
and appropriately licensed images. No third-party event photographs or font files
are bundled. The name does not grant permission to imply an official partnership.

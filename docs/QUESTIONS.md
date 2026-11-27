# Add questions and prepare a game

[← Project README](../README.md) · [Documentation](README.md)

Prepare your quiz with the interactive prompts or edit its structured JSON. Both
question images and separate reveal images are supported. The bank stays local;
only synthetic examples belong in this repository.

This guide uses the source installation's `local/game.json` and `local/media/`.
For an image-only installation, follow the [content export/import steps](CONTAINER.md#questions-and-images);
the question format is identical.

## First game

1. Run `./trivia setup` on Linux, or **Setup Trivia** on Windows/Mac.
2. Use the [question prompts](#add-a-question-without-editing-json), or open
   `local/game.json` in a plain text editor.
3. Give it a unique `id`, such as `my-event-01`, and a display `title`.
4. Replace the example questions. Keep JSON commas and double quotes intact.
5. Run `./trivia start` (or **Start Trivia**) to validate and start it. For manual deployments:

```sh
docker compose run --rm trivia node scripts/check-quiz.mjs local/game.json
docker compose up -d --build
```

If the sample game has already been initialized in SQLite and you changed its
`id`, use **Next event** below to activate the new bank. Editing an existing bank
with the same ID updates it on restart only while its lobby has no registrations
or answers. Once someone joins, the definition is frozen in SQLite. This prevents
edits from silently changing the meaning of saved votes.

## File format

```json
{
  "id": "my-event-01",
  "title": "MY TRIVIA NIGHT",
  "defaultTimerSeconds": 30,
  "leaderboardAfter": [2],
  "questions": [
    {
      "title": "Practice",
      "warmup": true,
      "prompt": "Practice: choose Blue.",
      "options": ["Red", "Blue", "Green", "Yellow"],
      "answer": "B",
      "revealFact": "Tap an answer to save it. You can change it until locking.",
      "points": 0
    },
    {
      "prompt": "Replace this with question one.",
      "options": ["Option A", "Option B", "Option C", "Option D"],
      "answer": "C",
      "revealFact": "A short explanation of the correct answer.",
      "hostNotes": "Notes visible only to the authenticated host.",
      "sources": ["https://example.com/source"]
    },
    {
      "prompt": "Replace this with question two.",
      "options": ["Real", "Fake"],
      "answer": "A",
      "revealFact": "Explain the answer. Rankings follow this question."
    },
    {
      "prompt": "Replace this with the final question.",
      "options": ["Option A", "Option B", "Option C", "Option D"],
      "answer": "D",
      "revealFact": "This question is worth two points.",
      "timerSeconds": 60,
      "points": 2
    }
  ]
}
```

- `answer`: uppercase **A**, **B**, **C** or **D**, in the order of `options`.
- `options`: two to four different, nonempty choices.
- `timerSeconds`: optional per-question override, 10–600 seconds. Otherwise the
  game default applies; that defaults to 30 seconds.
- `points`: defaults to 1. A warm-up must be first, marked `warmup: true`, worth 0.
  You may omit the warm-up entirely.
- `leaderboardAfter`: ordinary question numbers, **excluding the warm-up**.
  `[5]` means after five scored slots. `[]` means final rankings only.
  Do not include the final question: it already leads to final rankings.
- Question IDs are assigned from array order. You do not need to write IDs.
- Keep reveal explanations to one or two sentences. Preview long options on the
  shared display and a phone; automatic validation cannot judge visual fit.

## Add a question without editing JSON

With Node 24 installed, run `npm run quiz:add`. Without Node, use:

```sh
docker run --rm -it --user "$(id -u):$(id -g)" -v "$PWD":/app -w /app node:24-bookworm-slim node scripts/add-question.mjs
```

On **Windows**, open PowerShell in the extracted app folder and use this version
(the command above is for macOS/Linux):

```powershell
docker run --rm -it --user 1000:1000 -v "${PWD}:/app" -w /app node:24-bookworm-slim node scripts/add-question.mjs
```

Answer the prompts for the question, four choices, correct letter, explanation,
time and points. The tool appends the question and saves the previous file as
`local/game.json.bak`. Validation runs before the file is written.

## Add an image

Put the image in **`local/media/`**, for example `local/media/device.jpg`.
Then add either or both of these fields to a question:

```json
"questionImage": "/media/device.jpg",
"revealMedia": [
  {"src": "/media/device-answer.jpg", "alt": "Description of the revealed device", "caption": "Optional caption"}
]
```

`questionImage` appears during voting. `revealMedia` appears on reveal. Static
JPG, PNG, WebP, SVG or GIF files work; no video is needed. You can use
`optionImages` with one local path for every answer option. Use images you have
permission to distribute. Avoid answer-revealing filenames. Image URLs themselves
are public; the server does not send reveal paths during voting.

## Optional next-event slide

Add a top-level `nextEvent` object to show a promotion before final rankings:

```json
"nextEvent": {
  "heading": "Did you enjoy the game?",
  "title": "Our next event",
  "details": "Date, time and location",
  "url": "https://example.com/next-event",
  "image": "/media/next-event.jpg"
}
```

The image is optional. Omit the entire object to go directly to final rankings.

## Next event: preserve the previous game

1. Make a backup using the operations guide.
2. Edit `local/game.json`, giving the next event a **new, unique `id`**.
3. For a **wizard-managed installation**, run `./trivia stop` (or **Stop Trivia**),
   then open a terminal in the app folder (PowerShell on Windows) and run:

```sh
docker compose run --rm --no-deps trivia node scripts/activate-game.mjs local/game.json --server-stopped
```

Then run `./trivia start` (or **Start Trivia**) to restore your chosen proxy/tunnel too. The activation
command validates the new questions before changing the database.

For **manual deployments**, validate, stop the server, activate, and restart:

```sh
docker compose run --rm trivia node scripts/check-quiz.mjs local/game.json
docker compose stop trivia
docker compose run --rm trivia node scripts/activate-game.mjs local/game.json --server-stopped
docker compose up -d trivia
```

Activation makes another SQLite backup and archives the old frozen bank, player
records, answers and corrections in the database. Existing receipt/focus rows are
retained by game ID. The next event starts with an empty lobby. It refuses to
reuse an existing game ID. Never activate while the old server is running.

**Reset** clears the current session; it is for rehearsals, not for preserving
an official event. It does not create a new archive. Back up before using it.

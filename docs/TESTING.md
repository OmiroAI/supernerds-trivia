# Check a change without touching an event

## Automated checks

```sh
npm ci
npm test
npm run check:public
```

The Node tests use temporary SQLite databases and example content. They cover
validation, registration, duplicate names, privacy, answer changes, locking,
automatic reveal, scoring/ties, manual corrections, pause, idempotent commands,
recovery, restart, 200 synthetic players, new-event archival and private reports.
`check:public` examines the Git index and reachable history; stage changes before running
it. Review diffs too: an ignore list cannot recognize every possible secret.

## Full browser rehearsal

Use Node 24 and Docker. Install the browser, create a separate fixture and image:

```sh
npx playwright install chromium
node scripts/create-smoke-fixture.mjs
docker build -t supernerds-smoke .
docker run --rm --name trivia-smoke -p 127.0.0.1:3101:3100 -e HOST_PIN=654321 -e PUBLIC_URL=http://localhost:3101 -e QUIZ_PATH=/app/local/game.json -v "$PWD/local/smoke":/app/local:ro -v /app/data supernerds-smoke
```

In another terminal in the same checkout:

```sh
TRIVIA_TEST_URL=http://localhost:3101 TRIVIA_TEST_PIN=654321 npm run test:e2e
```

The script refuses to run unless the target is an empty `smoke-demo` game. It uses
one shared-screen browser and five independent phone contexts, submits answers
concurrently, checks saved votes, refreshes a phone and screen, and finishes with
expected tied rankings. The fixture uses short timers and no real participant data.

Stop `trivia-smoke` when finished. Its anonymous data volume is disposable and
never shares the production Compose volume. Create a fresh container for each run.
The known PIN above is only for this localhost demo, never a real event.

## Release verification

The open-source preparation passed all 12 automated tests, a Docker image build,
Compose configuration validation and the complete screen/five-phone browser run.
The browser run used a plain-HTTP container IP to exercise LAN operation. This is
separate from real network testing: check actual display, phones and connectivity
before the event. No claim is made about untested carriers or venue networks.

# Testing and verification

[← Project README](../README.md) · [Documentation](README.md)

Tests use temporary databases, synthetic quizzes and isolated Docker volumes.
Never point a test or screenshot script at the live event.

## Current verification

Browser and launcher checks: **27 November 2026**. Automated suite and container
release checks repeated **28 November 2026**.

| Check | Result |
| --- | --- |
| Automated suite | **27 passed, 0 failed** |
| Screen + five independent phone browsers, complete demo game | Passed |
| Concurrent answers, phone refresh, reveal refresh and tied winners | Passed |
| Footer and layout at 320, 360, 390 and 430px; phone landscape | Passed |
| Shared-screen footer stays clear of host controls | Passed at 1440 × 900 |
| Linux wizard, build/start, reconfiguration and Stop retaining data | Passed |
| Docker image: amd64 and arm64 runtime checks | Passed; ARM uses QEMU emulation |
| Container setup, QR, saved answer/host session after restart, non-root runtime | Passed |
| LAN Caddy HTTP/WebSocket proxy and temporary public tunnel | Passed in isolated checks |
| PowerShell launcher with a real Docker engine | Passed in PowerShell 7.4 on Linux |
| Native Windows/macOS launching, firewall prompts and file sharing | Not yet tested on those operating systems |
| Docker Hub push and anonymous pull | Passed for `v1.0.0`; AMD64 and ARM64 manifest verified |

The automated suite covers registration and consent, duplicate names, voting and
answer changes, locking/automatic reveal, scoring/ties, corrections, pause,
idempotent commands, recovery/device transfer, restart, frozen question banks,
new-event archival, private reports, configuration validation and publication guards.
It also exercises 200 synthetic players with bounded state views and persistence.

**Network limits:** synthetic-player tests do not reproduce a venue's Wi-Fi or
200 independent mobile connections. The five-phone browser test submits concurrently,
but is not a 200-browser load test. Quick Tunnels are for demonstrations, not a
capacity guarantee. Native ARM hardware and Windows/Mac GUI behavior require
separate checks even when Linux ARM emulation passes.

## Automated checks

Use Node 24 or newer:

```sh
npm ci
npm test
```

Stage intended changes, then check the public source/history guard:

```sh
npm run check:public
```

The guard rejects known private artifacts and permits only six named, reviewed
demo screenshots. Inspect diffs yourself too: it cannot recognize every secret or
piece of personal information pasted into ordinary source or an approved image.

## Full browser rehearsal

These commands are for a Linux/macOS terminal with Node 24 and Docker. Install
Chromium, create a separate fixture and build an image:

```sh
npx playwright install chromium
node scripts/create-smoke-fixture.mjs
docker build -t supernerds-smoke .
docker run --rm --name trivia-smoke \
  -p 127.0.0.1:3101:3100 \
  -e HOST_PIN=654321 -e PUBLIC_URL=http://localhost:3101 \
  -e APP_UID="$(id -u)" -e APP_GID="$(id -g)" \
  -e QUIZ_PATH=/app/local/game.json \
  -v "$PWD/local/smoke":/app/local:ro -v /app/data \
  supernerds-smoke
```

In another terminal in the same checkout:

```sh
TRIVIA_TEST_URL=http://localhost:3101 TRIVIA_TEST_PIN=654321 npm run test:e2e
```

The script refuses anything except an empty `smoke-demo` game. It uses one shared
screen and five phone contexts, submits answers concurrently, checks confirmations,
refreshes a phone and screen, and reaches expected tied final rankings. No real
participant data is used. Stop `trivia-smoke` afterward; its anonymous data volume
is disposable. Use a fresh container for the next run. Fixture creation refuses
to overwrite an existing local quiz.

## Documentation screenshots

Create the dedicated screenshot fixture and start another isolated container:

```sh
node scripts/create-screenshot-fixture.mjs
docker run --rm --name trivia-screenshots \
  -p 127.0.0.1:3102:3100 \
  -e HOST_PIN=654321 -e PUBLIC_URL=https://trivia.example.test \
  -e APP_UID="$(id -u)" -e APP_GID="$(id -g)" \
  -e QUIZ_PATH=/app/local/game.json \
  -v "$PWD/local/screenshots":/app/local:ro -v /app/data \
  supernerds-smoke
```

In another terminal:

```sh
TRIVIA_TEST_URL=http://localhost:3102 TRIVIA_TEST_PIN=654321 node e2e/screenshots.mjs
```

The script requires an empty `screenshot-demo`, creates fictional registrations
and writes the six PNGs in `docs/screenshots/`. It also checks footer attribution,
touch-target size, narrow-phone overflow and clearance above the host toolbar.
Review every image before committing. The fixed PIN and example-domain QR are
only for these disposable fixtures. Stop the screenshot container afterward.

## Container release checks

```sh
docker build -t supernerds-trivia:check .
TRIVIA_TEST_IMAGE=supernerds-trivia:check node scripts/smoke-image.mjs
```

The image smoke script creates and removes its own named volume. It tests the
interactive setup, HTTP, a saved vote, restart recovery, host session, QR,
unprivileged app process and absence of baked-in private data. It rereads Docker's
port mapping after restart because an ephemeral port may change.

The **Container release** workflow builds and runs the same checks for
`linux/amd64` and `linux/arm64`, then publishes only when explicitly requested and
registry credentials are configured. See the [release guide](CONTAINER.md#maintainers-build-and-publish).

## Rehearse on the event hardware

Before an event, use the actual display and at least one phone: scan the QR,
submit/change a vote, wait for reveal, refresh both devices, pause, stop/start the
app and confirm recovery. Check audio, host controls, sleep settings and the
chosen public/LAN route. Keep the rehearsal separate from the real event.

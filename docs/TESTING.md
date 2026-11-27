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

## Desktop launcher verification — 2026-11-27

These checks used synthetic demo questions in two separate temporary folders with
spaces in their names, unique Compose projects and separate SQLite volumes.
Production containers, credentials and official event data were not used.

| Check | Result |
| --- | --- |
| Automated suite, including seven desktop configuration tests | **19 passed, 0 failed** |
| Bash syntax and PowerShell parser | Passed |
| Bash Start builds, validates questions and starts a real container | Passed |
| Stop then Start retains player, saved answer, paused timer and host session | Passed |
| Change local mode to LAN; Caddy serves HTTP and upgrades `/ws` | Passed |
| PowerShell Start with real Docker engine, run inside PowerShell 7.4 on Linux | Passed |
| PowerShell temporary-demo setup finds a public URL and recreates the app with it | Passed |
| Temporary public HTTPS health/player page and WebSocket upgrade | Passed |
| Joining QR matches the generated public `/play` URL | Passed |
| Named-tunnel settings validation, token separation and reuse | Passed in automated tests; no new named tunnel provisioned |
| Native Windows PowerShell 5.1, double-click launch, firewall and file sharing | **Not yet tested on Windows** |
| Native macOS double-click launch, file sharing, Intel/Apple silicon execution | **Not yet tested on Mac** |

The pinned cloudflared image advertises both Linux amd64 and arm64. That check is
not a substitute for running Docker Desktop on Apple silicon. LAN proxy checks
bound the test port to loopback; physical phones, Wi-Fi isolation and OS firewall
prompts were not exercised. The temporary public tunnel used only sample content
and was stopped after verification. No load/capacity claim is made for Quick Tunnels.

Before recommending a particular laptop for an event, complete this short native
check on it: extract ZIP, run Setup and Start, join from a phone, submit a vote,
pause, Stop, Start and confirm the vote remains. Check the QR after changing modes.

## Linux-first setup verification — 2026-11-27

The Linux `./trivia` entry point and shared setup wizard passed **21 automated
checks (0 failures)**, including PIN/port changes, invalid-input rejection and
preservation of existing configuration. A separate temporary installation also
passed a real terminal run of `./trivia setup`, Docker build/start, HTTP health
and screen checks, wizard reconfiguration, and Stop retaining its data volume.
The terminal run required no manual configuration edits. These checks used only
sample questions and isolated Docker resources; production data was not touched.
Windows/Mac native-platform limitations listed above still apply.

## Prebuilt container verification — 2026-11-27

**25 automated tests passed, 0 failed.** The container release rehearsal also
passed actual image builds and runtime checks on **linux/amd64** and
**linux/arm64 under QEMU emulation**:

- Interactive setup with a persistent volume and no configuration-file editing.
- Health and screen HTTP responses, registration and answer submission.
- Container restart retaining the confirmed answer, paused question and host session.
- Joining QR matching the saved public URL, and a non-root application process.
- Fresh unmounted image containing no saved configuration, participant database,
  local content directory, Git history or environment files.

The existing environment-variable deployment also passed a separate local
compatibility check. The first local smoke run reused an ephemeral host port
across restart; Docker reassigned that port. The harness now reads the mapping
again after restart, and the local and CI reruns passed.

[Release rehearsal run](https://github.com/OmiroAI/supernerds-trivia/actions/runs/46028185563)
completed successfully with **publishing disabled**. Docker Hub login, push and
anonymous pull are **not yet verified** because registry credentials are absent.
Native Windows/Mac checks remain separate from Linux ARM emulation. All checks
used disposable resources and synthetic participant data; the live event was not
restarted or modified.

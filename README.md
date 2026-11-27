# SuperNerds Trivia

**One shared screen. Everyone plays on their phone.**

A **Kahoot-style trivia game you host yourself**. Questions appear on the shared
screen, players answer on their phones, and the room sees the reveals and rankings.
The host runs everything from the screen view, while your questions and game data
stay on your own computer.

Players get clear saved-answer feedback, and games survive a refresh or restart.

[Get started](#deployment-and-installation) · [Screenshots](docs/SCREENSHOTS.md) · [Documentation](docs/README.md) · [SuperNerds](https://supernerds.club)

![SuperNerds demo lobby with five fictional teams, a joining QR code and compact host controls](docs/screenshots/lobby.png)

*Actual app screenshots from an isolated demo. Names, questions and recovery codes
are demonstration data; no official event or participant records are included.*

## Deployment and installation

Choose where you will run the app and install its prerequisites first.

### Linux — recommended

Install **Docker Engine with the Compose plugin** and Git, then download the app:

```sh
git clone https://github.com/OmiroAI/supernerds-trivia.git
cd supernerds-trivia
```

Make sure Docker is running and `docker compose version` works. Node and Docker
Desktop are not required on the Linux host. [Full Linux walkthrough →](docs/DEPLOYMENT.md)

### Windows and Mac alternatives

Install and start **Docker Desktop**, download the repository ZIP, and extract it
into a folder you will keep. Windows should use Linux containers.
[Windows/Mac walkthrough →](docs/DESKTOP.md)

### Prebuilt container

The image-only route needs Docker but no Git, host Node or local build.
**The first Docker Hub publication of `omiroai/supernerds-trivia` is pending
credentials.** Use the source installation above until it is published.
[Container deployment guide →](docs/CONTAINER.md)

## Start with the setup wizard

Once Docker is running and the app is downloaded, configure it and start the
server. From the app folder on Linux:

```sh
./trivia setup
./trivia start
```

On Windows or Mac, double-click **Setup Trivia**, then **Start Trivia** (`.cmd` on
Windows, `.command` on Mac). For the image-only route, use the setup/run commands
in the [container guide](docs/CONTAINER.md#two-commands-setup-then-start).

The wizard asks how players will connect, which port to use, and whether to choose
or generate a six-digit host PIN. It saves settings locally—**no manual
configuration-file editing required**. A short demo quiz is included so you can
try the whole flow first.

| How people join | Choose in setup |
| --- | --- |
| Preview on this computer | Private preview |
| Phones on the same trusted Wi-Fi | Wi-Fi / LAN |
| Phones on mobile data, using your domain | Cloudflare Tunnel |
| Small internet demo, without a domain | Temporary public URL |

Start prints the screen and player addresses. Open `/screen` and unlock the host
controls with the PIN. For private preview, use **http://localhost:3100/screen**
and **http://localhost:3100/play**. `localhost` only works on that computer;
choose LAN or a tunnel to invite phones.

```sh
./trivia stop    # Keep saved games
./trivia start   # Resume them
./trivia setup   # Change settings; start again to apply
```

## Built for the room and the phone

- **Two views:** a shared screen with integrated host controls, and a phone view
  for each player or team. Join and rejoin by QR code.
- **Clear voting:** tap to save, change an answer until locking, then see whether
  it was correct and your updated total. Unrevealed answers stay on the server.
- **Host-paced play:** configurable timers, automatic reveal at expiry, manual
  locking, pause/resume, corrections and rankings at chosen milestones.
- **Recovery:** persistent SQLite state, browser reconnection, recovery codes
  and device transfer. Confirmed votes survive an app restart.
- **Your content:** question images, answer-option images, reveal images, short
  explanations, host notes and an optional unscored warm-up.

![A demo question on the shared screen with answer options, timer, QR code and host toolbar](docs/screenshots/question.png)

| Vote saved | Answer revealed |
| --- | --- |
| <img src="docs/screenshots/phone-vote.png" alt="Phone showing a blue saved-answer confirmation" width="260"> | <img src="docs/screenshots/phone-result.png" alt="Phone showing a green correct answer and an updated score" width="260"> |

[See the lobby, reveal and leaderboard →](docs/SCREENSHOTS.md)

## Prepare your quiz

The setup wizard seeds a small example quiz. Use the interactive question prompts
to add a question, choices, correct answer, reveal explanation, timer and points:

```sh
docker run --rm -it --user "$(id -u):$(id -g)" -v "$PWD":/app -w /app node:24-bookworm-slim node scripts/add-question.mjs
```

For source installations, questions are saved in `local/game.json` and images go
in `local/media/`, both outside Git. You can edit the JSON directly if you prefer.
The container-only route stores these in its persistent volume.

[Question format and images](docs/QUESTIONS.md) · [Archive a game and start the next](docs/QUESTIONS.md#next-event-preserve-the-previous-game)

## Run your event

1. Rehearse with the display and a phone, confirm the joining URL, and make a backup.
2. Open `/screen`, enter the host PIN and tap **Sound** to enable audio.
3. Let players scan the QR, register and keep their recovery codes.
4. Start voting. The first ten seconds have music; timer expiry locks and reveals.
5. Tap **Next** when the room is ready. Rankings appear at configured breaks.
6. Save a final backup before resetting or activating another event.

Refreshing keeps progress. A running timer retains its deadline, so use **Pause**
before a planned shutdown. Starting a new event archives the previous one;
**Reset** is for clearing a rehearsal and does not create an archive.

[Event-day runbook and recovery →](docs/OPERATIONS.md)

## Documentation

| I want to… | Guide |
| --- | --- |
| Set up a Linux host, LAN or reverse proxy | [Deployment](docs/DEPLOYMENT.md) |
| Run a prebuilt image | [Container deployment](docs/CONTAINER.md) |
| Use Windows or Mac | [Desktop alternatives](docs/DESKTOP.md) |
| Write questions and add images | [Question guide](docs/QUESTIONS.md) |
| Back up, recover or operate an event | [Operations](docs/OPERATIONS.md) |
| Understand what has actually been tested | [Test report](docs/TESTING.md) |
| Contribute or report a vulnerability | [Contributing](CONTRIBUTING.md) · [Security](SECURITY.md) |

## Data, privacy and scope

One active event, one application process, no external database or authentication
service. Player registrations, answers, consent and game archives remain in
SQLite on your host. Official questions, event photos, participant data, reports
and credentials are **not part of this repository or its images**.

Registration asks for email and a no-searching promise. Optional update consent
is stored; the app does not send email. Review the wording/defaults for your own
event. Tab-background signals may show a reminder, but never disqualify anyone
and are not proof of cheating. Media URLs are public; private reports require
a host session.

Tests exercise 200 synthetic players; registration is capped at 250. This is not
a guarantee about a venue or mobile network. Each question reveals individually;
batch reveals, simultaneous games and a browser-based question editor are outside
this release. See [test coverage and limitations](docs/TESTING.md).

## Development

With Node **24 or newer**:

```sh
npm ci
npm run setup
npm test
npm start
```

Use only demo content in tests. Enable the push guard with
`git config core.hooksPath .githooks`; it checks both the staged files and reachable
history for private artifacts. See [contributing](CONTRIBUTING.md) and
[publication safeguards](docs/PUBLISHING.md).

---

Made by [SuperNerds](https://supernerds.club). Code and included sample assets are
[MIT licensed](LICENSE). Bring your own quiz and images you have permission to use.
The name and branding do not imply endorsement of other events or deployments.

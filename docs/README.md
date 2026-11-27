# Documentation

[← Project README](../README.md)

If you know Kahoot, the format will feel familiar: a shared question screen,
answers on phones, then reveals and rankings. SuperNerds Trivia runs on your own
host, with local game data and host controls built into the screen view.

Choose a deployment route and install its prerequisites first. Linux is the
primary host; Windows and Mac use Docker Desktop as an alternative.

## Choose your installation

| Route | Best fit | Start here |
| --- | --- | --- |
| Linux + Docker Engine | A home server or event computer | [Linux setup wizard](DEPLOYMENT.md) |
| Prebuilt container | Operators who want no checkout/build | [Container guide](CONTAINER.md); first publication pending |
| Windows or Mac + Docker Desktop | A personal laptop | [Desktop guide](DESKTOP.md) |

Choose one deployment method per installation. Source Compose, image Compose and
plain `docker run` use different volume names by default. Keep the same volume
and project identity when restarting or upgrading.

## Then run the setup wizard

Once Docker is running and the app is available, follow your deployment guide's
wizard instructions. Configure access and the host PIN, start the app, and try
the included demo before preparing your own quiz.

## Prepare, play, preserve

| Task | Guide |
| --- | --- |
| See what players and the host will see | [Game walkthrough](SCREENSHOTS.md) |
| Add questions, timers, scoring and images | [Question guide](QUESTIONS.md) |
| Back up, rehearse and operate the event | [Event-day runbook](OPERATIONS.md) |
| Recover a phone, screen or server | [Recovery during play](OPERATIONS.md#recovery-during-play) |
| Preserve one event and start the next | [New-event activation](QUESTIONS.md#next-event-preserve-the-previous-game) |
| Check automated, browser and platform coverage | [Test report](TESTING.md) |

## Maintain the project

[Contributing](../CONTRIBUTING.md) · [Security](../SECURITY.md) ·
[Keep private data out of releases](PUBLISHING.md) · [License](../LICENSE)

Application settings are saved by the wizard. Question banks and media remain
local, and SQLite is authoritative for game state. Never use a production game or
real participant data when following development, test or screenshot instructions.

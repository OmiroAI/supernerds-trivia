# Run the prebuilt container

[← Project README](../README.md) · [Documentation](README.md)

**Publication status:** the image is prepared for `kubja/supernerds-trivia`, but
its first Docker Hub publication is pending registry credentials. The pull/run
commands below become available after that release. Until then, use the
[Linux source setup](DEPLOYMENT.md), or build the image locally for testing.

Linux with Docker Engine is the primary host. Windows and Mac can use the same
image through Docker Desktop with Linux containers. No Node installation, source
checkout or compilation is needed when using the published image.

## Does an image need to be published?

| Route | What happens | App image publication needed? |
| --- | --- | --- |
| `./trivia start` or Windows/Mac Start launcher | Builds this checkout locally with Docker | **No** |
| `docker compose -f compose.yaml up -d --build` | Builds this checkout locally with Docker | **No** |
| `docker run … kubja/supernerds-trivia:latest` | Pulls our prebuilt image from Docker Hub | **Yes** |
| `docker compose -f compose.image.yaml up -d` | Uses our prebuilt image; no source build | **Yes**, unless you supply a local image via `TRIVIA_IMAGE` |

Source builds download public base images such as Node, but do not need our app
image to be published. Image-only users do not build or push anything; the
maintainer publishes the tested app image once per release. The commands support
that route already, while the first registry publication is still pending.

## Two commands: setup, then start

Run the wizard once. Docker creates the named volume if it does not exist:

```sh
docker run --rm -it -v trivia-data:/app/data kubja/supernerds-trivia:latest node scripts/container-setup.mjs
```

Enter the address players will use and a six-digit host PIN, or press Enter to
generate one. No configuration-file editing is required. Settings, sample
questions, images and SQLite state stay in `trivia-data` on your computer.

Start the app with that **same volume**:

```sh
docker run -d --name trivia --restart unless-stopped -p 127.0.0.1:3100:3100 -v trivia-data:/app/data kubja/supernerds-trivia:latest
```

For a private preview, choose `http://localhost:3100` in the wizard and open
**http://localhost:3100/screen**. Enter the PIN in host settings. `/play` is the
player view. The initial quiz is a synthetic demo; no official questions,
participant records, credentials or event photographs are in the image.

The commands use one line each and also work in PowerShell. On Linux, Docker
Engine must already be running and accessible to your user. On Windows/Mac, keep
Docker Desktop running. Keep the computer awake during an event.

## Let phones connect

The wizard sets the joining QR's URL. It does **not** open ports, install a proxy
or alter DNS; Docker and the reverse proxy control how that URL reaches the app.

### Trusted LAN, without a domain

Set the wizard URL to `http://YOUR-COMPUTER-LAN-IP:3100`. In the Start command,
replace `-p 127.0.0.1:3100:3100` with `-p YOUR-COMPUTER-LAN-IP:3100:3100`.
Phones must use the same trusted network. Allow the port on that network and do
not forward router ports. Plain HTTP does not encrypt PINs or registration data.

### Your existing reverse proxy

Keep the loopback port mapping and set the wizard URL to your HTTPS hostname,
for example `https://quiz.example.com`. Point a host-installed Caddy/Nginx proxy
to **`http://127.0.0.1:3100`** and forward WebSocket upgrades for `/ws`.
For a proxy running in Docker, put both containers on the same Docker network
and use **`http://trivia:3100`** instead. Serve at the hostname root, not a subpath.

### Cloudflare Tunnel, for mobile-data players

Set the wizard URL to your public HTTPS hostname. Use a Cloudflare Tunnel so no
incoming router ports are needed. The app and connector must share a Docker
network, with origin **`http://trivia:3100`**. Keep WebSockets enabled and bypass
caching for the trivia hostname. Preserve other website hostnames.

For Compose, download `compose.image.yaml` and `compose.tunnel.yaml` from this
repository into the same directory, then save the connector token in a private
`.tunnel.env` file as `TUNNEL_TOKEN=...`. This connector credential is separate
from the app's setup wizard. Run:

```sh
docker compose -f compose.image.yaml run --rm --no-deps trivia node scripts/container-setup.mjs
docker compose -f compose.image.yaml -f compose.tunnel.yaml up -d
```

Compose manages its own `trivia-data` volume with a project prefix. **Choose either
Compose or the raw Docker commands for one installation**; they do not use the
same volume by default. Do not switch between them assuming the data will follow.
Keep the Compose directory/project name stable. The existing
[Linux source wizard](DEPLOYMENT.md) remains available if you want it to manage
LAN/tunnel settings and the connector token for you.

## Stop, resume and reconfigure

```sh
docker stop trivia
docker start trivia
```

Saved progress remains. Pause a live question before stopping if its deadline
must not expire while offline. To change the app URL or PIN, stop the container,
rerun the setup command with the same volume, then start it again. Setup keeps
existing questions and player data. Changing the PIN revokes old host sessions.

Deleting/replacing a container keeps a named volume. **Deleting the volume loses
its settings, questions, media and game records.** Back up before an update/reset.

## Questions and images

To edit the seeded quiz locally, export the content directory:

```sh
docker cp trivia:/app/data/content ./trivia-content
```

Edit `trivia-content/game.json` and put photographs in `trivia-content/media/`.
The [question format](QUESTIONS.md) is unchanged: `questionImage` appears while
voting; `revealMedia` appears on reveal. Use `/media/filename.jpg` in question JSON.

Import your changes, restore ownership for the unprivileged application user,
and validate them:

```sh
docker cp ./trivia-content/. trivia:/app/data/content/
docker exec --user root trivia chown -R 1000:1000 /app/data/content
docker exec trivia node scripts/check-quiz.mjs data/content/game.json
```

For a not-yet-used lobby with the same quiz ID, restart to load the changes. Once
players have joined, the active bank is frozen. For a **new event**, give the
edited quiz a new ID, back up, stop the server and activate it:

```sh
docker stop trivia
docker run --rm -v trivia-data:/app/data kubja/supernerds-trivia:latest node scripts/container-new-game.mjs --server-stopped
docker start trivia
```

Activation preserves the previous event in SQLite and creates another database
backup before starting the next empty lobby. Do not use Reset to archive an event.
Keep exported question files and backups private and outside the source repository.

## Back up and update

Choose a unique backup filename for every event:

```sh
docker exec trivia node scripts/backup.mjs /app/data/my-event.sqlite
docker cp trivia:/app/data/my-event.sqlite ./my-event.sqlite
docker cp trivia:/app/data/content ./my-event-content
docker cp trivia:/app/data/settings.json ./my-event-settings.json
```

Store those together on a separate private disk. They contain player data, quiz
content and the host PIN. Optional private reports also need a separate copy of
`/app/data/reports`. Neither `docker pull` nor deleting a container backs up data.

After backing up, pull a tested version, stop/remove only the app container, and
rerun the Start command with the same volume and network options:

```sh
docker pull kubja/supernerds-trivia:latest
docker stop trivia
docker rm trivia
```

For an event, prefer a specific published version tag (for example `v1.0.0`) or
image digest instead of updating `latest` immediately before play. Never remove
`trivia-data`. Check `/health`, `/screen`, phone joining and saved progress after
an upgrade. For Compose, use its corresponding `pull` and `up -d` commands.

## Maintainers: build and publish

The Dockerfile explicitly copies runtime source, synthetic examples and public
assets. It does not copy the working directory, Git history, local content or
SQLite files. Existing source/Compose installations using `HOST_PIN`, `PUBLIC_URL`
and `QUIZ_PATH` still work; environment settings take precedence over volume settings.

To build locally:

```sh
docker build -t supernerds-trivia:local .
```

Use `supernerds-trivia:local` in the setup/run commands while the first public
release is pending. The image test uses a disposable named volume and synthetic
registration only:

```sh
TRIVIA_TEST_IMAGE=supernerds-trivia:local node scripts/smoke-image.mjs
```

Pull requests build and test both architectures without publishing or accessing
registry credentials. Pushes to `main` automatically publish `latest` and
`sha-<full-commit>` after those checks pass. Pushing a `vX.Y.Z` tag also publishes
that version. Publishing does not restart any installed app.

For Docker Hub publishing:

1. Create `kubja/supernerds-trivia` in Docker Hub with public visibility.
2. In this GitHub repository's **Settings → Secrets and variables → Actions**,
   add `DOCKERHUB_USERNAME` and `DOCKERHUB_TOKEN`. The account/token needs push
   access to that Docker Hub repository. Create a token in Docker Home → Account
   settings → Personal access tokens with Read & Write repository permission.
   A local `docker login` does not supply credentials to GitHub Actions.
   Never commit or paste the token in chat.
3. Open **Actions → Container CI and release → Run workflow** on `main`. Choose a new
   version such as `v1.0.0`. Leave Publish unchecked for a build/test rehearsal,
   or check it to publish after the checks pass.
4. The workflow tests the app and source privacy guard, builds and runs the image
   for `linux/amd64` and `linux/arm64` (ARM under emulation), then publishes that
   version and `latest`. Native macOS/Windows checks are still separate.
5. Verify an anonymous `docker pull`, run the published-image smoke test, and
   update the publication status in this guide and README.

The source repository can remain private while a clean image is public. Keep its
visibility unchanged until any historical participant-data cleanup is complete.
Docker documents this [multi-platform build/publish pattern](https://docs.docker.com/build/ci/github-actions/multi-platform/).

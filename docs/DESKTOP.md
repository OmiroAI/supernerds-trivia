# Windows and Mac — alternative deployment

[← Project README](../README.md) · [Documentation](README.md)

The primary route is [Linux with Docker Engine](DEPLOYMENT.md). This guide is the
alternative for people using Docker Desktop on Windows or Mac.

You need a computer that stays awake during the game, Docker Desktop, and this
repository. You do **not** need Node, Git, an Ubuntu terminal, or a paid server.
The first setup downloads software, so allow a few minutes and an internet connection.

## 1. Install Docker Desktop

- **Windows:** follow [Docker's Windows installation guide](https://docs.docker.com/desktop/setup/install/windows-install/).
  Enable its WSL 2 backend when prompted and restart Windows if requested.
  Use **Linux containers**, not Windows containers. You can run all the launchers
  from File Explorer; you do not need to type commands inside WSL.
- **Mac:** follow [Docker's Mac installation guide](https://docs.docker.com/desktop/setup/install/mac-install/).
  Choose the installer for Apple silicon or Intel, as appropriate.

Open Docker Desktop and wait until its engine is running.

## 2. Download and extract the app

On the [repository page](https://github.com/OmiroAI/supernerds-trivia), choose
**Code → Download ZIP**. If the repository is private, sign in with an account
that has access. Extract the whole ZIP into a normal local folder you will keep,
for example Documents/Trivia. On Windows, use **Extract All** first; do not run
files from inside the ZIP. Avoid cloud-synced folders for an active installation.

## 3. Run Setup, then Start

On **Windows**, open **`launchers/windows/`** inside the extracted app folder.
On **Mac**, open **`launchers/macos/`** inside the extracted app folder. Keep these launchers
inside the extracted repository; their paths locate the shared scripts and Compose files.

| Action | Windows: double-click | Mac: double-click |
| --- | --- | --- |
| Choose how people connect | `Setup Trivia.cmd` | `Setup Trivia.command` |
| Start or resume the app | `Start Trivia.cmd` | `Start Trivia.command` |
| Stop the app, keeping saved games | `Stop Trivia.cmd` | `Stop Trivia.command` |

Setup offers four choices:

| Choice | Who can join? | What you need |
| --- | --- | --- |
| **1. Only this computer** | Browsers on this computer | Nothing else; good for previewing |
| **2. Same Wi-Fi / LAN** | Phones on the same trusted network | Your computer's local IP address |
| **3. Internet, your own domain** | Phones on Wi-Fi or mobile data | Cloudflare domain and tunnel token |
| **4. Internet demo, no domain** | Anyone with the temporary link | Internet; no domain or account |

Setup asks for a local app port and a six-digit host PIN. Press Enter to keep the
default port and generate a PIN (or keep your existing one). Setup prints the PIN
when it creates or changes it. Keep it private. It also saves it in the
local `.env` file, so you can recover it later. Start checks the questions, starts
the containers and opens `/screen` in your browser. Expand **Host settings** and
enter the PIN. Touch **Sound** to enable audio. Players open `/play` or scan the QR.
Closing the terminal or browser does not stop the server; use **Stop Trivia**.

Start resumes saved progress. It never resets the game. If you want to take a
break during a question, use **Pause** on the screen before stopping the app;
otherwise an expired timer will reveal the answer when the app starts again.

## Same Wi-Fi, without a domain

Select **2** in Setup. Find your computer's **IPv4 address** in its active Wi-Fi or
Ethernet settings, for example `192.168.1.50`. Use that address, not `localhost`, a
VPN address, or a Docker/WSL adapter address. Accept port **8080** unless another
app uses it.

Start runs a Caddy reverse proxy. Your screen address will look like
`http://192.168.1.50:8080/screen`; the joining QR uses the same address. Allow
inbound TCP 8080 (or your chosen port) through the computer's firewall **on the
trusted private network only**. Do not open router ports.

Phones must join the same Wi-Fi. Mobile data cannot reach this address. Some guest
Wi-Fi networks block connections between devices. Plain HTTP does not encrypt
PINs or registrations: use it only on a trusted network. Choose the HTTPS tunnel
route for internet access. If the computer's IP changes, rerun Setup and Start.

## Internet with your own domain — recommended for an event

Use this route when players will use 4G/5G. You do not need an incoming router
port or a public IP address on your computer.

1. Add your domain to your Cloudflare account, or use one already managed there.
2. In Cloudflare's tunnel interface, create a **remotely managed Cloudflare Tunnel**.
3. Add a published application/public hostname, such as `quiz.example.com`.
   Set the service type to **HTTP** and its origin to **`trivia:3100`**
   (the complete URL is `http://trivia:3100`). Leave other website hostnames alone.
4. Copy the connector token from the connector installation instructions.
   Copy **only the token**, not the full Docker command. You will not run that
   command separately; Start Trivia runs the connector for you.
5. Run Setup, select **3**, enter `https://quiz.example.com`, then paste the token.
   The token is not echoed. It is stored locally in `.tunnel.env`, outside Git.
6. Run Start. Follow Cloudflare's hostname/DNS setup instructions if the hostname
   has not been created yet. Keep WebSockets enabled and bypass caching for this
   hostname. Test `/screen` and `/play` from a phone using mobile data.

The origin is `trivia`, **not `localhost`**, because both containers share a Docker
network. Host the app at the root of its own hostname, not under `/trivia`.
Setup does not create DNS records or change your Cloudflare account.
See [Cloudflare's tunnel setup documentation](https://developers.cloudflare.com/tunnel/get-started/).

## Internet demo, without a domain

Select **4**, then run Start. It starts a temporary Cloudflare Quick Tunnel,
finds its `https://…trycloudflare.com` address, and updates the joining QR
for you. Keep Docker Desktop and the computer running. Stop closes the tunnel.
**Each Start generates a new link**; share the current one.

Use this for a small demonstration, not a 200-player event. Cloudflare provides
no uptime guarantee for Quick Tunnels and limits them to 200 in-flight requests;
that is not a promise of capacity for 200 players.
[Quick Tunnel documentation and limits](https://developers.cloudflare.com/tunnel/get-started/quick-tunnels/).

## Add your questions and pictures

Setup creates **`local/game.json`** with a small example quiz. Edit it with a plain
text editor and place your pictures in **`local/media/`**. Both question pictures
and separate reveal pictures are supported. Use the
[question guide and examples](QUESTIONS.md). Start validates the file before
launching the app.

The active question bank is frozen once players join. Editing JSON does not
rewrite a game already in progress. Follow the question guide's **next event**
procedure to archive that game and activate a new bank.

## Saved games, updates and backups

Questions and media live in `local/`. Players, answers and game archives live in
a persistent Docker volume. **Stop does not delete that volume.** Setup keeps
existing questions and keeps the PIN unless you choose a new one. It backs up
prior connection settings to `backups/`.

Keep the installation folder, especially `.env`, `.tunnel.env` and `local/`.
New desktop installations record a unique `COMPOSE_PROJECT_NAME` in `.env`, which
keeps the same Docker volume even if you rename the folder. Older manual installs
keep their existing Compose project convention; do not rename those folders.

For an update, back up first, stop the app and replace the source files inside the
existing folder, keeping your local files. Do not delete Docker volumes, use
`docker compose down -v`, or factory-reset Docker Desktop. Moving to another
computer requires a database backup/restore as well as the local files; copying
only the source does not copy the Docker volume.
For a database backup while the app is running, open PowerShell (Windows) or
Terminal (Mac) in the app folder. Choose a new name each time:

```sh
docker compose exec trivia node scripts/backup.mjs /app/data/my-event-backup.sqlite
docker compose cp trivia:/app/data/my-event-backup.sqlite backups/my-event-backup.sqlite
```

Copy that backup plus `local/`, `.env` and `.tunnel.env` (if used) to a separate
private disk. These files contain participant data or secrets. On Mac, press
Command–Shift–period in Finder to show hidden files.
See [backup and restore instructions](OPERATIONS.md) for the manual restore procedure.

Run Setup again and then Start to change connection modes. Start removes obsolete
proxy/tunnel containers belonging to this installation. Existing installations
with an external `LOCAL_CONTENT_DIR` must use the [manual guide](DEPLOYMENT.md);
the wizard deliberately refuses to change their configuration.

## Troubleshooting

- **Docker is not ready:** open Docker Desktop, wait for the engine, then retry.
  On Windows, check that Linux containers are selected.
- **Mac will not open a `.command` file:** review the downloaded source first.
  In Terminal, type `bash `, drag `Setup Trivia.command` into the window and press
  Return. The same approach works for Start and Stop. Do not disable system-wide
  security protections.
- **Windows blocks scripts:** the `.cmd` launcher uses PowerShell's execution-policy
  override only for that process; it does not change your machine's policy. A
  managed computer may still block it; ask its administrator. Read the error in
  the launcher window before closing it.
- **Docker cannot share the folder:** allow the extracted folder in Docker Desktop's
  file-sharing settings if requested. Keep it on a local drive you can write to.
- **Port already in use:** rerun Setup and choose an unused local app port such as
  `3102`, then run Start. For LAN, choose a different Wi-Fi port too.
- **Phone cannot join:** check the selected route. `localhost` only works on the
  host computer. For LAN check Wi-Fi, IP and firewall; for a tunnel check the
  hostname, token and origin. Try the address printed by Start directly.
- **Computer sleeps:** disable sleep for the event and keep it connected to power.
  Automatic container restart cannot keep a sleeping computer online.

The launchers require no host Node installation. Their Bash and PowerShell paths
are exercised on Linux in isolated Docker projects; native Windows/macOS GUI
launches, firewall prompts and Docker Desktop file sharing still need verification
on those operating systems. See [test coverage](TESTING.md).

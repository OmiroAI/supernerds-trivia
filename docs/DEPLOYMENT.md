# Deploy on Linux

[← Project README](../README.md) · [Documentation](README.md)

For a prebuilt image without a source checkout, see the [container guide](CONTAINER.md).
Its first Docker Hub publication is pending credentials. This page covers the
source-based wizard and existing infrastructure.

Linux with **Docker Engine and the Compose plugin** is the primary deployment
route. A terminal or SSH session is enough; no desktop environment or host Node
installation is required. Windows/Mac users can use the
[alternative Docker Desktop launchers](DESKTOP.md).

## Install and start

Install Docker Engine and its Compose plugin using
[Docker's instructions for your Linux distribution](https://docs.docker.com/engine/install/).
Start the service and make sure your chosen user can run `docker info` and
`docker compose version`. Follow Docker's
[Linux post-installation instructions](https://docs.docker.com/engine/install/linux-postinstall/)
for service startup and user access. Use the same user to run setup and subsequent
commands so local file ownership stays consistent.

Install Git using your distribution's package manager, then:

```sh
git clone https://github.com/OmiroAI/supernerds-trivia.git
cd supernerds-trivia
./trivia setup
./trivia start
```

Alternatively, download and extract the repository ZIP and use `bash trivia setup`
and `bash trivia start` from the extracted folder. The first run downloads images
and builds the app. If the repository is private, GitHub access is required.

## Configure with the wizard

Normal setup requires **no manual configuration-file edits**. The wizard asks for:

1. **Access mode** from the table below.
2. **Local app port**, normally 3100, bound only to the host's loopback interface.
3. **Host PIN**: enter six digits, or press Enter to generate one. On subsequent
   runs, Enter keeps the existing PIN. Changing it invalidates old host sessions.
4. **Route-specific details**: LAN IP/port, or your HTTPS hostname and tunnel token.

| Mode | Who can join? | What the wizard needs |
| --- | --- | --- |
| 1 — Private preview | Only this computer | No additional details |
| 2 — Wi-Fi / LAN | Phones on the same trusted network | Computer's private IPv4 address; proxy port defaults to 8080 |
| 3 — Your domain / Cloudflare Tunnel | Phones on Wi-Fi or mobile data | HTTPS hostname and connector token |
| 4 — Temporary internet demo | Anyone with the temporary link | No domain or account; Start finds the URL automatically |

The wizard saves `.env` and, when needed, `.tunnel.env` locally, outside Git.
These are implementation/storage files; rerun `./trivia setup` to change settings,
then `./trivia start` to apply them. Existing questions, saved games and the
installation's volume identity are preserved. Old settings are backed up under
`backups/`. Setup never changes DNS, router settings or firewall rules.

For **LAN**, confirm the suggested IP belongs to the intended network, especially
when using a VPN. Check access from a phone on that Wi-Fi and allow the selected
proxy port only on the trusted network. Phones on mobile data cannot reach a
private LAN address. Plain HTTP does not encrypt PINs or registration data.

For **your domain**, first create a remotely managed tunnel in Cloudflare and a
public hostname such as `quiz.example.com`. Set its origin to **`http://trivia:3100`**,
keep WebSockets enabled, and bypass caching for that hostname. Paste only the
connector token into the wizard; Start runs the connector container. No incoming
router ports are needed. Keep your existing website's hostname/DNS unchanged.
See [Cloudflare's tunnel instructions](https://developers.cloudflare.com/tunnel/get-started/).

For a **temporary demo**, Start creates a Quick Tunnel and updates the joining QR.
Its public address changes on each Start. Quick Tunnels have no uptime guarantee
and a 200 in-flight-request limit; use a named tunnel for a real internet event,
especially one with 200 players.
[Cloudflare's Quick Tunnel limits](https://developers.cloudflare.com/tunnel/get-started/quick-tunnels/).

## Operate the server

```sh
./trivia start   # Validate questions, build and start; resume saved progress
./trivia stop    # Stop app and proxy/tunnel; keep the persistent volume
```

Start prints the full `/screen` and `/play` addresses. On a headless Linux server,
open the printed address from a reachable display/phone; `localhost` refers to the
server itself. A private preview on an SSH server is reachable with SSH forwarding,
for example `ssh -L 3100:127.0.0.1:3100 user@server` using the configured app port.
Open `http://localhost:3100/screen` on that SSH client while the session is active.
Use LAN/tunnel mode when inviting players.

Containers use `restart: unless-stopped`. Keep Docker enabled at boot and the
computer awake. Closing SSH does not stop the game. If you intentionally use Stop,
run Start to bring it back. Pause an active question before a planned shutdown;
otherwise its saved deadline may expire while offline.

The app listens on container port **3100**, whatever host port you choose.
`/health` returns `{"ok":true}`. See the [operations guide](OPERATIONS.md) for
backups, restore and event-day steps, and the [question guide](QUESTIONS.md) for
local quiz content and images.

## Advanced: manual Compose and existing proxies

The following recipes are optional for operators managing infrastructure directly.
They use explicit environment/configuration files instead of the wizard. For a
new manual installation, initialize the local files first:

```sh
docker run --rm --user "$(id -u):$(id -g)" -v "$PWD":/app -w /app node:24-bookworm-slim node scripts/setup.mjs
```

Use one method consistently. Wizard-managed installs should use `./trivia start`
to include the selected overlay automatically. Existing installations with an
external `LOCAL_CONTENT_DIR` must continue using manual Compose; the wizard
refuses to modify them. The manual examples below use port 80 for their LAN proxy,
while the wizard defaults to port 8080.

## Same Wi-Fi, no domain: Caddy reverse proxy

Find your computer's LAN address in its network settings, for example
`192.168.1.50`. Copy the example proxy configuration:

```sh
cp deploy/Caddyfile.lan local/Caddyfile
```

Set this in `.env`, substituting your actual IP:

```dotenv
PUBLIC_URL=http://192.168.1.50
```

Start the app and reverse proxy:

```sh
docker compose -f compose.yaml -f compose.proxy.yaml up -d --build
```

Open `http://192.168.1.50/screen` and let phones join via its QR code. Allow inbound
TCP port 80 through the computer's firewall **on the private network only**.
Wi-Fi client isolation may prevent phone-to-computer connections. Do not forward
router ports for this LAN setup. Plain HTTP is suitable only for a trusted network;
use public HTTPS for internet access. Host PIN and player data are otherwise
unencrypted on the LAN.

Already have a host-installed proxy? Point it to `127.0.0.1:3100` instead of
`trivia:3100`. The latter name works only inside the Docker Compose network.
The app must be served at the hostname root; `/trivia` subpath hosting is not
supported. A separate subdomain avoids breaking another website.

## Home computer + your domain: Cloudflare Tunnel

This is the preferred home-server route for players on mobile data. No incoming
router ports are needed. Use a domain in your Cloudflare account and create a
remotely managed tunnel. Add a public hostname, such as `quiz.example.com`, with
origin **`http://trivia:3100`**. Keep any existing website's DNS/routing unchanged.

Save the connector token in a local `.tunnel.env` file:

```dotenv
TUNNEL_TOKEN=your-connector-token
```

Set `PUBLIC_URL=https://quiz.example.com` in `.env`, then:

```sh
chmod 600 .env .tunnel.env
docker compose -f compose.yaml -f compose.tunnel.yaml up -d --build
```

Use the tunnel setup UI's hostname/DNS instructions. Bypass caching for this
hostname and leave WebSockets enabled. Do not expose port 3100 publicly or commit
the connector token. The connector and app share the Compose network, so the
origin hostname is `trivia`, not `localhost`.

Cloudflare documentation: [create a tunnel](https://developers.cloudflare.com/tunnel/get-started/).

## Public server + domain: Caddy HTTPS

Use this when the computer already is a publicly reachable server. Point your
chosen hostname's A/AAAA record to that server, and permit inbound TCP 80 and 443.
Do not apply those router-port changes to a home server; use the tunnel instead.

```sh
cp deploy/Caddyfile.domain local/Caddyfile
```

Replace `quiz.example.com` inside `local/Caddyfile` with your hostname. Set
`PUBLIC_URL=https://your-hostname` in `.env`, then:

```sh
docker compose -f compose.yaml -f compose.proxy.yaml up -d --build
```

Caddy obtains and renews the certificate. Its persistent volumes store certificate
state. Ports 80/443 must not already be occupied by another proxy. If you already
run Caddy or Nginx, add a route there instead of starting a second proxy.

Caddy's [`reverse_proxy`](https://caddyserver.com/docs/caddyfile/directives/reverse_proxy)
handles WebSocket upgrades. See [automatic HTTPS](https://caddyserver.com/docs/automatic-https)
for certificate and reachability requirements. An Nginx example, including the
upgrade headers, is provided at `deploy/nginx.conf.example`.

## External demo without your own domain

Install `cloudflared`, leave the local Docker app running, and run on the host:

```sh
cloudflared tunnel --url http://localhost:3100
```

Copy the generated `https://...trycloudflare.com` address into `PUBLIC_URL` in
`.env`, then run `docker compose up -d trivia`. Keep the tunnel terminal running.
Now phones can use the temporary HTTPS URL over mobile data.

This is for a demo, **not the 200-player event setup**. Quick Tunnels have no
uptime guarantee, allow at most 200 in-flight requests, and their URL changes
between runs. For a real internet event, use a stable domain/tunnel or an existing
public host. See [Cloudflare's Quick Tunnel limits](https://developers.cloudflare.com/tunnel/get-started/quick-tunnels/).

## Check before inviting people

- Open `/health`, `/screen` and `/play` from another device.
- Check the QR code opens the public/LAN address, not `localhost`.
- Submit and change a practice answer, wait for reveal, then refresh both devices.
- Confirm the browser's connection indicator returns to Connected after a brief
  network interruption. The reverse proxy must forward `/ws` WebSocket traffic.
- Test audio with a touch on the shared screen; browsers require a user gesture.

If a proxy returns 502, check `docker compose logs --tail=50 trivia` and its origin
address. If only live updates fail, check WebSocket headers and proxy timeouts.

# Deploy on your own computer

For **Windows and Mac**, start with the [desktop setup guide](DESKTOP.md). Its
Setup/Start/Stop launchers handle the Compose commands and joining URL for you.
This page covers manual deployments and existing reverse proxies.

Start with the README's manual Docker setup. The app listens on container port **3100**.
Open `/screen` on the shared display and `/play` on phones. `/health` should return
`{"ok":true}`. Keep the computer awake and disable automatic sleep for the event.

Choose the address first, set `PUBLIC_URL` in `.env`, and run `docker compose up -d`.
It must be the address **players** can reach, with no `/play` suffix. It controls
the joining QR code. Phones on 4G/5G cannot reach your computer's private LAN IP.

| Situation | Use |
| --- | --- |
| Trying it on one computer | `http://localhost:3100` |
| Everyone on the same trusted Wi-Fi, no domain | LAN reverse proxy below |
| Home computer, own domain, players on mobile data | Cloudflare Tunnel below |
| Public server with a domain | Caddy HTTPS below |
| Quick external demo, no domain/account | Temporary Quick Tunnel below |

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

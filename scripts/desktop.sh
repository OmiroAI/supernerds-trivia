#!/bin/bash
# Shared Linux/macOS runner. Compatible with macOS Bash; no host Node needed.
set -euo pipefail
root=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
cd "$root"
action=${1:-start}
if ! command -v docker >/dev/null 2>&1; then
  echo 'Install Docker Engine with Compose on Linux, or Docker Desktop on Mac, then retry.' >&2; exit 1
fi
if ! engine=$(docker info --format '{{.OSType}}' 2>/dev/null); then
  echo 'Docker is not reachable. Start the Docker service and check your access to it; on Mac, open Docker Desktop.' >&2; exit 1
fi
if [ "$engine" != linux ]; then echo 'Switch Docker Desktop to Linux containers and retry.' >&2; exit 1; fi
docker compose version >/dev/null
helper() { docker run --rm --user "$(id -u):$(id -g)" -v "$root:/work" -w /work node:24-bookworm-slim node "$@"; }
if [ "$action" = setup ]; then
  hint=''
  if [ "$(uname -s)" = Darwin ]; then
    interface=$(route -n get default 2>/dev/null | awk '/interface:/{print $2}' || true)
    hint=$(ipconfig getifaddr "${interface:-en0}" 2>/dev/null || true)
  elif command -v ip >/dev/null 2>&1; then
    hint=$(ip -4 route get 1.1.1.1 2>/dev/null | awk '{for(i=1;i<=NF;i++)if($i=="src"){print $(i+1);exit}}' || true)
  fi
  docker run --rm -it --user "$(id -u):$(id -g)" -e "TRIVIA_HOST_IP=$hint" -v "$root:/work" -w /work node:24-bookworm-slim node scripts/desktop-setup.mjs
  exit 0
fi
mode=$(helper scripts/desktop-config.mjs mode)
project=$(helper scripts/desktop-config.mjs project)
args=(--env-file .env -f compose.yaml)
if [ -n "$project" ]; then args+=(-p "$project"); fi
case "$mode" in
  lan) args+=(-f compose.lan.yaml);;
  tunnel) args+=(-f compose.tunnel.yaml);;
  demo) args+=(-f compose.demo.yaml);;
  local) ;;
  *) echo 'Run ./trivia setup (or Setup Trivia) to select a valid connection mode.' >&2; exit 1;;
esac
compose() { docker compose "${args[@]}" "$@"; }
if [ "$action" = stop ]; then
  compose down --remove-orphans
  echo 'Trivia stopped. Saved games and questions are kept. Run ./trivia start (or Start Trivia) to resume.'
  exit 0
fi
if [ "$action" != start ]; then echo 'Use setup, start or stop.' >&2; exit 1; fi
echo 'Checking questions and starting Trivia. The first build can take a few minutes...'
compose build trivia
compose run --rm --no-deps trivia node scripts/check-quiz.mjs local/game.json
if [ "$mode" = demo ]; then
  compose up -d --remove-orphans trivia
  compose up -d --no-deps --force-recreate quick-tunnel
  echo 'Waiting for a temporary public address...'
  url=''
  for attempt in $(seq 1 30); do
    url=$(compose logs --no-color --tail=100 quick-tunnel 2>&1 | grep -Eo 'https://[a-z0-9-]+\.trycloudflare\.com' | tail -1 || true)
    if [ -n "$url" ]; then break; fi
    sleep 2
  done
  if [ -z "$url" ]; then echo 'No demo address was received. Check your internet connection and run Start again, or choose another mode.' >&2; exit 1; fi
  helper scripts/desktop-config.mjs demo-url "$url" >/dev/null
  compose up -d --no-deps trivia
else
  compose up -d --remove-orphans
fi
echo 'Waiting for the app to be ready...'
ready=false
for attempt in $(seq 1 30); do
  if compose exec -T trivia node -e "fetch('http://localhost:3100/health').then(r=>{if(!r.ok)process.exit(1)}).catch(()=>process.exit(1))" >/dev/null 2>&1; then ready=true; break; fi
  sleep 2
done
if [ "$ready" != true ]; then compose logs --tail=25 trivia; echo 'Startup failed. Your saved game is retained.' >&2; exit 1; fi
url=$(helper scripts/desktop-config.mjs url)
echo "Host screen: $url/screen"
echo "Players:     $url/play"
echo 'Use the host PIN from Setup / .env. Keep this computer awake and Docker running.'
if [ "$mode" = local ]; then echo 'This address works only on this computer. Run Setup to enable phone access.'; fi
if [ "$mode" = lan ]; then echo 'Phones must use the same trusted Wi-Fi. Allow the selected port on private networks in the firewall.'; fi
if [ "$mode" = tunnel ]; then echo 'If the public address does not load, check your Cloudflare hostname and tunnel origin (http://trivia:3100).'; fi
if [ "${TRIVIA_NO_BROWSER:-0}" != 1 ]; then
  if [ "$(uname -s)" = Darwin ]; then open "$url/screen" || true
  elif [ -n "${DISPLAY:-}${WAYLAND_DISPLAY:-}" ] && command -v xdg-open >/dev/null 2>&1; then xdg-open "$url/screen" >/dev/null 2>&1 || true; fi
fi

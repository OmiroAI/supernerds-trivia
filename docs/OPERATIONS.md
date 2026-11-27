# Backups, recovery and event day

[← Project README](../README.md) · [Documentation](README.md)

Use this runbook for a source/Compose installation. For raw Docker containers,
use the [image guide's backup and update commands](CONTAINER.md#back-up-and-update).
The recovery behavior is the same for both routes.

## Event-day checklist

| When | What to do |
| --- | --- |
| Before doors open | Rehearse with the actual display and a phone. Check QR joining, saved-vote feedback and sound. |
| Before starting | Back up. Plug the host into power, disable sleep, open `/screen` and unlock host controls. |
| During play | Let the timer reveal answers, then tap **Next**. Use **Pause** if interrupted. |
| After the winner | Make a final backup before resetting or activating another event. |

The **H** key hides/shows the host bar. Touch controls remain at the bottom.
Corrections recompute scores; revisiting a question does not award duplicate points.
Email lookup helps locate a registration, but is not proof of identity. Use a
recovery code or verify the person before host-assisted recovery.

## What is saved

SQLite is authoritative. `game.sqlite` stores the active state, registered players,
credentials/recovery hashes, answers, corrections, consent, focus signals and
archived games. Docker stores it in the project's `trivia-data` named volume.
Questions are also frozen into SQLite once an event is in use. Your editable
question file and images live separately in `local/`.

Keep the same Compose project/directory name when restarting an event. A different
project name creates a different volume and may look like an empty game.
**Do not run `docker compose down -v`**: it deletes the persistent volume.

## Back up before an event, reset, update or new game

The following creates a consistent backup while the app is running. Choose a
new filename each time; an existing backup is never overwritten by this command.

```sh
mkdir -p backups
docker compose exec trivia node scripts/backup.mjs /app/data/event-backup.sqlite
docker compose cp trivia:/app/data/event-backup.sqlite backups/event-backup.sqlite
```

Also preserve your local question files, images, environment and any reports:

```sh
umask 077
tar -czf backups/event-files.tar.gz .env local
docker compose cp trivia:/app/data/reports backups/reports
```

The report-copy command is optional and will fail harmlessly if no reports exist.
Keep backup directories private. Full databases include emails and authentication
hashes. Copy backups to a separate private disk/location; two folders on one
computer do not protect against disk failure. Backups are ignored by Git.

## Restore

Stop the app before replacing its database. First back up the newer state if it
might be needed. Place the chosen database at `backups/restore.sqlite`:

```sh
docker compose stop trivia
docker compose run --rm --user root --entrypoint sh -v "$PWD/backups":/restore:ro trivia -c 'cp /restore/restore.sqlite /app/data/game.sqlite && rm -f /app/data/game.sqlite-wal /app/data/game.sqlite-shm && chown "$APP_UID:$APP_GID" /app/data/game.sqlite && chmod 600 /app/data/game.sqlite'
docker compose up -d trivia
```

Restore the matching `local/` files from your file backup too, especially images.
Keep the same host PIN to retain existing host sessions. Verify `/health` and the
restored phase before allowing answers. A running timer retains its deadline and
reveals immediately if that deadline has passed; pause before a planned shutdown.

Very old databases from before the game archive schema need their archived app
version. The public release refuses to silently replace unrecognized legacy data.

## Recovery during play

- **Phone refresh:** saved votes and identity restore from the server and browser
  credential. A confirmed vote survives network loss.
- **New phone:** use the recovery code. The previous device loses submission access.
- **Screen refresh/container restart:** current phase, reveals and scores restore.
- **Network interruption:** wait for Connected, then check the saved-answer message.
- **Emergency manual tally:** pause, record answers on paper, then use host answer
  corrections/points when the network returns. Do not edit a running SQLite file.

## Health, logs and updates

```sh
docker compose ps
docker compose logs --tail=100 trivia
curl -fsS http://localhost:3100/health
```

For a wizard-managed installation: back up, `git pull`, then `./trivia start`.
For manual Compose: back up, pull the source, then run `docker compose up -d --build`
with the same tunnel/proxy overlays you used originally.
Do not run two application processes against the same database.

## Private reports

Reports are optional local artifacts under `data/reports/<event-id>/` in the
volume. The public source contains no participant reports or classifier results.
`/reports/` prompts for the host PIN and lists installed report folders. Every
report/export route checks the host session and uses private/no-store headers.
Only approved filenames (REPORT.html, analysis/event JSON, CSV exports and related
notes/preview) are served. Never put raw databases in this directory.

For an existing trusted report folder on your machine:

```sh
docker compose exec trivia mkdir -p /app/data/reports/my-event
docker compose cp local/private-report/. trivia:/app/data/reports/my-event/
docker compose exec --user root trivia sh -c 'chown -R "$APP_UID:$APP_GID" /app/data/reports'
```

Only install HTML reports from trusted sources: their JavaScript runs on the app's
origin. Keep reports outside `local/media/`. Use **Lock report** after viewing on a
shared computer. No automatic cheating verdict is part of the game.

# Backups, recovery and event day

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

## Event-day checklist

1. Validate `local/game.json` and run a separate rehearsal.
2. Set the correct public URL, check QR joining on a phone, and back up.
3. Stop the computer sleeping; plug in power and test display audio.
4. Open `/screen`, enter the host PIN, and display the lobby.
5. Start voting, then advance after each reveal. Use **Pause** if interrupted.
6. Save a final backup before resetting anything or preparing another event.

The H key hides/shows the host bar. Touch controls remain at the bottom. The
host can lock early, reveal, revisit questions, correct answers and adjust points.
Email lookup helps find a registration but is not proof of identity. Use recovery
codes or verify the person before host-assisted recovery.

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

To update: back up, `git pull`, then `docker compose up -d --build`. Include the
same `-f compose.tunnel.yaml` or `-f compose.proxy.yaml` overlay if you use it.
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

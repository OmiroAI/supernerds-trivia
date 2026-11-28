# Working on SuperNerds Trivia

Keep changes small and easy to operate. This is a single-process Node.js 24 app
with SQLite, native WebSockets and a plain browser UI. Avoid new infrastructure
or dependencies unless the task needs them.

## Source and event data

- Inspect Git status and the diff first; preserve unrelated work.
- Treat every tracked file and commit as public. Never commit participant data,
  official question banks, event media, databases, reports, credentials or private
  deployment details. Use synthetic players and the sample quiz for tests.
- Runtime questions and visuals belong in local content or the persistent Docker
  volume. Preserve existing games, snapshots and backups when changing formats.
- Keep the Dockerfile's explicit copy list. Never copy an entire working directory
  or live application image into a public release.
- Do not change repository visibility or rewrite history as routine maintenance.
  Read `docs/PUBLISHING.md` before any public-source release.

## Changes and verification

- Read the relevant guide under `docs/`; update it when behavior or setup changes.
- Keep answers secret until reveal, verify host operations on the server, and
  preserve recovery and idempotent scoring. Test gameplay changes with the existing
  automated tests and browser rehearsal where relevant.
- Run `npm ci`, `npm test` and `npm run check:public` before pushing. Review the
  diff for private information the automated guard cannot recognize.
- Enable the push guard with `git config core.hooksPath .githooks`.
- For image changes, build the Dockerfile and run
  `TRIVIA_TEST_IMAGE=<local-tag> node scripts/smoke-image.mjs`.
  Tests must use disposable data, never a live event volume.

## Docker CI and releases

`.github/workflows/image.yml` builds and smoke-tests Linux AMD64 and ARM64
(ARM under emulation), including setup, voting and recovery after restart.
Pull requests only test. Pushes to `main` publish tested images to
`kubja/supernerds-trivia:latest` and `sha-<full-commit>`; `vX.Y.Z` tags also
publish that version. Manual runs on `main` can rehearse or publish a version.

Publishing needs repository Actions secrets `DOCKERHUB_USERNAME` and
`DOCKERHUB_TOKEN` with Docker Hub push access. A local `docker login` does not
configure GitHub runners. Never print credentials or copy local login tokens
into CI. See `docs/CONTAINER.md` for the release procedure.

After a requested push, check Actions and report failures honestly. Verify a
published image can be pulled anonymously. Publishing an image does not update
running installations: production deployment and data migration are separate
operations, performed only within the user's authorized scope.

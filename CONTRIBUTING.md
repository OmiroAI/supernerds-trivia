# Contributing

[README](README.md) · [Documentation](docs/README.md)

This is a focused live-event trivia app. Improvements should make joining,
voting, presenting or recovering a game easier without adding infrastructure
that a small event does not need.

## Work locally

Use Node 24 or newer, or the [Docker setup](docs/DEPLOYMENT.md). With Node:

```sh
npm ci
npm run setup
npm test
npm start
```

Use the synthetic example bank and invented player details. Keep your own
questions in `local/`; do not commit participant data, real event exports,
credentials, databases or third-party photographs.

## Before a pull request

1. Explain the problem and the resulting behavior in plain language.
2. Run `npm test`. For gameplay or layout changes, run the
   [browser rehearsal](docs/TESTING.md#full-browser-rehearsal) and check phone widths.
3. Stage only intended source changes, then run `npm run check:public`.
4. Review the diff, especially screenshots. The guard cannot recognize personal
   information pasted into otherwise ordinary source or image files.
5. Update the relevant guide when setup, operation or data storage changes.

Enable the local push guard once:

```sh
git config core.hooksPath .githooks
```

Avoid new dependencies unless they solve a clear problem. Prefer server-authoritative
state, transactional changes, idempotent operations and recoverable deployments.
Do not test against the live event or share its credentials in issues.

## Bug reports

Include expected behavior, what happened, browser/OS and the deployment route.
Use a small synthetic reproduction. Remove emails, recovery codes, host PINs,
tokens and private question content from logs or screenshots before sharing them.
Report security issues through the [private security process](SECURITY.md).

# Keep event data out of the repository

[← Project README](../README.md) · [Documentation](README.md)

Store private content only in `local/`, the SQLite volume and private backup
locations. `examples/game.json` is deliberately synthetic. Event photos, official
question banks, results, emails, consent exports, databases and secrets must never
be added to the tracked source tree or container image.

Enable the local push guard once per checkout:

```sh
git config core.hooksPath .githooks
```

It works with local Node or Docker and blocks known private file paths before
they leave your computer. CI runs the same check. Before a push:

```sh
git add <specific-source-files>
npm run check:public
git diff --cached --stat
git diff --cached
```

The push guard and CI check reject known private directories, databases, CSVs,
archives, symlinks, non-example JSON banks and unapproved image/font files. Six explicitly named
`docs/screenshots/*.png` captures are allowed after visual review; they must come
from the synthetic demo, never a real event. They
check the index and reachable history, so merging old private commits is blocked. It cannot identify arbitrary personal data pasted into
an otherwise ordinary source file. Review every change.

Deleting a tracked file does not delete earlier commits containing it. If a
repository ever contained participant information or credentials, do not simply
change its visibility to public. Back up the private history and data separately,
then create clean history. Hosted providers may retain old commits, pull-request
refs, caches or artifacts after a force-push; arrange their removal before public
release, or recreate the repository after preserving everything that matters.
Keep the repository private while that work is pending. Rotate any exposed secrets.

Provider guidance: [removing sensitive data from GitHub](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/removing-sensitive-data-from-a-repository).

## Container distribution

The [container release guide](CONTAINER.md#maintainers-build-and-publish) covers
Docker Hub credentials, automatic publishing from `main`, version tags and manual releases. Only current
whitelisted runtime files go into the image; no Git history, private databases or
official quiz content. Publishing a clean image does not change source-repository
visibility or resolve historical GitHub data retention.

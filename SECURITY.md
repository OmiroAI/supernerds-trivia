# Security and private data

[README](README.md) · [Documentation](docs/README.md)

## Report a vulnerability privately

Use the repository's **Security → Report a vulnerability** action when available.
If it is unavailable, contact the maintainer privately through their GitHub profile
before sharing details. Do not put an exploit, credential or participant record
in a public issue. Include affected versions, a minimal synthetic reproduction
and the impact. This community project has no guaranteed response-time commitment.

## Deployment boundaries

- Host actions and private reports require a server-validated host session.
- Player credentials and recovery codes authorize a specific registration;
  a successful transfer revokes the previous device's submission access.
- The app's API does not return unrevealed correct answers to player clients.
- Media URLs are public. Do not store reports, emails or other private records
  in the media directory or assume image filenames are access controls.
- Use HTTPS for internet access. LAN HTTP is for trusted networks only.
- Keep the host PIN, tunnel token, settings files, backups and SQLite volume private.

Email collection and optional update consent are event features, not an email
service. Organizers control retention, exports and access to their own server.
Focus/tab-change signals are incomplete observations, not proof of cheating.

## Source and releases

The source contains synthetic examples and demo-only screenshots. Official game
archives and participant data are excluded from Git and container builds. Enable
the push guard and follow the [publication safeguards](docs/PUBLISHING.md).
Never make an old private repository public solely because its current tree looks
clean; reachable history, cached commits and hosted artifacts need review too.

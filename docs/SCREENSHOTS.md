# How the game works

[← Project README](../README.md) · [Documentation](README.md)

These are screenshots of the running app, captured with Playwright from a separate
demo installation. Player names are fictional; the astronomy question is a public
sample, separate from the official quizzes. The QR codes point to an example
domain; recovery codes belong only to the disposable demo.
No official quiz, participant record or third-party event image appears here.

## Gather the room

The shared screen shows the joining QR, avatars and the host's compact control
bar. Players scan the QR and register on their phones; the host stays in the
screen view. Each registration is one player or one team sharing a phone. Keep
the recovery code so a lost session can be resumed on another device.

![Lobby with five fictional teams and a joining QR code](screenshots/lobby.png)

## Open voting

The question, four choices and timer share the screen. A smaller QR remains
available for people who need to rejoin. Voting opens as soon as the host starts
the question. Players can discuss and change their selection until answers lock;
there is no speed bonus. The host can pause or lock early.

![Shared question screen with a timer and compact host controls](screenshots/question.png)

## Save an answer, then see the result

A saved vote turns blue and gets explicit confirmation. On reveal, a correct
selection turns green and the total score updates. Incorrect selections turn red. Timer expiry locks and reveals automatically;
the host chooses when to move to the next question.

| Saved vote | Correct answer |
| --- | --- |
| <img src="screenshots/phone-vote.png" alt="Phone with a saved Venus vote highlighted in blue" width="300"> | <img src="screenshots/phone-result.png" alt="Phone with the correct Venus vote highlighted in green and one point awarded" width="300"> |

## Reveal and compare

The shared screen highlights the correct answer, shows the distribution and adds
a short explanation. Questions can also have reveal photographs or illustrations
supplied by the event organizer. Each correct answer earns the configured points;
an unscored warm-up lets everyone practice first.

The sample answer is **Venus**: a rotation takes about 243 Earth days, while its
orbit takes about 225. The question deliberately says “spin once” to distinguish
rotation from the sunrise-to-sunrise solar day. [Source: NASA](https://science.nasa.gov/venus/venus-facts/).

![Reveal slide showing the correct choice, vote distribution and explanation](screenshots/reveal.png)

## Show the rankings

Rankings appear at the milestones configured for the quiz. Tied scores share a
rank. Final rankings follow the last question. The host advances when the room
is ready; players can always see their own position when rankings are released.

![Leaderboard showing two demo players tied in first place](screenshots/leaderboard.png)

## Recover without starting over

Refreshing a phone or the screen restores the current server state. A saved vote
stays saved through a network interruption or container restart. A recovery-code
transfer moves a registration to the new device and revokes the previous one.
Pause before a planned shutdown so a running question's deadline does not expire
while offline. See the [event-day runbook](OPERATIONS.md) for recovery and backups.

## Reproduce the screenshots

Use the isolated fixture and commands in the [testing guide](TESTING.md#documentation-screenshots).
The capture script refuses any target other than an empty `screenshot-demo` game.
Only these six reviewed PNG files are permitted by the publication guard; do not
replace them with live-event captures.

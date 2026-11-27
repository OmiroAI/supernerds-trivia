# A tour of the game

[← Project README](../README.md) · [Documentation](README.md)

These are screenshots of the running app, captured with Playwright from a separate
demo installation. All player names and questions are synthetic. The QR codes
point to an example domain; recovery codes belong only to the disposable demo.
No official quiz, participant record or third-party event image appears here.

## Gather the room

The shared screen shows the joining QR, avatars and the host's compact control
bar. Players need a browser on their phone; the host stays in the screen view.

![Lobby with five fictional teams and a joining QR code](screenshots/lobby.png)

## Open voting

The question, four choices and timer share the screen. A smaller QR remains
available for people who need to rejoin.

![Shared question screen with a timer and compact host controls](screenshots/question.png)

## Save an answer, then see the result

A saved vote turns blue and gets explicit confirmation. On reveal, a correct
selection turns green and the total score updates. Incorrect selections turn red.

| Saved vote | Correct answer |
| --- | --- |
| <img src="screenshots/phone-vote.png" alt="Phone with saved Alpha vote highlighted in blue" width="300"> | <img src="screenshots/phone-result.png" alt="Phone with correct Alpha vote highlighted in green and one point awarded" width="300"> |

## Reveal and compare

The shared screen highlights the correct answer, shows the distribution and adds
a short explanation. Questions can also have reveal photographs or illustrations
supplied by the event organizer.

![Reveal slide showing the correct choice, vote distribution and explanation](screenshots/reveal.png)

## Show the rankings

Rankings appear at the milestones configured for the quiz. Tied scores share a
rank. Final rankings follow the last question.

![Leaderboard showing two demo players tied in first place](screenshots/leaderboard.png)

## Reproduce the screenshots

Use the isolated fixture and commands in the [testing guide](TESTING.md#documentation-screenshots).
The capture script refuses any target other than an empty `screenshot-demo` game.
Only these six reviewed PNG files are permitted by the publication guard; do not
replace them with live-event captures.

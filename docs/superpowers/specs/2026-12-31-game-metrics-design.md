# Daily game metrics — design

Date: 2026-12-31
Status: approved 2026-12-31

## Intent

The metrics page shows how the dictionary is used, but nothing about the daily
game at `/play`. The owner wants to see how many people play and how hard each
round is.

## Goals

A "Daily game" box on `/metrics`, in the existing day, week and month views:

```
Daily game                          by the player's date
Plays 24 · Perfect games 3

            Solved in                        Avg
            1    2    3    4   Lost  Solved  guesses
Round 1     9    6    4    2    2     91%     2.0
Round 2     3    4    5    3    6     71%     2.5
```

| Number | Counted as |
| --- | --- |
| Plays | Once per game, at the first answer submitted in either round. Skips and answers stopped in the browser don't count. |
| Perfect games | Both rounds solved on the first attempt. |
| Solved in 1–4, Lost | Each finished round, by the attempt it was solved on. Skips use up attempts, so skipping to the end is a loss. |
| Solved (success rate) | Solved rounds out of finished rounds. Abandoned rounds are left out. |
| Avg guesses | Average attempt a round was solved on. Lost rounds are left out: they already lower the success rate. |

Rates and averages with nothing to count show "—". Week and month views add up
the counts first, then work out the rates and averages.

## Dates

- Game counts go under **the day sent with the attempt**, the player's own
  date, because it decides which words they get. Other metrics stay on the
  server's date.
- **The submission endpoint (POST `/api/play`) refuses a day more than one
  calendar day before or after the server's current date**, with status 422.
  Nothing is judged or counted.
- "24 hours" is applied to calendar dates because the browser sends a date
  without a time. The server's date is taken in UTC for this check, whatever
  its own time zone: every time zone on Earth is within one day of UTC, so no
  one with a correct clock is refused.
- GET, which loads a round, is unchanged.

The page has to handle a refusal, since retrying can't help:

- The game is from an earlier day, such as an unfinished one in a tab left open
  for days: today's game replaces it, with the message "That game was from
  another day. Here are today's words."
- The game matches the device's date, so the device's clock is wrong: "Your
  device's date looks wrong. Correct it, then try again." The attempt isn't
  used.

## How it works

- The server keeps nothing about players, so the browser sends two yes/no flags
  with each attempt: whether an answer was already submitted in this game, and
  whether round 1 was solved on the first attempt. Both come from the saved
  game. They are optional, so pages open during a deploy keep working. Without
  them, rounds are counted but plays and perfect games are not.
- After judging an attempt, the endpoint records what happened through the
  existing telemetry: a play, a finished round, a perfect game.
- Redis gets one more hash per day, `eowon:m:<day>:game`, holding only totals.

## Constraints and anti-goals

- Metrics never slow down or break the game. Recording is fire-and-forget, as
  for searches, and does nothing without `REDIS_URL`.
- No identifiers, and no guesses stored. The README's privacy wording is
  updated to mention the daily totals.
- No new dependencies.

## Accepted limits

- Counting starts at deployment.
- Counts are approximate. A retry after a dropped connection, or a round
  restarted by a word list update, can count twice. Made-up requests can too.
- A day's numbers can keep changing for some hours after the server's midnight,
  and players ahead of the server's date appear once it catches up.

## Non-goals

Charts, most common wrong answers, numbers per word, and counting people who
open the game without answering.

## Approaches

1. **Record on the server at each attempt, with two flags from the browser
   (chosen).** Counts abandoned games and reuses the existing telemetry.
2. **The browser reports once when the game ends.** Simpler to count, but misses
   everyone who stops partway, and needs another endpoint.
3. **The server remembers players.** The most exact, but needs an identifier,
   which the app has promised not to have.

## Left to the builder

Names of the flags, events and hash fields, and the exact table styling, in
keeping with the existing metrics page.

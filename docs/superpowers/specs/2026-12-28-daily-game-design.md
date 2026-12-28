# Daily word game — design

Date: 2026-12-28
Status: awaiting approval

## Intent

A short daily game at `/play`: given one Hanja and an English meaning, write the
Korean word. It exists for its own sake, as an entertaining daily check-in that
passively builds vocabulary. Quick, friendly, forgiving.

## Non-goals and anti-goals

- No accounts, leaderboard, streaks, sharing, archive or replay.
- Not cheat-proof: clearing browser storage allows a replay. Accepted.
- Must not mark a reasonable answer wrong without a way to accept it.
- Must not call krdict's API.

## The game (owner's rules)

One puzzle a day, by the visitor's local date, the same for everyone. Four
attempts. On each one the player answers or skips. A wrong answer or a skip uses
the attempt and shows the next hint.

    어원 語源
    ------------------------------------
                 親  친
        intimate; relatives; parents

    Using this character, write "kindness; hospitality"

    Attempt 1   (no hint)
    Attempt 2   [  ] [  ]           number of syllables
    Attempt 3   [친] [  ]           + where the character is
    Attempt 4   [친] [ㅈ]           + first consonant of the others

    [ your answer          ] [Guess] [Skip]

    Earlier tries: 친애 · skipped

- **Canonical answer and alternates:** hints always follow the canonical word.
  An alternate also wins, and the summary shows both.
- **Summary**, after a win or the fourth attempt:

      Solved on attempt 3 of 4        (or: Not this time)
      친절  親切   kindness; hospitality
      親 친  intimate; relatives; parents
      切 절  cut, mince, slice, carve
      Your answer / also accepted: …
      Come back tomorrow for a new word.

  The word links to its search page. Each Hanja has its own color, as elsewhere.
- **Coming back the same day** shows the summary.

## Page

- `/play` has the site header and the game only: no search box, no recent
  searches, no Hanja of the day.
- The home page gets a "Play today's word" link in its header (my call).

## Approaches

- **A. Check guesses in the browser.** Instant and simplest, but the answer is
  in the page.
- **B. Check guesses on the server (chosen by the owner).** The answer stays out
  of the page. Each guess needs the network.
- Live puzzles from krdict were ruled out: its API blocks repeated requests.

## Puzzles (my calls, tried on the real data)

Generated ahead of time into `data/play.json` from the same krdict export as the
Hanja of the day, in a fixed shuffled order. About 3,500 puzzles.

- **Words:** beginner and intermediate, 2 to 4 syllables, written entirely in
  Hanja. Advanced words are left out: there are 17,000, many of them obscure.
- **Character:** one of the word's Hanja, appearing once in it, with a known
  meaning. Its reading is shown as it sounds in this word (女 is 여 in 여자).
  Words where the syllable isn't a regular reading are left out (숫자 數字).
- **Prompt:** the word's first krdict translation.
- **Alternates:** any krdict word, of any level, that contains the character and
  shares one of the prompt's translations. 하다/되다 verb forms don't count.
- **Left out:** translations that are only the Korean sound (전세 "jeonse"),
  prompts with more than 6 alternates (too vague: "answer" has 16), and the
  explicit words already excluded from the Hanja of the day.
- **No spoilers on the home page:** if the puzzle uses the day's Hanja, or its
  answer is among that Hanja's words, that day uses a different puzzle, chosen
  the same way for everyone.

## Behavior (my calls)

- **Server:** `GET /api/play?date=` returns the character, reading, meaning and
  prompt. `POST /api/play` takes the date, attempt number and guess (or a skip),
  and returns right or wrong with the next hint, or the solution once the game
  is over. The server keeps no state, so it trusts the attempt number.
- **Nothing lost to the network:** if a request fails, the attempt isn't used and
  the answer stays in the box, with a message and a way to try again.
- **Slips don't cost an attempt:** an empty answer, one that isn't complete
  Hangul syllables, or one already tried.
- **Typing Korean:** Enter must not submit while a syllable is still being
  composed, or submit twice.
- **Local storage:** saved after every attempt, not only at the end, so a reload
  can't restart the game. It holds the latest day only, including the solution,
  so the summary needs no network. If storage is unavailable the game still
  works but isn't remembered.
- **Midnight:** a game in progress finishes on the day it started. The new puzzle
  appears when the visitor next opens or returns to a finished game.
- **Metrics:** plays aren't counted in this version.
- **Credit:** the krdict credit line appears here too.

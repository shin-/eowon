# Hanja of the day — design (small change)

Date: 2026-12-23
Status: approved 2026-12-23

## Intent

On `/` with no active query, fill the blank space with one Hanja a day, shown
prominently with its sound and meaning, and 10+ Korean words that use it, most
common first. Clicking a word opens its search page. It serves the app's
purpose: linking words through a shared Hanja.

## Non-goals and anti-goals

- No archive, no choosing a character, no per-visitor picks, no true corpus
  frequency.
- Must not use krdict quota at run time, or fail when krdict is down.
- Must not ship the full list to the browser.

## Approaches

- **A. Pre-generate characters and words (chosen).** Instant, no quota, works
  when krdict is down.
- **B. Pre-generate characters, fetch words live.** Several krdict calls per
  character to order by level.

## Design

- **Order of words:** krdict's `sort=popular` does not track everyday use
  (노발대발하다 above 발표). krdict's learner level does well: 초급, then 중급,
  then 고급. Inside a level, words are ordered by how often they appear in
  the dictionary's example sentences. Ungraded words are left out.
- **Source (changed 2026-12-24):** krdict's full export, not its API. The API
  stopped answering twice after about 70 to 80 requests, even one at a time.
- **Characters:** Unihan `kKoreanEducationHanja` (about 1,800), kept when they
  have a meaning and at least 10 words after merging. Up to 15 words each.
- **Merging:** 출발 / 출발하다 / 출발되다 become one row, the plain noun when it
  exists, at the group's easiest level.
- **Daily pick (owner's choice: the visitor's time zone):** the browser works
  out its local date and requests `/api/daily?date=YYYY-MM-DD`. The file is
  stored in a fixed shuffled order, and the day number modulo its length picks
  the entry. Same date, same character for everyone. Future dates are allowed.
- An open tab updates when the visitor returns to it on a new day.
- The space is reserved while loading. A failure shows a short message with
  Retry and leaves search usable.
- **Layout (owner's choice after seeing both):** from 768px wide, the Hanja sits
  in a circle with its 10 easiest words in circles around it, clockwise from the
  top on a wide oval. Each shows the first meaning only; hovering shows the rest.
  Narrower screens show a plain list with every word, up to 15.
- **Colors:** the Hanja and its syllable share one color, as in "Words with…".
  Syllables the matcher can't pair stay plain.
- **Metrics:** clicking a word is a normal search and is counted.
- Regenerating the file changes which day shows which character. Accepted.

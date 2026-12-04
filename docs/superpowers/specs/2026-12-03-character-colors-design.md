# Character colors — design (small change)

Date: 2026-12-03
Status: approved 2026-12-03

## Intent

Make the link between each Hanja and its Hangul syllable visible at a glance,
and carry that link into the "Words with…" list. 發 and 발 share a color on
the word card. When you click 發, the same color marks 發 and 발 in every
related word (발달, 개발, 출발…). This reinforces the connection between a
character, its sound, and the words that share it.

## Goals

- **Word card:** each Hanja character and its syllable share a color, in the
  tiles and in the card header (the headword and its Hanja).
- **"Words with X" list:** only the clicked character is colored, in the
  clicked tile's color. That covers both the Hanja (發 in 發達) and its
  syllable (발 in 발달).

## Non-goals

- Coloring the other characters in related rows (達, 明, 生…). Too many colors
  to tell apart.
- User-chosen colors, a color legend, or saving colors between visits.

## Anti-goals

- **Coloring the wrong syllable.** A color must never claim a link the app
  isn't sure of. If a row can't be matched, its syllable stays plain.
- **Colors that are hard to read** in light or dark mode.

## Approaches considered

- **A. The server marks positions (chosen).** `getRelated` runs each row
  through the existing matching code (`alignOrigins`) and returns where the
  clicked Hanja sits in the word and in the origin. The browser paints those
  positions. The matching stays where the character data lives, and the
  browser download doesn't grow.
- **B. Matching in the browser.** Same result, but the 450 KB character file
  would have to be shipped to the browser.
- **C. Guessing by position, with no matching.** Breaks on hybrid words and
  multi-word entries (공부하다, 여자 대학) and would color the wrong syllable.
  Ruled out by the anti-goal above.

The owner picked A.

## Design

### Palette and assignment

- A fixed palette of six text colors, each with a light-mode and a dark-mode
  shade that are readable on the card backgrounds. Roughly orange, sky,
  emerald, violet, rose, amber. Exact shades are the builder's call, using
  Tailwind's 600 shade in light mode and 400 in dark mode.
- Colors are assigned per card, in order of first appearance across all of
  the card's aligned spellings, by character identity. The same character
  gets the same color within a card: in 語源 / 語原, 語 has one color in
  both rows, and 源 and 原 get different colors. A seventh distinct character
  wraps back to the first color. *(Builder's call.)*
- Each card is colored independently. Homograph cards may reuse the same
  colors. *(Builder's call.)*
- Native (Hangul) segments and unaligned breakdowns stay uncolored.

### Word card

- **Tiles:** the Hanja and the syllable (and the "(녀)"-style hint) use the
  character's color. The gloss stays neutral. The selected tile keeps its
  border highlight, so color isn't the only cue.
- **Header origin** (語源 / 語原): each Hanja is colored. Slashes, spaces and
  Hangul stay plain.
- **Header headword:** a syllable is colored only when every aligned spelling
  of that card pairs it with the same character. In 어원, 어 is colored for 語,
  and 원 stays plain because it's 源 in one spelling and 原 in the other.
  *(Builder's call.)*

### "Words with X" list

- `getRelated` adds a highlight to each returned row:
  `highlight: { word: number[]; origin: number[] }`. These are the code-point
  indexes (`Array.from`) of the clicked Hanja in `entry.origin`, and of its
  syllable in `entry.word`.
  - Origin indexes: every occurrence of the Hanja in the origin string. This
    needs no matching.
  - Word indexes: from `alignOrigins(word, origin)`, keeping the syllable
    paired with the Hanja in every aligned spelling (merged across
    spellings). If nothing aligns, this list is empty, so only the Hanja is
    colored.
- The panel receives the clicked tile's color and paints those positions.
  Everything else in the row stays as it is now.

### Tests

- A pure color-assignment function: order of first appearance, the same
  character sharing a color across spellings, wrapping after six, native and
  unaligned segments getting no color.
- `getRelated` highlights:
  - 발달/發達 → word [0], origin [0]
  - 개발하다/開發하다 → word [1], origin [1]
  - a row where the Hanja appears twice (怒發大發하다) → both positions
  - an unaligned row → word [], origin still marked
  - a slash origin
- Visual check in the browser in light and dark mode.

## Left to the builder

The exact shades and component structure. Whether colors are applied as
Tailwind classes or CSS variables.

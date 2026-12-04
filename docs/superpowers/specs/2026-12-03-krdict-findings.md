# krdict API findings (2026-12-03)

Recorded with the owner's key. Raw responses are in `src/lib/krdict/__fixtures__/`, with the key scrubbed.

- **Response shape:** `channel/{total,start,num,item[]}`. Each item has `target_code`, `word`, `sup_no`, optional `origin`, `pronunciation`, `word_grade`, optional `pos` (missing on multi-word entries like "수도 요금"), `link`, and `sense[]` (`sense_order`, `definition`, `translation[]` with `trans_lang`, `trans_word` and `trans_dfn` as CDATA).
- **Search behaviour:** a plain search with `q=학교` returns prefix matches too (학교생활 …), so exact headword matches have to be filtered on our side.
- **Homographs:** 수도 returns three entries with `sup_no` 1/2/3 (水道, 首都, 修道).
- **`origin` format:** Hanja plus Hangul for hybrids (`工夫하다`, `發揮하다`, `하늘色`). No separators seen. Multi-word headwords have spaces in `word` but not in `origin` (`여자 고등학교` / `女子高等學校`). Native words (하늘) have no `origin` element.
- **Hanja search works:** `advanced=y&target=4&method=include&q=發` returns 320 entries (발전, 발달, 개발, 출발 …), many of them 하다/되다 verb forms. `lang=2` makes no difference.
- **`start` is a page number**, not an offset (`start=2` echoes `<start>2</start>` and returns the next 20). `hasMore = start * num < total`.
- **`sort=popular`** is accepted with advanced search, and the order looks frequency-based.
- **Errors:** `<error><error_code>020</error_code><message>Unregistered key </message></error>`, returned with HTTP 200.
- **Not found:** `<total>0</total>` with no items.

Decision: use `target=4` for related words. The sound-based fallback isn't needed.

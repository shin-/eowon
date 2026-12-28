/** Hand-made corrections to the krdict data, keyed by "word origin". Shared by the Hanja of the day and the game. */

/** Explicit or insulting words, left out of pages everyone sees. They can still be searched. */
export const EXCLUDED = new Set([
  "매춘부 賣春婦", "매춘 賣春", "매음 賣淫", "음란물 淫亂物", "음란 淫亂", "음탕하다 淫蕩하다", "음행 淫行", "남근 男根",
  "속궁합 속宮合", "성행위 性行爲", "성관계 性關係", "성욕 性慾", "정부 情婦", "흑인종 黑人種", "축구 畜狗",
]);
/** Replacements where krdict's first translation is offensive or misleading. */
export const GLOSSES: Record<string, string> = { "고전 古典": "classics; old book", "흑인 黑人": "black person", "유채 油菜": "canola" };

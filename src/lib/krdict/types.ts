export type DictEntry = {
  id: string; // krdict target_code
  word: string;
  supNo: number;
  origin: string | null;
  pos: string;
  glosses: string[]; // English trans_word per sense, in order
};

export type SearchPage = { total: number; entries: DictEntry[] };
export type RelatedPage = { entries: DictEntry[]; hasMore: boolean };

export class KrdictError extends Error {
  readonly code: string; // krdict error_code, or 'network' | 'parse'
  constructor(code: string, message?: string) {
    super(message ?? `krdict error ${code}`);
    this.name = "KrdictError";
    this.code = code;
  }
}

export interface Dictionary {
  lookupWord(word: string): Promise<DictEntry[]>;
  /** page is 1-based, 20 per page; results are not filtered. */
  wordsWithHanja(hanja: string, sound: string, page: number): Promise<RelatedPage>;
}

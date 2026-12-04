import { XMLParser, XMLValidator } from "fast-xml-parser";
import { KrdictError, type DictEntry, type SearchPage } from "./types";

const parser = new XMLParser({
  parseTagValue: false,
  trimValues: true,
  isArray: (name) => name === "item" || name === "sense" || name === "translation",
});

type RawTranslation = { trans_word?: string };
type RawSense = { translation?: RawTranslation[] };
type RawItem = {
  target_code?: string;
  word?: string;
  sup_no?: string;
  origin?: string;
  pos?: string;
  sense?: RawSense[];
};

const text = (v: unknown) => (typeof v === "string" ? v.trim() : "");

function toEntry(item: RawItem): DictEntry {
  const origin = text(item.origin);
  return {
    id: text(item.target_code),
    word: text(item.word),
    supNo: Number(text(item.sup_no)) || 0,
    origin: origin || null,
    pos: text(item.pos),
    glosses: (item.sense ?? [])
      .map((s) => text(s.translation?.[0]?.trans_word))
      .filter(Boolean),
  };
}

export function parseSearchResponse(xml: string): SearchPage {
  if (XMLValidator.validate(xml) !== true) throw new KrdictError("parse", "Malformed krdict response");
  const doc = parser.parse(xml);
  if (doc.error) {
    throw new KrdictError(text(doc.error.error_code) || "unknown", text(doc.error.message) || undefined);
  }
  const channel = doc.channel;
  if (!channel) throw new KrdictError("parse", "Unexpected krdict response");
  return {
    total: Number(text(channel.total)) || 0,
    entries: ((channel.item ?? []) as RawItem[]).map(toEntry),
  };
}

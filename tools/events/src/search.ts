// Searching What's On (`?q=`): the words someone types, in Chinese or English, against an event's
// names (the source's and the Chinese), what it is, where, its kind and area, where it's from, and
// whether it's free. Every word typed must be found. A word in one language also finds its usual
// other (圣诞 finds "Christmas", "jazz" finds 爵士): an event may not have its Chinese yet, and a
// Chinese word typed whole ("圣诞市集") is looked for as the words it's made of. No index: two weeks
// are under a thousand events, a few milliseconds to look through.
import { AREA_LABEL, CATEGORY_LABEL, SOURCE_ZH, TAG_LABEL } from "./labels";
import type { PublicEvent } from "./types";

/** Text that folding leaves as it is but for its case: ASCII, Chinese characters, 、。 and plain dashes and quotes. */
const PLAIN = /^[\x00-\x7f\u3001\u3002\u4e00-\u9fff\u2013\u2014\u2018\u2019\u201c\u201d]*$/;

/**
 * Lower case, accents off ("Noël" is "noel"), full-width letters and digits as plain ones (NFKD
 * takes both apart, and it's the same text as composing first would give). Text with nothing to
 * take apart skips it: every event's text is folded on every search.
 */
export const fold = (s: string): string => (PLAIN.test(s) ? s : s.normalize("NFKD").replace(/[̀-ͯ]/g, "")).toLowerCase();

/** Words that mean the same in either language: each finds the others. */
const SAME: string[][] = [
  ["圣诞", "圣诞节", "christmas", "xmas", "santa", "noel", "holiday"],
  ["市集", "集市", "market", "bazaar", "craft fair"],
  ["灯展", "灯会", "灯光", "lights", "lantern"],
  ["爵士", "jazz"],
  ["喜剧", "脱口秀", "comedy", "stand-up", "standup", "improv"],
  ["音乐", "music", "concert", "音乐会", "演唱会"],
  ["演出", "表演", "performance", "theatre", "musical", "concert"],
  ["音乐会", "concert", "symphony", "orchestra", "choir", "recital"],
  ["演唱会", "concert", "tour"],
  ["电影", "film", "movie", "cinema", "screening"],
  ["展览", "exhibition", "exhibit", "gallery"],
  ["亲子", "儿童", "孩子", "family", "kids", "children"],
  ["讲座", "talk", "lecture"],
  ["读书会", "book club"],
  ["舞蹈", "跳舞", "dance", "dancing"],
  ["芭蕾", "ballet"],
  ["胡桃夹子", "nutcracker"],
  ["歌剧", "opera"],
  ["戏剧", "话剧", "theatre", "theater", "musical"],
  ["篮球", "basketball"],
  ["冰球", "hockey"],
  ["足球", "soccer"],
  ["跑步", "running", "run club", "marathon"],
  ["徒步", "远足", "hike", "hiking"],
  ["瑜伽", "yoga"],
  ["桌游", "board game", "boardgame"],
  ["派对", "party"],
  ["手工", "craft", "diy", "workshop"],
  ["画画", "绘画", "painting", "drawing"],
  ["啤酒", "beer", "brewery", "brewing"],
  ["红酒", "葡萄酒", "wine"],
  ["咖啡", "coffee"],
  ["中文", "华语", "普通话", "mandarin", "chinese"],
  ["粤语", "广东话", "cantonese"],
  ["唐人街", "华埠", "chinatown"],
  ["免费", "free"],
  ["滑冰", "溜冰", "skating", "skate"],
  ["滑雪", "skiing", "snowboard"],
  ["烟花", "烟火", "fireworks"],
  ["游行", "parade"],
  ["古典", "classical"],
  ["新年", "new year", "nye"],
  ["春节", "lunar new year", "chinese new year"],
  ["万圣节", "halloween"],
];

/** Each word (folded) and every word that means the same, itself included. */
const ALIKE = new Map<string, string[]>();
for (const group of SAME) {
  const all = group.map(fold);
  for (const w of all) ALIKE.set(w, [...new Set([...(ALIKE.get(w) ?? [w]), ...all])]);
}

const CJK = /[㐀-鿿]/;
/** The Chinese words with another language, longest first: what a Chinese word typed whole is made of. */
const CJK_WORDS = [...ALIKE.keys()].filter((w) => CJK.test(w)).sort((a, b) => b.length - a.length);

/** The words typed: split on spaces and commas (either width), folded, each once, at most six. */
export function searchTerms(q: string): string[] {
  return [...new Set(fold(q).split(/[\s　,，、;；]+/).filter(Boolean))].slice(0, 6);
}

/** Everything a search looks in, folded, one event's. */
export function haystack(e: PublicEvent): string {
  const pair = (p: readonly string[] | undefined) => (p ? p.join(" ") : "");
  const free = e.isFree === true || e.tags.includes("free");
  return fold(
    [
      e.title,
      e.titleZh,
      e.summaryZh,
      e.summaryEn,
      e.venue,
      e.address,
      e.sourceName,
      SOURCE_ZH[e.sourceName],
      e.area ? pair(AREA_LABEL[e.area]) : "",
      e.category ? pair(CATEGORY_LABEL[e.category]) : "",
      free ? pair(TAG_LABEL.free) : "",
      e.lang === "zh" || e.lang === "both" ? "中文 chinese" : "",
    ]
      .filter(Boolean)
      .join("\n"),
  );
}

/** A Chinese word typed whole, as the words it's made of ("圣诞市集": 圣诞, 市集); null if it isn't only those. */
function pieces(term: string): string[] | null {
  const out: string[] = [];
  let i = 0;
  while (i < term.length) {
    const hit = CJK_WORDS.find((w) => term.startsWith(w, i));
    if (!hit) return null;
    out.push(hit);
    i += hit.length;
  }
  return out.length > 1 ? out : null;
}

/** Whether an event's text (haystack) has every word typed, or a word that means the same. */
export function matches(text: string, terms: string[]): boolean {
  const has = (t: string) => (ALIKE.get(t) ?? [t]).some((w) => text.includes(w));
  return terms.every((t) => has(t) || (CJK.test(t) && (pieces(t)?.every(has) ?? false)));
}

/** What to try when nothing is found: common searches, in the page's language. */
export const SUGGESTIONS = {
  zh: ["圣诞", "市集", "灯展", "免费", "亲子", "音乐会", "喜剧", "中文"],
  en: ["christmas", "market", "lights", "free", "kids", "concert", "comedy", "chinese"],
} as const;

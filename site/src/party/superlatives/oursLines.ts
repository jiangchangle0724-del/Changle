/**
 * AI 写你们的奖: somebody says a line about a few of the people at the table, and the night's titles are about exactly
 * that (worker/aiAwards.ts writes them, oursAi.ts asks). What leaves the phone is the lines, with a letter for whoever
 * each is about: never a name, not one inside a line either. Nothing of the page in here: the tests read it too.
 */
import type { T } from "../../i18n";
import { shuffle } from "../../lib/random";
import { AWARDS_AI } from "../../shared/awardsAi";
import type { Made } from "../../shared/engine/games/superlatives";

/** Somebody at the table, and what was said about them ("": nothing yet). */
export type Spoken = { id: string; name: string; line: string };
export type Written = { who: string; zh: string; en: string };
/** why there are none */
export type Off = "key" | "cap" | "limit" | "timeout" | "error";

const LETTERS = "ABCDEFGHIJKLMNOPQRST";
const HAN = /[\u3400-\u9fff]/;
/** (a letter of a word, as far as the edge of a name goes: 和Jay吃饭 has Jay in it, and Jaywalking hasn't) */
const LATIN = "A-Za-z0-9\u00c0-\u024f";

/**
 * The lines as they are sent: a letter for each person something was said about, and in a line that letter again
 * wherever they are named; whoever has no letter is a friend. `ids`: whose letter is whose.
 */
export function lettered(people: readonly Spoken[]): { sent: { who: string; line: string }[]; ids: Record<string, string> } {
  const spoken = people.filter((p) => p.line.trim()).slice(0, LETTERS.length);
  const letter = new Map(spoken.map((p, i) => [p.id, LETTERS[i]]));
  // (the longest first: 小明明 before 小明. One letter is no name anybody would know somebody by, and is in half of all words)
  const names = people.map((p) => ({ id: p.id, name: p.name.trim() })).filter((p) => Array.from(p.name).length > 1).sort((a, b) => b.name.length - a.name.length);
  const sent = spoken.map((p) => {
    const friend = HAN.test(p.line) ? "朋友" : "a friend";
    let line = p.line.trim();
    for (const n of names) {
      const as = letter.get(n.id) ?? friend;
      const word = n.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      line = HAN.test(n.name) ? line.split(n.name).join(as) : line.replace(new RegExp(`(^|[^${LATIN}])${word}(?![${LATIN}])`, "gi"), (_, before: string) => before + as);
    }
    return { who: letter.get(p.id)!, line: Array.from(line).slice(0, AWARDS_AI.line).join("") };
  });
  return { sent, ids: Object.fromEntries([...letter].map(([id, l]) => [l, id])) };
}

/** The order the night gives them in: one about each person first, whoever is next anybody's guess; then the rest. */
export function dealOut(titles: readonly Written[], ids: Record<string, string>): Made[] {
  const seen = new Set<string>();
  const first: Made[] = [], rest: Made[] = [];
  for (const { who, zh, en } of shuffle(titles)) {
    const about = ids[who] ?? null;
    const one = !!about && !seen.has(about);
    if (one) seen.add(about);
    (one ? first : rest).push({ zh, en, about });
  }
  return [...first, ...rest];
}

/** What was asked and what came back, as it came: the server tells the site's owner alone (worker/aiAwards.ts). `out`: one the night won't have. */
export type Inside = { sent: { who: string; line: string }[]; ids: Record<string, string>; spicy: boolean; family: boolean; ms: number; lines: (Written & { seen: string; out: boolean })[] };

export function inside(said: unknown, titles: readonly Written[]): Inside["lines"] {
  const awards = (said as { awards?: unknown } | null)?.awards;
  // (without the marks it may have put round it or in it: the sign's own are other ones)
  const bare = (zh: string) => zh.replace(/[\s\u200b|｜“”"'‘’「」『』《》【】。.]/g, "");
  const kept = new Set(titles.map((t) => bare(t.zh)));
  const s = (v: unknown) => (typeof v === "string" ? v.trim() : "");
  return (Array.isArray(awards) ? (awards as (Record<string, unknown> | null)[]) : []).map((a) => {
    const zh = s(a?.zh);
    // (the same one twice: the second is out)
    return { who: s(a?.who), seen: s(a?.seen), zh, en: s(a?.en), out: !kept.delete(bare(zh)) };
  });
}
/** The same as words to be passed on: letters, as they were sent, and nobody's name. */
export const asWords = (x: Inside): string =>
  [
    `最佳称号：AI 写的奖（${x.sent.length} 个人，${(x.ms / 1000).toFixed(1)} 秒${x.family ? "，全家" : x.spicy ? "，辣" : ""}）`,
    ...x.sent.map((p) => `${p.who}：${p.line}`),
    "",
    ...x.lines.map((l, i) => `${i + 1}. ${l.who}｜${l.seen} → ${l.zh} = ${l.en}${l.out ? "（没用上）" : ""}`),
  ].join("\n");

export const WHY: Record<Exclude<Off, "limit">, T> = {
  key: { zh: "AI 暂时没开，先用题库", en: "The AI is off for now. The packs carry on" },
  cap: { zh: "这个月的 AI 额度用完了，先用题库", en: "No AI left this month. The packs carry on" },
  timeout: { zh: "等得有点久，再试一次？", en: "That took too long. Try once more?" },
  error: { zh: "这次没写成，再试一次？", en: "That didn't work out. Try once more?" },
};

/** What friends say about each other, one tap each. */
export const HABITS: (T & { grown?: true })[] = [
  { zh: "老迟到", en: "always late" },
  { zh: "选择困难", en: "can never decide" },
  { zh: "麦霸", en: "hogs the mic" },
  { zh: "吃饭先拍照", en: "photographs every meal" },
  { zh: "路痴", en: "gets lost" },
  { zh: "爱发 60 秒语音", en: "sends long voice notes" },
  { zh: "恋爱脑", en: "falls in love weekly", grown: true },
  { zh: "一口就脸红", en: "red after one sip", grown: true },
  { zh: "加班狂", en: "always working" },
  { zh: "住在健身房", en: "lives at the gym" },
  { zh: "沾枕头就睡", en: "falls asleep anywhere" },
  { zh: "话痨", en: "never stops talking" },
  { zh: "手机不离手", en: "glued to their phone" },
  { zh: "什么都敢吃", en: "eats anything" },
];
/** What it might sound like, where nothing has been written yet. */
export const LIKE: T[] = [
  { zh: "永远「五分钟后到」", en: "always five minutes away" },
  { zh: "每首歌只会前两句", en: "knows two lines of every song" },
  { zh: "说走了，又坐一小时", en: "says bye, stays another hour" },
  { zh: "手机永远剩 3% 的电", en: "phone is always at 3%" },
  { zh: "点菜永远点一样的", en: "orders the same thing every time" },
  { zh: "一道菜拍二十张", en: "takes twenty photos of a noodle" },
];

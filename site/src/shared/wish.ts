/**
 * 许愿罐: what a wish is and how it's read, for the page (src/home/wish) and the rooms server
 * (worker/wishes.ts) alike, so what one counts the other counts too. It imports nothing: the server
 * bundles this file.
 */

/** the wish itself, in characters; the rest is optional */
export const WISH_LONG: readonly [number, number] = [2, 80];
/** what else there is to say about it (the wishes from before Dec 22 have a description and rules of their own) */
export const WISH_MORE = 300;
export const WISH_RULES = 600;
export const WISH_NAME = 14;
/** how many colours of paper there are (src/home/wish/jar/papers.ts has them) */
export const WISH_PAPERS = 7;

export type WishKind = "game" | "feature";
export type WishStatus = "new" | "planned" | "done";
export type Wish = {
  id: number;
  /** as it was written */
  text: string;
  /** the same in the other language, once somebody has put it into it */
  zh?: string;
  en?: string;
  desc?: string;
  rules?: string;
  kind: WishKind;
  /** which of the PAPERS colours its star is folded from */
  paper?: number;
  /** who wished, if they said */
  name: string;
  /** one of the site's own ideas, put in to choose from: nobody wished it */
  house?: boolean;
  votes: number;
  status: WishStatus;
  at: number;
  voted: boolean;
  mine: boolean;
  /** only its writer (and the owner) sees it for now */
  held?: boolean;
  /** what it became: an address on this site */
  made?: string;
  /** when it came true */
  doneAt?: number;
  /** yours: is it on your account, so the reward finds you? and do you get a mail when it's live? */
  claimed?: boolean;
  mail?: boolean;
  /** yours came true and you haven't been told yet */
  news?: boolean;
  /** the owner's list has these too */
  hidden?: boolean;
};

/** characters as people count them: 🎲 is one */
export const long = (s: string) => Array.from(s).length;
export const cut = (s: string, max: number) => Array.from(s).slice(0, max).join("");

/** One line: spaces tidied, nothing invisible in it. */
export function tidyLine(s: unknown): string {
  return (typeof s === "string" ? s : "")
    .replace(/[\u0000-\u001f\u007f\u200b\u2028-\u202e\u2066-\u2069\ufeff]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Several lines: the same, and at most one empty one in a row. */
export function tidyLines(s: unknown): string {
  return (typeof s === "string" ? s : "")
    .replace(/\r\n?/g, "\n")
    .replace(/[\u0000-\u0009\u000b-\u001f\u007f\u200b\u2028-\u202e\u2066-\u2069\ufeff]/g, " ")
    .replace(/[^\S\n]+/g, " ")
    .replace(/ ?\n ?/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export type WishProblem = "too-short" | "too-long" | "links";

/** A way to reach someone, or somewhere else to go: a wish that everyone reads has neither. */
const LINK = /https?:|www\.|[\w-]\.(?:com|net|org|ca|cn|io|app|shop|xyz|top|vip|me|cc|co)\b|@[\w-]+\.\w|[\w.-]+@[\w-]+/i;
const NUMBER = /(?:\+?\d[\s().-]{0,2}){8,}/;
/** 加微信、VX、QQ 群 with a colon or a number after it ("log in with WeChat" is a wish like any other) */
const CONTACT = /(?:微信|薇信|vx|wechat|qq|电话|telegram|whatsapp)\s*(?:(?:号|群)?\s*[:：]\s*[a-z0-9_-]{4,}|(?:号|群)?\s*[a-z_-]{0,12}\d[\w-]{3,})/i;

/** What keeps these words out of the jar, or null. The page asks as you write; the server asks again. */
export function wishProblem(text: string, more = ""): WishProblem | null {
  const t = tidyLine(text);
  if (long(t) > WISH_LONG[1] || long(tidyLines(more)) > WISH_MORE) return "too-long";
  // (at least two letters, characters or digits: "!!" isn't a wish, 掼蛋 is)
  if ((t.match(/[\p{L}\p{N}]/gu) ?? []).length < WISH_LONG[0]) return "too-short";
  const all = `${t}\n${more}`.normalize("NFKC");
  return LINK.test(all) || NUMBER.test(all) || CONTACT.test(all) ? "links" : null;
}

/** The words that say nothing about what is wished for. */
const FILLER = /我们?|想要?|希望|能不能|可不可以|可以|请|求|来个|来一?个|加个|加一?个|做个|做一?个|有个|有一?个|一个|玩|游戏|功能|工具|的|了|吧|吗|呢|呀|啊/g;
const FILLER_EN = /\b(?:i|we|you|want|wish|would|like|love|please|pls|add|make|build|have|has|get|can|could|a|an|the|to|for|of|and|with|game|games|play|playing|feature|tool|app|some|my|our|it|is|be)\b/g;

/** What a wish is about, with the wrapping off: two wishes for the same thing come out alike. */
export function core(s: string): string {
  const t = s.normalize("NFKC").toLowerCase();
  const bare = t.replace(FILLER_EN, " ").replace(FILLER, "").replace(/[^\p{L}\p{N}]+/gu, "");
  // (nothing but wrapping: 想玩游戏. Then the words as they are)
  return long(bare) >= 2 ? bare : t.replace(/[^\p{L}\p{N}]+/gu, "");
}

const pairs = (s: string) => {
  const a = Array.from(s);
  const out = new Map<string, number>();
  for (let i = 0; i < a.length - 1; i++) out.set(a[i] + a[i + 1], (out.get(a[i] + a[i + 1]) ?? 0) + 1);
  return out;
};

/** How alike two wishes are, 0 to 1: the pairs of characters they share, or one said inside the other. */
export function alike(a: string, b: string): number {
  const x = core(a);
  const y = core(b);
  if (!x || !y) return 0;
  if (x === y) return 1;
  const [s, l] = long(x) <= long(y) ? [x, y] : [y, x];
  // (狼人杀 in 想玩一局狼人杀带丘比特; "ping" in "shopping" is not that)
  const inside = long(s) >= (/[\u3400-\u9fff]/.test(s) ? 2 : 5) && l.includes(s) ? 0.75 + 0.25 * (long(s) / long(l)) : 0;
  const p = pairs(x);
  const q = pairs(y);
  let same = 0;
  let all = 0;
  for (const [k, n] of p) (same += Math.min(n, q.get(k) ?? 0)), (all += n);
  for (const n of q.values()) all += n;
  return Math.max(inside, all ? (2 * same) / all : 0);
}

/** The wishes most like what's being written, best first. */
export function likely<W extends Pick<Wish, "text" | "zh" | "en">>(text: string, list: readonly W[], most = 3, least = 0.45): W[] {
  if (long(core(text)) < 2) return [];
  return list
    .map((w) => ({ w, k: Math.max(alike(text, w.text), w.zh ? alike(text, w.zh) : 0, w.en ? alike(text, w.en) : 0) }))
    .filter((x) => x.k >= least)
    .sort((a, b) => b.k - a.k)
    .slice(0, most)
    .map((x) => x.w);
}

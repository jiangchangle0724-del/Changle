import { EYE_WORDS } from "../../../data/drawEye";
import { DRAW_WORDS } from "../../../data/drawGuess";
import { DRAW_SCENES } from "../../../data/drawScenes";
import { toSimplified } from "../../../data/t2s";
import type { T } from "../../../i18n";
import type { Said } from "../../drawPass";

/*
 * 传画: when two people have said the same thing, however they put it. (Only the rooms server asks, so the phones don't
 * carry the lists.)
 */

const plain = (x: string) => toSimplified(x.normalize("NFKC").toLowerCase()).replace(/[\s\p{P}\p{S}]/gu, "");
/** what a Chinese phrase can do without and still say the same; and a short one, where 把手 isn't 手 */
const LOOSE = new Set([..."的了着过在是个只条头匹位把正又被给一两很"]);
const LOOSE_SHORT = new Set([..."的了着过在是"]);
const SMALL = new Set("a an the of to in on at and with for by is are his her its their your my someone some".split(" "));
/** words without their endings; a single word keeps its -ing (fishing isn't a fish, nor bowling a bowl) */
const stems = (ws: string[]) => ws.map((w) => w.replace(/ies$/, "y").replace(ws.length > 1 ? /(?:ing|ed|es|s)$/ : /(?:es|s)$/, ""));

const share = (a: string[], b: string[]) => {
  const left = [...b];
  const both = a.filter((x) => {
    const i = left.indexOf(x);
    if (i >= 0) left.splice(i, 1);
    return i >= 0;
  }).length;
  return (2 * both) / Math.max(1, a.length + b.length);
};

/** (one character more or less in a phrase, not somebody else doing it, or doing it alone: 我妈打麻将 isn't 我爸打麻将, nor just 打麻将) */
const ALIKE = 0.82;
/** The same thing, near enough, however it was put: 恐龙在打麻将 is 恐龙打麻将, "dinosaur plays mahjong" is "A dinosaur playing mahjong". */
function near(a: string, b: string): boolean {
  const [p, q] = [plain(a), plain(b)];
  if (!p || !q) return false;
  if (p === q) return true;
  const han = (x: string, less = LOOSE) => [...x].filter((c) => /\p{Script=Han}/u.test(c) && !less.has(c));
  const [h, k] = [han(p), han(q)];
  // (short words are what they are: 苹果 and 果汁 share a character)
  if (h.length && k.length) return h.length + k.length >= 7 ? share(h, k) > ALIKE : han(p, LOOSE_SHORT).join("") === han(q, LOOSE_SHORT).join("");
  const words = (x: string) => x.normalize("NFKC").toLowerCase().split(/[^\p{L}\p{N}]+/u).filter((w) => w && !SMALL.has(w));
  const [v, w] = [stems(words(a)), stems(words(b))];
  if (!v.length || !w.length) return false;
  return v.length + w.length >= 5 ? share(v, w) > ALIKE : v.join("") === w.join("");
}

/** how many, and how big or old: 一只大猫 is a cat, and so is 小猫 */
const HOW_ZH = /^(?:[一二两三几][只个条头匹位把张座棵朵辆架杯碗块群堆])?(?:[大小老胖瘦笨傻]|可爱|巨大|迷你)*(?=\p{Script=Han})/u;
/** what comes before the thing itself: 在跳舞的猫, 生气的猫 */
const WHICH_ZH = /^.+的(?=\p{Script=Han})/u;
const HOW_EN = new Set("big small little tiny huge giant old young baby fat thin cute one two three some".split(" "));
/** The thing itself, without how big it is; and (`which`) without which one it is. */
function thing(x: string, which: boolean): string {
  const zh = plain(x);
  if (/\p{Script=Han}/u.test(zh)) {
    const one = zh.replace(HOW_ZH, "");
    return which ? one.replace(WHICH_ZH, "").replace(HOW_ZH, "") : one;
  }
  const words = x.normalize("NFKC").toLowerCase().split(/[^\p{L}\p{N}]+/u).filter((w) => w && !SMALL.has(w));
  while (words.length > 1 && HOW_EN.has(words[0])) words.shift();
  return stems(words).join("");
}
/** A big cat is a cat, and so is an angry one (生气的猫). Dad's car isn't Mum's: only one of the two may lose which one it is. */
function sort(a: string, b: string): boolean {
  const [p, q] = [thing(a, false), thing(b, false)];
  return !!p && !!q && (p === q || thing(a, true) === q || p === thing(b, true));
}

/** Whether `guess` says what `was` says, in either language. */
export function agrees(guess: Said, was: Said): boolean {
  const all = (s: Said) => (typeof s === "string" ? [s] : [s.zh, s.en]);
  return all(guess).some((g) => all(was).some((w) => near(g, w) || sort(g, w)));
}

const bare = (en: string) => plain(en.replace(/^\s*(?:a|an|the)\s+/i, ""));
/** Everything of ours that can be said in both languages, by either. */
let ours: Map<string, T> | null = null;
function lookup(): Map<string, T> {
  if (ours) return ours;
  ours = new Map();
  // (the first to have a word keeps it: the game's own list, then the silly ones, then what 团子 knows)
  for (const list of [DRAW_WORDS, DRAW_SCENES, EYE_WORDS] as readonly (readonly T[])[])
    for (const { zh, en } of list)
      for (const said of [plain(zh), plain(en), bare(en)]) if (said && !ours.has(said)) ours.set(said, { zh, en });
  return ours;
}

/** What somebody typed, in both languages when it's a word of ours: whoever has to draw it reads it in their own. */
export const known = (text: string): Said => lookup().get(plain(text)) ?? lookup().get(bare(text)) ?? text;

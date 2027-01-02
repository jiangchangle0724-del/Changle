import { cardAt, freshest, placeOf, placesOf, type CardKind } from "../data/truthFestive";
import type { T } from "../i18n";
import { shuffle } from "../lib/random";
import { tongueOf, type Tongue } from "../shared/tongue";
import { packMet, unpackMet, type Met } from "../shared/truthMet";

/* ---------- where a card's words may break ---------- */

/** what belongs to the word before it: a line never starts with these */
const CLINGS = /^(?:[的地得了着过们吗呢吧啊嘛呀个次秒分圈口下遍张句件杯样式]|[里内后时史]$)/;
/** a bare number, an opening quote: a line never ends on these */
const HANGS = /[\d〇一二两三四五六七八九十百几半（“「《]$/;
/** a word of one character (谁, 最, 和, half of a word the dictionary doesn't know): it goes with what follows */
const ALONE = /^[\u4e00-\u9fff]$/;
/** words of these cards that a browser's dictionary cuts in two, and a few words somebody says (“我没生气”): those stay on one line */
const KNOWN = new RegExp(
  `(${[
    "“[^“”，。！？]{1,8}”|《[^《》]{1,8}》|一句话|见不得人|真心话|大冒险|下头|偶像剧|自我介绍|电影片段|开着开着|留下来|又长又深|想亲就亲",
    "圣诞(?:老人|节|[树帽灯歌]|大餐|派对|贺卡|故事|电影|愿望)|平安夜|跨年夜|年夜饭|压岁钱|姜饼人|蝴蝶结|充电线|兑换券|情侣照|健身卡|吉祥话|祝酒词|顺口溜|口头禅|噼里啪啦|上联|下联|备注名",
    "一夜情|上过床|家里人|全家人|在座|大方|认罚|只许|亲不亲|下一[轮次个任]",
    // 特辣, the big batch (2026-12-25)
    "有没有|(?:如果|要是)有人|什么事|哪件事|没人|最?好[看听]|亲一下|亲上[去了]?|一张床上?|睡一晚|下不了[床口]|下得去手|撩到手|想歪|洗完澡|说不出[去来]|做到一半|停下来|回消息|一样一样|头脑一热|关了灯|自己家",
    "(?:手臂|脖子|锁骨|肚子|大腿|枕头|桌子|椅子|墙|身|手|脸)[上边]|桌面上|飞机上|办公室|电影院|俯卧撑|番茄酱|洗衣机|说明书|新闻联播|开场白|木头人|悄悄话|清纯|右滑|勾引|举手|对视|站好",
    "一本正经|面对面|脸贴着脸|感觉到|倒数到一|打个结|下摆|不用手|下楼|[你他]们俩|[写说]一个[字词]",
    // from around the world (2026-12-26)
    "数据线|是非题|便利店|不出声|回忆录|巧克力棒|弯子|看得上|挡得住|眼睛|壁咚|朱丽叶|新外号|小要求|睁开眼|裤腿|空瓶子|牙印|留得下|小东西|两边脸上|见不得光|打拍子|只手",
    // 你画我猜 and 戏精大赏 (2026-12-31)
    "没人猜中|猜不中|猜中|全桌猜|画出来|画完|不许说话|不许写字|不许指|画一张|一幅画|一段|苦情戏|宫斗戏|吻戏|最后一个|野生动物|纪录片|解说员?|三种演法|三种状态|讲解员|一件展品|开直播|当商品|卖出去|霸总|秘书|多霸道|偷看|陌生人|不请自来|侍卫|贵妃|簪子|体温预报|一间房|一张床|演技|一人一种|输的人|停电了|抱上去|吸血鬼|贴到最近|私教课|扶着|捧住|图书馆|情书|最轻|脸红|腿上|背上画|全凭感觉|闭上眼睛|闭着眼睛|分手|床头抽屉|晚归|等门|一遍比一遍|哪一遍",
    // 猜歌名 (2026-12-31)
    "一首都没|不到两首|最近听过|捏肩膀|一个问题|慢歌|副歌",
    // 走心, 动起来 and the hundred countries (2027-01-01)
    "平板支撑|仰卧起坐|一颗痣|一道疤|一家店|一间教室|一杯水|三、二、一|压住|那么多|贴着身|[哪这那]句话|家乡的话|一个一个|一点一点|一处一处|脚抵着脚|这桌人|都没(?:猜)?中|大拇指|并排躺下",
  ].join("|")})`,
);
let segmenter: Intl.Segmenter | null = null;
const wordsOf = (phrase: string): { segment: string; isWordLike?: boolean }[] =>
  phrase
    .split(KNOWN)
    .flatMap((part, i): { segment: string; isWordLike?: boolean }[] => (i % 2 || !segmenter ? [{ segment: part, isWordLike: true }] : [...segmenter.segment(part)]))
    .filter((w) => w.segment);
const hanIn = (s: string) => s.replace(/[^\u4e00-\u9fff]/g, "").length;

/**
 * Chinese runs on without spaces, so a browser breaks a line anywhere, mid-word too. This says where a
 * card's words had better break: phrases (up to a comma or a stop), each a list of pieces to keep whole.
 * Null for a text with no Chinese in it: spaces do that job.
 */
const OPENS = /^[《“「（]$/;
export function phrasesOf(text: string): string[][] | null {
  if (!/[\u4e00-\u9fff]/.test(text)) return null;
  const phrases = text.match(/[，。！？；：]*[^，。！？；：]+[，。！？；：”」）]*/g) ?? [text];
  if (typeof Intl !== "undefined" && "Segmenter" in Intl) segmenter ??= new Intl.Segmenter("zh", { granularity: "word" });
  return phrases.map((phrase) => {
    const pieces: string[] = [];
    let before = "";
    for (const { segment, isWordLike } of wordsOf(phrase)) {
      const last = pieces[pieces.length - 1];
      const stays =
        last !== undefined &&
        // (《 and “ belong to the word after them: no line ends with one)
        !OPENS.test(segment) &&
        (OPENS.test(last.slice(-1)) || !isWordLike || CLINGS.test(segment) || HANGS.test(last) || (segment.startsWith("人") && /[个位名的]$/.test(last)) || (ALONE.test(before) && (hanIn(last) + hanIn(segment) <= 5 || segment.startsWith("《"))));
      if (stays) pieces[pieces.length - 1] = last + segment;
      else pieces.push(segment);
      // (something that clings to the word before is the end of it, not a start)
      before = stays && CLINGS.test(segment) ? "" : segment;
    }
    return pieces;
  });
}

/** how wide a character sets, in ems of the card's type: Chinese and its marks one, a letter about half */
const emOf = (ch: string) => (/[\u2e80-\uffef“”…]/.test(ch) ? 1 : /[A-ZMWm%@]/.test(ch) ? 0.74 : /[\sil.,'!|]/.test(ch) ? 0.3 : 0.6);
export const emsOf = (s: string) => [...s].reduce((w, c) => w + emOf(c), 0);

/** a place where a line may end, for the browser: no width and nothing to see */
const SOFT = "\u200b";

/**
 * A Chinese text with the places its lines may end marked, for lines `k` ems wide (the card sets
 * word-break: keep-all, so a line ends nowhere else): after a comma or a stop, and between the words
 * of a phrase too long for a line. Still one piece of text, the marks aside.
 */
export function marked(text: string, k: number): string {
  const phrases = phrasesOf(text);
  if (!phrases) return text;
  const whole = QUOTED.test(text) ? glue : (s: string) => s;
  return phrases.map((words) => (emsOf(words.join("")) > k ? words.map(whole).join(SOFT) : whole(words.join("")))).join(SOFT);
}
/**
 * Safari with `word-break: keep-all` ends a line right after 《 or “, and starts one with 》 or the stop after it. So a text with
 * any of those says where a line may not end too, between every two characters that belong together, and is set without that rule
 * (神回复 found this out first: party/punchline/show/words.ts).
 */
const HARD = "\u2060";
const QUOTED = /[《》“”「」（）]/;
const glue = (piece: string) => piece.replace(/([^\s\u2060])(?=([^\s\u2060]))/gu, (a: string, _a: string, b: string) => (/[a-z\d]/i.test(a) && /[a-z\d]/i.test(b) ? a : a + HARD));
export const glued = (text: string) => text.includes(HARD);
/** ...and without them. */
export const unmarked = (text: string) => text.replace(/[\u200b\u2060]/g, "");

/** one or two characters with a line to themselves before the last (拿起 / 左边的人的杯子): rather an eighth less size */
const LONELY = 0.5;

/**
 * How a Chinese text falls on lines `k` ems wide once it is marked: how many lines, and how badly they
 * break (a phrase going on to the next line a little, one or two characters alone on a line more, a
 * word or a number and its unit parted the most).
 */
export function layLines(text: string, k: number): { lines: number; bad: number } {
  const phrases = phrasesOf(text) ?? [[text]];
  let lines = 1;
  let x = 0;
  let bad = 0;
  /** how much this line says, the marks aside */
  let says = 0;
  const next = () => {
    if (says <= 2) bad += LONELY;
    lines++;
    x = says = 0;
  };
  for (const words of phrases) {
    const whole = words.join("");
    const split = emsOf(whole) > k;
    (split ? words : [whole]).forEach((unit, u) => {
      // (a space is a place to break too)
      (unit.match(/\S*\s|\S+$/g) ?? []).forEach((piece, i, pieces) => {
        const wide = emsOf(piece) - (/\s$/.test(piece) ? 0.3 : 0);
        if (x > 0 && x + wide > k) {
          next();
          bad += i > 0 ? (/\d\s$/.test(pieces[i - 1]) ? 1 : 0.5) : u > 0 ? 0.12 : 0;
        }
        if (wide <= k) {
          x += emsOf(piece);
          says += piece.replace(/[，。！？；：、“”《》（）\s]/g, "").length;
          return;
        }
        // one word longer than a line: cut wherever it is full
        for (const c of piece) {
          if (x > 0 && x + emOf(c) > k) {
            next();
            bad += 1.05;
          }
          x += emOf(c);
          says++;
        }
      });
    });
    if (split && x < 2.2) bad += 0.6;
  }
  return { lines, bad };
}

/**
 * The type for a Chinese card with a box `w` by `h` to fill: the size (px) and how wide to set it (em),
 * the largest that fits, giving up a little size for lines that break well.
 */
export function fitLines(text: string, w: number, h: number, o: { max: number; min: number; leading: number }): { size: number; wide: number } {
  let best = { size: o.min, wide: w / o.min - 0.15, score: -Infinity };
  for (let k = 6; k <= 20; k += 0.5) {
    const { lines, bad } = layLines(text, k);
    // (a hair of room at the end of a line: 0.15em, as CardWords sets it)
    const size = Math.floor(Math.min(o.max, w / (k + 0.15), h / (lines * o.leading)));
    if (size < o.min) continue;
    // worth it: a clean break for a quarter less size; a seventh line isn't
    const score = size * (1 - Math.min(0.8, bad * 0.27)) - Math.max(0, lines - 6) * 3;
    if (score > best.score + 0.01) best = { size, wide: k, score };
  }
  return { size: best.size, wide: best.wide };
}

/**
 * The same words as lines for a brush, which can't break them itself (a card kept as a picture,
 * truthPicture.ts): none wider than `room` by `measure`, broken only at a mark or a space, or anywhere in
 * a word longer than a whole line.
 */
export function breakLines(marks: string, room: number, measure: (s: string) => number): string[] {
  // (where a line may not end is a browser's business: here it only ends at a mark or a space)
  const text = marks.replace(/\u2060/g, "");
  const out: string[] = [];
  let line = "";
  const wide = (s: string) => measure(unmarked(s).trimEnd());
  const end = () => {
    const said = unmarked(line).trim();
    if (said) out.push(said);
    line = "";
  };
  for (const piece of text.match(/[^\u200b\s]+[\u200b\s]*|[\u200b\s]+/g) ?? []) {
    if (line && wide(line + piece) > room) end();
    if (wide(piece) <= room) {
      line += piece;
      continue;
    }
    for (const c of piece) {
      if (line && wide(line + c) > room) {
        // (a line never starts with the end of a quote or a comma: the letter before it comes along)
        const along = /[，。！？、；：”」）]/.test(c) && line.length > 1 ? line.slice(-1) : "";
        if (along) line = line.slice(0, -1);
        end();
        line = along;
      }
      line += c;
    }
  }
  end();
  return out;
}

/**
 * What says which card is up, at a table: its words in the language it was written in. One the table wrote can get its
 * other half a moment later, and is still the same card.
 */
export const cardSays = (v: { prompt: T | null; wrote?: "zh" | "en" }): string | undefined => v.prompt?.[v.wrote ?? "zh"];

/* ---------- what one phone keeps between games ---------- */

/** `lang`: what it was written in; `too`: the same in the other language ("": there is none), once it has been asked for (lib/tongues.ts); `heart`: written while only 走心 was being dealt */
export type OwnCard = { id: string; k: "truth" | "dare"; text: string; lang?: Tongue | null; too?: string; heart?: true };
/** What one was written in (`names`: everybody here; one kept from before 2027-01-02 never said). */
export const ownLang = (c: OwnCard, names: readonly string[]): Tongue | null => (c.lang === undefined ? tongueOf(c.text, names) : c.lang);
export const OWN_MAX = 40;
const OWN_KEY = "changle.truth.own.v1";
const SEEN_KEY = "changle.truth.seen.v1";
const MET_KEY = "changle.truth.met.v2";
const KINDS: CardKind[] = ["truth", "dare", "secret"];

/** The table's own cards on this phone (kept for the next game too). */
export function readOwn(): OwnCard[] {
  try {
    const list = JSON.parse(localStorage.getItem(OWN_KEY) ?? "[]") as unknown;
    if (!Array.isArray(list)) return [];
    return list
      .filter((c): c is OwnCard => !!c && typeof c === "object" && typeof c.id === "string" && typeof c.text === "string" && (c.k === "truth" || c.k === "dare"))
      .map(({ id, k, text, lang, too, heart }) => ({ id, k, text, ...(lang === "zh" || lang === "en" || lang === null ? { lang } : {}), ...(typeof too === "string" ? { too } : {}), ...(heart === true ? { heart } : {}) }))
      .slice(0, OWN_MAX);
  } catch {
    return [];
  }
}

export function writeOwn(list: OwnCard[]) {
  try {
    localStorage.setItem(OWN_KEY, JSON.stringify(list.slice(0, OWN_MAX)));
  } catch {
    /* private mode or full: the cards last for this game only */
  }
}

const NONE: Met = { truth: "", dare: "", secret: "" };

/** The cards this phone has met, playing on it or at a table online: as they're kept, and sent (shared/truthMet.ts). */
export function readMet(): Met {
  try {
    const kept = JSON.parse(localStorage.getItem(MET_KEY) ?? "null") as Partial<Met> | null;
    if (kept) return { ...NONE, ...Object.fromEntries(KINDS.filter((k) => typeof kept[k] === "string").map((k) => [k, kept[k]])) };
    // before 2026-12-26 a phone kept them by their words, and only those of its own games
    const old = JSON.parse(localStorage.getItem(SEEN_KEY) ?? "null") as Partial<Record<CardKind, unknown>> | null;
    if (!old) return NONE;
    const met = { ...NONE };
    for (const k of KINDS) {
      const list: unknown = old[k];
      if (Array.isArray(list)) met[k] = packMet(list.map((zh) => (typeof zh === "string" ? placeOf(k, zh) : undefined)).filter((at) => at !== undefined));
    }
    localStorage.setItem(MET_KEY, JSON.stringify(met));
    localStorage.removeItem(SEEN_KEY);
    return met;
  } catch {
    return NONE;
  }
}

/** A card this phone has met: the next games deal the others first. Once it has met all of a heat, it starts over with those. */
export function markMet(kind: CardKind, at: number) {
  try {
    const all = readMet();
    const met = unpackMet(all[kind]);
    if (met.has(at)) return;
    met.add(at);
    const heat = cardAt(kind, at)?.heat;
    const same = heat ? placesOf(kind, heat, undefined) : [];
    if (same.length && same.every((i) => met.has(i))) for (const i of [...met]) if (cardAt(kind, i)?.heat === heat) met.delete(i);
    localStorage.setItem(MET_KEY, JSON.stringify({ ...all, [kind]: packMet(met) }));
  } catch {
    /* nothing kept: the next game shuffles all of them again */
  }
}

/** A fresh pile of these cards (places), dealt from its end: the ones this phone hasn't met first, so a table that plays every week doesn't keep getting the same. */
export function freshFirst(kind: CardKind, places: readonly number[]): number[] {
  const met = unpackMet(readMet()[kind]);
  return freshest(kind, shuffle([...places]), (at) => Number(met.has(at)));
}

/* ---------- who sits where (one phone) ---------- */

/** That somebody has put them round the table on this phone, and how: their ids, clockwise from the top. (The order itself is the whole site's list of tonight's people, lib/crowd.ts.) */
export type Seating = string[];
const SEATS_KEY = "changle.truth.seats.v1";
/** 1号, 2号… are somebody else another night: their places are kept for tonight only */
const TONIGHT = 12 * 60 * 60 * 1000;
const numbered = (id: string) => id.startsWith("seat-");

export function readSeating(now = Date.now()): Seating | null {
  try {
    const s = JSON.parse(localStorage.getItem(SEATS_KEY) ?? "null") as { order?: unknown; at?: unknown } | null;
    if (!s || !Array.isArray(s.order)) return null;
    const old = typeof s.at !== "number" || now - s.at > TONIGHT;
    const order = s.order.filter((id): id is string => typeof id === "string" && !(old && numbered(id)));
    return order.length ? order : null;
  } catch {
    return null;
  }
}

/** They were put there tonight: another evening the same people sit somewhere else. */
export function seatedTonight(now = Date.now()): boolean {
  try {
    const s = JSON.parse(localStorage.getItem(SEATS_KEY) ?? "null") as { at?: unknown } | null;
    return typeof s?.at === "number" && now - s.at < TONIGHT;
  } catch {
    return false;
  }
}

export function writeSeating(order: Seating, now = Date.now()) {
  try {
    localStorage.setItem(SEATS_KEY, JSON.stringify({ order, at: now }));
  } catch {
    /* private mode: they sit like this for tonight */
  }
}

/* ---------- who a card means by 左边的人 ---------- */

/** the seats a card names somebody by, and the steps to them round the table: the next one is on the left */
const SIDES = [
  { side: "left", says: /左边(?:的)?两个人|\btwo people on your left\b/i, two: true },
  { side: "left", says: /左边(?:的人|那个人|那位|第一个|开始)|\b(?:on|to|from) your left\b/i, two: false },
  { side: "right", says: /右边(?:的人|那个人|那位|第一个|开始)|\b(?:on|to|from) your right\b/i, two: false },
  { side: "across", says: /对面(?:的人|那个人|那位)|\b(?:across from|opposite) you\b/i, two: false },
  { side: "beside", says: /(?:旁边|身边|左右|两边)(?:的人|那个人|那位|的?两个人)|\bnext to you\b/i, two: true },
] as const;
export type Side = (typeof SIDES)[number]["side"];
/** What to call whoever a card means, on a screen that doesn't know who that is. */
const ASIDE: Record<Side, T> = {
  left: { zh: "左边的人", en: "On the left" },
  right: { zh: "右边的人", en: "On the right" },
  across: { zh: "对面的人", en: "Across the table" },
  beside: { zh: "旁边的人", en: "Sitting next to them" },
};
export const asideOf = (text: string): T | undefined => {
  const at = SIDES.find((s) => s.says.test(text));
  return at && ASIDE[at.side];
};

/**
 * Whom a card means by 左边的人, 对面的人 and so on, when it is `up`'s and `order` is how everyone really
 * sits (clockwise, seen from above). With an odd number nobody is right across: then it's the one a
 * little to the left. `from`: the card only starts there and goes on round the table (从你左边开始数).
 */
export function meant<P extends { id: string }>(text: string, order: readonly P[], up: string | null | undefined): { side: Side; who: P[]; from: boolean } | null {
  const n = order.length;
  const at = order.findIndex((p) => p.id === up);
  const { side, two } = SIDES.find((s) => s.says.test(text)) ?? {};
  if (!side || at < 0 || n < 2) return null;
  const steps = side === "left" ? (two && n > 2 ? [1, 2] : [1]) : side === "right" ? [n - 1] : side === "across" ? [Math.floor(n / 2)] : [1, n - 1];
  return { side, who: [...new Set(steps.map((k) => (at + k) % n))].map((i) => order[i]), from: /[左右]边(?:第一个|开始)/.test(text) };
}

/** a space between Chinese and a name in Latin letters, as the site sets them */
const spaced = (name: string) => `${/^[\u4e00-\u9fff]/.test(name) ? "" : " "}${name}${/[\u4e00-\u9fff]$/.test(name) ? "" : " "}`;

/** ...and how the card says it, on the phone of `me` when everyone has their own. */
export function meantSays(m: { side: Side; who: readonly { id: string; name: string }[]; from: boolean }, zh: boolean, me?: string | null): string {
  const [a, b] = m.who.map((p) => (p.id === me ? (zh ? "你" : "you") : p.name));
  if (zh) {
    const side = { left: "左边", right: "右边", across: "对面", beside: "旁边" }[m.side];
    if (m.from) return `${side}从${spaced(a)}开始`;
    if (b) return `${side}是${spaced(a)}和${spaced(b)}`.trim();
    return m.who[0].id === me ? `${side}就是你` : `${side}是${spaced(a)}`.trim();
  }
  if (m.from) return `Start with ${a}`;
  // (either of two: their names say enough)
  if (m.side === "beside") return `${a === "you" ? "You" : a}${b ? ` or ${b}` : ""}`;
  return `${{ left: "On the left", right: "On the right", across: "Across" }[m.side]}: ${a}${b ? ` and ${b}` : ""}`;
}

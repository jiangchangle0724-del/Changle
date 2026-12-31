/**
 * 国王游戏 · 点个节目: what a king picks himself off the sheet of shows besides a dance (kingDance.ts): a record to race to,
 * or a way to draw, for whichever numbers he likes; and the words of the order that makes. Every screen has these; the
 * ones that turn up among his three are kingPlay.ts, which only the phone that deals them (and the rooms server) needs.
 */
import type { T } from "../i18n";
import type { Play } from "./kingKit";
import type { ListId } from "./records";

/** A drawing takes one number (everybody else guesses) or two (only the second may); a race, up to six or everyone. */
export const RACERS = 6;

/** The ways to draw a king may ask for. */
export const WAYS = ["plain", "eyes", "hand"] as const;
export type Way = (typeof WAYS)[number];
export const WAY_NAMES: Record<Way, T> = {
  plain: { zh: "好好画", en: "Fair and square" },
  eyes: { zh: "闭着眼睛画", en: "Eyes shut" },
  hand: { zh: "换只手画", en: "Wrong hand" },
};
export const isWay = (x: unknown): x is Way => (WAYS as readonly unknown[]).includes(x);

/** What a king picks off the sheet. */
export type Show = { game: "draw"; way: Way } | { game: "tune"; rec: ListId };

/** What it goes by, for the screens (a show of his own is no order of ours: nothing to remember). */
export const showId = (x: Show) => (x.game === "draw" ? `pd-own-${x.way}` : `pt-own-${x.rec}`);

/** Everybody's own rule for a show he picks himself: a drawing nobody gets is a sip, a race lost is two (one, when it's everyone's). */
export const showPlay = (x: Show, n: number | "all"): Play => (x.game === "draw" ? { game: "draw", pay: 1, ...(n !== "all" && n > 1 ? { only: true as const } : {}) } : { game: "tune", rec: x.rec, pay: n === "all" ? 1 : 2 });

const list = (n: number, zh: boolean) => {
  const at = [..."abcdef"].slice(0, n).map((k) => `{${k}}`);
  if (!zh) return at.length === 1 ? `No. ${at[0]}` : `Nos. ${at.slice(0, -1).join(", ")} and ${at[at.length - 1]}`;
  // (three or more: the numbers alone, or the edict is all 号)
  return at.length === 2 ? `${at[0]}号和${at[1]}号` : `${at.join("、")}号`;
};

/** The order's words for a show the king picked, as this table pays (`custom`: its own penalty). `n` numbers called, or everyone. */
export function showText(x: Show, n: number | "all", custom: boolean): T {
  const sip = custom ? { zh: "受罚", en: "pays" } : { zh: "喝一口", en: "drinks" };
  const two = custom ? { zh: "受罚", en: "pays" } : { zh: "喝两口", en: "takes two sips" };
  if (x.game === "draw") {
    const zh = { plain: "", eyes: "闭着眼睛", hand: "用平时不用的那只手" }[x.way];
    const en = { plain: "", eyes: " with both eyes shut", hand: " with the wrong hand" }[x.way];
    if (n !== "all" && n > 1) return { zh: `{a}号${zh}画，只许{b}号猜，别人不许出声。猜不中，两个人都${sip.zh}。`, en: `No. {a} draws${en}, and only No. {b} may guess. Miss it and you both ${custom ? "pay" : "drink"}.` };
    return { zh: `{a}号${zh}画一幅，全桌来猜。没人猜中，{a}号${sip.zh}。`, en: `No. {a} draws${en}, and everyone guesses. Nobody gets it? No. {a} ${sip.en}.` };
  }
  if (n === "all") return { zh: `全体抢歌名，三首歌，一首都没抢到的${sip.zh}。`, en: `Everyone races to name three songs. Get none and you ${custom ? "pay" : "drink"}.` };
  if (n <= 1) return { zh: `{a}号一个人听三首歌，猜对两首算过关，过不了${two.zh}。`, en: `No. {a} hears three songs and has to name two. Can't? No. {a} ${two.en}.` };
  return n === 2
    ? { zh: `{a}号和{b}号抢歌名，三首定胜负，输的${two.zh}。`, en: `Nos. {a} and {b} race to name three songs. The loser ${two.en}.` }
    : { zh: `${list(n, true)}抢歌名，三首歌，垫底的${two.zh}。`, en: `${list(n, false)} race to name three songs. Last place ${two.en}.` };
}

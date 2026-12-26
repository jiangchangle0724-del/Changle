// 订单留言 (T144; Steve's "继续"), as a delivery app's order has a way to write to the other side: the buyer and the
// shop's people write to each other on an order, from the moment it's placed until two weeks after it's over. What's said
// most has a line ready, a tap away, which each of the two reads in their own language; anything else is typed, and stays
// as it was written (nobody translates it, and no AI sees it). Pure rules; src/server/talks.ts keeps what's written.
import { PHOTO_RE } from "./ids";
import { cleanLines } from "./text";
import type { Order } from "./types";

/** One message, the messages of one order, and how many each of the two may write on it in a day. */
export const TALK_WORDS = 300;
export const TALK_MOST = 100;
export const TALK_A_DAY = 40;
/** Pictures with one message (T162): what a payment came to, what's wrong with something, where the door is. */
export const TALK_PICTURES = 3;
/** What's written goes this long after the last word. */
export const TALK_KEPT = 180 * 86_400_000;
/** It stays open so long after the order was handed over or called off; and one nobody ticked off, so long after it was placed. */
export const TALK_AFTER = 14 * 86_400_000;
export const TALK_UNTICKED = 120 * 86_400_000;

export type TalkSide = "buyer" | "shop";

/** The lines ready to send, a side's each, in both languages. (`demo`: an example shop's own answer.) */
export const READY = {
  ok: { zh: "好的", en: "OK" },
  paid: { zh: "钱转过去了，麻烦看一下", en: "I've paid. Could you check?" },
  late: { zh: "我会晚一点到", en: "I'll be a little late" },
  time: { zh: "可以换个时间取吗？", en: "Could I pick it up at another time?" },
  where: { zh: "我到了，找不到地方", en: "I'm here but can't find the place" },
  when: { zh: "大概什么时候能送到？", en: "About when will it arrive?" },
  door: { zh: "放门口就好", en: "Please leave it at my door" },
  change: { zh: "我想改一下这单", en: "I'd like to change this order" },
  thanks: { zh: "收到了，谢谢！", en: "Got it, thank you!" },
  yes: { zh: "好的，没问题", en: "Sure, no problem" },
  no: { zh: "不好意思，这次不行", en: "Sorry, not this time" },
  ready: { zh: "准备好了，可以来取", en: "It's ready to pick up" },
  way: { zh: "在路上了，快到了", en: "On the way, nearly there" },
  left: { zh: "放在门口了", en: "It's at your door" },
  pay: { zh: "麻烦付一下款，备注写订单号", en: "Please pay when you can, with the order number in the note" },
  nopay: { zh: "还没看到你的钱，麻烦看看发到哪里了", en: "I haven't seen your payment yet. Could you check where it was sent?" },
  got: { zh: "钱收到了，谢谢", en: "Payment received, thank you" },
  out: { zh: "有一样没货了，换成别的可以吗？", en: "One item is out of stock. Could we swap it for something else?" },
  bye: { zh: "谢谢，欢迎再来！", en: "Thank you, see you again!" },
  demo: { zh: "收到！真的店会在这里回你。（示例店自动回复）", en: "Got it! A real shop answers you here. (The example shop replies by itself.)" },
} as const;
export type ReadyLine = keyof typeof READY;
const BUYERS: readonly ReadyLine[] = ["ok", "paid", "late", "time", "where", "when", "door", "change", "thanks"];
const SHOPS: readonly ReadyLine[] = ["yes", "no", "ready", "way", "left", "pay", "nopay", "got", "out", "bye"];
export const isReady = (key: unknown): key is ReadyLine => typeof key === "string" && Object.hasOwn(READY, key);

/** What was written: a line that was ready (`ready`), or words; or neither, only pictures. */
export interface Said {
  byShop: boolean;
  ready: ReadyLine | null;
  words: string;
  at: number;
  /** how many pictures came with it */
  pics?: number;
}
export interface TalkNote extends Omit<Said, "pics"> {
  id: string;
  /** the pictures that came with it: only the two of them see these */
  photos?: string[];
  /** 示例店: a visitor's own words, kept from whoever looks around its back office */
  hid?: true;
}
/** (示例店的商家后台) …as anybody else may know of it: that something was written, and nothing of what. */
export const hushed = ({ byShop, ready, at }: Said): Said => ({ byShop, ready, words: "", at });
/** Where an order's writing stands, for one of the two: how many there are, the last of them, and whether the other wrote since they looked. */
export interface TalkState {
  n: number;
  last: Said | null;
  fresh: boolean;
  /** 我付好了 (T150): when its buyer last said they've paid, unless the shop has answered that it isn't in */
  saidPaid?: number;
}

/** 我付好了 (T150): when their buyer said they've paid, as these messages have it; the shop saying it isn't in takes that back. */
export function saidPaidIn(notes: readonly Pick<Said, "byShop" | "ready" | "at">[]): number | undefined {
  let at: number | undefined;
  for (const note of notes) at = note.byShop ? (note.ready === "nopay" ? undefined : at) : note.ready === "paid" ? note.at : at;
  return at;
}

/** …and where it all stands once whoever asks has read them. */
export function readThrough(notes: readonly TalkNote[]): TalkState | null {
  const last = notes[notes.length - 1];
  return last ? { n: notes.length, last: { ...last, pics: last.photos?.length }, fresh: false, saidPaid: saidPaidIn(notes) } : null;
}

export const readyWords = (key: ReadyLine, lang: "zh" | "en"): string => READY[key][lang];

type Standing = Pick<Order, "status" | "how" | "createdAt" | "pickedAt" | "paidAt" | "updatedAt">;
/** May the two of them still write on it? */
export function talkOpen(order: Pick<Standing, "status" | "createdAt" | "pickedAt" | "updatedAt">, now: number): boolean {
  const over = order.status === "cancelled" ? order.updatedAt : order.pickedAt;
  return over === null ? now < order.createdAt + TALK_UNTICKED : now < over + TALK_AFTER;
}

/** The lines that fit an order as it stands, for one of the two: first the answer to what the other just wrote. */
export function readyFor(side: TalkSide, order: Pick<Standing, "status" | "how" | "pickedAt" | "paidAt">, last: Said | null): ReadyLine[] {
  const asked = !!last && last.byShop === (side === "buyer");
  const gone = order.status === "cancelled";
  const had = order.pickedAt !== null;
  const pickup = order.how === "pickup";
  if (side === "buyer") {
    if (gone) return asked ? ["ok"] : [];
    if (had) return ["thanks"];
    return [...(asked ? (["ok"] as const) : []), ...(order.status === "confirmed" && order.paidAt === null ? (["paid"] as const) : []), ...(pickup ? (["late", "time", "where"] as const) : (["when", "door"] as const)), "change"];
  }
  // (说付过了, and the shop doesn't see it: that's what it would ask)
  const answers: ReadyLine[] = asked ? (last.ready === "paid" && order.paidAt === null ? ["nopay", "yes"] : ["yes", "no"]) : [];
  if (gone) return answers;
  if (had) return [...answers, ...(pickup ? [] : (["left"] as const)), "bye"];
  return [...answers, ...(pickup ? (["ready"] as const) : (["way", "left"] as const)), order.paidAt === null ? "pay" : "got", "out"];
}

/** A message as it was sent: one of that side's ready lines, or words (300 at most, lines kept), or pictures (kept before it, by their ids), with words or without; null for none of them. */
export function readTalk(input: Record<string, unknown> | null, side: TalkSide): (Pick<Said, "ready" | "words"> & { photos?: string[] }) | null {
  if (!input) return null;
  if (input.ready !== undefined) return isReady(input.ready) && (side === "buyer" ? BUYERS : SHOPS).includes(input.ready) ? { ready: input.ready, words: "" } : null;
  const sent = input.photos ?? [];
  if (!Array.isArray(sent) || sent.length > TALK_PICTURES || !sent.every((id): id is string => typeof id === "string" && PHOTO_RE.test(id))) return null;
  const photos = [...new Set(sent)];
  const words = cleanLines(input.words, TALK_WORDS) ?? "";
  return words || photos.length ? { ready: null, words, ...(photos.length && { photos }) } : null;
}

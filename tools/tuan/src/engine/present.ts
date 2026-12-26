// 送礼物 (T158, 2026-12-25; Steve: 学习 shopify 和淘宝): an order for somebody else. Its giver says who it's for and writes a card.
// Either they say when and where themselves, as in any order, or they get a link to send: whoever it's for unwraps it there, sees
// what's in it and never what it cost, and says when and how they'd like to have it. Nothing is ordered before that; then it's an
// order like any other, its giver's to pay. Pure rules; src/server/presents.ts keeps them, ui/Present.tsx is the page.
import { cleanLine, cleanLines } from "./text";
import { phoneDigits } from "./phone";
import type { Color } from "./look";

/** One nobody has taken lapses after so long (or when its group buy closes, if that's sooner). */
export const PRESENT_MS = 14 * 86_400_000;
/** …and is gone altogether so long after that. */
export const PRESENT_KEPT = 30 * 86_400_000;
export const PRESENT_WORDS = 120;
export const PRESENT_NAME = 30;
/** Gifts one phone number may have waiting to be taken in one offer. (Those taken are no longer counted, nor as its own orders.) */
export const PRESENTS_PER_PHONE = 20;

/** The papers it can be wrapped in: some of the shops' colors. */
export const WRAPS = ["coral", "amber", "rose", "jade", "violet"] as const satisfies readonly Color[];
export type Wrap = (typeof WRAPS)[number];

/** What's written on cards most: whoever reads one has it in their own language. */
export const CARDS = [
  { zh: "生日快乐！", en: "Happy birthday!" },
  { zh: "新年快乐！", en: "Happy New Year!" },
  { zh: "谢谢你！", en: "Thank you!" },
  { zh: "想你了", en: "Thinking of you" },
  { zh: "早日康复", en: "Get well soon" },
  { zh: "一点小心意，请收下", en: "A little something for you" },
] as const;
export const cardIn = (words: string, lang: "zh" | "en"): string => CARDS.find((card) => card.zh === words || card.en === words)?.[lang] ?? words;

/** Who an order is for, where that isn't whoever pays for it; kept with the order. */
export interface PresentTo {
  name: string;
  /** their number, for the shop: as the giver typed it, or as they did themselves; "" for none */
  phone: string;
  /** the card, "" for none */
  words: string;
  /** they took it from its link, and said themselves when and where: their number, their address and what they wrote are for the shop alone */
  took: boolean;
  /** what they asked for with it ("" for none), apart from what the giver did */
  note: string;
}

/** One as it's being filled in at checkout. `ask`: they choose when and where; `door`: they may have it brought, the giver paying. */
export interface Gift {
  name: string;
  words: string;
  wrap: Wrap;
  phone: string;
  ask: boolean;
  door: boolean;
}

// (the page says who it's from and what they wrote: nobody is to be sent somewhere else from it)
const LINK_RE = /(?:https?:|www\.|:\/\/|[a-z0-9-]\.(?:com|ca|cn|net|org|co|io|me|cc|xyz|top|shop|app|link|ly)(?![a-z]))/i;

export const linked = (...texts: string[]): boolean => texts.some((text) => LINK_RE.test(text));

export type PresentRefusal = "to" | "cardlink" | "tophone";
/** What's wrong with one as it's being filled in, or null: what readTo would turn down, said before it's sent. */
export function giftTrouble({ name, words, phone, ask }: Gift): PresentRefusal | null {
  if (!name.trim()) return "to";
  if (linked(words, name)) return "cardlink";
  return !ask && phone.trim() && phoneDigits(phone) === null ? "tophone" : null;
}
/** Who it's for and the card, as the giver's phone sent them. */
export function readTo(input: unknown): { ok: true; to: Pick<PresentTo, "name" | "phone" | "words">; wrap: Wrap } | { ok: false; error: PresentRefusal } {
  const raw = input && typeof input === "object" && !Array.isArray(input) ? (input as Record<string, unknown>) : {};
  const name = cleanLine(raw.name, PRESENT_NAME);
  if (!name) return { ok: false, error: "to" };
  const words = cleanLines(raw.words, PRESENT_WORDS);
  if (linked(words, name)) return { ok: false, error: "cardlink" };
  const typed = typeof raw.phone === "string" && raw.phone.trim() !== "";
  const phone = typed ? phoneDigits(raw.phone) : "";
  if (phone === null) return { ok: false, error: "tophone" };
  return { ok: true, to: { name, phone, words }, wrap: (WRAPS as readonly unknown[]).includes(raw.wrap) ? (raw.wrap as Wrap) : WRAPS[0] };
}

/** One as the database keeps it with its order (JSON, null for none). */
export function toIn(kept: unknown): PresentTo | null {
  if (typeof kept !== "string" || !kept) return null;
  try {
    const raw = JSON.parse(kept) as Partial<PresentTo>;
    return typeof raw.name === "string" ? { name: raw.name, phone: raw.phone ?? "", words: raw.words ?? "", took: raw.took === true, note: raw.note ?? "" } : null;
  } catch {
    return null;
  }
}

/** Whoever comes for it, or is home when it's brought: who it's for, where that isn't its buyer. */
export const comesFor = (order: { name: string; phone: string; to?: PresentTo | null }): { name: string; phone: string } => ({ name: order.to?.name || order.name, phone: order.to?.phone || order.phone });
/** What was asked for with it, by the giver and by whoever took it. */
export const askedOf = (order: { note: string; to?: PresentTo | null }): string => [order.note, order.to?.note].filter(Boolean).join(" · ");

/** Where one stands: still to be taken, an order, taken back by its giver, or past its time. */
export type PresentState = "wrapped" | "taken" | "back" | "lapsed";
export interface PresentTimes {
  createdAt: number;
  openedAt: number | null;
  takenAt: number | null;
  backAt: number | null;
}
/** The phones told of one are kept with an order's (push_subs), under a name no order's code can be. */
export const presentRef = (token: string): string => `g:${token}`;

/** Until when it can be taken (`closesAt`: its group buy's, or none for a shop's own goods). */
export const presentUntil = (createdAt: number, closesAt: number | null): number => Math.min(createdAt + PRESENT_MS, closesAt ?? Infinity);
export function presentState({ takenAt, backAt }: PresentTimes, until: number, now: number): PresentState {
  return takenAt !== null ? "taken" : backAt !== null ? "back" : now >= until ? "lapsed" : "wrapped";
}

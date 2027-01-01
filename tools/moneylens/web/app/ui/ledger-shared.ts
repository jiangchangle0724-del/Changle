// What the app and other screens need from Transactions without loading it: the screen itself
// loads lazily (2026-12-20), so its position in browser history and a day's name live here.
import { getLang } from "../first-words";
import { todayHere } from "./common";
import { dayText } from "./meters";
import type { LinePick } from "../../../src/app/transactions";
import type { OpenVault } from "../../../src/vault/crypto";

// An Ask drill-down keeps just an opaque reference on the history step. Only
// the current open vault can resolve it, and a reload drops the whole selection.
export type LedgerPick = LinePick | { ask: string };
type AnswerLines = {
  /** What the list is, where it is no answer to a question. */
  title?: string;
  question: string;
  ids: Set<string>;
  parts?: Map<string, number>;
};
export const answerLines = new WeakMap<OpenVault, Map<string, AnswerLines>>();

/**
 * The question whose answer was left for the lines behind it: Back from them, to the screen it was asked on, finds the
 * answer again (Dashboard.tsx, `AskEntry`). Any other way off them, and it is let go of. Never on a history step.
 */
let asked: { vault: OpenVault; question: string; depth: number; laid: boolean } | null = null;
const depth = (): number => (typeof history.state?.depth === "number" ? history.state.depth : 0);
export const askedLast = {
  /** Before its lines are laid over the screen it was asked on. */
  keep(vault: OpenVault, question: string): void { asked = { vault, question, depth: depth(), laid: false }; },
  /** A screen is laid over another: the first is the lines it was kept for; after any other it is let go of. */
  laid(): void {
    if (asked?.laid === false) asked.laid = true;
    else asked = null;
  },
  drop(): void { asked = null; },
  take(vault: OpenVault): string | undefined {
    if (asked?.vault !== vault || asked.depth !== depth()) return undefined;
    const { question } = asked;
    asked = null;
    return question;
  },
};

/** How many lines are drawn at first: a few screens of them. More come as their end is neared (Ledger.tsx, `MoreLines`). */
export const PAGE = 40;
/** How many come at a time after that. */
export const MORE = 80;

export type LedgerPosition = { filter: string; search: string; most: number; open: string | null; entered: string | null; moved: string[] };
/** Browser history is input too: accept only the shape this screen keeps. */
export function ledgerPositionIn(state: unknown): LedgerPosition | undefined {
  const p = typeof state === "object" && state !== null ? (state as { ledger?: unknown }).ledger : undefined;
  if (typeof p !== "object" || p === null) return undefined;
  const v = p as Partial<LedgerPosition>;
  return typeof v.filter === "string" && typeof v.search === "string" && Number.isSafeInteger(v.most) && v.most! >= PAGE &&
    (v.open === null || typeof v.open === "string") && (v.entered === null || typeof v.entered === "string") && Array.isArray(v.moved) && v.moved.every((id) => typeof id === "string") ? v as LedgerPosition : undefined;
}

const WEEKDAY = { zh: new Intl.DateTimeFormat("zh-CN", { weekday: "short", timeZone: "UTC" }), en: new Intl.DateTimeFormat("en-CA", { weekday: "long", timeZone: "UTC" }) };
export function dayName(day: string): string {
  const date = new Date(`${day}T00:00:00Z`);
  const zh = getLang() === "zh";
  const weekday = (zh ? WEEKDAY.zh : WEEKDAY.en).format(date);
  return zh ? `${dayText(day, todayHere())} ${weekday}` : `${weekday}, ${dayText(day, todayHere())}`;
}

/** A line's action sheet takes one Back step of its own (C71). While it is open, or while its own Back is on the
 * way, the app's history handler must leave the screen, its account and its account card as they are: otherwise
 * closing the sheet drops the card from the top of the account's lines and the rows jump (found by C73). */
export const lineSheet = { open: false, backs: 0 };
/** True (and the pending Back counted) when a history step belongs to the line action sheet. */
export function lineSheetStep(): boolean {
  if (lineSheet.backs > 0) return (lineSheet.backs -= 1), true;
  return lineSheet.open;
}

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
  question: string;
  ids: Set<string>;
  parts?: Map<string, number>;
};
export const answerLines = new WeakMap<OpenVault, Map<string, AnswerLines>>();

/** How many lines are drawn at first, and added at each "more". */
export const PAGE = 100;

export type LedgerPosition = { filter: string; search: string; most: number; open: string | null; entered: string | null; moved: string[] };
/** Browser history is input too: accept only the shape this screen keeps. */
export function ledgerPositionIn(state: unknown): LedgerPosition | undefined {
  const p = typeof state === "object" && state !== null ? (state as { ledger?: unknown }).ledger : undefined;
  if (typeof p !== "object" || p === null) return undefined;
  const v = p as Partial<LedgerPosition>;
  return typeof v.filter === "string" && typeof v.search === "string" && Number.isSafeInteger(v.most) && v.most! >= PAGE &&
    (v.open === null || typeof v.open === "string") && (v.entered === null || typeof v.entered === "string") && Array.isArray(v.moved) && v.moved.every((id) => typeof id === "string") ? v as LedgerPosition : undefined;
}

export function dayName(day: string): string {
  const date = new Date(`${day}T00:00:00Z`);
  const zh = getLang() === "zh";
  const weekday = new Intl.DateTimeFormat(zh ? "zh-CN" : "en-CA", { weekday: zh ? "short" : "long", timeZone: "UTC" }).format(date);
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

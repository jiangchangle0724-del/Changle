// What the app and other screens need from Transactions without loading it: the screen itself
// loads lazily (2026-12-20), so its position in browser history and a day's name live here.
import { getLang } from "../first-words";
import { todayHere } from "./common";
import { dayText } from "./meters";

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

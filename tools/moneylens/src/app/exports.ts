/**
 * A record of each export the app makes (VAULT-5): which file, and when. They sync like the rest, so an export on one
 * device counts on all, and the dashboard can say how long ago the last one was. Records are checked again every time
 * they are read, as budgets.ts does: one that is not what it should be is left out, not trusted.
 */
import { newId } from "../core/ids";
import type { Store } from "../vault/sync";
import { BOOK } from "./ledger";
import type { Changed } from "./transactions";

export type ExportKind = "transactions" | "settings";
export type Exported = { id: string; what: ExportKind; made: string };

/** An export older than this many whole days is no longer enough: the person is reminded. */
export const REMIND_AFTER_DAYS = 30;
const DAY = 24 * 60 * 60 * 1000;

const KINDS: readonly unknown[] = ["transactions", "settings"];
/** A record's time, or NaN when it is not a time as `toISOString` writes one (seconds, or milliseconds too). */
function timeOf(made: unknown): number {
  if (typeof made !== "string" || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/.test(made)) return NaN;
  return Date.parse(made);
}

/** Notes that an export was made `now`. The file is the person's whether or not this works: the caller does not wait on it. */
export function recordExport(store: Store, what: ExportKind, now: number = Date.now()): Changed {
  const done = store.add("export", BOOK, { id: newId(), what, made: new Date(now).toISOString() });
  return done.ok ? { ok: true } : { ok: false, why: done.why === "full" ? "full" : "invalid" };
}

/** Notes that the table for a year's tax return was saved (taxtime.ts). It is a few lines and no copy of the records: `lastExport` leaves it out. */
export function recordTax(store: Store, year: string, now: number = Date.now()): Changed {
  const done = store.add("export", BOOK, { id: newId(), what: "tax", year, made: new Date(now).toISOString() });
  return done.ok ? { ok: true } : { ok: false, why: done.why === "full" ? "full" : "invalid" };
}
export const taxSaved = (store: Store, year: string): boolean => store.list("export").some((v) => v.what === "tax" && v.year === year);

/** The newest export that counts, or nothing. A record without one of the two kinds, or without a time, is left out. */
export function lastExport(store: Store): Exported | undefined {
  let newest: Exported | undefined;
  for (const v of store.list("export")) {
    if (typeof v.id !== "string" || !KINDS.includes(v.what) || Number.isNaN(timeOf(v.made))) continue;
    const found = v as unknown as Exported;
    if (!newest || timeOf(found.made) > timeOf(newest.made) || (timeOf(found.made) === timeOf(newest.made) && found.id < newest.id)) newest = found;
  }
  return newest;
}

/**
 * What the dashboard says about exports at `now`: "none" (never), `days` (the last was more than 30 whole days ago), or
 * nothing at all (a recent one). A last export dated after `now` (a clock set back) counts as made today.
 */
export function reminderOf(store: Store, now: number = Date.now()): { kind: "none" } | { kind: "old"; days: number } | null {
  const last = lastExport(store);
  if (!last) return { kind: "none" };
  const days = Math.max(0, Math.floor((now - timeOf(last.made)) / DAY));
  return days > REMIND_AFTER_DAYS ? { kind: "old", days } : null;
}

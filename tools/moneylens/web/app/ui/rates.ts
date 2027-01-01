/**
 * The exchange rates a book in more than one currency is told in one by (src/app/onemoney.ts): asked of this server a
 * year at a time, and kept on this device, so that the home is told in one at once the next time, offline too. They are
 * public figures; what is asked says only that some account is not in the main currency. Asked for only for such a book.
 */
import { goBy, ratesTo, yearsWanted } from "../../../src/app/onemoney";
import type { Day } from "../../../src/core/dates";
import { FIRST_YEAR, RateTable, yearOf, type YearOfRates } from "../../../src/core/rates";
import type { Store } from "../../../src/vault/sync";
import { getLang } from "../first-words";
import { todayHere } from "./common";

const KEY = "moneylens.rates";
/** This year's rates are asked for again after this long; a year gone by never changes. */
const FRESH = 3 * 3600_000;
/** A screen waits this long for rates it has none of; they are used as soon as they come. */
const PATIENCE = 2500;
/** A year that did not come is not asked for again before this long, whatever is saved meanwhile. */
const AGAIN = 60_000;

const years = new Map<number, YearOfRates>();
let at = 0, read = false;
const asking = new Map<number, Promise<boolean>>(), refused = new Map<number, number>();

function kept(): void {
  if (read) return;
  read = true;
  try {
    const had = JSON.parse(localStorage.getItem(KEY) ?? "null") as { at?: unknown; years?: unknown[] } | null;
    for (const raw of had?.years ?? []) {
      const year = yearOf(raw, (raw as { year?: number } | null)?.year ?? 0);
      if (year) years.set(year.year, year);
    }
    if (typeof had?.at === "number" && had.at <= Date.now()) at = had.at;
  } catch { /* (nothing kept, or nothing that can be read: asked for again) */ }
}
function keep(): void {
  try { localStorage.setItem(KEY, JSON.stringify({ at, years: [...years.values()] })); } catch { /* (a full or private store: asked for again next time) */ }
}

/** Asks for one year; whether it came. */
function ask(year: number): Promise<boolean> {
  const going = asking.get(year);
  if (going) return going;
  const asked = (async () => {
    try {
      const answer = await fetch(`/rates/${year}`, { credentials: "omit" });
      const found = answer.ok ? yearOf(await answer.json(), year) : null;
      if (!found) return refused.set(year, Date.now()), false;
      years.set(year, found);
      return true;
    } catch { return refused.set(year, Date.now()), false; } finally { asking.delete(year); }
  })();
  asking.set(year, asked);
  return asked;
}

/** Everything there is a rate of so far, for the sums to go by; whoever shows some draws them again. */
function go(): void {
  goBy(years.size ? new RateTable([...years.values()]) : null);
  dispatchEvent(new Event("rates"));
}

/**
 * Has the rates this book is told by ready: at once when this device has them (this year's are then asked for again
 * behind it, when they are old), or once they come, or after a moment without them. `also`: a day a line is about to be
 * entered on in another currency, before the book has anything in it.
 */
export async function ratesFor(store: Store, also?: Day): Promise<void> {
  const today = todayHere(), now = Number(today.slice(0, 4)), due = (year: number): boolean => Date.now() - (refused.get(year) ?? 0) > AGAIN;
  const wanted = [...new Set([...yearsWanted(store, today), ...(also ? [Number(also.slice(0, 4)) - (also.slice(5) < "01-10" ? 1 : 0), Number(also.slice(0, 4))] : [])])].filter((year) => year >= FIRST_YEAR);
  if (!wanted.length) return;
  kept();
  const missing = wanted.filter((year) => !years.has(year) && due(year)), old = years.has(now) && Date.now() - at > FRESH && due(now);
  if (years.size && ratesTo() === null) go();
  if (!missing.length && !old) return;
  const come = Promise.all([...missing, ...(old ? [now] : [])].map(ask)).then((came) => {
    if (came.some(Boolean)) (at = Date.now()), keep(), go();
  });
  // (the first days of a year have no rate yet, and go by the last of the year before: nothing to wait for)
  if (missing.some((year) => year !== now || today.slice(5) > "01-05")) await Promise.race([come, new Promise((done) => setTimeout(done, PATIENCE))]);
}

/** A currency's own name ("人民币", "Chinese yuan"), or its code where the browser knows none. */
export function currencyName(code: string): string {
  try { return new Intl.DisplayNames([getLang() === "zh" ? "zh-CN" : "en-CA"], { type: "currency" }).of(code) ?? code; } catch { return code; }
}

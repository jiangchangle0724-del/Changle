/**
 * The exchange rates a book in more than one currency is told in one by (src/app/onemoney.ts): asked of this server a
 * year at a time, and kept on this device, so that the home is told in one at once the next time, offline too. They are
 * public figures; what is asked says only that some account is not in the main currency. Loaded only for such a book.
 */
import { goBy, ratesTo, yearsWanted } from "../../../src/app/onemoney";
import { addDays } from "../../../src/core/dates";
import { RateTable, yearOf, type YearOfRates } from "../../../src/core/rates";
import type { Store } from "../../../src/vault/sync";
import { todayHere } from "./common";

const KEY = "moneylens.rates";
/** This year's rates are asked for again after this long; a year gone by never changes. */
const FRESH = 3 * 3600_000;
/** A screen waits this long for rates it has none of; they are used as soon as they come. */
const PATIENCE = 2500;

const years = new Map<number, YearOfRates>();
let at = 0, read = false;
const asking = new Map<number, Promise<boolean>>();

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
      if (!found) return false;
      years.set(year, found);
      return true;
    } catch { return false; } finally { asking.delete(year); }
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
 * behind it, when they are old), or once they come, or after a moment without them.
 */
export async function ratesFor(store: Store): Promise<void> {
  const today = todayHere(), wanted = yearsWanted(store, today), now = Number(today.slice(0, 4));
  if (!wanted.length) return;
  kept();
  const missing = wanted.filter((year) => !years.has(year)), old = !missing.includes(now) && Date.now() - at > FRESH;
  if (years.size && ratesTo() === null) go();
  if (!missing.length && !old) return;
  const come = Promise.all([...missing, ...(old ? [now] : [])].map(ask)).then((came) => {
    if (came.some(Boolean)) (at = Date.now()), keep(), go();
  });
  // (the first days of a year have no rate yet, and go by the last of the year before: nothing to wait for)
  if (missing.some((year) => year !== now || today.slice(5) > "01-05")) await Promise.race([come, new Promise((done) => setTimeout(done, PATIENCE))]);
}

/** The day before which the rates at hand say nothing new: for saying how old they are. */
export const ratesOld = (today: string): boolean => (ratesTo() ?? "") < addDays(today, -7);

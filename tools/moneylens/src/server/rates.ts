/**
 * A year of exchange rates, for the app to tell amounts in other currencies in one (src/core/rates.ts).
 *
 * They are the Bank of Canada's daily average rates, asked of its Valet API (free to use with the Bank named as the
 * source; one figure a business day, by 16:30 Eastern). This server asks, and hands them out: the app's page never talks
 * to anybody else (T-8, OBS-2), and the Bank learns nothing of who asks. A request is for a whole year and every
 * currency there is, so all it says is that somebody's accounts are not all in Canadian dollars. The figures are
 * public and hold nobody's data: an answer may be kept, here and in the browser.
 */
import { FIRST_YEAR, RATED, type YearOfRates } from "../core/rates";

const ASK = "https://www.bankofcanada.ca/valet/observations";
/** The Bank is given this long to answer, and no more than this much of an answer is read. */
const WAIT = 8000, MOST = 400_000;

/** The year asked for by "/rates/2026"; null for any other path, and for a year the Bank has no daily rates of. */
export function yearAsked(path: string, now: Date): number | null {
  const found = /^\/rates\/(20\d\d)$/.exec(path);
  const year = found ? Number(found[1]) : 0;
  return year >= FIRST_YEAR && year <= now.getUTCFullYear() ? year : null;
}

/** For how many seconds a year may be kept: one gone by for a month, this one until the next rate can have come. */
export const keptFor = (year: number, now: Date): number => (year < now.getUTCFullYear() ? 30 * 86_400 : 3 * 3600);

/** The Bank's answer as a year of rates; null when it is not one. */
export function read(raw: unknown, year: number): YearOfRates | null {
  const rows = (raw as { observations?: unknown } | null)?.observations;
  if (!Array.isArray(rows)) return null;
  const days: string[] = [], rates: Record<string, (number | null)[]> = Object.fromEntries(RATED.map((code) => [code, []]));
  for (const row of rows as Record<string, unknown>[]) {
    const day = typeof row?.d === "string" ? row.d : "";
    if (!day.startsWith(`${year}-`) || !/^\d{4}-\d\d-\d\d$/.test(day) || (days.length && day.slice(5) <= days[days.length - 1]!)) continue;
    const of = RATED.map((code) => Number((row[`FX${code}CAD`] as { v?: unknown } | undefined)?.v));
    if (!of.some((rate) => rate > 0)) continue;
    days.push(day.slice(5));
    RATED.forEach((code, i) => rates[code]!.push(of[i]! > 0 && Number.isFinite(of[i]!) ? of[i]! : null));
  }
  return days.length ? { year, days, rates } : null;
}

/** Asks the Bank for a year; null when it does not answer, or not with rates. */
export async function askBank(year: number, ask: typeof fetch = fetch): Promise<YearOfRates | null> {
  const series = RATED.map((code) => `FX${code}CAD`).join(",");
  try {
    const answer = await ask(`${ASK}/${series}/json?start_date=${year}-01-01&end_date=${year}-12-31`, { signal: AbortSignal.timeout(WAIT), headers: { Accept: "application/json" } });
    if (!answer.ok) return null;
    const text = await answer.text();
    return text.length <= MOST ? read(JSON.parse(text), year) : null;
  } catch {
    return null;
  }
}

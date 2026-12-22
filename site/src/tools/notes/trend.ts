/**
 * A year of a rate, from the Bank of Canada's daily rates (Valet API: free to use with the Bank named
 * as the source; one figure a business day, by 16:30 Eastern). Everything is quoted in Canadian
 * dollars there, so any two of our currencies come from two of its series. Kept on the phone for the
 * day, so the Bank is asked once.
 */
import type { Code } from "../money";

export type Day = { /** 2026-12-21 */ on: string; /** what one of `from` is worth in `to` */ rate: number };
type Raw = { observations?: Record<string, { v?: string } | string>[] };

const KEY = "changle.fx.year";
const ASK = "https://www.bankofcanada.ca/valet/observations";
const series = (c: Code) => `FX${c}CAD`;

export const isoDay = (ms: number) => new Date(ms).toISOString().slice(0, 10);

/** The Bank's answer as one line of days: how many `to` one `from` buys. Days without both are left out. */
export function daysOf(raw: Raw, from: Code, to: Code): Day[] {
  const cad = (row: Record<string, { v?: string } | string>, c: Code) => (c === "CAD" ? 1 : Number((row[series(c)] as { v?: string } | undefined)?.v));
  return (raw.observations ?? []).flatMap((row) => {
    const [a, b] = [cad(row, from), cad(row, to)];
    return a > 0 && b > 0 && typeof row.d === "string" ? [{ on: row.d, rate: a / b }] : [];
  });
}

export type Shape = { low: Day; high: Day; now: number; /** of the days on show, how many had a lower rate than now */ below: number; count: number; /** against the first day, as a share */ change: number };
export function shapeOf(days: Day[], now: number): Shape | null {
  if (days.length < 2) return null;
  const low = days.reduce((a, b) => (b.rate < a.rate ? b : a));
  const high = days.reduce((a, b) => (b.rate > a.rate ? b : a));
  return { low, high, now, below: days.filter((d) => d.rate < now).length, count: days.length, change: now / days[0].rate - 1 };
}

/** The last so many months of a line of days. */
export function lastMonths(days: Day[], months: number): Day[] {
  const end = days[days.length - 1];
  if (!end) return [];
  const [y, m, d] = end.on.split("-").map(Number);
  const from = isoDay(Date.UTC(y, m - 1 - months, d));
  return days.filter((x) => x.on >= from);
}

type Store = { day: string; have: Partial<Record<Code, Raw>> };
function readStore(day: string): Store {
  try {
    const kept = JSON.parse(localStorage.getItem(KEY) ?? "null") as Store | null;
    if (kept?.day === day && kept.have) return kept;
  } catch {
    /* fine */
  }
  return { day, have: {} };
}

const asked = new Map<string, Promise<Raw>>();
async function one(code: Code, day: string): Promise<Raw> {
  const kept = readStore(day);
  const had = kept.have[code];
  if (had) return had;
  const key = `${code} ${day}`;
  const going = asked.get(key);
  if (going) return going;
  const ask = (async () => {
    const start = isoDay(Date.now() - 366 * 86_400_000);
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 9000);
    try {
      const res = await fetch(`${ASK}/${series(code)}/json?start_date=${start}`, { signal: ctl.signal, credentials: "omit", referrerPolicy: "no-referrer" });
      if (!res.ok) throw new Error(String(res.status));
      const raw = (await res.json()) as Raw;
      if (!raw.observations?.length) throw new Error("empty");
      const slim: Raw = { observations: raw.observations.map((o) => ({ d: o.d, [series(code)]: o[series(code)] })) };
      try {
        const now = readStore(day);
        now.have[code] = slim;
        localStorage.setItem(KEY, JSON.stringify(now));
      } catch {
        /* a full or private store: it's asked again next time */
      }
      return slim;
    } finally {
      clearTimeout(timer);
    }
  })();
  asked.set(key, ask);
  ask.catch(() => asked.delete(key));
  return ask;
}

/** The past year of one currency in another. */
export async function yearOf(from: Code, to: Code): Promise<Day[]> {
  const day = isoDay(Date.now());
  const need = [from, to].filter((c, i, all) => c !== "CAD" && all.indexOf(c) === i);
  const raws = await Promise.all(need.map((c) => one(c, day)));
  const byDay = new Map<string, Record<string, { v?: string } | string>>();
  for (const raw of raws) for (const o of raw.observations ?? []) byDay.set(String(o.d), { ...byDay.get(String(o.d)), ...o });
  const rows = [...byDay.values()].sort((a, b) => (String(a.d) < String(b.d) ? -1 : 1));
  return daysOf({ observations: rows }, from, to);
}

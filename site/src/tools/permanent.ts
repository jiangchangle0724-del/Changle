/**
 * Places that stopped changing their clocks after many phones' time zone tables were written.
 * British Columbia (tz database 2026b), Alberta (2026c) and Manitoba (2026e) stayed on summer time
 * from 2026-11-01 instead of falling back; a phone with older tables puts Vancouver, Calgary and
 * Winnipeg an hour behind all winter. `from` is the instant the old tables fall back, `stale` the offset they
 * show from then on, `fixed` what the clocks there actually read. Tables will have caught up by
 * `until`; after that the browser is believed again.
 */
export const PERMANENT_TIME: Record<string, { from: number; until: number; stale: number; fixed: number }> = {
  "America/Vancouver": { from: Date.UTC(2026, 10, 1, 9), until: Date.UTC(2030, 0, 1), stale: -480, fixed: -420 },
  "America/Edmonton": { from: Date.UTC(2026, 10, 1, 8), until: Date.UTC(2030, 0, 1), stale: -420, fixed: -360 },
  "America/Winnipeg": { from: Date.UTC(2026, 10, 1, 7), until: Date.UTC(2030, 0, 1), stale: -360, fixed: -300 },
};

/** The offset the clocks really read when the browser's tables say `raw` for `tz` at `ms`, or null when the browser is right. */
export function permanentOffset(tz: string, ms: number, raw: number): number | null {
  const rule = PERMANENT_TIME[tz];
  if (!rule || ms < rule.from || ms >= rule.until) return null;
  return raw === rule.stale ? rule.fixed : null;
}

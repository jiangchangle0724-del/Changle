/**
 * 真心话大冒险: which cards a phone has met, on any evening, so that a table is dealt the ones nobody there
 * knows first (Steve, 2026-12-25: "这样大家每次玩都不重复"). A card is its place in its kind's list
 * (data/truthFestive.ts: cardAt): the deck's from 0, the feasts' from 1000, those from around the world from
 * 2000, those played with a piece of another game from 3000. A bit each, so that all of it goes with one small message; nothing about anyone but that.
 */
export type MetKind = "truth" | "dare" | "secret";
export type Met = Record<MetKind, string>;

const RANGE = 1000;
const RANGES = 4;
/** the longest text there can be: a thousand bits a range, in letters of six */
const LONG = RANGES * (Math.ceil(RANGE / 6) + 2);

export function packMet(places: Iterable<number>): string {
  const bytes = Array.from({ length: RANGES }, () => [] as number[]);
  for (const at of places) {
    const range = bytes[Math.floor(at / RANGE)];
    if (!range || at < 0 || !Number.isInteger(at)) continue;
    const bit = at % RANGE;
    while (range.length <= bit >> 3) range.push(0);
    range[bit >> 3] |= 1 << (bit & 7);
  }
  return bytes
    .map((b) => btoa(String.fromCharCode(...b)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""))
    .join(".")
    .replace(/\.+$/, "");
}

/** Anything that isn't one of those is no card at all. */
export function unpackMet(text: unknown): Set<number> {
  const met = new Set<number>();
  if (typeof text !== "string" || text.length > LONG || !/^[\w-]*(?:\.[\w-]*){0,3}$/.test(text)) return met;
  text.split(".").forEach((part, range) => {
    let bytes: string;
    try {
      bytes = atob(part.replace(/-/g, "+").replace(/_/g, "/"));
    } catch {
      return;
    }
    for (let i = 0; i < bytes.length && i * 8 < RANGE; i++) for (let bit = 0; bit < 8; bit++) if (bytes.charCodeAt(i) & (1 << bit)) met.add(range * RANGE + i * 8 + bit);
  });
  return met;
}

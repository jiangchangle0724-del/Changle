import { TITLES } from "../../data/superlatives";
import type { T } from "../../i18n";

/**
 * The titles this phone has met lately, the latest last. The next night deals the others first (`freshFirst`):
 * by chance alone, three games of five in one evening bring a title back every second time, and two times in three
 * at New Year's. Kept on this phone alone; at an online table the host's phone brings its own when the show starts.
 */
const KEY = "changle.superlatives.met";
/** as many as a table goes through in a good month: past that, meeting one again is an old friend */
const MOST = 180;

function read(): string[] {
  try {
    const kept: unknown = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(kept) ? kept.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}

/** This title has been on the sign (one the table wrote itself, or one that isn't to be read, is nobody's to remember). */
export function meet(title: T) {
  if (!TITLES.some((t) => t.zh === title.zh)) return;
  const before = read();
  if (before.at(-1) === title.zh) return;
  try {
    localStorage.setItem(KEY, JSON.stringify([...before.filter((x) => x !== title.zh), title.zh].slice(-MOST)));
  } catch {
    // private browsing, or full: the next night is dealt by chance
  }
}

/** The same, as places in TITLES (one that has since been reworded or taken out is left behind). */
export const metLately = (): number[] => {
  const at = new Map(TITLES.map((t, i) => [t.zh, i]));
  return read().flatMap((zh) => at.get(zh) ?? []);
};

/**
 * The orders this phone has heard on any night, the latest last. A king is offered the ones nobody at the table
 * has heard first (offerThree): friends who play every week would otherwise meet the same ones again. Kept on this
 * phone alone. At an online table every phone tells the server which ones it knows, as ids, and nothing else.
 */
const KEY = "changle.king.met";
/** (more than there are: when all of them have been heard, the ones from longest ago come back first) */
const MOST = 1000;

export function metBefore(): string[] {
  try {
    const kept: unknown = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(kept) ? kept.filter((x): x is string => typeof x === "string").slice(-MOST) : [];
  } catch {
    return [];
  }
}

/** This order has been read out (one left to the reels is another one every time, and so is a turn of another game: nothing to remember). */
export function meet(id: string) {
  if (/^(f|pd|pt)-/.test(id)) return;
  const before = metBefore();
  if (before.at(-1) === id) return;
  try {
    localStorage.setItem(KEY, JSON.stringify([...before.filter((x) => x !== id), id].slice(-MOST)));
  } catch {
    // private browsing, or full: another night is dealt by chance
  }
}

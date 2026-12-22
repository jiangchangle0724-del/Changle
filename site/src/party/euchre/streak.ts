import type { Lang } from "./words";

const KEY = "changle.euchre.streak";

/**
 * One more game against the computers is over on this phone: how many in a row that makes, for under the
 * score. Nothing after a loss, or a first win. Kept on the phone; without storage each game stands alone.
 */
export function countGame(won: boolean): { n: number; best: boolean } {
  let was = { n: 0, best: 0 };
  try {
    const kept = JSON.parse(localStorage.getItem(KEY) ?? "null") as Partial<typeof was> | null;
    if (kept && Number.isFinite(kept.n) && Number.isFinite(kept.best)) was = kept as typeof was;
  } catch {
    /* nothing kept, or nothing readable */
  }
  const n = won ? was.n + 1 : 0;
  try {
    localStorage.setItem(KEY, JSON.stringify({ n, best: Math.max(n, was.best) }));
  } catch {
    /* a private window */
  }
  return { n, best: n > was.best };
}

export function streakLine(s: { n: number; best: boolean }, lang: Lang): string | null {
  if (s.n < 2) return null;
  const best = s.best && s.n > 2;
  return lang === "zh" ? `连赢 ${s.n} 局${best ? "，新纪录" : ""}` : `${s.n} in a row${best ? ", your best" : ""}`;
}

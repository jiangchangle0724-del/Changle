/**
 * Did this phone play here on an earlier day? Then the home page offers to stay on its home screen
 * (InstallCard.tsx): once, and not to somebody who has only just arrived. A browser inside another app can't do it.
 * (Here and not in lib/install.ts, which comes with the card: this much is in the first download.)
 */
export function cameBack(played: readonly unknown[]): boolean {
  try {
    const today = new Date().toDateString();
    const since = localStorage.getItem("changle.since");
    if (!since) localStorage.setItem("changle.since", today);
    return !!since && since !== today && since !== "never" && played.length > 0 && /iPhone|iPad|Android/.test(navigator.userAgent) && !/MicroMessenger/i.test(navigator.userAgent) && !window.matchMedia("(display-mode: standalone)").matches;
  } catch {
    return false;
  }
}

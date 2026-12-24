// While an update gets around (40 seconds or so), a page and its files can come from two versions of
// this tool: the page is here, and the script or the styles it asks for are not, yet or any more.
// Left alone it would stand on its opening screen, or bare, until someone thought of opening it
// again. So it does that itself, shortly after, for as long as it takes and no longer: eight times in
// two minutes at most, as changle.ca's own pages do (site/index.html). The styles are the script's to
// look for (./main.tsx); a script that isn't here can't, so the server answers with one that does
// nothing else (./early-only.ts, src/server/worker.ts).
const KEY = "when.early";
const TIMES = 8;
const WITHIN_MS = 120_000;

/** Opens this page again in a moment. False when it has done that often enough, or can't keep count. */
export function openAgain(): boolean {
  try {
    const now = Date.now();
    const before = (JSON.parse(sessionStorage.getItem(KEY) ?? "[]") as number[]).filter((at) => now - at < WITHIN_MS);
    if (before.length >= TIMES) return false;
    sessionStorage.setItem(KEY, JSON.stringify([...before, now]));
    setTimeout(() => location.reload(), Math.min(1500 * (before.length + 1), 6000));
    return true;
  } catch {
    return false;
  }
}

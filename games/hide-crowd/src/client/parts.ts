// The page's split-off parts (three.js and the 3D arena, the poster's drawing), fetched when they're wanted.
import { BASE } from "./base";
import { oops } from "./oops";

/** a page loads itself afresh at most this often (ms) */
const AFRESH_EVERY_MS = 180_000;
const AFRESH = "hc.afresh";
const wait = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));

/** Whether changle.ca answers just now. */
const reachable = () =>
  fetch(`${BASE}/app.js`, { method: "HEAD", cache: "no-store" }).then(
    (answer) => answer.ok,
    () => false
  );

function lately(): boolean {
  try {
    if (Date.now() - Number(sessionStorage.getItem(AFRESH) ?? 0) < AFRESH_EVERY_MS) return true;
    sessionStorage.setItem(AFRESH, String(Date.now()));
    return false;
  } catch {
    // (nowhere to note it: never, rather than again and again)
    return true;
  }
}

/**
 * One of the parts. If it doesn't come it's asked for once more (a signal lost for a moment). If it still doesn't,
 * while the site itself answers, this page is from before an update and its parts are gone: with `afresh` it loads
 * itself again (the room keeps the seat, the round and the points), once in a while at most.
 */
export async function part<T>(load: () => Promise<T>, afresh = false): Promise<T> {
  try {
    return await load();
  } catch {
    await wait(1_200);
  }
  try {
    return await load();
  } catch (error) {
    if (await reachable()) {
      oops("file", error);
      if (afresh && !lately()) {
        location.reload();
        // (nothing more happens on this page)
        await new Promise(() => {});
      }
    }
    throw error;
  }
}

// Which pages' scripts this phone has, said to the server (src/engine/has.ts): a page it can draw at once holds its
// first frame until it's drawn, so nothing blank shows between two pages.
import { BASE } from "../base";
import { HAS_COOKIE, HAS_DAYS, KEEPS, readHas, withKeeps, withPages } from "../engine/has";

/** The app this document runs, by its script's name ("": npm run dev, whose names stay the same whatever is in them). */
const build = document.querySelector<HTMLMetaElement>('meta[name="build"]')?.content ?? "";
const said = new Set<string>();
function write(text: string): void {
  try {
    document.cookie = `${HAS_COOKIE}=${text}; path=${BASE}; max-age=${HAS_DAYS * 86_400}; samesite=lax${location.protocol === "https:" ? "; secure" : ""}`;
  } catch {
    // (a phone that keeps nothing: its pages open as they did)
  }
}
const now = () => readHas(document.cookie);

/** These pages' scripts are here, and the styles they wear. `of`: the app they're of, where it isn't this one (ahead.ts). */
export function hasPages(names: readonly string[], of = build): void {
  if (!of || names.every((name) => said.has(of + name))) return;
  for (const name of names) said.add(of + name);
  write(withPages(now(), of, names));
}

/**
 * 回来就是原来的样子 (T124): a page may be kept whole to go back to only if it's sent so that it's never read from the disk
 * again (`Vary: *`), and a service worker from before this can't put such a page away: it would answer with an old one.
 * So the one that answers for this phone's pages is asked first (sw.js); where there is none, or none yet, the next will
 * be able to.
 */
export async function saysItKeeps(): Promise<void> {
  if (now().has(KEEPS)) return;
  const say = () => write(withKeeps(now()));
  try {
    // (a page reloaded past its service worker has none, and the next page has it again)
    const worker = navigator.serviceWorker?.controller ?? (await navigator.serviceWorker?.getRegistration())?.active;
    if (!worker) return say();
    const { port1, port2 } = new MessageChannel();
    port1.onmessage = say;
    worker.postMessage(KEEPS, [port2]);
  } catch {
    // (nobody to ask: its pages are opened afresh, as they were)
  }
}

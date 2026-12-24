// 示例店的商家后台 (T72; Steve, 2026-12-20): anyone may look at an example shop's back office, to learn
// how a shop runs here. A buyer's page links to /tuan/my…?look=<shop>; this tab then shows that shop's
// back office as one of its helpers would, read only (the server refuses every change, and
// src/server/worker.ts signedIn lets a look read only /api/my). The tab keeps it in session storage,
// never in place of a real sign-in, until it leaves the back office.
import { BASE } from "../base";
import { SLUG_RE } from "../engine/ids";

const KEY = "tuan.look";
/** As src/server/who.ts LOOK_PREFIX: a look stands where a session would, and is no secret. */
const PREFIX = "tuan-look--";

/** The example shop this tab is looking at, while it's on a back office page; "" otherwise. */
export function lookingAt(): string {
  try {
    const slug = sessionStorage.getItem(KEY) ?? "";
    return SLUG_RE.test(slug) && (location.pathname === `${BASE}/my` || location.pathname.startsWith(`${BASE}/my/`)) ? slug : "";
  } catch {
    return "";
  }
}

/** What a look sends in place of a session (at least 20 letters, as a session has). */
export const lookToken = (slug: string): string => `${PREFIX}${slug}`.padEnd(20, "-");

/** A back office page asked for with ?look=<shop>: this tab looks from now on, and the address loses the word. */
export function enterLook(): void {
  const url = new URL(location.href);
  const slug = url.searchParams.get("look");
  if (slug === null) return;
  url.searchParams.delete("look");
  history.replaceState(history.state, "", url.pathname + url.search + url.hash);
  try {
    if (SLUG_RE.test(slug)) sessionStorage.setItem(KEY, slug);
  } catch {
    // (no session storage: the page asks for a sign-in, as it would)
  }
}

/** This tab is looking at it again: its back office page came back whole (back.ts), after a buyer's page ended the look. */
export function lookAgainAt(slug: string): void {
  try {
    sessionStorage.setItem(KEY, slug);
  } catch {
    // (no session storage: it never looked)
  }
}

/** Back on a buyer's page, or leaving on purpose: this tab's back office is its own again. */
export function stopLooking(): void {
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    // (nothing kept)
  }
}

/** Where a buyer's page sends someone to look: a back office page (the shop's home there, or one group buy's orders). */
export const lookHref = (slug: string, path = ""): string => `${BASE}/my${path}?look=${slug}`;

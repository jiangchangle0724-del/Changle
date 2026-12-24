// What goes wrong on somebody's page is told to changle.ca, so that it can be put right without anyone having to
// describe it (AGENTS.md, "When a page breaks"): an error in the game's own code, a part of it that didn't come, a
// page that stood still for seconds or lost its 3D picture, one the phone closed on somebody. It says what, on which
// of the game's pages, on what kind of browser, in which version; never who, which room, or anything a person typed
// (the site takes out what might be, too: site/worker/oops.ts). Steve sees it in the back office (数据 · 出错).
// Each once, a few a page, from changle.ca only and never from a test robot. The site's own is site/src/lib/oopsSend.ts.
import { BASE, onChangle, routeOf } from "./base";

type Kind = "error" | "promise" | "file" | "freeze" | "killed" | "webgl";
const MOST = 6;
/** a beat this late, with the page in front of somebody all the while, is a page that stood still; later still, a computer with its lid shut */
const FROZEN_MS = 6_000;
const ASLEEP_MS = 60_000;
/** set while the page is in front of somebody, gone when it's left: one still there at the start was closed by the phone */
const ALIVE = "hc.alive";
const ALIVE_LASTS_MS = 120_000;

/** the commit this was built from (scripts/build.mjs) */
declare const BUILD: string | undefined;
const version = typeof BUILD === "undefined" ? "here" : BUILD;

const major = (pattern: RegExp, agent: string) => pattern.exec(agent)?.[1];
/** The family and the year's version, no more: "iOS 18 Safari 18", "Android 14 WeChat 8" (the site's words: site/src/lib/oopsWords.ts). */
export function browserOf(agent: string): string {
  const system = /iPhone|iPad|iPod/.test(agent)
    ? `iOS ${major(/OS (\d+)[_.]/, agent) ?? "?"}`
    : /Android/.test(agent)
      ? `Android ${major(/Android (\d+)/, agent) ?? "?"}`
      : /Mac OS X|Macintosh/.test(agent)
        ? "Mac"
        : /Windows/.test(agent)
          ? "Windows"
          : "Linux";
  const apps: [string, RegExp][] = [
    ["WeChat", /MicroMessenger\/(\d+)/],
    ["Xiaohongshu", /(?:xhs|discover)\/(\d+)/i],
    ["Edge", /Edg(?:A|iOS)?\/(\d+)/],
    ["Samsung", /SamsungBrowser\/(\d+)/],
    ["Firefox", /(?:Firefox|FxiOS)\/(\d+)/],
    ["Chrome", /(?:Chrome|CriOS)\/(\d+)/],
    ["Safari", /Version\/(\d+)/]
  ];
  for (const [name, pattern] of apps) {
    const version = major(pattern, agent);
    if (version) return `${system} ${name} ${version}`;
  }
  return `${system} ?`;
}

/** Which of the game's pages, as the back office reads it: never the room's code. */
export function pageOf(path: string): string {
  const route = routeOf(path);
  return `g/hide-in-the-crowd/${route.kind !== "room" ? route.kind : route.role === "screen" ? "tv" : "room"}`;
}

/** The stack's lines from the game's own files, the latest call first ("at f (…)" in Chrome, "f@…" in Safari). */
export const ownStack = (stack: string, origin: string) =>
  stack
    .split("\n")
    .filter((line) => /^\s*at\s|@/.test(line) && line.includes(`${origin}${BASE}/`))
    .map((line) => line.trim().split(origin).join(""))
    .slice(0, 7)
    .join("\n");

/** What of it is worth telling; null for what is nobody's fault (a sound the phone won't play yet, no signal, the page left meanwhile) or somebody else's (an extension's). */
export function told(kind: Kind, error: unknown, at: string, origin: string): { m: string; s: string } | null {
  const known = error instanceof Error || (typeof DOMException !== "undefined" && error instanceof DOMException) ? (error as Error) : null;
  const m = known ? `${known.name}: ${known.message}` : typeof error === "string" ? error : "";
  if (kind !== "error" && kind !== "promise") return { m: m || kind, s: "" };
  const s = ownStack(known?.stack ?? "", origin) || (at.startsWith(`${origin}${BASE}/`) ? at.slice(origin.length) : "");
  if (/ResizeObserver loop|AbortError|NotAllowedError|aborted|Load failed|Failed to fetch|NetworkError|network connection was lost/i.test(m)) return null;
  return s ? { m: m || kind, s } : null;
}

const said = new Set<string>();
function send(kind: Kind, m: string, s: string, w: string): void {
  const once = `${kind}|${m}|${s.split("\n")[0]}`;
  if (said.has(once) || said.size >= MOST) return;
  said.add(once);
  try {
    void fetch("https://rooms.changle.ca/api/oops", {
      method: "POST",
      body: JSON.stringify({ k: kind, m, s, w, b: browserOf(navigator.userAgent), v: version }),
      keepalive: true,
      credentials: "omit",
      referrerPolicy: "no-referrer"
    }).catch(() => undefined);
  } catch {
    // (telling never matters more than playing)
  }
}

const telling = () => onChangle() && !navigator.webdriver;

/** Something went wrong that the game noticed by itself. */
export function oops(kind: Kind, error: unknown = "", at = ""): void {
  if (!telling()) return;
  const word = told(kind, error, at, location.origin);
  if (word) send(kind, word.m, word.s, pageOf(location.pathname));
}

/** Watch for the rest: what nobody caught, a page that stands still, one the phone closed. (The page's start.) */
export function watchForTrouble(): void {
  if (typeof window === "undefined" || !telling()) return;
  window.addEventListener("error", (event) => event.message && oops("error", event.error ?? event.message, `${event.filename}:${event.lineno}:${event.colno}`));
  window.addEventListener("unhandledrejection", (event) => oops("promise", event.reason));

  const seen = () => document.visibilityState === "visible";
  const mark = (on: boolean) => {
    try {
      if (on) sessionStorage.setItem(ALIVE, JSON.stringify([Date.now(), pageOf(location.pathname)]));
      else sessionStorage.removeItem(ALIVE);
    } catch {
      // (no storage: that one goes untold)
    }
  };
  try {
    const [at, page] = JSON.parse(sessionStorage.getItem(ALIVE) ?? "[0]") as [number, string];
    if (at && Date.now() - at < ALIVE_LASTS_MS) send("killed", "the phone closed the page while somebody was looking at it", "", page);
  } catch {
    // (nothing kept)
  }
  let last = performance.now();
  let away = false;
  let beats = 0;
  const again = () => {
    last = performance.now();
    mark(seen());
  };
  again();
  document.addEventListener("visibilitychange", again);
  window.addEventListener("pageshow", again);
  window.addEventListener("pagehide", () => mark(false));
  // (something over the page, an iPhone's Control Center, holds its timers)
  window.addEventListener("blur", () => (away = true));
  window.addEventListener("focus", () => {
    away = false;
    again();
  });
  window.setInterval(() => {
    const gap = performance.now() - last;
    last += gap;
    if (!seen()) return;
    if (!away && gap > FROZEN_MS && gap < ASLEEP_MS) oops("freeze", `the page stood still for ${Math.round(gap / 1000)} s`);
    if (beats++ % 10 === 0) mark(true);
  }, 1_000);
}

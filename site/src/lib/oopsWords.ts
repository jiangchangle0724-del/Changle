import { bare } from "../i18n";
import type { Wrong } from "./oops";

// What is said of trouble on a page (oopsSend.ts sends it): where, on what, and which of the site's own lines.

/** Which page, by its address: "g/draw-and-guess/play", "t/undercover". A table's code and a person's number stay here. */
export function where(path: string, game = ""): string {
  const [a = "", ...rest] = bare(path).toLowerCase().split("/").filter(Boolean);
  if (!a) return "home";
  if (a === "g" || a === "tools" || a === "games") return [a, ...rest.slice(0, 2)].filter((x) => /^[a-z0-9-]{1,32}$/.test(x)).join("/").slice(0, 60);
  if (a === "t" || a === "tv") return game ? `${a}/${game}` : a;
  return /^[a-z-]{1,20}$/.test(a) ? a : "other";
}

const major = (re: RegExp, ua: string) => re.exec(ua)?.[1];
/** The family and the year's version, no more: "iOS 18 Safari 18", "Android 14 WeChat 8". */
export function browserOf(ua: string): string {
  const os = /iPhone|iPad|iPod/.test(ua) ? `iOS ${major(/OS (\d+)[_.]/, ua) ?? "?"}` : /Android/.test(ua) ? `Android ${major(/Android (\d+)/, ua) ?? "?"}` : /Mac OS X|Macintosh/.test(ua) ? "Mac" : /Windows/.test(ua) ? "Windows" : "Linux";
  const apps: [string, RegExp][] = [
    ["WeChat", /MicroMessenger\/(\d+)/],
    ["Xiaohongshu", /(?:xhs|discover)\/(\d+)/i],
    ["Edge", /Edg(?:A|iOS)?\/(\d+)/],
    ["Samsung", /SamsungBrowser\/(\d+)/],
    ["Firefox", /(?:Firefox|FxiOS)\/(\d+)/],
    ["Chrome", /(?:Chrome|CriOS)\/(\d+)/],
    ["Safari", /Version\/(\d+)/],
  ];
  for (const [name, re] of apps) {
    const v = major(re, ua);
    if (v) return `${os} ${name} ${v}`;
  }
  return `${os} ?`;
}

/** The stack's lines from the site's own files, the latest call first. ("at f (…)" in Chrome, "f@…" in Safari and Firefox; not the message's own line.) */
export const ownStack = (stack = "", origin = location.origin) =>
  stack
    .split("\n")
    .filter((l) => /^\s*at\s|@/.test(l) && l.includes(`${origin}/assets/`))
    .map((l) => l.trim().split(origin).join(""))
    .slice(0, 7)
    .join("\n");

/** What of `w` is worth telling, as message and stack; null for what is nobody's fault or somebody else's. */
export function told([kind, error, at = ""]: Wrong, origin = location.origin): [m: string, s: string] | null {
  const e = error instanceof Error || error instanceof DOMException ? error : null;
  const m = e ? `${e.name}: ${e.message}` : typeof error === "string" ? error : "";
  if (kind === "file") return navigator.onLine === false ? null : [m || "a file didn't come", ""];
  const s = ownStack(e?.stack, origin) || (at.startsWith(`${origin}/assets/`) ? at.slice(origin.length) : "");
  // a layout that settled a frame late; the page left while something was on its way; a sound the phone wouldn't
  // play yet; no signal: none of them is a fault in the site
  if (/ResizeObserver loop|AbortError|NotAllowedError|aborted|Load failed|Failed to fetch|NetworkError|network connection was lost/i.test(m)) return null;
  // (an extension's, or the browser app's own)
  if (kind !== "screen" && !s) return null;
  return [m || kind, s];
}

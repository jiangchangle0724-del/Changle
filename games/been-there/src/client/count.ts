// changle.ca's own counter: how many games start and are played again, how many reports and invitations
// are sent, and where people came from. Daily totals only, nothing about anyone and no id of any kind
// (docs/codex-tasks/design/grow-C1-events.md has the events; site/src/lib/track.ts is the site's side,
// and shares the note of where this visit came from). Only on changle.ca itself, never for a test robot.
import { onChangle } from "./base";

const API = "https://rooms.changle.ca/api/ev";
const CHANNELS = ["xhs", "wx", "qr", "poster", "venue", "friend"];
const KEY = "changle.src";

type Mode = "one" | "net" | "tv" | "-";

/** Where a visit came from: the link's own `?from=`, or the page before this one (its site, not its address). */
export function sourceOf(address: string, referrer: string, agent = ""): string {
  const from = new URL(address).searchParams.get("from") ?? "";
  if (CHANNELS.includes(from)) return from;
  if (!referrer) return /MicroMessenger/i.test(agent) ? "wx" : "direct";
  let host = "";
  try {
    host = new URL(referrer).hostname.replace(/\.$/, "");
  } catch {
    return "other";
  }
  const on = (domain: string) => host === domain || host.endsWith(`.${domain}`);
  if (on("xiaohongshu.com") || on("xhslink.com")) return "xhs";
  if (on("weixin.qq.com") || on("wx.qq.com")) return "wx";
  if (on("changle.ca")) return "internal";
  if (on("bing.com") || on("baidu.com") || on("duckduckgo.com") || /(^|\.)google\.(?:(?:co|com)\.)?[a-z]{2,3}$/.test(host)) return "search";
  return "other";
}

const counting = () => onChangle() && !navigator.webdriver && typeof fetch === "function";

function post(e: string, i: string, m: Mode, s: string) {
  void fetch(API, { method: "POST", body: JSON.stringify({ e, i, m, s }), keepalive: true, credentials: "omit", referrerPolicy: "no-referrer" }).catch(() => {});
}

let source = "";
/** This tab's visit: counted once, by whichever of changle.ca's pages it came to first. */
export function visit(): string {
  if (source) return source;
  if (!counting()) return "direct";
  try {
    const kept = sessionStorage.getItem(KEY);
    if (kept && /^[a-z]{1,12}$/.test(kept)) return (source = kept);
  } catch {
    // (no storage of its own: counted once, in memory)
  }
  source = sourceOf(location.href, document.referrer, navigator.userAgent);
  try {
    sessionStorage.setItem(KEY, source);
  } catch {
    // (as above)
  }
  post("visit", "trip", "-", source);
  return source;
}

/** Something people did, one more of it today. */
export function count(e: "start" | "again" | "share", m: Mode, i = "trip") {
  if (counting()) post(e, i, m, visit());
}

let started = false;
/** A game begins on one phone, or in a room of friends. (One started at a table is counted there; one more of the
 * same evening is an "again".) */
export function countStart(m: Mode) {
  if (!started) count("start", m);
  started = true;
}

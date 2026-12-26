import { API } from "../config";
import { bare } from "../i18n";

const channels = ["xhs", "wx", "qr", "poster", "venue", "friend"];
const sources = [...channels, "search", "internal", "other", "direct"];
const pages = ["home", "g", "tools", "eat", "when", "split", "tuan", "go", "member", "t", "wish"];
type Event = "visit" | "start" | "again" | "open" | "join" | "fill" | "set" | "share" | "pay";
type Mode = "one" | "net" | "tv" | "-";

function source(url: URL) {
  const from = url.searchParams.get("from") ?? "";
  if (channels.includes(from)) return from;
  const utm = url.searchParams.get("utm_source")?.toLowerCase() ?? "";
  if (channels.includes(utm)) return utm;
  if (utm === "xiaohongshu") return "xhs";
  if (utm === "wechat" || utm === "weixin") return "wx";
  if (!document.referrer) return /MicroMessenger/i.test(navigator.userAgent) ? "wx" : "direct";
  try {
    const host = new URL(document.referrer).hostname.replace(/\.$/, "");
    const matches = (domain: string) => host === domain || host.endsWith("." + domain);
    if (matches("xiaohongshu.com") || matches("xhslink.com")) return "xhs";
    if (matches("weixin.qq.com") || matches("wx.qq.com")) return "wx";
    if (matches("changle.ca")) return "internal";
    if (matches("bing.com") || matches("baidu.com") || matches("duckduckgo.com") ||
        /(^|\.)google\.(?:(?:co|com)\.)?[a-z]{2,3}$/.test(host)) return "search";
  } catch { /* unrecognised referrer */ }
  return "other";
}

let current = "";
function send(e: Event, i: string, m: Mode, s: string) {
  // The usual API helper attaches a phone ID and session. This is a plain, anonymous POST.
  void fetch(API + "/ev", {
    method: "POST", body: JSON.stringify({ e, i, m, s }), keepalive: true,
    credentials: "omit", referrerPolicy: "no-referrer",
  }).catch(() => {});
}

// A game opened directly can mount before the deferred visit. The first call wins either way.
function firstPage(landing?: string) {
  if (current) return current;
  try {
    const saved = sessionStorage.getItem("changle.src");
    if (saved && sources.includes(saved)) return current = saved;
  } catch { /* storage may be disabled */ }
  const url = new URL(landing ?? performance.getEntriesByType("navigation")[0]?.name ?? location.href);
  current = source(url);
  try {
    sessionStorage.setItem("changle.src", current);
  } catch { /* count once in memory */ }
  const part = bare(url.pathname).split("/")[1] || "home";
  send("visit", pages.includes(part) ? part : "other", "-", current);
  return current;
}

export function visit(landing: string) {
  try {
    if (!navigator.webdriver) firstPage(landing);
  } catch { /* counting is optional */ }
}
/** Where this visit came from, for the phone's own count of them (visits.ts): nothing is sent. */
export const cameFrom = (landing: string) => {
  try {
    return current || source(new URL(landing));
  } catch {
    return "other";
  }
};

/** the game this page last started: what is on at a table, for whoever tells of trouble there (oopsSend.ts) */
let playing = "";
export const lastGame = () => playing;

export function track(e: Exclude<Event, "visit">, i: string, m: Mode = "-") {
  if (e === "start") playing = i;
  try {
    if (!navigator.webdriver) send(e, i, m, firstPage());
  } catch { /* never interrupt play, even if fetch or storage is unavailable */ }
}

// A scan and a typed code arrive at the same table page as a link. Keep only the method.
let via: "scan" | "code" | "link" = "link";
export function setJoinVia(method: "scan" | "code") {
  via = method;
}
export function takeJoinVia() {
  const method = via;
  via = "link";
  return method;
}

export function trackShare(game: string) {
  track("share", game, location.pathname.startsWith("/t/") ? "net" : "one");
}

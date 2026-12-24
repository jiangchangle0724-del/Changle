// Counting what people do here, as the whole site does (AGENTS.md, "Counting what people do"):
// daily totals on changle.ca's own server and nothing about any person. A gathering made, its link
// opened, someone filling in, the time set, a link or a picture passed on: the back office shows
// them as steps. No id, no name, no title, no code. A copy of
// site/src/lib/track.ts, for a page that isn't part of the site's own app; a visit counted by one
// isn't counted again by the other (they share `changle.src`).
const TO = "https://rooms.changle.ca/api/ev";
const channels = ["xhs", "wx", "qr", "poster", "venue", "friend"];
const sources = [...channels, "search", "internal", "other", "direct"];

/** Where this visit came from: what the link says, or the page it was on. */
function source(url: URL): string {
  const from = url.searchParams.get("from") ?? "";
  if (channels.includes(from)) return from;
  if (!document.referrer) return /MicroMessenger/i.test(navigator.userAgent) ? "wx" : "direct";
  try {
    const host = new URL(document.referrer).hostname.replace(/\.$/, "");
    const matches = (domain: string) => host === domain || host.endsWith(`.${domain}`);
    if (matches("xiaohongshu.com") || matches("xhslink.com")) return "xhs";
    if (matches("weixin.qq.com") || matches("wx.qq.com")) return "wx";
    if (matches("changle.ca")) return "internal";
    if (matches("bing.com") || matches("baidu.com") || matches("duckduckgo.com") || /(^|\.)google\.(?:(?:co|com)\.)?[a-z]{2,3}$/.test(host)) return "search";
  } catch {
    // a referrer that isn't an address
  }
  return "other";
}

function send(e: string, i: string, m: string, s: string): void {
  void fetch(TO, { method: "POST", body: JSON.stringify({ e, i, m, s }), keepalive: true, credentials: "omit", referrerPolicy: "no-referrer" }).catch(() => undefined);
}
/** Our own test robots aren't people. */
const off = (): boolean => navigator.webdriver || !location.hostname.endsWith("changle.ca");

let from = "";
/** The visit itself, once per tab: where it came from is kept for what follows, and taken off the address, so a link copied from it is clean. */
export function visit(): void {
  const url = new URL(location.href);
  try {
    from = sessionStorage.getItem("changle.src") ?? "";
  } catch {
    // no storage: counted once per page
  }
  const fresh = !sources.includes(from);
  if (fresh) {
    from = source(url);
    try {
      sessionStorage.setItem("changle.src", from);
    } catch {
      // as above
    }
  }
  if (url.searchParams.has("from")) {
    url.searchParams.delete("from");
    history.replaceState(history.state, "", url.pathname + url.search + url.hash);
  }
  if (fresh && !off()) send("visit", "when", "-", from);
}

/**
 * `start`: a gathering is made. `again`: made with the same people, or from an old one. `open`: a
 * guest's phone has its link open for the first time. `join`: a guest fills in for the first time,
 * counted with everyone who sits down anywhere on the site; `fill`: the same, counted as this
 * tool's. `set`: the host sets the time. `share`: a link, words or a picture passed on.
 * `call`: the gathering made is a call between places, counted once more by itself (`when-call`);
 * one that becomes every week (每周都这个时间) is a `set` of its own, `when-weekly`.
 */
export function track(e: "start" | "again" | "open" | "join" | "fill" | "set" | "share", call = false): void {
  if (off()) return;
  send(e, e === "join" ? (from === "qr" ? "scan" : "link") : "when", "net", from || "direct");
  if (call) send(e, "when-call", "net", from || "direct");
}

export function trackWeekly(): void {
  if (!off()) send("set", "when-weekly", "net", from || "direct");
}

/** The gathering's address for passing on, saying how it will be opened. */
export const passed = (link: string, by: "friend" | "qr"): string => link.replace(/(?=#)|$/, `?from=${by}`);

// What people do, counted for the whole of changle.ca as daily totals, with nothing about anybody
// (docs/codex-tasks/design/grow-C1-events.md): the first page of a visit, the first event opened in
// it, and something shared. The same rules as the site's own (site/src/lib/track.ts).
const CHANNELS = ["xhs", "wx", "qr", "poster", "venue", "friend"];

function sourceOf(url: URL): string {
  const from = url.searchParams.get("from") ?? "";
  if (CHANNELS.includes(from)) return from;
  const utm = url.searchParams.get("utm_source")?.toLowerCase() ?? "";
  if (CHANNELS.includes(utm)) return utm;
  if (utm === "xiaohongshu") return "xhs";
  if (utm === "wechat" || utm === "weixin") return "wx";
  if (!document.referrer) return /MicroMessenger/i.test(navigator.userAgent) ? "wx" : "direct";
  try {
    const host = new URL(document.referrer).hostname.replace(/\.$/, "");
    const of = (domain: string) => host === domain || host.endsWith(`.${domain}`);
    if (of("xiaohongshu.com") || of("xhslink.com")) return "xhs";
    if (of("weixin.qq.com") || of("wx.qq.com")) return "wx";
    if (of("changle.ca")) return "internal";
    if (of("bing.com") || of("baidu.com") || of("duckduckgo.com") || /(^|\.)google\.(?:(?:co|com)\.)?[a-z]{2,3}$/.test(host)) return "search";
  } catch {
    // an address nobody can read
  }
  return "other";
}

const send = (e: string, i: string, s: string) =>
  void fetch("https://rooms.changle.ca/api/ev", { method: "POST", body: JSON.stringify({ e, i, m: "-", s }), keepalive: true, credentials: "omit", referrerPolicy: "no-referrer" }).catch(() => undefined);

let current = "";
/** Where this visit came from; the first time it's asked in a tab, the visit counts. */
function first(landing: string): string {
  if (current) return current;
  try {
    const kept = sessionStorage.getItem("changle.src");
    if (kept) return (current = kept);
  } catch {
    // no storage: counted once while the page is open
  }
  current = sourceOf(new URL(landing));
  try {
    sessionStorage.setItem("changle.src", current);
  } catch {
    // as above
  }
  send("visit", "go", current);
  return current;
}

// our own test robots don't count, nor a page that isn't the live one
const counts = () => !navigator.webdriver && location.hostname === "changle.ca";
let opened = false;

export function visit(landing: string) {
  if (counts()) first(landing);
}
export function track(e: "start" | "share") {
  if (!counts() || (e === "start" && opened)) return;
  if (e === "start") opened = true;
  send(e, "go", first(location.href));
}

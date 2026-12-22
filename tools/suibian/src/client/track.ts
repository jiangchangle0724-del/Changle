// Counting what people do, the site's way (AGENTS.md "Counting what people do", site/src/lib/track.ts):
// daily totals at the rooms server, nothing about anyone. This app is on the site's own address, so it
// shares the visit's source with the site's pages (sessionStorage), and a visit is counted once
// whichever page came first.
const channels = ["xhs", "wx", "qr", "poster", "venue", "friend"];
const sources = [...channels, "search", "internal", "other", "direct"];

type Event = "start" | "again" | "join" | "share";

function sourceOf(url: URL): string {
  const from = url.searchParams.get("from") ?? "";
  if (channels.includes(from)) return from;
  const utm = url.searchParams.get("utm_source")?.toLowerCase() ?? "";
  if (channels.includes(utm)) return utm;
  if (utm === "xiaohongshu") return "xhs";
  if (utm === "wechat" || utm === "weixin") return "wx";
  if (!document.referrer) return /MicroMessenger/i.test(navigator.userAgent) ? "wx" : "direct";
  try {
    const host = new URL(document.referrer).hostname.replace(/\.$/, "");
    const from = (domain: string) => host === domain || host.endsWith(`.${domain}`);
    if (from("xiaohongshu.com") || from("xhslink.com")) return "xhs";
    if (from("weixin.qq.com") || from("wx.qq.com")) return "wx";
    if (from("changle.ca")) return "internal";
    if (from("bing.com") || from("baidu.com") || from("duckduckgo.com") || /(^|\.)google\.(?:(?:co|com)\.)?[a-z]{2,3}$/.test(host)) return "search";
  } catch {
    // a referrer that isn't an address
  }
  return "other";
}

let source = "";
/** How this phone came to a table: its code scanned, its link opened, or its number typed. */
let way: "scan" | "link" | "code" = "link";
export const typedCode = () => void (way = "code");

function send(e: Event | "visit", i: string, m: "net" | "-") {
  // (a plain, anonymous request: no id, no session, no address of the page)
  void fetch("https://rooms.changle.ca/api/ev", { method: "POST", body: JSON.stringify({ e, i, m, s: source }), keepalive: true, credentials: "omit", referrerPolicy: "no-referrer" }).catch(() => {});
}

/** Only the site itself is counted: not a computer running the tool by itself, nor our own test robots. */
const counted = () => !navigator.webdriver && /(^|\.)changle\.ca$/.test(location.hostname);

/** The visit, counted once a tab, and where it came from. Its `?from=` then leaves the address bar, so a link passed on doesn't carry it. */
export function arrived() {
  const url = new URL(location.href);
  try {
    const kept = sessionStorage.getItem("changle.src");
    if (kept && sources.includes(kept)) source = kept;
    else {
      source = sourceOf(url);
      sessionStorage.setItem("changle.src", source);
      if (counted()) send("visit", "eat", "-");
    }
  } catch {
    source ||= sourceOf(url);
  }
  if (url.searchParams.get("from") === "qr") way = "scan";
  if (channels.includes(url.searchParams.get("from") ?? "")) {
    url.searchParams.delete("from");
    history.replaceState(history.state, "", url);
  }
}

export function track(e: Event, i = "eat") {
  if (counted()) send(e, i, "net");
}

/** Someone sat down at a table they didn't open: once for each table in this tab, however often it reconnects. */
export function satDown(code: string) {
  try {
    if (sessionStorage.getItem("suibian.sat") === code) return;
    sessionStorage.setItem("suibian.sat", code);
  } catch {
    return;
  }
  track("join", way);
}

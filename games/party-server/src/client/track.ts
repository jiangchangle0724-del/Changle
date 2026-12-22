// changle.ca's own counter (AGENTS.md, "Counting what people do"): daily totals of dances started and
// danced again, phones that came in, results shared, with where the visit came from. Nothing about
// anyone: no name, no id, no room. Only from changle.ca itself, never from a test robot, and never in
// the way of the dance.
type Happening = "start" | "again" | "join" | "share";
/** a big screen with phones, or one phone by itself */
type Mode = "tv" | "one";

const FROM = ["xhs", "wx", "qr", "poster", "venue", "friend"];

/** Where this visit came from: the site keeps it for the tab; a link straight here carries it (the
 * start page asks too, so the page after it isn't counted as coming from inside). */
export function source(): string {
  try {
    const kept = sessionStorage.getItem("changle.src");
    if (kept) return kept;
    const asked = new URLSearchParams(location.search).get("from") ?? "";
    const referrer = document.referrer ? new URL(document.referrer).hostname : "";
    const found = FROM.includes(asked) ? asked : /(^|\.)changle\.ca$/.test(referrer) ? "internal" : /MicroMessenger/i.test(navigator.userAgent) ? "wx" : referrer ? "other" : "direct";
    sessionStorage.setItem("changle.src", found);
    return found;
  } catch {
    return "direct";
  }
}

/** `i`: the game, or for a phone coming in how it came (scan, code). */
export function track(e: Happening, m: Mode, i = "dance"): void {
  if (!/(^|\.)changle\.ca$/.test(location.hostname) || navigator.webdriver) return;
  try {
    void fetch("https://rooms.changle.ca/api/ev", { method: "POST", body: JSON.stringify({ e, i, m, s: source() }), keepalive: true, credentials: "omit", referrerPolicy: "no-referrer" }).catch(() => undefined);
  } catch {
    // (counting never matters more than dancing)
  }
}

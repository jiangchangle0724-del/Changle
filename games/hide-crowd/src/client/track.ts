// changle.ca's own counter (AGENTS.md, "Counting what people do"): daily totals of rounds played again and
// results shared, with where the visit came from (the site counts the start, at the table or the card).
// Nothing about anyone: no name, no id, no room. Only from changle.ca itself, never from a test robot, and
// never in the way of the game.
import { onChangle } from "./base";

type Happening = "again" | "share";
/** one phone (practice), or an online table */
type Mode = "one" | "net";

const FROM = ["xhs", "wx", "qr", "poster", "venue", "friend"];

/** Where this visit came from: the site keeps it for the tab; a link straight here carries it. */
function source(): string {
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

export function track(e: Happening, m: Mode): void {
  if (!onChangle() || navigator.webdriver) return;
  try {
    void fetch("https://rooms.changle.ca/api/ev", { method: "POST", body: JSON.stringify({ e, i: "hide", m, s: source() }), keepalive: true, credentials: "omit" }).catch(() => undefined);
  } catch {
    // (counting never matters more than playing)
  }
}

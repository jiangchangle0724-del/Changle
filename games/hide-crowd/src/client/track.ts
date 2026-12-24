// changle.ca's own counter (AGENTS.md, "Counting what people do"): daily totals of rounds played again and
// results shared, with where the visit came from (the site counts the start, at the table or the card).
// 今日一关 counts apart, and more (a friend's link may bring someone straight to it): the first go of a visit
// (start), the ones after it (again), and what becomes of a time sent on: opened, got through, beaten.
// Nothing about anyone: no name, no id, no room. Only from changle.ca itself, never from a test robot, and
// never in the way of the game.
import { onChangle } from "./base";

type Happening = "again" | "share";
type Daily = Happening | "start" | "open" | "fill" | "set";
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

export const track = (e: Happening, m: Mode): void => tell(e, "hide", m);
export const trackToday = (e: Daily): void => tell(e, "hide-today", "one");

function tell(e: Daily, i: string, m: Mode): void {
  if (!onChangle() || navigator.webdriver) return;
  try {
    void fetch("https://rooms.changle.ca/api/ev", { method: "POST", body: JSON.stringify({ e, i, m, s: source() }), keepalive: true, credentials: "omit" }).catch(() => undefined);
  } catch {
    // (counting never matters more than playing)
  }
}

import { API } from "../config";
import { hear, type Wrong } from "./oops";
import { browserOf, told, where } from "./oopsWords";
import { cameFrom, lastGame, visit } from "./track";
import { watchVisits } from "./visits";
import { IOS } from "../ui/screenAnchor";

/**
 * Tells the site what went wrong on this page: an error in the site's own code, a screen that broke, a page that
 * stood still for seconds or lost its 3D picture, one that the phone closed on somebody. It says what, where (the
 * page, not the table's code or anybody's name), on what kind of browser and in which version; the server takes out
 * what a person may have typed (worker/oops.ts). Each problem once, eight a page at most, and only on changle.ca.
 * It also tells at which address somebody opened a copy of the site, whose pages lead here (lib/address.ts).
 */
type Kind = Wrong[0] | "freeze" | "killed" | "webgl" | "copy";
const MOST = 8;
/** a beat this late, with the page in front of somebody all the while, is a page that stood still; later still, a computer with its lid shut */
const FROZEN = 6000;
const ASLEEP = 60_000;
/** set while the page is in front of somebody, and taken away when it is left: one that is still there at the start was closed by the phone */
const ALIVE = "changle.alive";

const said = new Set<string>();
function send(k: Kind, m: string, s: string, w = where(location.pathname, lastGame())) {
  const once = `${k}|${m}|${s.split("\n")[0]}`;
  if (said.has(once) || said.size >= MOST) return;
  said.add(once);
  const entry = document.querySelector<HTMLScriptElement>("script[type=module][src*='/assets/']")?.src ?? "";
  const v = /-([\w-]{8})\.js/.exec(entry)?.[1] ?? "?";
  void fetch(`${API}/oops`, { method: "POST", body: JSON.stringify({ k, m, s, w, b: browserOf(navigator.userAgent), v }), keepalive: true, credentials: "omit", referrerPolicy: "no-referrer" }).catch(() => {});
}

function watch() {
  const mark = (seen: boolean) => {
    try {
      if (seen) sessionStorage.setItem(ALIVE, JSON.stringify([Date.now(), where(location.pathname, lastGame())]));
      else sessionStorage.removeItem(ALIVE);
    } catch {
      /* no storage: that one goes untold */
    }
  };
  try {
    const [t, w] = JSON.parse(sessionStorage.getItem(ALIVE) ?? "[0]") as [number, string];
    if (t && Date.now() - t < 120_000) send("killed", "the phone closed the page while somebody was looking at it", "", w);
  } catch {
    /* none */
  }
  let last = performance.now();
  let away = false;
  let beats = 0;
  const seen = () => document.visibilityState === "visible";
  const again = () => {
    last = performance.now();
    mark(seen());
  };
  again();
  document.addEventListener("visibilitychange", again);
  addEventListener("pageshow", again);
  addEventListener("pagehide", () => mark(false));
  // (something over the page, an iPhone's Control Center, holds its timers)
  addEventListener("blur", () => (away = true));
  addEventListener("focus", () => ((away = false), again()));
  setInterval(() => {
    const gap = performance.now() - last;
    last += gap;
    if (!seen()) return;
    if (!away && gap > FROZEN && gap < ASLEEP) send("freeze", `the page stood still for ${Math.round(gap / 1000)} s`, "");
    if (beats++ % 10 === 0) mark(true);
  }, 1000);
  // (it doesn't bubble, but it is seen on its way down; a game that is being closed gives its picture back on purpose)
  addEventListener(
    "webglcontextlost",
    (e) => {
      const canvas = e.target as HTMLCanvasElement;
      setTimeout(() => seen() && canvas.isConnected && canvas.clientWidth > 0 && send("webgl", "the 3D picture was lost", ""), 1500);
    },
    true,
  );
}

/** After the first paint: this visit is counted, and from here on trouble is told of. */
export function begin(landing: string) {
  visit(landing);
  watchVisits(landing, cameFrom(landing));
  // (an iPhone loses track of its screen once a keyboard has been up, on this page, the one before it or in another app,
  // and stays so until the app is opened afresh)
  const tells = !navigator.webdriver && location.hostname === "changle.ca";
  if (IOS) void import("./unstick").then((m) => m.startUnstick((what) => tells && send("error", what, ""))).catch(() => {});
  if (!tells) return hear(() => {});
  const copy = new URL(landing).searchParams.get("copy");
  if (copy) send("copy", copy, "");
  hear((w) => {
    const t = told(w);
    if (t) send(w[0], ...t);
  });
  watch();
}

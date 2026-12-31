// Entry point, under /eat on changle.ca: /eat/ (home), /eat/r/1234 (a phone at table 1234),
// /eat/r/1234/rate (after the meal).
import { render } from "preact";
import { atTheDoor, shutLast, signedIn } from "../../../../site/src/lib/door";
import { keepStill } from "../../../../site/src/lib/still";
import { BASE } from "../base";
import { opening } from "./draft";
import { setLang, t } from "./i18n";
import { drawNow, slide } from "./motion";
import { connectWs } from "./net";
import { identity, prefs } from "./prefs";
import { loadMe, onServer, setConn, update, useApp } from "./store";
import { knownFromTicket } from "./ticket";
import { arrived } from "./track";
import { Toasts } from "./ui/common";
import { Home } from "./ui/Home";
import { Rate } from "./ui/Rate";
import { Table } from "./ui/Table";

// A double tap never zooms. iPhone Safari honours touch-action (the stylesheet gives it to every
// element) only on a tap near something that listens for clicks, so the page itself listens.
document.documentElement.addEventListener("click", () => {});

// (an iPhone draws whatever is pinned to the screen too high once a keyboard has gone: here the bar stays at its foot)
keepStill();

setLang(prefs.lang);
const root = document.getElementById("app")!;

/** Go to a page of the app; `path` is inside BASE ("/r/1234"). `still`: it looks the same already, so nothing slides. */
function go(path: string, still = false) {
  history.pushState(null, "", BASE + path);
  if (still) drawNow(route);
  else slide(path === "/" ? "back" : "forward", route);
}

arrived();
void loadMe();

function Shell({ children }: { children: preact.ComponentChildren }) {
  useApp();
  return (
    <>
      {children}
      <Toasts />
    </>
  );
}

/** Where signing in at the door comes back to: the front page, with the day and time 约时间's link brought. */
const front = () => `${BASE}/${location.search}`;

/** The address the page was last drawn for. */
let routed = "";

function route() {
  routed = location.pathname;
  // Every page starts at its top, also the one gone back to: home used to stay as far down as the list had been.
  scrollTo({ top: 0, behavior: "instant" });
  const path = location.pathname.startsWith(BASE) ? location.pathname.slice(BASE.length) || "/" : location.pathname;
  const table = path.match(/^\/r\/(\d{4})\/?$/);
  const rate = path.match(/^\/r\/(\d{4})\/rate\/?$/);
  if (table?.[1] !== opening.code) Object.assign(opening, { code: "", openOnly: false, cant: "" });
  if (table) {
    const { cid, key } = identity();
    knownFromTicket();
    update({ view: null, fatal: null, status: "connecting" });
    setConn(connectWs(table[1], { cid, key, name: prefs.name, lang: prefs.lang }, { onMsg: onServer, onStatus: (status, why) => update(why ? { status, fatal: why } : { status }) }));
    document.title = t("docTable", { code: table[1] });
    render(
      <Shell>
        <Table home={() => go("/")} />
      </Shell>,
      root,
    );
    return;
  }
  setConn(null);
  update({ view: null, fatal: null, status: "idle" });
  document.title = "随便 · Whatever's Fine";
  const home = () => go("/");
  if (!rate) void atTheDoor("eat", front());
  render(<Shell>{rate ? <Rate code={rate[1]} home={home} /> : <Home go={go} />}</Shell>, root);
}

history.scrollRestoration = "manual";
// The back button only redraws the page when it changes the address. A sheet or an open group on
// round 1 adds a history entry at the same address (useBackCloses), and stepping back over it must
// not reconnect the table or reset the screen.
window.addEventListener("popstate", () => {
  if (location.pathname !== routed) route();
});
const start = () => {
  route();
  document.getElementById("boot")?.remove();
};
// The door (进门先登录, which the owner shuts in changle.ca's back office): with nobody signed in on this
// phone the front page may have to wait for a sign-in, so the opening screen stays up till that's known.
// A phone that found it open last time doesn't wait, and a table's link never does.
if (location.pathname.replace(/\/$/, "") !== BASE || signedIn() || shutLast("eat") === false) start();
else void atTheDoor("eat", front()).then((gone) => gone || start());

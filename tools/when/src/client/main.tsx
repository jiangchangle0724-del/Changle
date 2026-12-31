// 约时间 · When Works: the phone pages. One script for both: the home page at /when/, and a
// gathering's page at /when/<its 8-character code>.
import { render } from "preact";
import { BASE } from "../base";
import { CODE_RE } from "../engine/ids";
import { takeMoveKey } from "./api";
import { carry } from "./carry";
import { openAgain } from "./early";
import { watchKeys } from "./keys";
import { watchRoom } from "./room";
import { visit } from "./track";
import { EventPage } from "./ui/Event";
import { Home } from "./ui/Home";
import { keepStill } from "../../../../site/src/lib/still";

// A double tap never zooms. iPhone Safari honours touch-action (the stylesheet gives it to every
// element) only on a tap near something that listens for clicks, so the page itself listens.
document.documentElement.addEventListener("click", () => {});

// (an iPhone draws whatever is pinned to the screen too high once a keyboard has gone: here the bar stays at its foot)
keepStill();

// A sheet is a step in the page's history (the phone's back button closes it). Going back over one
// must not put the page where it was when the sheet opened: another screen may have come up since.
if ("scrollRestoration" in history) history.scrollRestoration = "manual";

function start(): void {
  watchRoom();
  watchKeys();
  carry();
  const path = location.pathname.slice(BASE.length).replace(/^\/+|\/+$/g, "");
  // a key brought by someone's own "edit on another phone" link: off the address before anything else.
  // The link pasted into a tab already on the gathering only changes what follows "#": start again then.
  const moving = takeMoveKey();
  visit();
  addEventListener("hashchange", () => location.hash.startsWith("#k=") && location.reload());
  render(CODE_RE.test(path) ? <EventPage code={path} moving={moving} /> : <Home />, document.getElementById("app")!);
  document.getElementById("boot")?.remove();
}

// (without its styles, in the seconds of an update, the page is left as it came and opened again; bare if that doesn't help)
const styled = getComputedStyle(document.documentElement).getPropertyValue("--night") !== "";
if (styled || !openAgain()) start();

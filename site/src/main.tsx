import "@fontsource-variable/unbounded/wght.css";
import "@fontsource-variable/figtree/wght.css";
import "./styles/tokens.css";
import "./styles/global.css";
import "./styles/components.css";
import "./styles/online.css";
import "./styles/home.css";
import "./styles/account.css";
import "./styles/landscape.css";
import "./styles/day.css";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import { missed } from "./lib/freshness";
import { listen, oops } from "./lib/oops";
import { watchPictures } from "./lib/pictures";
import { IOS } from "./ui/screenAnchor";

listen();

// A double tap never zooms. iPhone Safari honours touch-action (global.css gives it to every element)
// only on a tap near something that listens for clicks, so the page itself listens.
document.documentElement.addEventListener("click", () => {});

// The ring round what has the focus is for a keyboard. An iPhone also draws it on the first button of
// every sheet and card that opens; while it's a finger that's used there's none (global.css).
const finger = (on: boolean) => document.documentElement.toggleAttribute("data-finger", on);
finger(window.matchMedia("(pointer: coarse)").matches);
window.addEventListener("pointerdown", (e) => finger(e.pointerType === "touch"), true);
window.addEventListener("keydown", (e) => /^(Tab|Arrow)/.test(e.key) && finger(false), true);

// A file of the site's didn't load (Vite says so for everything loaded on demand). A screen that needs it
// sees to that itself (ScreenGuard); this is for the rest.
window.addEventListener("vite:preloadError", (e) => {
  const { payload } = e as Event & { payload?: unknown };
  oops("file", payload);
  void missed(payload);
});

watchPictures();

// (an iPhone loses track of its screen once the keyboard has been up: lib/unstick puts it right)
if (IOS) document.addEventListener("focusin", () => void import("./lib/unstick").then((m) => m.startUnstick()), { once: true });

// Chrome offers once, soon after the page opens, to put the site on the phone's home screen: kept for whoever asks (lib/install.ts)
window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  window.installOffer = e as typeof window.installOffer;
});

if (import.meta.env.PROD && "serviceWorker" in navigator) {
  const register = () => {
    // Installation is optional: a browser that cannot store an offline copy still opens the site.
    void navigator.serviceWorker.register("/sw.js", { updateViaCache: "none" }).catch(() => {});
  };
  if (document.readyState === "complete") register();
  else window.addEventListener("load", register, { once: true });
}

// the owner's edits to the site's words (lib/copy.ts), in a file of their own beside the first download
import("./lib/copy").then((m) => m.startCopy()).catch(() => {});

// Capture the landing address before the router tidies it. Load the counter, and what tells of trouble, after paint.
const landing = location.href;
requestAnimationFrame(() => setTimeout(() => import("./lib/oopsSend").then((m) => m.begin(landing)).catch(() => {})));

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

// 跟一单 · Count Me In: the phone pages. A buyer's are in this script:
//   /tuan/                       home: how it works, the orders placed from this phone, the way in for merchants
//   /tuan/t/<group buy>          a group buy: pick, check out (…?change=<order> changes that order)
//   /tuan/o/<order code>         an order
//   /tuan/s/<shop>               a shop: who they are, and their group buys
//   /tuan/cart, /tuan/me         the carts on this phone; 我的: its orders, kept shops, reviews (with home, the tabs along the bottom)
// and a merchant's (/tuan/my…) in one of their own, src/client/my.tsx, loaded only for them; 开店
// (/tuan/sell, for whoever might open a shop: ui/Sell.tsx, with its words and films) in another.
import { render, type VNode } from "preact";
import { BASE } from "../base";
import { ITEM_RE, OFFER_RE, ORDER_RE, SLUG_RE, tidyOrderCode } from "../engine/ids";
import { noteEntry, restoreSession } from "./api";
import { t } from "./i18n";
import { track } from "./track";
import { Privacy } from "./ui/Privacy";
import { Home, NotFound } from "./ui/Home";
import { OfferView } from "./ui/Offer";
import { OrderView } from "./ui/Order";
import { ShopView } from "./ui/Shop";
import { Carts, Me } from "./ui/Me";
import { startApp } from "./ui/install";

// On a phone's home screen, as an app: its service worker, and the browser's offer to install it (ui/install.tsx)
startApp();
// A double tap never zooms. iPhone Safari honours touch-action (the stylesheet gives it to every
// element) only on a tap near something that listens for clicks, so the page itself listens.
document.documentElement.addEventListener("click", () => {});
// Back from a good's page (or on from it to its shop, or home): its pictures land in that page's tile
// of the same good, as they grew out of it (styles.css names a good page's pictures; Good.tsx the tile
// tapped). The good's page notes which good it was as it's left; the page arriving names its tile.
type Turn = Event & { viewTransition?: ViewTransition | null };
addEventListener("pageswap", (event: Turn) => {
  const good = /\/t\/[^/]+\/([^/]+)$/.exec(location.pathname)?.[1];
  if (event.viewTransition && good) sessionStorage.setItem("tuan.from-good", good);
});
addEventListener("pagereveal", (event: Turn) => {
  const good = sessionStorage.getItem("tuan.from-good");
  sessionStorage.removeItem("tuan.from-good");
  if (!event.viewTransition || !good || document.querySelector(".page-good")) return;
  const pic = document.querySelector<HTMLElement>(`a.good[href$="/${good}"] .good-pic`);
  if (!pic) return;
  pic.style.viewTransitionName = "good-pic";
  void event.viewTransition.finished.finally(() => (pic.style.viewTransitionName = ""));
});
// A fold opened by a tap shows what it holds with a short rise (styles.css); one open from the start holds still.
document.addEventListener(
  "click",
  (event) => {
    const summary = event.target instanceof Element ? event.target.closest("summary") : null;
    const fold = summary?.parentElement;
    if (fold instanceof HTMLDetailsElement && fold.firstElementChild === summary) fold.dataset.opened = "";
  },
  true,
);
// A picture shows once it has come: styles.css fades it in rather than letting it draw in line by
// line. (A picture's "load" doesn't bubble, so it's caught on its way down.)
document.addEventListener(
  "load",
  (event) => {
    if (event.target instanceof HTMLImageElement) event.target.dataset.in = "";
  },
  true,
);
// …and one the phone already has (shown before, a page come back to) shows at once, not after a fade
new MutationObserver((changes) => {
  for (const change of changes)
    for (const node of change.addedNodes) {
      if (!(node instanceof Element)) continue;
      for (const img of node instanceof HTMLImageElement ? [node] : node.querySelectorAll("img")) if (img.complete && img.naturalWidth > 0) img.dataset.in = "";
    }
}).observe(document.documentElement, { childList: true, subtree: true });

const parts = location.pathname
  .slice(BASE.length)
  .split("/")
  .filter(Boolean)
  .map((part) => {
    try {
      return decodeURIComponent(part);
    } catch {
      return part;
    }
  });
const query = new URLSearchParams(location.search);

// A sheet or checkout that was open when the page was last left or reloaded marked this step of
// the history; the page starts without them, so the mark goes.
if (history.state?.sheet || history.state?.checkout) history.replaceState(null, "");

function Page() {
  const [a, b] = parts;
  if (parts.length === 1 && a === "privacy") return <Privacy title="privacyTitle" paragraphs={["privacyCount", "privacyOrders", "privacyKeep", "privacyStop"]} />;
  if (parts.length === 0) return <Home />;
  if (parts.length === 1 && a === "cart") return <Carts />;
  if (parts.length === 1 && a === "me") return <Me />;
  if (parts.length === 2 && a === "t" && OFFER_RE.test(b)) {
    const change = tidyOrderCode(query.get("change") ?? "");
    return <OfferView offerId={b} changeCode={ORDER_RE.test(change) ? change : null} />;
  }
  if (parts.length === 3 && a === "t" && OFFER_RE.test(b) && ITEM_RE.test(parts[2])) return <OfferView offerId={b} changeCode={null} goodId={parts[2]} />;
  if (parts.length === 2 && a === "o" && ORDER_RE.test(tidyOrderCode(b))) return <OrderView code={tidyOrderCode(b)} fresh={query.get("new") === "1"} asked={query.get("review") === "1"} />;
  if (parts.length === 2 && a === "s" && SLUG_RE.test(b)) return <ShopView slug={b} />;
  return <NotFound />;
}

// 订单从哪来: a visit to the buyers' pages notes its way in (src/client/api.ts noteEntry)
if (parts[0] !== "my") {
  noteEntry(parts.length === 0);
  const [a, b] = parts;
  if (!a) track({ kind: "view", page: "home" });
  else if (a === "s" && b && SLUG_RE.test(b)) track({ kind: "view", page: "shop", shop: b });
  else if (a === "o") track({ kind: "view", page: "order" });
  else if (a !== "t") track({ kind: "view", page: a === "sell" || a === "privacy" ? a : "other" });
}

const root = document.getElementById("app")!;
/** A page in a script of its own (the merchant's, 开店): a word while it comes, and a way to try again if it can't. */
function later(load: () => Promise<VNode>): void {
  render(
    <div class="page">
      <p class="loading">{t("loading")}</p>
    </div>,
    root,
  );
  load().then(
    (page) => render(page, root),
    () =>
      render(
        <div class="page">
          <div class="empty">
            <p>{t("netDown")}</p>
            <button type="button" class="btn btn-quiet" onClick={() => location.reload()}>
              {t("retry")}
            </button>
          </div>
        </div>,
        root,
      ),
  );
}
// (a merchant's page: the sign-in the site keeps in its cookie, if this phone lost its own, comes back as it loads)
if (parts[0] === "my") later(() => Promise.all([import("./my"), restoreSession()]).then(async ([{ MyApp, prepareMerchant }]) => { await prepareMerchant(); return <MyApp />; }));
else if (parts.length === 1 && parts[0] === "sell") later(() => import("./ui/Sell").then(({ Sell }) => <Sell />));
else render(<Page />, root);

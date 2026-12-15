// 跟一单 · Count Me In: the phone pages. A buyer's are in this script:
//   /tuan/                       home: how it works, the orders placed from this phone, the way in for merchants
//   /tuan/t/<group buy>          a group buy: pick, check out (…?change=<order> changes that order)
//   /tuan/o/<order code>         an order
//   /tuan/s/<shop>               a shop: who they are, and their group buys
//   /tuan/cart, /tuan/me         the carts on this phone; 我的: its orders, kept shops, reviews (with home, the tabs along the bottom)
// and a merchant's (/tuan/my…) in one of their own, src/client/my.tsx, loaded only for them; 开店
// (/tuan/sell, for whoever might open a shop: ui/Sell.tsx, with its words and films) in another.
import { render, type VNode } from "preact";
import { useLayoutEffect, useState } from "preact/hooks";
import { address, navigate, partsOf } from "./nav";
import { BASE } from "../base";
import { ITEM_RE, OFFER_RE, ORDER_RE, SLUG_RE, tidyOrderCode } from "../engine/ids";
import { allCarts, getGood, getOffer, getOrderHere, getShop, noteEntry, photoUrl, restoreSession, tailOf } from "./api";
import { preload, remember, seen } from "./pictures";
import { t } from "./i18n";
import { track } from "./track";
import { Privacy } from "./ui/Privacy";
import { Home, homeKept, NotFound, warmHome } from "./ui/Home";
import { OfferView } from "./ui/Offer";
import { OrderView } from "./ui/Order";
import { ShopView, shopWindow } from "./ui/Shop";
import { Carts, Me, warmMe } from "./ui/Me";
import { startApp } from "./ui/install";

// On a phone's home screen, as an app: its service worker, and the browser's offer to install it (ui/install.tsx)
startApp();
// A double tap never zooms. iPhone Safari honours touch-action (the stylesheet gives it to every
// element) only on a tap near something that listens for clicks, so the page itself listens.
document.documentElement.addEventListener("click", () => {});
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
const parts = partsOf(location.pathname);
const buyer = parts[0] !== "my" && parts[0] !== "sell";

// A load doesn't bubble. Keep the existing fade for a new picture, but never
// start a transition for an address that was ready before this node arrived.
document.addEventListener("load", event => {
  const img = event.target;
  if (!(img instanceof HTMLImageElement)) return;
  if (buyer) remember(img.src);
  img.dataset.in ??= "";
}, true);

function inserted(img: HTMLImageElement) {
  const complete = img.complete && img.naturalWidth > 0;
  if (buyer && (complete || seen(img.src))) {
    if (complete) remember(img.src);
    img.dataset.in = "instant";
  } else if (complete) img.dataset.in = "";
  else if (buyer) delete img.dataset.in;
}

new MutationObserver(changes => {
  for (const change of changes) {
    if (change.type === "attributes" && change.target instanceof HTMLImageElement) inserted(change.target);
    for (const node of change.addedNodes) {
      if (node instanceof HTMLImageElement) inserted(node);
      else if (node instanceof Element) node.querySelectorAll("img").forEach(inserted);
    }
  }
}).observe(document.documentElement, { childList: true, subtree: true, ...(buyer && { attributeFilter: ["src"] }) });

// A sheet or checkout that was open when the page was last left or reloaded marked this step of
// the history; the page starts without them, so the mark goes.
if (history.state?.sheet || history.state?.checkout) history.replaceState(null, "");

function route(path: string) {
  if (!path.startsWith(BASE + "/")) return null;
  const parts = partsOf(path);
  const [a, b, item] = parts;
  if (!a) return "home";
  if (parts.length === 1 && (a === "privacy" || a === "cart" || a === "me")) return a;
  if (parts.length === 2 && a === "s" && SLUG_RE.test(b)) return "shop";
  if (parts.length === 2 && a === "o" && ORDER_RE.test(tidyOrderCode(b))) return "order";
  if (a === "t" && OFFER_RE.test(b)) {
    if (parts.length === 2) return "offer";
    if (parts.length === 3 && ITEM_RE.test(item)) return "good";
  }
  return null;
}

function changeOf(query: URLSearchParams) {
  const code = tidyOrderCode(query.get("change") ?? "");
  return ORDER_RE.test(code) ? code : null;
}

async function warm(url: URL) {
  const [, id, item] = partsOf(url.pathname);
  const order = (code: string) => {
    const tail = tailOf(code);
    return tail && getOrderHere.warm(code, tail);
  };
  switch (route(url.pathname)) {
    case "home": return warmHome(url.searchParams);
    case "cart": return Promise.all(allCarts().map(({ offerId }) => getOffer.warm(offerId)));
    case "me": return warmMe();
    case "shop": {
      // The card already uses the shop's sizes, even for a cover made of goods.
      for (const img of document.querySelectorAll<HTMLImageElement>(`a.store[href="${BASE}/s/${id}"] img`)) void preload(img.src);
      const page = await getShop.warm(id);
      const { cover, logo } = page.shop.look;
      // (what the first screen shows is waited for when moving there; the goods' pictures only warmed)
      const first = [
        ...(cover ? [preload(photoUrl(cover, false))] : shopWindow(page).shots.map((shot) => preload(photoUrl(shot, false)))),
        ...(logo ? [preload(photoUrl(logo, true))] : []),
      ];
      for (const good of page.store?.goods.slice(0, 6) ?? []) if (good.photo) void preload(photoUrl(good.photo, true));
      await Promise.all(first);
      return page;
    }
    case "order": return order(tidyOrderCode(id));
    case "offer": {
      const change = changeOf(url.searchParams);
      const offer = getOffer.warm(id).then(page => {
        const cover = page.items.find(one => one.photo)?.photo ?? page.shop.look.cover;
        for (const item of page.items.slice(0, 6)) if (item.photo) void preload(photoUrl(item.photo, true));
        if (!change && cover) return preload(photoUrl(cover, false));
      });
      return Promise.all([offer, change && order(change)]);
    }
    case "good": {
      const tile = document.querySelector<HTMLImageElement>(`a.good[href="${BASE}/t/${id}/${item}"] .good-pic img`);
      // (its frame shows the tile's own picture at once; the large one is only warmed)
      if (tile) void preload(tile.src.replace(/\/s$/, ""));
      const offer = getOffer.warm(id).then(page => {
        const photo = page.items.find(one => one.id === item)?.photo;
        if (photo) void preload(photoUrl(photo, false));
      });
      return Promise.all([offer, getGood.warm(id, item)]);
    }
  }
}

/** The page can be drawn whole at once: what it shows first is already on this phone. */
function drawable(url: URL) {
  const [, id, item] = partsOf(url.pathname);
  switch (route(url.pathname)) {
    case "home": return homeKept(url.searchParams);
    case "cart": return allCarts().every(({ offerId }) => !!getOffer.kept(offerId));
    case "shop": return !!getShop.kept(id);
    case "offer": return !!getOffer.kept(id);
    case "good": return !!getOffer.kept(id) && !!getGood.kept(id, item);
    case "order": {
      const code = tidyOrderCode(id);
      const tail = tailOf(code);
      return !tail || !!getOrderHere.kept(code, tail);
    }
    default: return true;
  }
}

function Page({ path, query }: { path: string; query: URLSearchParams }) {
  const [, id, item] = partsOf(path);
  const page = route(path);
  useLayoutEffect(() => {
    if (page === "shop") track({ kind: "view", page, shop: id });
    else if (page === "home" || page === "order" || page === "privacy") track({ kind: "view", page });
    else if (page !== "offer" && page !== "good") track({ kind: "view", page: "other" });
  }, []);
  switch (page) {
    case "privacy": return <Privacy title="privacyTitle" paragraphs={["privacyCount", "privacyOrders", "privacyKeep", "privacyStop"]} />;
    case "home": return <Home search={query} />;
    case "cart": return <Carts />;
    case "me": return <Me />;
    case "offer": return <OfferView offerId={id} changeCode={changeOf(query)} query={query} />;
    case "good": return <OfferView offerId={id} changeCode={null} goodId={item} query={query} />;
    case "order": return <OrderView code={tidyOrderCode(id)} fresh={query.get("new") === "1"} asked={query.get("review") === "1"} />;
    case "shop": return <ShopView slug={id} previewing={query.has("preview")} />;
    default: return <NotFound />;
  }
}

function BuyerApp() {
  const [path, show] = useState(address);
  useLayoutEffect(() => navigate(show, path => !!route(path), warm, drawable), []);
  const url = new URL(path, location.origin);
  return <Page key={path} path={url.pathname} query={url.searchParams} />;
}

// The way into the app is recorded once, views are recorded on each mount.
if (parts[0] !== "my") noteEntry(parts.length === 0);
if (parts[0] === "sell") track({ kind: "view", page: "sell" });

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
else render(<BuyerApp />, root);

// 跟一单 · Count Me In: the phone pages. A buyer's are in this script:
//   /tuan/                       home: how it works, the orders placed from this phone, the way in for merchants
//   /tuan/t/<group buy>          a group buy: pick, check out (…?change=<order> changes that order)
//   /tuan/o/<order code>         an order
//   /tuan/s/<shop>               a shop: who they are, and their group buys
//   /tuan/s/<shop>/book          在线预约 (T80): booking a table, a room or a turn there; /tuan/b/<code>, that booking
//   /tuan/s/<shop>/line          排队等位 (T85): taking a number when every table is taken; /tuan/q/<code>, that number
//   /tuan/s/<shop>/<x7k2-pool-3> 桌码 (T91): a table's own page, by the code on it
//   /tuan/s/<shop>/custom        定制 (T83): asking for something to be made there; /tuan/c/<code>, that request
//   /tuan/cart, /tuan/me         the carts on this phone; 我的: its orders, kept shops, reviews (with home, the tabs along the bottom)
// The merchant pages (/tuan/my…) start in src/client/my.tsx. 开店
// (/tuan/sell, ui/Sell.tsx) loads its own words and films on demand.
import "./saying";
import { render } from "preact";
import { useEffect, useLayoutEffect, useState } from "preact/hooks";
import { address, navigate, partsOf } from "./nav";
import { BASE } from "../base";
import { ITEM_RE, OFFER_RE, ORDER_RE, SLUG_RE, SPOT_RE, tidyOrderCode } from "../engine/ids";
import { allCarts, bookingTail, customTail, getCustom, getCustomOffer, getBook, getBooking, getGood, getNumber, getOffer, getOrderHere, getShop, noteEntry, numbersNow, numberTail, photoUrl, tailOf } from "./api";
import { preload, remember, seen } from "./pictures";
import { getLang, t } from "./i18n";
import { track } from "./track";
import { Privacy } from "./ui/Privacy";
import { Home, homeKept, NotFound, warmHome } from "./ui/Home";
import { OfferView } from "./ui/Offer";
import { OrderView } from "./ui/Order";
import { ShopView, shopWindow } from "./ui/Shop";
import { Carts, Me, warmMe } from "./ui/Me";
import { bookPages, customPages, LazyBook, LazyCustom, LazyLine, LazyTable, linePages, tablePages } from "./ui/lazy";
import { startApp } from "./ui/install";
import { stopLooking } from "./look";
import { atTheDoor, shutLast, signedIn } from "../../../../site/src/lib/door";

// 示例店的商家后台 (T72): back on a buyer's page (or brought back to one), this tab's back office is its own again
stopLooking();
addEventListener("pageshow", stopLooking);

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
  if (parts.length === 3 && a === "s" && SLUG_RE.test(b) && item === "book") return "book";
  if (parts.length === 2 && a === "b" && ORDER_RE.test(tidyOrderCode(b))) return "booking";
  if (parts.length === 3 && a === "s" && SLUG_RE.test(b) && item === "line") return "line";
  if (parts.length === 2 && a === "q" && ORDER_RE.test(tidyOrderCode(b))) return "number";
  if (parts.length === 3 && a === "s" && SLUG_RE.test(b) && item === "custom") return "ask";
  if (parts.length === 3 && a === "s" && SLUG_RE.test(b) && SPOT_RE.test(item)) return "table";
  if (parts.length === 2 && a === "c" && ORDER_RE.test(tidyOrderCode(b))) return "custom";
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
        ...(cover ? [preload(photoUrl(cover, "m"))] : shopWindow(page).shots.map((shot) => preload(photoUrl(shot, "m")))),
        ...(logo ? [preload(photoUrl(logo, true))] : []),
      ];
      for (const good of page.store?.goods.slice(0, 6) ?? []) if (good.photo) void preload(photoUrl(good.photo, true));
      await Promise.all(first);
      return page;
    }
    case "order": return order(tidyOrderCode(id));
    case "book": return Promise.all([bookPages(), getBook.warm(id)]);
    case "booking": {
      const code = tidyOrderCode(id);
      const tail = bookingTail(code);
      return Promise.all([bookPages(), tail && getBooking.warm(code, tail)]);
    }
    case "line": return Promise.all([linePages(), getBook.warm(id)]);
    case "number": {
      const code = tidyOrderCode(id);
      const tail = numberTail(code);
      return Promise.all([linePages(), tail && getNumber.warm(code, tail)]);
    }
    case "ask": return Promise.all([customPages(), getCustomOffer.warm(id)]);
    case "table": return tablePages();
    case "custom": {
      const code = tidyOrderCode(id);
      const tail = customTail(code);
      return Promise.all([customPages(), tail && getCustom.warm(code, tail, getLang())]);
    }
    case "offer": {
      const change = changeOf(url.searchParams);
      const offer = getOffer.warm(id).then(page => {
        const cover = page.items.find(one => one.photo)?.photo ?? page.shop.look.cover;
        for (const item of page.items.slice(0, 6)) if (item.photo) void preload(photoUrl(item.photo, true));
        if (!change && cover) return preload(photoUrl(cover, "m"));
      });
      return Promise.all([offer, change && order(change)]);
    }
    case "good": {
      const tile = document.querySelector<HTMLImageElement>(`a.good[href="${BASE}/t/${id}/${item}"] .good-pic img`);
      // (its frame shows the tile's own picture at once; the large one is only warmed)
      if (tile) void preload(tile.src.replace(/\/[sm]$/, ""));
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
    case "book": return !!bookPages.ready() && !!getBook.kept(id);
    case "booking": {
      const code = tidyOrderCode(id);
      const tail = bookingTail(code);
      return !!bookPages.ready() && (!tail || !!getBooking.kept(code, tail));
    }
    case "line": return !!linePages.ready() && !!getBook.kept(id);
    case "number": {
      const code = tidyOrderCode(id);
      const tail = numberTail(code);
      return !!linePages.ready() && (!tail || !!getNumber.kept(code, tail));
    }
    case "ask": return !!customPages.ready() && !!getCustomOffer.kept(id);
    case "table": return false;
    case "custom": {
      const code = tidyOrderCode(id);
      const tail = customTail(code);
      return !!customPages.ready() && (!tail || !!getCustom.kept(code, tail, getLang()));
    }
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
    // (home, come to from another page: the door is there too)
    if (page === "home") void atTheDoor("tuan", `${BASE}/`);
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
    case "book": return <LazyBook render={({ BookView }) => <BookView slug={id} query={query} />} />;
    case "booking": return <LazyBook render={({ BookingView }) => <BookingView code={tidyOrderCode(id)} fresh={query.get("new") === "1"} moved={query.get("moved") === "1"} />} />;
    case "line": return <LazyLine render={({ LineView }) => <LineView slug={id} query={query} />} />;
    case "number": return <LazyLine render={({ NumberView }) => <NumberView code={tidyOrderCode(id)} fresh={query.get("new") === "1"} />} />;
    case "ask": return <LazyCustom render={({ CustomView }) => <CustomView slug={id} query={query} />} />;
    case "table": return <LazyTable render={({ TableView }) => <TableView slug={id} spot={item} />} />;
    case "custom": return <LazyCustom render={({ CustomTicket }) => <CustomTicket code={tidyOrderCode(id)} fresh={query.get("new") === "1"} lost={Number(query.get("lost")) || 0} />} />;
    default: return <NotFound />;
  }
}

function BuyerApp() {
  const [path, show] = useState(address);
  useLayoutEffect(() => navigate(show, path => !!route(path), warm, drawable), []);
  // (waiting in a shop's line, T85: looked at from every page, until the desk calls)
  useEffect(() => {
    if (numbersNow().length) void import("./ui/LineWatch").then(({ watchLine }) => watchLine(), () => undefined);
  }, [path]);
  const url = new URL(path, location.origin);
  return <Page key={path} path={url.pathname} query={url.searchParams} />;
}

// The way into the app is recorded once, views are recorded on each mount.
if (parts[0] !== "my") noteEntry(parts.length === 0);
if (parts[0] === "sell") track({ kind: "view", page: "sell" });

const root = document.getElementById("app")!;
function unavailable() {
  render(
    <div class="page">
      <div class="empty">
        <p>{t("netDown")}</p>
        <button type="button" class="btn btn-quiet" onClick={() => location.reload()}>{t("retry")}</button>
      </div>
    </div>,
    root,
  );
}

function start() {
  // An older service worker may fall back to the buyer shell for an offline merchant.
  if (parts[0] === "my") unavailable();
  else if (parts.length === 1 && parts[0] === "sell") {
    render(<div class="page"><p class="loading">{t("loading")}</p></div>, root);
    void import("./ui/Sell").then(({ Sell }) => render(<Sell />, root), unavailable);
  } else render(<BuyerApp />, root);
  document.getElementById("tuan-boot")?.remove();
}
// The door (进门先登录, which the owner shuts in changle.ca's back office): with nobody signed in on this
// phone the front page may have to wait for a sign-in, so the opening screen stays up till that's known.
// A phone that found it open last time doesn't wait, and a shop's or a group buy's link never does.
if (parts.length || signedIn() || shutLast("tuan") === false) start();
else void atTheDoor("tuan", `${BASE}/`).then(gone => gone || start());

// 跟一单 · Count Me In: the phone pages. A buyer's start in this script, each page in one of its own (ui/lazy.tsx):
//   /tuan/                       home: the goods, all of them; /tuan/shops, 商家: the shops, and the way in for merchants (T129)
//   /tuan/t/<group buy>          a group buy: pick, check out (…?change=<order> changes that order)
//   /tuan/o/<order code>         an order
//   /tuan/s/<shop>               a shop: who they are, and their group buys
//   /tuan/s/<shop>/book          在线预约 (T80): booking a table, a room or a turn there; /tuan/b/<code>, that booking
//   /tuan/s/<shop>/line          排队等位 (T85): taking a number when every table is taken; /tuan/q/<code>, that number
//   /tuan/s/<shop>/<x7k2-pool-3> 桌码 (T91): a table's own page, by the code on it
//   /tuan/s/<shop>/custom        定制 (T83): asking for something to be made there; /tuan/c/<code>, that request
//   /tuan/g/<gift>               送礼物 (T158): a gift by its link, to unwrap and take, or to see how it stands
//   /tuan/p/<token>              一起点 (T169): an order several people fill, by its link; …/pick, picking one's own; …/pay, its host's checkout; /tuan/p/new/<group buy>, starting one
//   /tuan/cart, /tuan/me         the carts on this phone; 我的: its orders, kept shops, reviews (with home and 商家, the tabs along the bottom)
// The merchant pages (/tuan/my…) start in src/client/my.tsx. 开店 (/tuan/sell, ui/Sell.tsx) and the halls' page
// (/tuan/hall, ui/Hall.tsx) come with their own words, and films.
import "./oops";
import "./saying";
import "./back";
import { render } from "preact";
import { useEffect, useLayoutEffect, useState } from "preact/hooks";
import { address, navigate, partsOf } from "./nav";
import { BASE } from "../base";
import { ORDER_RE, tidyOrderCode } from "../engine/ids";
import { buyerPage, buyerScript } from "../engine/routes";
import { allCarts, bookingTail, customTail, getCustom, getCustomOffer, getBook, getBooking, getGood, getNumber, getOffer, getOrderHere, getShop, noteEntry, numbersNow, numberTail, photoUrl, savedPlaces, tailOf } from "./api";
import { script } from "./came";
import { preload, remember, seen } from "./pictures";
import { getLang, t } from "./i18n";
import { hasPages } from "./has";
import { track } from "./track";
import { Guard } from "./ui/Guard";
import { NotFound } from "./ui/NotFound";
import { bookPages, checkoutPages, customPages, goodPages, homePages, LazyBook, LazyCustom, LazyGood, LazyHome, LazyLine, LazyMe, LazyOffer, LazyOrder, LazyParty, LazyPresent, LazyPrivacy, LazyShop, LazyShops, LazyTable, linePages, mePages, offerPages, orderPages, pagesOf, partyPages, presentPages, privacyPages, restOfPages, shopPages, shopsPages, tablePages } from "./ui/lazy";
import { startApp } from "./ui/install";
import { stopLooking } from "./look";
import { atTheDoor, shutLast, signedIn } from "../../../../site/src/lib/door";
import { keepStill } from "../../../../site/src/lib/still";

// 示例店的商家后台 (T72): back on a buyer's page (or brought back to one), this tab's back office is its own again
stopLooking();
addEventListener("pageshow", stopLooking);

// (an iPhone draws whatever is pinned to the screen too high once a keyboard has gone: here the bar stays at its foot)
keepStill();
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
// (with a mouse, a row that slides sideways has an arrow at its ends: T99)
if (matchMedia("(hover: hover) and (pointer: fine)").matches) void import("./ui/arrows").then(({ rowArrows }) => rowArrows(), () => {});
const parts = partsOf(location.pathname);
const buyer = parts[0] !== "my" && parts[0] !== "sell" && parts[0] !== "hall";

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

/** Where the door leads back to: home, or 商家. */
const frontOf = (page: "home" | "shops") => (page === "home" ? `${BASE}/` : `${BASE}/shops`);
const route = (path: string) => (path.startsWith(BASE + "/") ? buyerPage(partsOf(path)) : null);

/** An address that opens at its checkout. */
const atCheckout = (url: URL) => buyerScript(partsOf(url.pathname), url.searchParams) === "checkout";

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
    case "home": return homePages().then(({ warmHome }) => warmHome(url.searchParams));
    case "shops": return shopsPages().then(({ warmShops }) => warmShops(url.searchParams));
    case "cart": return Promise.all([mePages(), ...allCarts().map(({ offerId }) => getOffer.warm(offerId))]);
    case "me": return mePages().then(({ warmMe }) => warmMe());
    case "shop": {
      // The card already uses the shop's sizes, even for a cover made of goods.
      for (const img of document.querySelectorAll<HTMLImageElement>(`a.store[href="${BASE}/s/${id}"] img`)) void preload(img.src);
      const [page, { shopWindow }] = await Promise.all([getShop.warm(id), shopPages()]);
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
    case "order": return Promise.all([orderPages(), order(tidyOrderCode(id))]);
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
    case "present": return presentPages().then(({ getPresent }) => getPresent.warm(id));
    case "start": return Promise.all([partyPages(), getOffer.warm(item)]);
    case "party":
    case "pick":
    case "pay": return partyPages().then(({ getParty }) => getParty.warm(id)).then(({ offer }) => (route(url.pathname) === "party" ? undefined : getOffer.warm(offer.id)));
    case "privacy": return privacyPages();
    case "custom": {
      const code = tidyOrderCode(id);
      const tail = customTail(code);
      return Promise.all([customPages(), tail && getCustom.warm(code, tail, getLang())]);
    }
    case "offer": {
      const change = changeOf(url.searchParams);
      // (at its checkout: the form, and none of the goods' pictures)
      if (atCheckout(url) && !change && !url.searchParams.has("item")) return Promise.all([offerPages(), checkoutPages(), getOffer.warm(id)]);
      const offer = getOffer.warm(id).then(page => {
        const cover = page.items.find(one => one.photo)?.photo ?? page.shop.look.cover;
        for (const item of page.items.slice(0, 6)) if (item.photo) void preload(photoUrl(item.photo, true));
        if (!change && cover) return preload(photoUrl(cover, "m"));
      });
      return Promise.all([offerPages(), atCheckout(url) && checkoutPages(), offer, change && order(change)]);
    }
    case "good": {
      const tile = document.querySelector<HTMLImageElement>(`a.good[href="${BASE}/t/${id}/${item}"] .good-pic img`);
      // (its frame shows the tile's own picture at once; the large one is only warmed)
      if (tile) void preload(tile.src.replace(/\/[sm]$/, ""));
      const offer = getOffer.warm(id).then(page => {
        const photo = page.items.find(one => one.id === item)?.photo;
        if (photo) void preload(photoUrl(photo, false));
      });
      return Promise.all([goodPages(), offer, getGood.warm(id, item)]);
    }
  }
}

/** The page can be drawn whole at once: what it shows first is already on this phone. */
function drawable(url: URL) {
  const [, id, item] = partsOf(url.pathname);
  switch (route(url.pathname)) {
    case "home": return homePages.ready()?.homeKept(url.searchParams) ?? false;
    case "shops": return shopsPages.ready()?.shopsKept(url.searchParams) ?? false;
    case "cart": return !!mePages.ready() && allCarts().every(({ offerId }) => !!getOffer.kept(offerId));
    case "me": return !!mePages.ready();
    case "shop": return !!shopPages.ready() && !!getShop.kept(id);
    case "offer": return !!offerPages.ready() && (!atCheckout(url) || !!checkoutPages.ready()) && !!getOffer.kept(id);
    case "good": return !!goodPages.ready() && !!getOffer.kept(id) && !!getGood.kept(id, item);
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
    case "present": return !!presentPages.ready()?.getPresent.kept(id);
    case "start": return !!partyPages.ready() && !!getOffer.kept(item);
    case "party": return !!partyPages.ready()?.getParty.kept(id);
    case "pick":
    case "pay": {
      const page = partyPages.ready()?.getParty.kept(id);
      return !!page && !!getOffer.kept(page.offer.id);
    }
    case "privacy": return !!privacyPages.ready();
    case "custom": {
      const code = tidyOrderCode(id);
      const tail = customTail(code);
      return !!customPages.ready() && (!tail || !!getCustom.kept(code, tail, getLang()));
    }
    case "order": {
      const code = tidyOrderCode(id);
      const tail = tailOf(code);
      return !!orderPages.ready() && (!tail || !!getOrderHere.kept(code, tail));
    }
    default: return true;
  }
}

function Page({ path, query }: { path: string; query: URLSearchParams }) {
  const [, id, item] = partsOf(path);
  const page = route(path);
  // (beside its own settings, a shop's page is nobody's visit: ui/Mirror.tsx)
  const mirrored = query.has("mirror") && parent !== window;
  // 帮人开店 (T122): one got ready for somebody, by its link
  const given = page === "shop" && query.has("take") ? `take=${encodeURIComponent(query.get("take")!)}${query.has("own") ? "&own" : ""}` : undefined;
  useLayoutEffect(() => {
    if (mirrored || given) return;
    if (page === "shop") track({ kind: "view", page, shop: id });
    else if (page === "home" || page === "shops" || page === "order" || page === "privacy") track({ kind: "view", page });
    else if (page !== "offer" && page !== "good") track({ kind: "view", page: "other" });
    // (home and 商家, come to from another page: the door is there too)
    if (page === "home" || page === "shops") void atTheDoor("tuan", frontOf(page));
  }, []);
  switch (page) {
    case "privacy": return <LazyPrivacy render={({ Privacy }) => <Privacy />} />;
    case "home": return <LazyHome render={({ Home }) => <Home search={query} />} />;
    case "shops": return <LazyShops render={({ Shops }) => <Shops search={query} />} />;
    case "cart": return <LazyMe render={({ Carts }) => <Carts />} />;
    case "me": return <LazyMe render={({ Me }) => <Me />} />;
    case "offer": return <LazyOffer render={({ OfferView }) => <OfferView offerId={id} changeCode={changeOf(query)} query={query} />} />;
    case "good": return <LazyGood render={({ OfferView }) => <OfferView offerId={id} changeCode={null} goodId={item} query={query} />} />;
    case "order": return <LazyOrder render={({ OrderView }) => <OrderView code={tidyOrderCode(id)} fresh={query.get("new") === "1"} asked={query.get("review") === "1"} talking={query.get("talk") === "1"} />} />;
    case "shop": return <LazyShop render={({ ShopView, GivenShop }) => (given && !mirrored ? <GivenShop slug={id} given={given} /> : <ShopView slug={id} previewing={query.has("preview")} mirrored={mirrored} given={given} />)} />;
    case "book": return <LazyBook render={({ BookView }) => <BookView slug={id} query={query} />} />;
    case "booking": return <LazyBook render={({ BookingView }) => <BookingView code={tidyOrderCode(id)} fresh={query.get("new") === "1"} moved={query.get("moved") === "1"} asked={query.get("review") === "1"} />} />;
    case "line": return <LazyLine render={({ LineView }) => <LineView slug={id} query={query} />} />;
    case "number": return <LazyLine render={({ NumberView }) => <NumberView code={tidyOrderCode(id)} fresh={query.get("new") === "1"} />} />;
    case "ask": return <LazyCustom render={({ CustomView }) => <CustomView slug={id} query={query} />} />;
    case "table": return <LazyTable render={({ TableView }) => <TableView slug={id} spot={item} />} />;
    case "present": return <LazyPresent render={({ PresentView }) => <PresentView token={id} />} />;
    case "start": return <LazyParty render={({ StartView }) => <StartView offerId={item} />} />;
    case "party": return <LazyParty render={({ PartyView }) => <PartyView token={id} fresh={query.has("new")} />} />;
    case "pick": return <LazyParty render={({ PickView }) => <PickView token={id} />} />;
    case "pay": return <LazyParty render={({ PayView }) => <PayView token={id} />} />;
    case "custom": return <LazyCustom render={({ CustomTicket }) => <CustomTicket code={tidyOrderCode(id)} fresh={query.get("new") === "1"} lost={Number(query.get("lost")) || 0} asked={query.get("review") === "1"} />} />;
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
  return (
    <Guard key={path} front={`${BASE}/`}>
      <Page path={url.pathname} query={url.searchParams} />
    </Guard>
  );
}

// The way into the app is recorded once, views are recorded on each mount.
if (parts[0] !== "my") noteEntry(parts.length === 0);
if (parts[0] === "sell" || parts[0] === "hall") track({ kind: "view", page: "sell" });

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

/** 开店 and the halls' page: a page to send on, not one of the app's. Its script came with it, so it's drawn at once. */
function alone(name: "sell" | "hall") {
  const draw = () => {
    const [sell, hall] = [script("sell"), script("hall")];
    if (name === "sell" && sell) render(<sell.Sell />, root);
    else if (hall) render(<hall.Hall />, root);
    hasPages([name]);
  };
  if (script(name)) return draw();
  render(<div class="page"><p class="loading">{t("loading")}</p></div>, root);
  void (name === "sell" ? import("./ui/Sell") : import("./ui/Hall")).then(draw, unavailable);
}

function start() {
  // An older service worker may fall back to the buyer shell for an offline merchant.
  if (parts[0] === "my") unavailable();
  else if (parts.length === 1 && (parts[0] === "sell" || parts[0] === "hall")) alone(parts[0]);
  else {
    render(<BuyerApp />, root);
    // (who runs a shop goes to and fro between this side and their own)
    restOfPages(() => void (savedPlaces().length && import("./ahead").then(({ bringOther }) => bringOther(), () => {})));
  }
  document.getElementById("tuan-boot")?.remove();
}
// The opened page's script came with it (ui/lazy.tsx), so it's drawn with the first frame. Where it didn't (no network:
// the page this phone kept is home), the opening screen stays up till it's here.
const page = route(location.pathname);
const wanted = buyerScript(parts, new URLSearchParams(location.search));
const open = () => (!wanted || pagesOf(wanted).ready() ? start() : void pagesOf(wanted)().then(start, start));
// The door (进门先登录, which the owner shuts in changle.ca's back office): with nobody signed in on this
// phone the front page may have to wait for a sign-in, so the opening screen stays up till that's known.
// A phone that found it open last time doesn't wait, and a shop's or a group buy's link never does.
// (商家 is a front page too, T129)
if ((page !== "home" && page !== "shops") || signedIn() || shutLast("tuan") === false) open();
else void atTheDoor("tuan", frontOf(page)).then(gone => gone || open());

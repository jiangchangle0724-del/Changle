// Merchant startup. Only the merchant shell loads this entry. Pages and routes:
//   /tuan/my                     商家后台 (T81), 今天: what to do now, and how it's going (signed in)
//   /tuan/my/orders              订单: every group buy's orders on one list, each with what it needs next
//   /tuan/my/goods               商品: what the shop sells, and starting to sell more
//   /tuan/my/shop                店铺: its face, its buyers, its business
//   /tuan/my/owner               站长: the site's owner alone
//   /tuan/my/t/<group buy>       a group buy's orders and sheets, for its merchant
//   /tuan/my/t/<group buy>/edit  changing it
//   /tuan/my/new/<shop>          starting one in a shop (…?from=<group buy> starts from that one)
//   /tuan/my/s/<shop>            what a shop says about itself
//   /tuan/my/s/<shop>/customers  顾客名单: its customers, to find, sort, call, and send some a coupon
//   /tuan/my/s/<shop>/report     销售报表: what came in a day, a week or a month at a time, and what sold
//   /tuan/my/s/<shop>/pay        收款对账: the bank's notices pasted, matched to its orders, marked paid together
//   /tuan/my/s/<shop>/bookings   预约和开台: a day's bookings and every table, for the desk
//   /tuan/my/s/<shop>/booking    在线预约: what can be booked there, when, and by which rules
//   /tuan/my/s/<shop>/customs    定制: what it's been asked to make, and /customs/<code>, one of them
//   /tuan/my/s/<shop>/custom     定制的设置: what it makes to order, and what it asks about it
//   /tuan/my/s/<shop>/words      中英对照: what the shop wrote and how it reads in the other language
//   /tuan/my/s/<shop>/top        推上热门: its goods at the top of home (热门 15), for some days, and what came of it
//   /tuan/my/apply               asking to open a shop, a step at a time
import { render, type VNode } from "preact";
import { useLayoutEffect, useState } from "preact/hooks";
import { BASE } from "../base";
import { OFFER_RE } from "../engine/ids";
import { merchantRoute, type MerchantRoute } from "../engine/routes";
import { address, inMy, navigate, partsOf } from "./nav";
import { merchantDrawable, warmMerchant } from "./nav-my";
import { getDesk, getMy, getMyOffer, getMyDoc, prepareMerchant, restoreSession, session, shopShown } from "./api";
import { getBoard } from "./api-book";
import { clearPacking, forget } from "./kept";
import { ownWords, t, type Key } from "./i18n";
import "./saying";
import { TopBar, useLang } from "./ui/common";
import { startApp } from "./ui/install";
import { enterLook, lookingAt } from "./look";
import { LookBar } from "./ui/LookBar";
import { Frame, useWide } from "./ui/Frame";

// 示例店的商家后台 (T72): a page asked for with ?look=<shop> looks from here on, before anything asks who's signed in
enterLook();
// (who runs a shop reads what they wrote; a visitor reads an example shop's in their own language, as on its page)
if (!lookingAt()) ownWords();

/** 商家后台's places along the bottom (Desk.tsx). */
const TABS: ReadonlySet<MerchantRoute> = new Set(["home", "list", "goods", "mine", "site"]);
const TITLES: Partial<Record<MerchantRoute, Key>> = { home: "wbToday", list: "wbOrders", goods: "wbGoods", mine: "wbShop", site: "wbSite" };

async function openPage(route: MerchantRoute | null, id: string, query: URLSearchParams, last = "") {
  switch (route) {
    case "home": {
      const { Today } = await import("./ui/Today");
      return <Today />;
    }
    case "list": {
      const { MyOrders } = await import("./ui/MyOrders");
      return <MyOrders />;
    }
    case "goods": {
      const { MyGoods } = await import("./ui/MyGoods");
      return <MyGoods />;
    }
    case "mine": {
      const { MyShopTab } = await import("./ui/MyShopTab");
      return <MyShopTab />;
    }
    case "site": {
      const { SiteTab } = await import("./ui/SiteTab");
      return <SiteTab />;
    }
    case "apply": {
      const { ApplyPage } = await import("./ui/Apply");
      return <ApplyPage />;
    }
    case "growth": {
      const { Growth } = await import("./ui/Growth");
      return <Growth />;
    }
    case "weekly": {
      const { Weekly } = await import("./ui/Weekly");
      return <Weekly />;
    }
    case "orders": {
      const { MyOfferView } = await import("./ui/MyOffer");
      // MyOffer now owns this listener for the rest of this document.
      removeEventListener("storage", packingChanged);
      return <MyOfferView offerId={id} />;
    }
    case "edit":
    case "create": {
      const { Editor } = await import("./ui/Editor");
      const from = query.get("from") ?? "";
      return route === "edit" ? <Editor slug={null} from={null} offerId={id} />
        : <Editor slug={id} from={OFFER_RE.test(from) ? from : null} offerId={null} />;
    }
    case "shop": {
      const { ShopEdit } = await import("./ui/ShopEdit");
      return <ShopEdit slug={id} />;
    }
    case "customers": {
      const { Customers } = await import("./ui/Customers");
      return <Customers slug={id} />;
    }
    case "report": {
      const { Report } = await import("./ui/Report");
      return <Report slug={id} />;
    }
    case "payments": {
      const { Payments } = await import("./ui/Payments");
      return <Payments slug={id} />;
    }
    case "bookings": {
      const { Board } = await import("./ui/Board");
      return <Board slug={id} query={query} />;
    }
    case "booking": {
      const { BookSetup } = await import("./ui/BookSetup");
      return <BookSetup slug={id} />;
    }
    case "screen": {
      const { Screen } = await import("./ui/Screen");
      return <Screen slug={id} query={query} />;
    }
    case "codes": {
      const { TableSetup } = await import("./ui/TableSetup");
      return <TableSetup slug={id} />;
    }
    case "customs": {
      const { Customs } = await import("./ui/CustomDesk");
      return <Customs slug={id} />;
    }
    case "custom": {
      const { CustomOne } = await import("./ui/CustomDesk");
      return <CustomOne key={last} slug={id} code={last} query={query} />;
    }
    case "makes": {
      const { CustomSetup } = await import("./ui/CustomSetup");
      return <CustomSetup slug={id} />;
    }
    case "words": {
      const { Words } = await import("./ui/Words");
      return <Words slug={id} />;
    }
    case "top": {
      const { MyTop } = await import("./ui/MyTop");
      return <MyTop slug={id} />;
    }
    default: {
      const { NotFound } = await import("./ui/NotFound");
      return <NotFound />;
    }
  }
}

// A previous version, or a storage quota failure, can leave answers without an index.
// prepareMerchant invalidates indexed answers on a different sign-in.
async function signIn() {
  await restoreSession();
  const token = session();
  await prepareMerchant();
  try {
    const keys = new Set<string>(JSON.parse(sessionStorage.getItem("tuan.kept-keys") ?? "[]"));
    for (const key of Object.keys(sessionStorage)) {
      if (key.startsWith("tuan.kept.") && !keys.has(key.slice("tuan.kept.".length))) sessionStorage.removeItem(key);
    }
  } catch { /* session storage may be disabled */ }
  return token;
}

// Start the current route’s read while its code loads. The API shares pending
// requests with useMerchant, and only keeps an answer for the same sign-in.
const ready = signIn().then(token => {
  if (token && token === session()) {
    const parts = partsOf(location.pathname);
    const route = merchantRoute(parts);
    // MyOffer consumes a one-shot query before a sheet pushes its own history
    // entry. An already-filled order list would open the sheet on the query URL.
    const query = new URLSearchParams(location.search);
    const tab = route !== null && TABS.has(route);
    if (route === "orders" && ["new", "pick", "issue"].some(key => query.has(key))) {
      forget(`/my/offers/${parts[2]}`);
      return token;
    }
    const read = route === "orders" ? getMyOffer(parts[2])
      : route === "edit" ? getMyDoc(parts[2])
      : route === "bookings" ? (query.has("see") ? null : getBoard(parts[2], query.get("day") ?? ""))
      : route === "list" ? getMy().then(home => { const shop = shopShown(home.shops, query.get("shop") ?? ""); return shop && getDesk(shop.slug); })
      : tab || route === "create" || route === "weekly" ? getMy() : null;
    void read?.catch(() => {}); // the mounted page owns the error and retry
  }
  return token;
});
const dictionary = import("./i18n-my");
// Start resolving the first route before mounting the shell. Later navigations
// use the same imports, with the browser reusing modules it already loaded.
const initial = partsOf(location.pathname);
let firstPage: Promise<VNode> | undefined = openPage(merchantRoute(initial), initial[2], new URLSearchParams(location.search), initial[4]);

function MyPage({ path }: { path: string }) {
  useLang();
  const url = new URL(path, location.origin);
  const parts = partsOf(url.pathname);
  const route = merchantRoute(parts);
  const [translated, setTranslated] = useState(false);
  const [page, setPage] = useState<VNode | null>(null);
  const [failed, setFailed] = useState(false);
  useLayoutEffect(() => {
    let gone = false;
    void dictionary.then(() => { if (!gone) setTranslated(true); }, () => {});
    const view = firstPage ?? openPage(route, parts[2], url.searchParams, parts[4]);
    firstPage = undefined;
    void Promise.all([ready, view, dictionary]).then(([token, view]) => {
      if (gone) return;
      if (token !== session()) return location.reload();
      setPage(view);
      if (token && route !== null && TABS.has(route)) fetchPlaces();
    }, () => { if (!gone) setFailed(true); });
    return () => { gone = true; };
  }, []);
  if (failed) return <div class="page"><TopBar /><div class="empty">
    <p>{t("netDown")}</p>
    <button type="button" class="btn btn-quiet" onClick={() => location.reload()}>{t("retry")}</button>
  </div></div>;

  if (!translated) return <div class="page" data-waiting><p class="loading">{t("loading")}</p></div>;
  const items = route === "edit" || route === "create";
  const tab = route !== null && TABS.has(route);
  const title = items ? (route === "edit" ? "editChange" : "editNew") : route && TITLES[route];
  const label = items ? t("loadingItems") : tab || route === "orders" ? t("loadingOrders") : t("loading");
  if (!page) return <div class={tab ? "page page-grouped page-desk" : "page"} data-waiting>
    <TopBar />
    {title && <section class={tab ? "wb-title" : "hero"}><h1>{t(title)}</h1></section>}
    <p class="loading" role="status">{label}</p>
  </div>;
  return items || route === "orders" || tab
    ? <div data-read="">{page}<p class="loading" role="status">{label}</p></div>
    : page;
}

/** The other places along the bottom, fetched once one of them is drawn: a tap on the bar then waits for no script. */
let near = false;
function fetchPlaces() {
  if (near) return;
  near = true;
  setTimeout(() => void Promise.all([import("./ui/Today"), import("./ui/MyOrders"), import("./ui/MyGoods"), import("./ui/MyShopTab"), import("./ui/MyOffer")]).catch(() => { near = false; }), 2500);
}

function MyApp() {
  const [path, show] = useState(address);
  useLayoutEffect(() => navigate(show, inMy, warmMerchant, merchantDrawable), []);
  // (示例店的商家后台: said above every page, once the merchant's words have come)
  const looking = lookingAt();
  const [words, setWords] = useState(false);
  useLayoutEffect(() => { if (looking) void dictionary.then(() => setWords(true), () => {}); }, []);
  const parts = partsOf(path.split("?")[0]);
  const route = merchantRoute(parts);
  // on a computer the places stay at the side of every page (ui/Rail.tsx, T96); on a phone it's never fetched
  const wide = useWide();
  const [rail, setRail] = useState<typeof import("./ui/Rail") | null>(null);
  useLayoutEffect(() => { if (wide && !rail && session()) void Promise.all([import("./ui/Rail"), dictionary]).then(([came]) => setRail(came), () => {}); }, [wide]);
  const at = (wide && route && rail?.PART_OF[route]) || null;
  // (店里的大屏 is for the wall: nothing of the back office is over it)
  return <>
    {looking && words && route !== "screen" && <LookBar slug={looking} play={["bookings", "list", "customs", "custom"].includes(route ?? "")} />}
    <Frame rail={at && rail && <rail.Rail key="rail" at={at} id={parts[2]} />}>
      <MyPage key={path} path={path} />
    </Frame>
  </>;
}

// Until the orders module loads, another tab's choice of shop still discards
// the last one's packing ticks (this tab's own choice does it itself: Desk.tsx).
function packingChanged(event: StorageEvent) {
  if (event.key === "changle.session" || event.key === null) clearPacking();
  if (event.key === "tuan.myshop" && event.newValue) clearPacking(event.newValue);
}
addEventListener("storage", packingChanged);

// A restored history entry can have missed the storage event while frozen.
const root = document.getElementById("app")!;
addEventListener("pagehide", event => { if (event.persisted) root.hidden = true; });
addEventListener("pageshow", event => {
  if (event.persisted) void ready.then(token => {
    if (token !== session()) location.reload();
    else root.hidden = false;
  });
});
addEventListener("storage", event => {
  if (event.key === "changle.session" || event.key === null) root.hidden = true;
});

startApp();
if (matchMedia("(hover: hover) and (pointer: fine)").matches) void import("./ui/arrows").then(({ rowArrows }) => rowArrows(), () => {});
document.documentElement.addEventListener("click", () => {});
document.addEventListener("click", event => {
  const summary = event.target instanceof Element ? event.target.closest("summary") : null;
  const fold = summary?.parentElement;
  if (fold instanceof HTMLDetailsElement && fold.firstElementChild === summary) fold.dataset.opened = "";
}, true);
document.addEventListener("load", event => {
  if (event.target instanceof HTMLImageElement) event.target.dataset.in = "";
}, true);
if (history.state?.sheet || history.state?.checkout) history.replaceState(null, "");
render(<MyApp />, root);
document.getElementById("tuan-boot")?.remove();

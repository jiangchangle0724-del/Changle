// Merchant startup. Only the merchant shell loads this entry. Pages and routes:
//   /tuan/my                     a merchant's home: their shops and group buys (signed in)
//   /tuan/my/t/<group buy>       a group buy's orders and sheets, for its merchant
//   /tuan/my/t/<group buy>/edit  changing it
//   /tuan/my/new/<shop>          starting one in a shop (…?from=<group buy> starts from that one)
//   /tuan/my/s/<shop>            what a shop says about itself
//   /tuan/my/s/<shop>/customers  顾客名单: its customers, to find, sort, call, and send some a coupon
//   /tuan/my/s/<shop>/report     销售报表: what came in a day, a week or a month at a time, and what sold
//   /tuan/my/s/<shop>/pay        收款对账: the bank's notices pasted, matched to its orders, marked paid together
//   /tuan/my/s/<shop>/bookings   预约和开台: a day's bookings and every table, for the desk
//   /tuan/my/s/<shop>/booking    在线预约: what can be booked there, when, and by which rules
//   /tuan/my/s/<shop>/words      中英对照: what the shop wrote and how it reads in the other language
//   /tuan/my/apply               asking to open a shop, a step at a time
import { render, type VNode } from "preact";
import { useLayoutEffect, useState } from "preact/hooks";
import { BASE } from "../base";
import { OFFER_RE } from "../engine/ids";
import { merchantRoute, type MerchantRoute } from "../engine/routes";
import { address, navigate, partsOf } from "./nav";
import { getBoard, getMy, getMyOffer, getMyDoc, myShopHere, prepareMerchant, restoreSession, session } from "./api";
import { clearPacking, forget } from "./kept";
import { t } from "./i18n";
import { TopBar, useLang } from "./ui/common";
import { startApp } from "./ui/install";
import { enterLook, lookingAt } from "./look";
import { LookBar } from "./ui/LookBar";

// 示例店的商家后台 (T72): a page asked for with ?look=<shop> looks from here on, before anything asks who's signed in
enterLook();

async function openPage(route: MerchantRoute | null, id: string, query: URLSearchParams) {
  switch (route) {
    case "home": {
      const { My } = await import("./ui/My");
      return <My />;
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
      // MyOffer now owns these listeners for the rest of this document.
      removeEventListener("click", shopChanged);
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
    case "words": {
      const { Words } = await import("./ui/Words");
      return <Words slug={id} />;
    }
    default: {
      const { NotFound } = await import("./ui/Home");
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
    if (route === "orders" && ["new", "pick", "issue"].some(key => query.has(key))) {
      forget(`/my/offers/${parts[2]}`);
      return token;
    }
    const read = route === "orders" ? getMyOffer(parts[2])
      : route === "edit" ? getMyDoc(parts[2])
      : route === "bookings" ? (query.has("see") ? null : getBoard(parts[2], query.get("day") ?? ""))
      : route === "home" || route === "create" || route === "weekly" ? getMy() : null;
    void read?.catch(() => {}); // the mounted page owns the error and retry
  }
  return token;
});
const dictionary = import("./i18n-my");
// Start resolving the first route before mounting the shell. Later navigations
// use the same imports, with the browser reusing modules it already loaded.
const initial = partsOf(location.pathname);
let firstPage: Promise<VNode> | undefined = openPage(merchantRoute(initial), initial[2], new URLSearchParams(location.search));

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
    const view = firstPage ?? openPage(route, parts[2], url.searchParams);
    firstPage = undefined;
    void Promise.all([ready, view, dictionary]).then(([token, view]) => {
      if (gone) return;
      if (token !== session()) return location.reload();
      setPage(view);
    }, () => { if (!gone) setFailed(true); });
    return () => { gone = true; };
  }, []);
  if (failed) return <div class="page"><TopBar /><div class="empty">
    <p>{t("netDown")}</p>
    <button type="button" class="btn btn-quiet" onClick={() => location.reload()}>{t("retry")}</button>
  </div></div>;

  if (!translated) return <div class="page" data-waiting><p class="loading">{t("loading")}</p></div>;
  const items = route === "edit" || route === "create";
  const label = items ? t("loadingItems") : route === "home" || route === "orders" ? t("loadingOrders") : t("loading");
  if (!page) return <div class="page" data-waiting>
    <TopBar />
    {(items || route === "home") && <section class="hero"><h1>{t(items ? route === "edit" ? "editChange" : "editNew" : "myTitle")}</h1></section>}
    <p class="loading" role="status">{label}</p>
  </div>;
  return items || route === "orders" || route === "home"
    ? <div data-read="">{page}<p class="loading" role="status">{label}</p></div>
    : page;
}

function MyApp() {
  const [path, show] = useState(address);
  useLayoutEffect(() => navigate(show), []);
  // (示例店的商家后台: said above every page, once the merchant's words have come)
  const looking = lookingAt();
  const [words, setWords] = useState(false);
  useLayoutEffect(() => { if (looking) void dictionary.then(() => setWords(true), () => {}); }, []);
  return <>
    {looking && words && <LookBar slug={looking} play={merchantRoute(partsOf(path.split("?")[0])) === "bookings"} />}
    <MyPage key={path} path={path} />
  </>;
}

// Until the orders module loads, a direct visit to the home still needs to
// discard another shop's packing ticks. Same-tab writes don't fire storage.
function shopChanged(event: MouseEvent) {
  if (location.pathname !== BASE + "/my" || !(event.target instanceof Element)) return;
  if (!event.target.closest(".shop-tabs button, .toast button")) return;
  const shop = myShopHere();
  if (shop) clearPacking(shop);
}
function packingChanged(event: StorageEvent) {
  if (event.key === "changle.session" || event.key === null) clearPacking();
  if (event.key === "tuan.myshop" && event.newValue) clearPacking(event.newValue);
}
addEventListener("click", shopChanged);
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

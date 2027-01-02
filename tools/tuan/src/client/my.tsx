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
//   /tuan/my/s/<shop>/run        送货路线: a round of deliveries, planned and then driven, a door at a time
//   /tuan/my/apply               asking to open a shop, a step at a time
//   /tuan/my/take/<key>          帮人开店 (T122): taking a shop somebody got ready, by its link
import "./since";
import { render, type VNode } from "preact";
import { useLayoutEffect, useState } from "preact/hooks";
import { BASE } from "../base";
import { OFFER_RE } from "../engine/ids";
import { merchantRoute, type MerchantRoute } from "../engine/routes";
import { fetched, reopened } from "./again";
import { address, inMy, navigate, partsOf } from "./nav";
import { listAsKept, merchantDrawable, warmMerchant } from "./nav-my";
import { picturesCome } from "./pictures";
import { getDesk, getMy, getMyOffer, getMyDoc, myShopHere, prepareMerchant, restoreSession, session, shopShown, signedAsBefore } from "./api";
import { getBoard } from "./api-book";
import { scriptMy } from "./came-my";
import { whenKept } from "./back";
import { hasPages } from "./has";
import { clearPacking, forget } from "./kept";
import { knows, ownWords, t, type Key } from "./i18n";
import "./oops";
import "./saying";
import { Nothing, TopBar, useLang } from "./ui/common";
import { holdStill, startApp } from "./ui/install";
import { enterLook, lookAgainAt, lookingAt, stopLooking } from "./look";
import { LookBar } from "./ui/LookBar";
import { Frame, useWide } from "./ui/Frame";
import { Guard } from "./ui/Guard";

// 示例店的商家后台 (T72): a page asked for with ?look=<shop> looks from here on, before anything asks who's signed in
enterLook();
// (who runs a shop reads what they wrote; a visitor reads an example shop's in their own language, as on its page)
if (!lookingAt()) ownWords();

/** 商家后台's places along the bottom (Desk.tsx). */
const TABS: ReadonlySet<MerchantRoute> = new Set(["home", "list", "goods", "mine", "site"]);
/** The pages on white; the rest are on grey, and so is what stands there till they come. */
const WHITE: ReadonlySet<MerchantRoute | null> = new Set<MerchantRoute | null>(["apply", "take", "screen", null]);
const TITLES: Partial<Record<MerchantRoute, Key>> = { home: "wbToday", list: "wbOrders", goods: "wbGoods", mine: "wbShop", site: "wbSite" };
const PLACE = { home: "today", list: "orders", goods: "goods", mine: "shop", site: "site" } as const;

interface At {
  id: string;
  query: URLSearchParams;
  /** a request's code (定制) */
  last: string;
}
/** A page of the merchant's: drawn at once where its script is here (it comes with the page that's opened, scripts/build.mjs), asked for where it isn't. `file`: ui/<file>.tsx. */
function view<M>(file: string, load: () => Promise<M>, draw: (page: M, at: At) => VNode) {
  const bring = async (): Promise<M> => scriptMy<M>(file) ?? (await fetched(load, true));
  return {
    here: (): boolean => scriptMy(file) !== undefined,
    now: (at: At): VNode | null => {
      const page = scriptMy<M>(file);
      return page ? draw(page, at) : null;
    },
    bring,
    open: async (at: At): Promise<VNode> => draw(await bring(), at),
  };
}
const editor = () => import("./ui/Editor");
const from = (query: URLSearchParams): string | null => {
  const id = query.get("from") ?? "";
  return OFFER_RE.test(id) ? id : null;
};
const VIEWS: Record<MerchantRoute, ReturnType<typeof view>> = {
  home: view("Today", () => import("./ui/Today"), ({ Today }) => <Today />),
  list: view("MyOrders", () => import("./ui/MyOrders"), ({ MyOrders }) => <MyOrders />),
  goods: view("MyGoods", () => import("./ui/MyGoods"), ({ MyGoods }) => <MyGoods />),
  mine: view("MyShopTab", () => import("./ui/MyShopTab"), ({ MyShopTab }) => <MyShopTab />),
  site: view("SiteTab", () => import("./ui/SiteTab"), ({ SiteTab }) => <SiteTab />),
  apply: view("Apply", () => import("./ui/Apply"), ({ ApplyPage }) => <ApplyPage />),
  take: view("TakeShop", () => import("./ui/TakeShop"), ({ TakeShop }, { id }) => <TakeShop code={id} />),
  growth: view("Growth", () => import("./ui/Growth"), ({ Growth }) => <Growth />),
  weekly: view("Weekly", () => import("./ui/Weekly"), ({ Weekly }) => <Weekly />),
  orders: view("MyOffer", () => import("./ui/MyOffer"), ({ MyOfferView }, { id }) => {
    // MyOffer now owns this listener for the rest of this document.
    removeEventListener("storage", packingChanged);
    return <MyOfferView offerId={id} />;
  }),
  edit: view("Editor", editor, ({ Editor }, { id }) => <Editor slug={null} from={null} offerId={id} />),
  create: view("Editor", editor, ({ Editor }, { id, query }) => <Editor slug={id} from={from(query)} offerId={null} />),
  shop: view("ShopEdit", () => import("./ui/ShopEdit"), ({ ShopEdit }, { id }) => <ShopEdit slug={id} />),
  customers: view("Customers", () => import("./ui/Customers"), ({ Customers }, { id }) => <Customers slug={id} />),
  report: view("Report", () => import("./ui/Report"), ({ Report }, { id }) => <Report slug={id} />),
  payments: view("Payments", () => import("./ui/Payments"), ({ Payments }, { id }) => <Payments slug={id} />),
  bookings: view("Board", () => import("./ui/Board"), ({ Board }, { id, query }) => <Board slug={id} query={query} />),
  booking: view("BookSetup", () => import("./ui/BookSetup"), ({ BookSetup }, { id }) => <BookSetup slug={id} />),
  screen: view("Screen", () => import("./ui/Screen"), ({ Screen }, { id, query }) => <Screen slug={id} query={query} />),
  codes: view("TableSetup", () => import("./ui/TableSetup"), ({ TableSetup }, { id }) => <TableSetup slug={id} />),
  customs: view("CustomDesk", () => import("./ui/CustomDesk"), ({ Customs }, { id }) => <Customs slug={id} />),
  custom: view("CustomDesk", () => import("./ui/CustomDesk"), ({ CustomOne }, { id, query, last }) => <CustomOne key={last} slug={id} code={last} query={query} />),
  makes: view("CustomSetup", () => import("./ui/CustomSetup"), ({ CustomSetup }, { id }) => <CustomSetup slug={id} />),
  words: view("Words", () => import("./ui/Words"), ({ Words }, { id }) => <Words slug={id} />),
  run: view("Run", () => import("./ui/Run"), ({ Run }, { id }) => <Run slug={id} />),
  top: view("MyTop", () => import("./ui/MyTop"), ({ MyTop }, { id }) => <MyTop slug={id} />),
};
/** (two pages in one script are both here once one is) */
const TWINS: Partial<Record<MerchantRoute, MerchantRoute[]>> = { edit: ["edit", "create"], create: ["edit", "create"], customs: ["customs", "custom"], custom: ["customs", "custom"] };
const atOf = (path: string): { route: MerchantRoute | null; at: At } => {
  const url = new URL(path, location.origin);
  const parts = partsOf(url.pathname);
  return { route: merchantRoute(parts), at: { id: parts[2], query: url.searchParams, last: parts[4] ?? "" } };
};

/** A page's script is here from now on, and the words with it: the server hears so (src/client/has.ts). */
const isHere = (route: MerchantRoute): void => void dictionary.then(() => hasPages(TWINS[route] ?? [route]), () => {});
/** The page at an address, once its script is here. */
async function openPage(path: string): Promise<VNode> {
  const { route, at } = atOf(path);
  if (!route) return import("./ui/NotFound").then(({ NotFound }) => <NotFound />);
  const page = await VIEWS[route].open(at);
  isHere(route);
  return page;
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

const opened = atOf(address());
/** MyOffer consumes a one-shot query before a sheet pushes its own history entry: an already-filled order list would open the sheet on the query URL. */
const oneShot = opened.route === "orders" && ["new", "pick", "issue"].some(key => opened.at.query.has(key));
/** Signed in as this tab was (or it kept nothing yet): a page may be drawn before that's settled. (The orders' packing ticks are found by the sign-in: a new tab's wait for it.) */
const before = signedAsBefore();
const atOnce = before !== null && (before === "same" || opened.route !== "orders");
let signed = atOnce;
if (atOnce && oneShot) forget(`/my/offers/${opened.at.id}`);

// Start the current route’s read while its code loads. The API shares pending
// requests with useMerchant, and only keeps an answer for the same sign-in.
const ready = signIn().then(token => {
  signed = true;
  if (token && token === session()) {
    const { route, at: { id, query } } = opened;
    const tab = route !== null && TABS.has(route);
    const lastShop = query.get("shop") || query.get("look") || myShopHere();
    if (oneShot) {
      if (!atOnce) forget(`/my/offers/${id}`);
      return token;
    }
    const read = route === "orders" ? getMyOffer(id)
      : route === "edit" ? getMyDoc(id)
      : route === "bookings" ? (query.has("see") ? null : getBoard(id, query.get("day") ?? ""))
      // (the shop's orders with its home, not after it: whose they are is on this phone, or in the address)
      : route === "list" ? Promise.all([getMy(), lastShop ? getDesk(lastShop).catch(() => null) : null]).then(([home]) => { const shop = shopShown(home.shops, lastShop); return shop && shop.slug !== lastShop ? getDesk(shop.slug) : null; })
      : tab || route === "create" || route === "weekly" ? getMy() : null;
    void read?.catch(() => {}); // the mounted page owns the error and retry
  }
  return token;
});
const dictionary = import("./i18n-my");
const worded = () => knows("wbToday");
/** The page at an address where nothing has to be waited for: its script and the words are here (they came with the page, scripts/build.mjs), and so is who's signed in. It's drawn with the first frame then (T107). */
function pageNow(path: string): VNode | null {
  if (!signed || !session() || !worded()) return null;
  const { route, at } = atOf(path);
  return route && VIEWS[route].now(at);
}
// Start resolving the first route before mounting the shell. Later navigations
// use the same imports, with the browser reusing modules it already loaded.
let firstPage: Promise<VNode> | undefined = opened.route && VIEWS[opened.route].here() && worded() ? undefined : openPage(address());

/** As a finger comes down on a link: what its page reads, and its script with it (T220: the script was asked for only once the page was gone to, one wait after the other). */
const warm = (url: URL) => {
  const { route } = atOf(url.pathname);
  return Promise.all([route && VIEWS[route].bring(), dictionary, warmMerchant(url)]);
};
/** Drawn at once: what it reads is kept here, and its script has come (one of the places along the bottom: the frame they share has, and it stands meanwhile). */
const drawable = (url: URL) => {
  const { route } = atOf(url.pathname);
  return (!route || VIEWS[route].here() || (TABS.has(route) && scriptMy("Desk") !== undefined)) && merchantDrawable(url);
};

function MyPage({ path }: { path: string }) {
  useLang();
  const { route } = atOf(path);
  const [now] = useState(() => pageNow(path));
  const [translated, setTranslated] = useState(worded);
  const [page, setPage] = useState<VNode | null>(now);
  const [failed, setFailed] = useState(false);
  useLayoutEffect(() => {
    let gone = false;
    if (!translated) void dictionary.then(() => { if (!gone) setTranslated(true); }, () => {});
    if (now && route) isHere(route);
    const view = now ?? firstPage ?? openPage(path);
    firstPage = undefined;
    void Promise.all([ready, view, dictionary]).then(([token, view]) => {
      if (gone) return;
      if (token !== session()) return location.reload();
      if (!now) setPage(view);
      if (token && route !== null && TABS.has(route)) fetchPlaces();
    }, async () => { if (!gone && !(await reopened()) && !gone) setFailed(true); });
    return () => { gone = true; };
  }, []);
  if (failed) return <div class="page"><TopBar /><Nothing say={t("netDown")} onAgain={() => location.reload()} /></div>;

  const ground = WHITE.has(route) ? "page" : "page page-grouped";
  if (!translated) return <div class={ground} data-waiting><p class="loading">{t("loading")}</p></div>;
  const items = route === "edit" || route === "create";
  const tab = route !== null && TABS.has(route);
  // (a shop's own list isn't a group buy: what's kept says which, and whose, once it's known who's signed in)
  const known = route === "edit" && signed && session() ? listAsKept(atOf(path).at.id) : null;
  const title = items ? (route === "create" ? "editNew" : known?.store ? "shopGoods" : "editChange") : route && TITLES[route];
  const label = t(items || route === "goods" ? "loadingItems" : route === "home" || route === "list" || route === "orders" ? "loadingOrders" : "loading");
  // (going from one page to another: the frame they share came with the one before. Only once it's known whose what's kept is)
  const desk = tab && signed && session() ? scriptMy<typeof import("./ui/Desk")>("Desk") : undefined;
  const my = history.state?.previous ? scriptMy<typeof import("./ui/My")>("My") : undefined;
  if (!page && desk) return <div data-read=""><desk.Coming at={PLACE[route as keyof typeof PLACE]} title={title!} /><p key="said" class="loading" role="status">{label}</p></div>;
  if (!page) return <div class={tab ? "page page-grouped page-desk" : ground} data-waiting>
    {/* (signed in, and opened by its address: its bar is its shop's, or a way back, so the site's own isn't put there first, T220) */}
    {my && !tab ? <header class="bar"><my.BackLink or={`${BASE}/my`} /></header> : session() ? <header class="bar" /> : <TopBar />}
    {/* (编辑 says whose it is over its title: that line is there from the start, ShopName in My.tsx) */}
    {title && <section class={tab ? "wb-title" : "hero"}>{items && <p class="shop-name" data-coming={known ? undefined : ""}>{known?.shop ?? "\u00a0"}</p>}<h1>{t(title)}</h1></section>}
    <p key="said" class="loading" role="status">{label}</p>
  </div>;
  return items || route === "orders" || tab
    ? <div data-read="">{page}<p key="said" class="loading" role="status">{label}</p></div>
    : page;
}

/** The other places along the bottom, fetched once one of them is drawn: a tap on the bar then waits for no script. */
let near = false;
function fetchPlaces() {
  if (near) return;
  near = true;
  setTimeout(() => void Promise.all([import("./ui/Today"), import("./ui/MyOrders"), import("./ui/MyGoods"), import("./ui/MyShopTab"), import("./ui/MyOffer")]).then(() => {
    hasPages(["home", "list", "goods", "mine", "orders"]);
    // (their shop as its buyers see it is a tap away: that side's pages too, src/client/ahead.ts)
    setTimeout(() => void import("./ahead").then(({ bringOther }) => bringOther(), () => {}), 1500);
  }, () => { near = false; }), 2500);
}

function MyApp() {
  const [path, show] = useState(address);
  useLayoutEffect(() => navigate(show, inMy, warm, drawable), []);
  // (示例店的商家后台: said above every page, once the merchant's words have come)
  const looking = lookingAt();
  const [words, setWords] = useState(worded);
  useLayoutEffect(() => { if (looking && !words) void dictionary.then(() => setWords(true), () => {}); }, []);
  const parts = partsOf(path.split("?")[0]);
  const route = merchantRoute(parts);
  // on a computer the places stay at the side of every page (ui/Rail.tsx, T96); on a phone it's never fetched
  const wide = useWide();
  const [rail, setRail] = useState<typeof import("./ui/Rail") | null>(null);
  useLayoutEffect(() => { if (wide && !rail && session()) void Promise.all([import("./ui/Rail"), dictionary]).then(([came]) => setRail(came), () => {}); }, [wide]);
  const at = (wide && route && rail?.PART_OF[route]) || null;
  // (店里的大屏 is for the wall: nothing of the back office is over it)
  return <>
    {looking && words && route !== "screen" && <LookBar slug={looking} play={["bookings", "list", "customs", "custom", "run"].includes(route ?? "")} />}
    <Frame rail={at && rail && <rail.Rail key="rail" at={at} id={parts[2]} />}>
      <Guard key={path} front={`${BASE}/my`}>
        <MyPage path={path} />
      </Guard>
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

// Put away whole and come back to (back.ts): nothing of it is seen before it's known to be the same person's still
// (its room is kept, so the page is where it was). An example shop's back office is looked at again; their own, not.
const root = document.getElementById("app")!;
const looked = lookingAt();
whenKept({
  last: () => { root.style.visibility = "hidden"; },
  first: () => (looked ? lookAgainAt(looked) : stopLooking()),
  again: () => { root.style.visibility = ""; },
});
addEventListener("storage", event => {
  if (event.key === "changle.session" || event.key === null) root.hidden = true;
});

startApp(true);
if (matchMedia("(hover: hover) and (pointer: fine)").matches) void import("./ui/arrows").then(({ rowArrows }) => rowArrows(), () => {});
// (read through a browser's translator, the page still changes as it's used: T238)
addEventListener("load", () => void import("./translated").catch(() => {}));
document.documentElement.addEventListener("click", () => {});
holdStill();
document.addEventListener("click", event => {
  const summary = event.target instanceof Element ? event.target.closest("summary") : null;
  const fold = summary?.parentElement;
  if (fold instanceof HTMLDetailsElement && fold.firstElementChild === summary) fold.dataset.opened = "";
}, true);
picturesCome(true, false);
if (history.state?.sheet || history.state?.checkout) history.replaceState(null, "");
render(<MyApp />, root);
document.getElementById("tuan-boot")?.remove();

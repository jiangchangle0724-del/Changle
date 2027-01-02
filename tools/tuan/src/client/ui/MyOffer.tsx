// One group buy as its merchant sees it: every order (who, how to reach them, what, where it
// goes, what it comes to), with the merchant's marks (confirmed, paid, handed over, cancelled,
// what the scale said), and the two sheets: what to get ready, and what goes where. Opening it
// counts as having been told of its new orders (the server stops the mail for them).
import { IconPresent } from "./Stamps";
import { bagsOf } from "../../engine/party";
import { mealText } from "../../engine/meal";
import { comesFor, type PresentTo } from "../../engine/present";
import type { JSX } from "preact";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "preact/hooks";
import type { AmountChange, BulkMove, BulkMoved, CheckedPayment, OfferMove, OrderMove } from "../../api";
import { plainOf, useAlike } from "../alike";
import { cents, centsText } from "../cents";
import { clearPacking, packingFor } from "../kept";
import { lookingAt } from "../look";
import { replaceAddress } from "../nav";
import { BASE } from "../../base";
import { chainText, type ChainWords } from "../../engine/chain";
import type { CustomerNote } from "../../engine/customers";
import { ordersCsv, type CsvWords } from "../../engine/csv";
import { ORDER_RE, tidyOrderCode } from "../../engine/ids";
import { ISSUE_REPLY_MAX, type Issue, type IssueAnswer } from "../../engine/issue";
import { groupEarned } from "../../engine/cost";
import type { Weekly } from "../../engine/rolls";
import { type TalkState, readThrough } from "../../engine/talk";
import { can, sheetOrder, type MerchantOrder } from "../../engine/helpers";
import { hereFirst, waitingHere } from "../../engine/here";
import type { Step } from "../../engine/timeline";
import { lineAmount, WEIGHT_MAX } from "../../engine/money";
import { ARRIVED_NOTE_MAX } from "../../engine/offer";
import { bookedPlaces, type BookedOrder, leftOf, orderFound, TRACK_MAX } from "../../engine/order";
import { phoneKey, tailOf } from "../../engine/phone";
import { amountChanged, dueOf, grossOf, owesBack, stillToCome, stopQuantities, summarize, weighPreview, type PlaceTotal } from "../../engine/summary";
import type { IfOut, ShortAsk } from "../../engine/short";
import { nextSlot, slotGroups, slotOf } from "../../engine/slots";
import { vancouverClock, vancouverDay } from "../../engine/time";
import { fullName, quantity, UNITS, weighed, weightOf, type Order, type Unit } from "../../engine/types";
import { answerIssue, ApiFail, copyText, failWord, getMyOffer, getOrderSteps, moveOffer, moveOrder, moveOrders, newKey } from "../api";
import { leave, useHalfway } from "../halfway";
import { amountOf, clockSpan, inWeChat, type Key, saidAt, slotDayWords, slotWords, t, unitName, whenText } from "../i18n";
import { nowish } from "../now";
import { saveCsv } from "../save";
import { DealLines, multiText, spendText } from "./Deals";
import { IssueAnswered, issueKindWord, IssueSaid } from "./Issue";
import { ArrivedNote, Copyable, CopyButton, IconCheck, IconClock, IconCopy, IconPeople, IconPlus, IconSearch, Lines, MealNote, money, Sheet, Skeleton, TaxLines, Toast, TopBar, useLang, useTitle, IconTalk } from "./common";
import { flyerOf, PosterView } from "./PosterView";
import type { FlyerParts } from "./flyer";
import { buyFlyer } from "./flyers";
import { posterGoods, ShopPoster } from "./ShopPoster";
import { buyPost, MomentsButton, shopPost, useMoments } from "./MomentsDoor";
import { XhsButton, XhsSheet } from "./XhsSheet";
import { IconAgain, IconBox, IconChat, IconDots, IconDownload, IconEdit, IconEye, IconLink, IconLock, IconOpen, IconPhone, IconPoster, IconPrint, IconWeekly } from "./icons-my";
import { onBody } from "./onbody";
import { PrintButton } from "./Paper";
import { EarnedCard, useCosts } from "./Earned";
import { useOwed } from "./OwedDoor";
import type { OwedList } from "./OwedSheet";
import { useShopTalk } from "./ShopTalk";
import { notNews } from "./Desk";
import { useWrite } from "./WriteDoor";
import { useSoon } from "./soon";
import { TalkStrip } from "./TalkStrip";
import { WeeklyStrip, weekToast } from "./EveryWeek";
import { listAsKept } from "../nav-my";
import { BackLink, changedBy, goodsSaid, offerState, useMerchant, onReturn, stateLine, stateWord, troubleOf, TroublePanel } from "./My";
import { ding, DingRow } from "./ding";
import { dingOn } from "../api";
import { type MyOfferPage, orderPhone, caseText, dueAll, goodsText, ordersAt, phoneLink, phoneText, placeText, wayOf } from "./sheets";
import { useSoundReady } from "./sound";
import { SearchInput } from "./Search";

type Tab = "orders" | "goods" | "places";
type Filter = "all" | "new" | "unpaid" | "unpicked" | "issue" | "cancelled";

const PAGE_SIZE = 20;
const slotKey = (slot: { at: number; end: number } | null) => slot ? `slot-${slot.at}-${slot.end}` : "none";
type OrderView = { tools: boolean; filter: Filter | null; place: string; slot: string; find: string; byTime: boolean; limit: number };

// nav restores scrollY on back. Restore the same rows before that happens. Search
// text may be a phone number, so only a random marker goes into browser history.
const views = new Map<string, OrderView>();

/** Where an order goes, as "pickup:<point>" or "delivery:<area>": what the place filter chooses by. */
const placeKey = (order: Order): string => `${order.how}:${order.how === "pickup" ? order.pickupId : order.ruleId}`;

const paymentCheck = (order: Order): CheckedPayment => ({ code: order.code, expectedRev: order.rev, expectedDue: dueOf(order) });

/** A row of chips opens with the chosen one in sight: on a narrow phone it can stand past the edge. */
const chosenInSight = (row: HTMLElement | null) => {
  const on = row?.querySelector<HTMLElement>('[aria-pressed="true"]');
  if (row && on && on.offsetLeft + on.offsetWidth > row.clientWidth) row.scrollLeft = on.offsetLeft - (row.clientWidth - on.offsetWidth) / 2;
};

export function MyOfferView({ offerId }: { offerId: string }) {
  useLang();
  const { page: response, setPage, trouble, error, loading, load } = useMerchant(`/my/offers/${offerId}`, () => getMyOffer(offerId));
  const page = useMemo(() => {
    if (!response) return response;
    const kept = bookedPlaces(response, response.orders.map(sheetOrder));
    return { ...response, ...kept, summary: summarize({ ...response, ...kept }, kept.orders) };
  }, [response]);
  const [tab, setTab] = useState<Tab>("orders");
  useEffect(() => {
    if (page) packingFor(page.shop.slug, page.offer, page.now);
    else if (trouble === "stale" || trouble === "signin") clearPacking();
  }, [page, trouble]);
  const [entry] = useState<string>(() => history.state?.orderView ?? newKey());
  const [view, setView] = useState<OrderView>(() => views.get(entry) ?? {
    filter: null, tools: false,
    place: "", slot: "", find: "", byTime: true, limit: PAGE_SIZE,
  });
  const { tools, place, slot, find, byTime, limit } = view;
  useAlike(find);
  // Derive the default from the first answer. A store needn't draw "all" before "unpicked".
  const filter = view.filter ?? (page?.offer.kind === "store" ? "unpicked" : "all");
  const change = (patch: Partial<OrderView>) => setView(was => ({ ...was, limit: PAGE_SIZE, ...patch }));
  useLayoutEffect(() => {
    if (history.state?.orderView !== entry) history.replaceState({ ...history.state, orderView: entry }, "");
  }, [entry]);
  useLayoutEffect(() => {
    views.set(entry, view);
    if (views.size > 20) views.delete(views.keys().next().value!);
  }, [entry, view]);
  const times = useMemo(() => page?.orders.some(o => o.slotAt != null) ? slotGroups(page.orders) : [], [page]);
  useEffect(() => {
    if (!page) return;
    if (place && !page.summary.places.some(one => `${one.how}:${one.id}` === place)) change({ place: "" });
    if (slot && !times.some(group => slotKey(group.slot) === slot)) change({ slot: "" });
  }, [page, place, slot, times]);
  /** the order being changed right now (its code), or "offer" */
  const [busy, setBusy] = useState<string | null>(null);
  const [weighing, setWeighing] = useState<string | null>(null);
  // a delivery's tracking number being written (its order's code)
  const [tracking, setTracking] = useState<string | null>(null);
  const [cancelling, setCancelling] = useState<string | null>(null);
  // 截单 (or a shop's own goods paused) at once, with a few seconds to take it back: no question first
  const [undo, setUndo] = useState<string | null>(null);
  /** 定时开团: asked whether to open it now, without waiting for its time */
  const [opening, setOpening] = useState(false);
  /** in WeChat, which can't save a file: where to export it instead */
  const [elsewhere, setElsewhere] = useState(false);
  const [poster, setPoster] = useState(false);
  const [xhs, setXhs] = useState(false);
  const [arriving, setArriving] = useState(false);
  // at the pickup point: what was typed or scanned (a buyer's pickup code opens this page with ?pick=<code>), or null
  const [picking, setPicking] = useState<string | null>(() => {
    const pick = new URLSearchParams(location.search).get("pick");
    return pick === null ? null : tidyOrderCode(pick);
  });
  // 订单留言 (T144): opened from a notice that its buyer wrote (?order=<code>&talk=1)
  const toTalk = useRef(new URLSearchParams(location.search).get("talk") === "1");
  /** one order alone (?order=<code>): the address keeps it, so the page is the same after a reload */
  const [alone] = useState(() => tidyOrderCode(new URLSearchParams(location.search).get("order") ?? "") || null);
  // 开团三步: just put up (the editor's ?new), it opens on sending it to the group chats
  const [sendOn, setSendOn] = useState(() => new URLSearchParams(location.search).has("new"));
  useEffect(() => {
    // (the address loses it, so a reload doesn't open the sheet again; nor a problem's order, ?issue=, nor ?new)
    const asks = new URLSearchParams(location.search);
    if (asks.has("pick") || asks.has("issue") || asks.has("new")) replaceAddress(location.pathname);
    if (asks.has("talk")) replaceAddress(`${location.pathname}?order=${asks.get("order") ?? ""}`);
  }, []);
  const [toast, setToast] = useState<string | null>(null);
  // 订单动态: the order whose timeline is open
  const [timeline, setTimeline] = useState<string | null>(null);
  // 订单有问题: the order whose problem is being answered; and the one a notification opened the page at (?issue=<code>), until it's been shown
  const [answering, setAnswering] = useState<string | null>(null);
  const asked = useRef<string | null>(tidyOrderCode(new URLSearchParams(location.search).get("issue") ?? "") || null);
  // 订单批量操作: picking orders to move together, and those picked
  const [preview, setPreview] = useState<{ rows: CheckedPayment[]; done: number; review: number; sent: boolean } | null>(null);
  const [choosing, setChoosing] = useState(false);
  const [continued, setContinued] = useState<ReadonlyMap<string, CheckedPayment> | null>(null);
  const [retry, setRetry] = useState<BulkMove | null>(null);
  // Freeze each checked order through background refreshes and retries.
  const [chosen, setChosen] = useState<ReadonlyMap<string, CheckedPayment>>(() => new Map());
  // A change of scope invalidates both the shortcut and individual selections.
  useEffect(() => {
    if (!choosing && !preview) return;
    setPreview(null);
    setRetry(null);
    setContinued(null);
    setChosen(new Map());
    setChoosing(false);
  }, [tab, filter, place, slot, find, response?.rights.includes("handle")]);
  const [conflicts, setConflicts] = useState(new Map<string, string>());
  // new orders, come in while the page was open: theirs are ringed, and the toast that said so takes you to the first
  const [came, setCame] = useState<ReadonlySet<string>>(() => new Set());
  const [see, setSee] = useState<{ code: string; text: string } | null>(null);
  /** the orders there were at the last look (null before the first) */
  const known = useRef<Set<string> | null>(null);
  // 我到了: when each order's buyer last said they were at the pickup point, as last read (a later one rings)
  const hereSeen = useRef<Map<string, number> | null>(null);
  const skew = useRef(0);
  const shown = useRef(false);
  // 订单留言 (T144): read, and written, over the list
  const talk = useShopTalk({
    likely: !!page && Object.values(page.talks ?? {}).some((one) => one.fresh),
    say: (text) => setToast(text),
    onRead: (code, got) => {
      const state = readThrough(got.notes);
      if (state) setPage((was) => was && { ...was, talks: { ...was.talks, [code]: state } });
    },
  });
  // 记一单 (T146): written into this list; what's said of it has a button of its own while it's shown
  const [tell, setTell] = useState<{ text: string; act: { word: string; go: () => void } } | null>(null);
  const sayWith = (text: string | null, act?: { word: string; go: () => void }) => {
    setToast(text);
    setTell(text && act ? { text, act } : null);
  };
  const write = useWrite({
    shop: { slug: page?.shop.slug ?? "", name: page?.shop.name ?? "" },
    offerId: page?.offer.id,
    say: sayWith,
    onWrote: (orders) => {
      // (nobody has just ordered: it doesn't ring)
      for (const order of orders) known.current?.add(order.code);
      notNews(orders);
      void load();
    },
  });
  // 单子图 (T149): an order as a picture, to send to whoever it's for; asked for by its address, right after it was written down
  const [bill, setBill] = useState<{ part: typeof import("./BillSheet"); code: string } | null>(null);
  // 有一样没货了 (T198): the order something ran out of, and the sheet that says what
  const [ranOut, setRanOut] = useState<{ part: typeof import("./ShortSheet"); code: string } | null>(null);
  const { coming: shortComing, get: getShort } = useSoon(() => import("./ShortSheet"), false);
  // 有一样不够 (T200): all the orders there isn't enough of a good for
  const [scarce, setScarce] = useState<{ part: typeof import("./NotEnough"); first?: string } | null>(null);
  const { coming: scarceComing, get: getScarce } = useSoon(() => import("./NotEnough"), false);
  // (opened on the way to telling everybody it's arrived, it goes back there)
  const thenArrive = useRef(false);
  const openScarce = (from: "arrive" | "goods" | "order", first?: string) =>
    getScarce(
      (part) => {
        thenArrive.current = from === "arrive";
        setArriving(false);
        setRanOut(null);
        setScarce({ part, first });
      },
      () => setToast(t("netDown")),
    );
  const { get: getBill } = useSoon(() => import("./BillSheet"), false);
  const openBill = (code: string) => getBill((part) => setBill({ part, code }), () => setToast(t("netDown")));
  const toBill = useRef(new URLSearchParams(location.search).get("bill") === "1");
  useEffect(() => {
    const order = toBill.current ? page?.orders.find((one) => one.code === alone) : undefined;
    if (!order) return;
    toBill.current = false;
    if (order.final !== null) openBill(order.code);
  }, [page !== null]);
  // 催付款 (T148)
  const owed = useOwed({ likely: false, say: (text) => setToast(text) });
  const costs = useCosts({
    likely: tab === "goods" && !!page?.costs,
    say: (text) => setToast(text),
    onSaved: ({ goods }) => setPage((was) => was && { ...was, costs: Object.fromEntries(goods.flatMap((good) => (good.cost === null ? [] : [[good.id, good.cost]]))) }),
  });
  // 发朋友圈 (T181): this group buy's, or the shop's whose own goods these are
  const moments = useMoments(
    () => {
      if (!page || !response || page.offer.kind === "store") return shopPost(page?.shop.slug ?? "");
      const link = `${location.origin}${BASE}/t/${page.offer.id}`;
      return buyPost(page, buyParts({ ...page, points: response.points }, link), link);
    },
    !!page && (sendOn || tools || page.orders.length === 0),
    (text) => setToast(text),
  );
  const talkOn = (order: Order) => talk.open({ code: order.code, status: order.status, how: order.how, pickedAt: order.pickedAt, paidAt: order.paidAt, name: orderLabel(order), phone: order.phone.length > 4 ? order.phone : undefined, last: page?.talks?.[order.code]?.last ?? null });
  useEffect(() => {
    const order = toTalk.current ? page?.orders.find((one) => one.code === alone) : undefined;
    if (!order) return;
    toTalk.current = false;
    talkOn(order);
  }, [page, alone]);
  useSoundReady();
  useTitle(page ? `${page.offer.kind === "store" ? t("shopGoods") : page.offer.title} · ${t("myTitle")}` : t("myTitle"));

  useEffect(() => {
    if (!page || loading) return;
    if (error) {
      const why = troubleOf(error);
      return setToast(t(why === "network" ? "netDown" : why === "down" ? "troubleDown" : "failed"));
    }
    skew.current = page.now - Date.now();
    // 订单有问题: opened from a problem's notification: the orders with one, that order's card in sight
    if (!shown.current && asked.current && page.issues[asked.current]) {
      const code = asked.current;
      const target = page.orders.find(order => order.code === code);
      if (target) change({
        filter: !page.issues[code].closed ? "issue" : target.status === "cancelled" ? "cancelled" : "all",
        find: `#${target.seq}`, place: "", slot: "",
      });
      setTimeout(() => document.getElementById(`order-${code}`)?.scrollIntoView({ block: "center" }), 0);
    }
    asked.current = null;
    shown.current = true;
    const was = known.current;
    const fresh = was ? page.orders.filter((order) => !was.has(order.code) && order.status !== "cancelled").map((order) => order.code) : [];
    known.current = new Set(page.orders.map((order) => order.code));
    // 我到了: buyers who came to the pickup point since the last reading, the first of them said
    const seen = hereSeen.current;
    const arrived = seen ? page.orders.filter((order) => waitingHere(order, page.now) && (order.hereAt ?? 0) > (seen.get(order.code) ?? 0)) : [];
    hereSeen.current = new Map(page.orders.map((order) => [order.code, order.hereAt ?? 0]));
    if (fresh.length) {
      setCame((had) => new Set([...had, ...fresh]));
      const text = t(fresh.length === 1 ? "dingOne" : "dingMany", { n: fresh.length });
      setToast(text);
      setSee({ code: fresh[0], text });
      ding(fresh.length);
    } else if (arrived.length) {
      const text = t("hereToast", { n: arrived[0].seq, name: arrived[0].name || arrived[0].phone.slice(-4) });
      setToast(text);
      setSee({ code: arrived[0].code, text });
      ding(1);
    }
  }, [page, loading, error]);
  useEffect(() => {
    const stop = onReturn(() => void load());
    // new orders show up by themselves while the page is being looked at, and with the sound on, while
    // it's in a tab out of sight too (a phone stops a page it isn't showing: there, on coming back)
    const timer = setInterval(() => (document.visibilityState === "visible" || dingOn()) && !document.querySelector(".sheet") && void load(), LOOK_MS);
    return () => {
      stop();
      clearInterval(timer);
    };
  }, [load]);
  useEffect(() => {
    if (!toast) return;
    // (the one that can be taken back stays a little longer)
    const timer = setTimeout(() => setToast(null), undo === toast || tell?.text === toast ? 6000 : 3500);
    return () => clearTimeout(timer);
  }, [toast]);

  if (trouble) {
    return (
      <div class="page page-grouped">
        <TopBar />
        <TroublePanel trouble={trouble} onRetry={() => void load()} />
      </div>
    );
  }
  if (!page || !response) {
    // (its bar and its heading, as 商家后台 was read last, while its orders come: T220)
    const known = alone ? null : listAsKept(offerId);
    return (
      <div class={alone ? "page page-grouped" : "page page-grouped page-wide"}>
        <header class="bar">
          <BackLink or={alone ? `${BASE}/my/orders` : `${BASE}/my`} />
          <button type="button" class="bar-lang" onClick={() => void load()}>
            {t("refresh")}
          </button>
        </header>
        {known && (
          <section class="hero hero-offer" data-working={known.orders > 0 || undefined}>
            <p class="shop-name">{known.shop}</p>
            <h1>{known.store ? t("shopGoods") : known.title}</h1>
          </section>
        )}
        <Skeleton />
      </div>
    );
  }

  /** An order as the server now has it: into the list, and the sums done again from the orders. */
  const put = (order: MerchantOrder) =>
    setPage((was) => {
      if (!was) return was;
      const orders = was.orders.map((one) => (one.code === order.code ? order : one));
      return { ...was, orders };
    });

  async function act(order: Order, move: OrderMove): Promise<boolean> {
    setBusy(order.code);
    try {
      const got = await moveOrder(order.code, move);
      put(got.order);
      if (move.do === "paid") {
        const next = new Map(conflicts);
        if (got.changed) next.set(order.code, changedLine(got.changed));
        else next.delete(order.code);
        setConflicts(next);
        if (got.changed) return false;
      }
      return true;
    } catch (e) {
      const code = e instanceof ApiFail ? e.code : "failed";
      setToast(t(code === "busy" ? "errMoveBusy" : code === "cancelled" ? "errCancelled" : code === "network" ? "netDown" : "failed"));
      if (code !== "network") void load();
      return false;
    } finally {
      setBusy(null);
    }
  }

  /** 有一样没货了 (T198): what ran out, off the order; its buyer's phone hears, and here's what to send them where it can't (WeChat). "gone": what was to go in its place ran out too. */
  async function shorten(order: Order, ask: ShortAsk): Promise<"gone" | null> {
    setBusy(order.code);
    try {
      const got = (await moveOrder(order.code, { do: "short", ...ask })).order;
      put(got);
      setRanOut(null);
      void load(); // (the goods' stock has moved too)
      const { lines, now: due } = got.short!;
      const its = lines.slice(order.short?.lines.length ?? 0);
      const words = t("soTell", {
        shop: page!.shop.name,
        what: its.map(({ name, now, unit, put }) => [now ? t("soFewerOf", { name, q: amountOf(unit, now) }) : t("soNoneOf", { name }), put && t("soPutOf", { name: put.name, q: amountOf(put.unit, put.qty) })].filter(Boolean).join(t("soThen"))).join(t("soAnd")),
        m: money(due), link: `${location.origin}${BASE}/o/${order.code}`,
      });
      sayWith(t("soDone", { m: money(due) }), { word: t("writeCopy"), go: () => void copyText([ask.words, words].filter(Boolean).join("\n")).then((ok) => setToast(t(ok ? "copied" : "failed"))) });
      return null;
    } catch (e) {
      const why = e instanceof ApiFail ? e.code : "failed";
      if (why !== "network") void load();
      if (why === "soldout" || why === "item") return "gone";
      setRanOut(null);
      setToast(t(why === "busy" ? "errMoveBusy" : why === "cancelled" ? "errCancelled" : why === "network" ? "netDown" : "failed"));
      return null;
    } finally {
      setBusy(null);
    }
  }

  /** 订单有问题: the shop's answer to an order's problem kept (its buyer is told), and shown on its card. */
  async function answer(code: string, said: IssueAnswer) {
    setBusy(code);
    try {
      const issue = await answerIssue(code, said);
      // (settled while looking at the problems only: every order again, so its card stays in sight)
      if (issue.closed && filter === "issue") change({ filter: "all" });
      // (退款入账: what was given back is the order's too, so its card's sum and the page's follow at once)
      setPage((was) => {
        if (!was) return was;
        const orders = was.orders.map((one) => (one.code === code ? { ...one, refunded: issue.refund ?? 0 } : one));
        return { ...was, orders, issues: { ...was.issues, [code]: issue } };
      });
      leave(`fix.${code}`, null);
      setAnswering(null);
      setToast(t("issueSaved"));
      void load(); // A refund also changes the revision used when marking paid.
    } catch (e) {
      const why = e instanceof ApiFail ? e.code : "failed";
      setToast(t(why === "network" ? "netDown" : "failed"));
    }
    setBusy(null);
  }

  // Re-read each batch just before sending. Never replace a previewed revision
  // with a newer one, including when a response was lost and the user retries.
  async function stillNew(rows: CheckedPayment[]) {
    const latest = await getMyOffer(offerId);
    const current = new Map(latest.orders.map(order => [order.code, order]));
    return rows.filter(row => {
      const order = current.get(row.code);
      return order?.status === "new" && order.rev === row.expectedRev && dueOf(order) === row.expectedDue;
    });
  }

  /** 订单批量操作: the orders picked confirmed, marked paid or handed over, together; then the page read again. */
  async function moveChosen(move: BulkMove) {
    if (busy || !handle || (preview && move !== "confirm")) return;
    setBusy("bulk");
    const selection = preview ? new Map(preview.rows.map(row => [row.code, row])) : chosen;
    const codes = [...selection.keys()];
    const next = new Map(chosen);
    const warnings = new Map(conflicts);
    const failed: string[] = [];
    const limit = BULK_LIMIT;
    let done = 0;
    let passed = 0;
    for (let at = 0; at < codes.length; at += limit) {
      let batch = codes.slice(at, at + limit);
      try {
        let rows = move === "picked" ? undefined : batch.map(code => selection.get(code)!);
        if (move === "confirm" && rows) {
          rows = await stillNew(rows);
          passed += batch.length - rows.length;
          batch = rows.map(row => row.code);
          if (!batch.length) continue;
        }
        const got: BulkMoved & { confirmed?: CheckedPayment[] } = await moveOrders(offerId, move, batch, rows);
        if (!preview && move === "confirm") {
          // Keep the original check on a changed amount so payment still requires review.
          for (const row of got.confirmed ?? []) {
            if (chosen.get(row.code)?.expectedDue === row.expectedDue) next.set(row.code, row);
          }
        }
        if (move === "paid") {
          for (const code of batch) warnings.delete(code);
          for (const row of got.changed ?? []) {
            warnings.set(row.code, changedLine(row));
            next.delete(row.code);
          }
        }
        done += got.done;
        passed += got.passed;
      } catch {
        // The response may have been lost after a write. The Worker skips completed moves.
        failed.push(...batch);
      }
    }
    if (preview) {
      setPreview(current => current && {
        rows: failed.map(code => selection.get(code)!),
        done: current.done + done,
        review: current.review + passed,
        sent: true,
      });
      await load();
      setBusy(null);
      return;
    }
    const summary = t(move === "confirm" ? "bulkDoneConfirm" : move === "paid" ? "bulkDonePaid" : "bulkDonePicked", { n: done });
    const counts = codes.length > limit || failed.length || retry
      ? t("bulkCounts", { passed, failed: failed.length })
      : passed ? t("bulkPassed", { n: passed }) : "";
    setToast(summary + counts);
    setRetry(failed.length ? move : null);
    setConflicts(warnings);
    if (failed.length || move === "picked") {
      setChosen(new Map(failed.map(code => [code, chosen.get(code)!])));
      setContinued(null);
    } else {
      setChosen(next);
      setContinued(next);
    }
    await load();
    setBusy(null);
  }

  /** The goods are in, said with a line on when and where (or taken back). */
  async function arrive(move: OfferMove) {
    setBusy("offer");
    try {
      setPage(await moveOffer(offerId, move));
      setArriving(false);
    } catch (e) {
      setToast(t(failWord(e)));
    }
    setBusy(null);
  }

  async function turn(what: "open" | "close" | "opennow"): Promise<boolean> {
    setBusy("offer");
    let done = false;
    try {
      const got = await moveOffer(offerId, { do: what });
      // (the server's clock as of this answer: one opened just now reads as open at once)
      skew.current = got.now - Date.now();
      setPage(got);
      done = true;
    } catch (e) {
      setToast(t(failWord(e)));
    }
    setBusy(null);
    setOpening(false);
    return done;
  }
  /** 每周都开 (T154): turned on, a week left out, or no more of them. */
  async function everyWeek(weekly: Weekly | null) {
    setBusy("offer");
    try {
      const got = await moveOffer(offerId, { do: "weekly", weekly });
      skew.current = got.now - Date.now();
      setPage(got);
      setToast(weekToast(got, !!page?.offer.weekly));
    } catch (e) {
      setToast(t(failWord(e)));
    }
    setBusy(null);
  }
  /** 现在截单 (暂停接单): done at once, and the toast takes it back for five seconds (it tells no one: open again, it's as it was). */
  async function closeNow() {
    if (!(await turn("close"))) return;
    const said = t(page?.offer.kind === "store" ? "pausedToast" : "closedToast");
    setUndo(said);
    setToast(said);
  }

  const now = Date.now() + skew.current;
  const { offer, summary } = page;
  const state = offerState(offer, now);
  const findLabel = t(can(page.rights, "customers") ? "findOrders" : "findLimitedOrders");
  const handle = can(page.rights, "handle");
  const cancel = can(page.rights, "cancel");
  const goods = can(page.rights, "goods");
  const numbers = can(page.rights, "numbers");
  const bulk = handle && choosing;
  const working = page.orders.length > 0 && tab === "orders";
  /** Somebody's still waiting for what they ordered. */
  const waiting = page.orders.some((order) => order.status !== "cancelled" && order.pickedAt === null);
  const showTools = !working || tools;
  const reviewing = handle && preview !== null;
  // (its own goods are on the shop's page, which is what it sends people, T143)
  const front = `${BASE}${offer.kind === "store" ? `/s/${page.shop.slug}` : `/t/${offer.id}`}`;
  const link = `${location.origin}${front}`;
  const standing = page.orders.filter((order) => order.status !== "cancelled");
  const count: Record<Filter, number> = {
    all: standing.length,
    new: standing.filter((order) => order.status === "new").length,
    unpaid: standing.filter((order) => order.paidAt === null).length,
    unpicked: standing.filter((order) => order.pickedAt === null).length,
    // 订单有问题: orders with a problem not settled yet (a cancelled one's too)
    issue: page.orders.filter((order) => page.issues[order.code]?.closed === false).length,
    cancelled: page.orders.length - standing.length,
  };
  // 拼单: how many orders that stand each order's link brought
  const brought = new Map<string, number>();
  for (const order of standing) if (order.invitedBy) brought.set(order.invitedBy, (brought.get(order.invitedBy) ?? 0) + 1);
  /** An order's card, with what the merchant does to it: in the list, and at the pickup point. */
  const pay = (order: Order) => void act(order, { do: "paid", on: order.paidAt === null, expectedRev: order.rev, expectedDue: dueOf(order) });
  const hand = (order: Order) => void act(order, { do: "picked", on: order.pickedAt === null });
  const cardOf = (order: Order, detail = false) => (
    <OrderCard
      key={order.code}
      detail={detail}
      whole={alone !== null}
      headed={grouped && !detail}
      order={order}
      warning={conflicts.get(order.code)}
      place={placeName(order)}
      exact={order.how === "pickup" && page.points.some((point) => point.id === order.pickupId && point.exact)}
      post={wayOf(page, order.how, order.ruleId) === "post"}
      repeat={page.repeats[order.code] ?? 0}
      joined={order.invitedBy ? (page.orders.find((one) => one.code === order.invitedBy)?.name ?? null) : null}
      note={can(page.rights, "customers") ? (page.notes[phoneKey(order.phone)] ?? null) : null}
      issue={page.issues[order.code] ?? null}
      onIssue={cancel ? () => setAnswering(order.code) : undefined}
      talk={page.talks?.[order.code] ?? null}
      talkComing={talk.coming}
      // (with no number nobody can open it to read a message, or to follow it: 记一单)
      onTalk={handle && order.phone ? () => talkOn(order) : undefined}
      onSteps={() => setTimeline(order.code)}
      onBill={() => openBill(order.code)}
      brought={brought.get(order.code) ?? 0}
      notice={order.how === "delivery" && order.pickedAt !== null && order.track && order.phone ? t("trackNotice", { shop: page.shop.name, code: order.code, track: order.track, link: `${location.origin}${BASE}/o/${order.code}` }) : null}
      handle={handle && (detail || (!bulk && !reviewing))}
      onTrack={() => setTracking(order.code)}
      busy={busy !== null}
      onConfirm={() => void act(order, { do: "confirm" })}
      onPaid={() => pay(order)}
      onReceived={() => void act(order, { do: "received" })}
      onPicked={() => hand(order)}
      onWeigh={() => setWeighing(order.code)}
      onCancel={cancel && (detail || (!bulk && !reviewing)) ? () => setCancelling(order.code) : undefined}
      onShort={cancel && order.pickedAt === null && (detail || (!bulk && !reviewing)) ? () => getShort((part) => setRanOut({ part, code: order.code }), () => setToast(t("netDown"))) : undefined}
      shortComing={shortComing}
      onGaveBack={cancel ? () => void act(order, { do: "gaveback" }).then((ok) => ok && setToast(t("soGave", { name: orderLabel(order), m: money(owesBack(order)) }))) : undefined}
      came={came.has(order.code)}
      here={waitingHere(order, now) ? { at: order.hereAt ?? now, note: order.hereNote ?? "" } : null}
      now={now}
      pick={
        !detail && bulk && order.status !== "cancelled"
          ? {
              on: chosen.has(order.code),
              locked: retry !== null,
              set: (on) =>
                setChosen((had) => {
                  const next = new Map(had);
                  if (on) next.set(order.code, paymentCheck(order));
                  else next.delete(order.code);
                  return next;
                }),
            }
          : null
      }
    />
  );
  // items whose last case the orders haven't filled
  const short = summary.items.filter((item) => item.case !== null && item.case.part > 0).length;
  const query = find.normalize("NFKC").trim();
  const passes = (order: Order): boolean =>
    (!query || (query.startsWith("#") ? query === `#${order.seq}` : query === String(order.seq) || orderFound(query, order, plainOf))) &&
    (filter === "issue"
      ? page.issues[order.code]?.closed === false
      : filter === "cancelled"
        ? order.status === "cancelled"
        : order.status !== "cancelled" && (filter === "all" || (filter === "new" && order.status === "new") || (filter === "unpaid" && order.paidAt === null) || (filter === "unpicked" && order.pickedAt === null))) &&
    (!place || placeKey(order) === place) && (!slot || slotKey(slotOf(order)) === slot);
  // (我到了: buyers waiting at the pickup point first, who came first at the top)
  const listed = hereFirst(page.orders.filter(passes), now);
  const pending = listed.filter(order => order.status === "new");
  const selected = chosen.size ? standing.filter(order => chosen.has(order.code)) : [];
  // Group the full match set before cutting pages. Each heading belongs to
  // the first order in its slot, even when that slot spans several pages.
  const timed = times.length > 0;
  const grouped = timed && byTime;
  const heads = new Map<string, { slot: ReturnType<typeof slotOf>; count: number }>();
  const ordered = grouped ? slotGroups(listed).flatMap(group => {
    const rows = hereFirst(group.orders, now);
    heads.set(rows[0].code, { slot: group.slot, count: rows.length });
    return rows;
  }) : listed;
  const drawn = Math.min(limit, ordered.length);
  const selectable = bulk ? listed.filter(order => order.status !== "cancelled") : [];
  const next = timed && filter !== "cancelled" ? nextSlot(page.orders.filter((order) => !place || placeKey(order) === place), now) : null;
  const today = vancouverDay(now);
  /** A booked time as the list heads it: 今天 or 明天 and its hours, else its date and weekday too. */
  const slotHead = (slot: { at: number; end: number }): string => {
    const day = vancouverDay(slot.at);
    const words = slotDayWords(day, today);
    const time = clockSpan(slot.at, slot.end);
    return day === today || day === vancouverDay(now + 86_400_000) ? `${words.top} ${time}` : `${words.date} ${words.top} ${time}`;
  };
  const timeName = (time: ReturnType<typeof slotOf>) => time ? slotHead(time) : t("slotNoTime");
  const selectedTime = times.find(group => slotKey(group.slot) === slot);
  const scope = [
    place ? summary.places.find(one => one.how + ":" + one.id === place)?.name : t("allStops"),
    selectedTime && timeName(selectedTime.slot), query,
  ].filter(Boolean).join(" · ");
  const toSlot = (time: { at: number; end: number }) => {
    const key = slotKey(time);
    change({ byTime: true, filter: "all", find: "", slot: key });
    requestAnimationFrame(() => document.getElementById(key)?.scrollIntoView({ block: "start" }));
  };
  const placeName = (order: Order): string => (order.how === "pickup" ? page.points.find((point) => point.id === order.pickupId)?.name : page.rules.find((rule) => rule.id === order.ruleId)?.label) ?? "";
  const weighingOrder = page.orders.find((order) => order.code === weighing) ?? null;
  const trackingOrder = page.orders.find((order) => order.code === tracking) ?? null;
  const timelineOrder = page.orders.find((order) => order.code === timeline) ?? null;
  const answeringOrder = page.orders.find((order) => order.code === answering) ?? null;
  const answeringIssue = answering ? (page.issues[answering] ?? null) : null;
  // Only current stops belong in public messages, never historical order snapshots.
  const publicPage = { ...page, points: response.points };
  const shared = state !== "draft" && page.shop.status !== "pending";
  // a shop's own goods (to order any day): paused rather than closed, and nothing arrives all at once;
  // their sheets count the orders still to hand over, not every one there has ever been
  const store = offer.kind === "store";
  const sheet = store && tab !== "orders" ? pendingOf(page) : page;
  // 打印标签: a shop's own goods, the orders still to hand over
  const unpicked = store ? pendingOf(page) : page;
  const cancellingOrder = page.orders.find((order) => order.code === cancelling) ?? null;

  // what an order's card opens: its weights, its tracking number, its timeline, the answer to its problem, cancelling it
  const billed = bill && page.orders.find((order) => order.code === bill.code);
  const missing = ranOut && page.orders.find((order) => order.code === ranOut.code);
  const orderSheets = (
    <>
      {handle && weighingOrder && (
        <Weigh
          order={weighingOrder}
          busy={busy !== null}
          onClose={() => setWeighing(null)}
          onSave={async (lines) => {
            if (await act(weighingOrder, { do: "weigh", lines })) {
              setWeighing(null);
              setToast(t("weighSaved"));
            }
          }}
        />
      )}

      {handle && trackingOrder && (
        <Track
          order={trackingOrder}
          busy={busy !== null}
          onClose={() => setTracking(null)}
          onSave={async (track) => {
            if (!(await act(trackingOrder, { do: "track", track }))) return;
            setTracking(null);
          }}
        />
      )}

      {talk.sheet}

      {cancel && scarce && (
        <scarce.part.NotEnough
          page={page}
          first={scarce.first}
          now={now}
          label={orderLabel}
          onMoved={put}
          onMissed={() => void load()}
          onClose={() => {
            setScarce(null);
            setArriving(thenArrive.current);
            void load();
          }}
        />
      )}

      {cancel && ranOut && missing && (
        <ranOut.part.ShortSheet
          order={missing}
          items={page.items}
          shop={page.shop}
          now={now}
          busy={busy !== null}
          others={(itemId) => page.orders.filter((one) => one.code !== missing.code && one.status !== "cancelled" && one.pickedAt === null && one.lines.some((line) => line.itemId === itemId)).length}
          onAll={(itemId) => openScarce("order", itemId)}
          onClose={() => setRanOut(null)}
          onSave={(ask) => shorten(missing, ask)}
          onCancel={() => {
            setRanOut(null);
            setCancelling(missing.code);
          }}
        />
      )}

      {bill && billed && <bill.part.ShopBill page={page} order={billed} place={placeName(billed)} onClose={() => setBill(null)} />}

      {timelineOrder && <StepsSheet order={timelineOrder} post={wayOf(page, timelineOrder.how, timelineOrder.ruleId) === "post"} onClose={() => setTimeline(null)} />}

      {cancel && answeringOrder && answeringIssue && <IssueAnswerSheet handle={handle} order={answeringOrder} issue={answeringIssue} busy={busy !== null} onClose={() => setAnswering(null)} onSave={(said) => void answer(answeringOrder.code, said)} />}

      {cancel && cancellingOrder && (
        <Sheet
          title={t("cancelOrderAsk", { name: orderLabel(cancellingOrder) })}
          onClose={() => setCancelling(null)}
          footer={
            <div class="row">
              <button type="button" class="btn btn-quiet grow" onClick={() => setCancelling(null)}>
                {t("cancelNo")}
              </button>
              <button
                type="button"
                class="btn btn-danger"
                disabled={busy !== null}
                onClick={async () => {
                  await act(cancellingOrder, { do: "cancel" });
                  setCancelling(null);
                }}
              >
                {t("cancelYes")}
              </button>
            </div>
          }
        >
          <p>{t("cancelOrderBody")}</p>
          {cancellingOrder.paidAt !== null && dueOf(cancellingOrder) + owesBack(cancellingOrder) > 0 && <p>{t("cancelOrderPaid", { m: money(dueOf(cancellingOrder) + owesBack(cancellingOrder)) })}</p>}
        </Sheet>
      )}
    </>
  );

  // 一单 (T81): one of them on a page of its own (?order=<code>), from 商家后台's 订单 list and back to it
  if (alone) {
    const order = page.orders.find((one) => one.code === alone);
    const list = store ? t("shopGoods") : offer.title;
    return (
      <div class="page page-grouped">
        <header class="bar">
          <BackLink or={`${BASE}/my/orders`} />
          <button type="button" class="bar-lang" disabled={busy !== null} onClick={() => void load()}>
            {t("refresh")}
          </button>
        </header>
        <section class="wb-title">
          <h1>{order ? orderLabel(order) : t("wbOrders")}</h1>
          {order && <p class="hint">#{order.seq}</p>}
        </section>
        {order ? <ul class="orders">{cardOf(order)}</ul> : <p class="hint">{t("wbNoSuch")}</p>}
        <a class="btn btn-quiet btn-block" href={`${BASE}/my/t/${offer.id}`}>
          {t("wbWhole", { name: list })}
        </a>
        {orderSheets}
        <Toast text={toast} action={tell?.text === toast ? tell?.act.word : undefined} onAction={tell?.act.go} />
      </div>
    );
  }

  return (
    <div class={(reviewing || (bulk && chosen.size)) ? "page page-grouped page-wide page-with-dock" : "page page-grouped page-wide"}>
      <header class="bar">
        <BackLink or={`${BASE}/my`} />
        <button type="button" class="bar-lang" disabled={busy !== null} onClick={() => void load()}>
          {t("refresh")}
        </button>
      </header>

      <section class="hero hero-offer" data-working={working || undefined}>
        <p class="shop-name">{page.shop.name}</p>
        <h1>{store ? t("shopGoods") : offer.title}</h1>
        {working && (
          <div class="order-shortcuts">
            {handle && !bulk && !reviewing && pending.length > 0 && (
              <button type="button" class="btn btn-primary btn-sm" disabled={busy !== null}
                onClick={() => setPreview({ rows: pending.map(paymentCheck), done: 0, review: 0, sent: false })}>
                {t("confirmPending", { n: pending.length })}
              </button>
            )}
            {handle && standing.length > 0 && (
              <button type="button" class="btn btn-quiet btn-sm" onClick={() => setPicking("")}>
                {t("pickButton")}
              </button>
            )}
            <button type="button" class="btn btn-quiet btn-sm" aria-expanded={tools} onClick={() => setView({ ...view, tools: !tools })}>
              {t("moreTools")}
            </button>
          </div>
        )}
        {showTools && <>
        {handle && page.rights.length === 1 && <p class="hint">{t("helperHome")}</p>}
        <p class={`state ${state === "open" ? "state-open" : "state-shut"}`}>
          <IconClock />
          {store ? (state === "open" ? t("storeOpen") : stateWord(state)) : stateLine(offer, state)}
        </p>
        {/* 定时开团: that it opens by itself, and how many phones asked to be told */}
        {state === "soon" && <p class="hint">{page.reminders > 0 ? `${t("opensWaiting")} ${t("opensReminders", { n: page.reminders })}` : t("opensWaiting")}</p>}
        {state === "draft" && offer.opensAt != null && now < offer.opensAt && <p class="hint">{t("draftOpens", { when: whenText(offer.opensAt) })}</p>}
        {/* a shop still waiting for the owner: its group buys aren't there for buyers yet, so there's no link to give */}
        {page.shop.status === "pending" && <p class="hint">{t(store ? "applyPendingShelf" : "applyPendingOffer")}</p>}
        {/* the one thing to do while it isn't taking orders (yet, or again) */}
        {!goods ? null : state === "soon" ? (
          <button type="button" class="btn btn-primary btn-block" disabled={busy !== null} onClick={() => setOpening(true)}>
            <IconOpen />
            {t("opensNowButton")}
          </button>
        ) : (
          state !== "open" &&
          now < offer.closesAt && (
            <button type="button" class="btn btn-primary btn-block" disabled={busy !== null} onClick={() => void turn("open")}>
              <IconOpen />
              {t(state === "draft" ? (offer.opensAt != null && now < offer.opensAt ? "editAnnounce" : "openDraft") : "reopen")}
            </button>
          )
        )}
        {/* what a merchant does with it, as tiles: sending it on first (the link, the text for a group
            chat, a picture with a code to scan; not while it's a draft or the shop still waits for the
            owner: there's no link to give), then running it */}
        <div class="acts">
          {shared && <CopyButton text={link} label={t("copyLink")} icon={<IconLink />} />}
          {shared && <CopyButton text={chainOf(publicPage, link)} label={t(store ? "storeChain" : "chainButton")} icon={<IconChat />} />}
          {shared && <MomentsButton busy={moments.coming} onClick={moments.show} />}
          {shared && (
            <button type="button" class="act" onClick={() => setPoster(true)}>
              <IconPoster />
              <span>{t("posterButton")}</span>
            </button>
          )}
          {shared && <XhsButton onClick={() => setXhs(true)} />}
          {shared && (
            <a class="act" href={front}>
              <IconEye />
              <span>{t(store ? "shopViewPublic" : "viewPublic")}</span>
            </a>
          )}
          {goods && shared && !offer.arrived && !store && (
            <button type="button" class="act" onClick={() => setArriving(true)}>
              <IconBox />
              <span>{t("arrivedButton")}</span>
            </button>
          )}
          {/* (one put up ahead can be taken back the same way) */}
          {goods && (state === "open" || state === "soon") && (
            <button type="button" class="act" disabled={busy !== null} onClick={() => void closeNow()}>
              <IconLock />
              <span>{t(store ? "storePause" : "closeNow")}</span>
            </button>
          )}
          {goods && (
            <a class="act" href={`${BASE}/my/t/${offer.id}/edit`}>
              <IconEdit />
              <span>{t(store ? "storeEdit" : "editChange")}</span>
            </a>
          )}
          {goods && !store && (
            <a class="act" href={`${BASE}/my/new/${page.shop.slug}?from=${offer.id}`}>
              <IconAgain />
              <span>{t("editAgain")}</span>
            </a>
          )}
          {goods && !store && !offer.weekly && (state === "open" || state === "soon") && (
            <button type="button" class="act" disabled={busy !== null} onClick={() => void everyWeek({ opens: null })}>
              <IconWeekly />
              <span>{t("weeklyTag")}</span>
            </button>
          )}
          {/* (an example shop's is tried on 订单, whose list takes it) */}
          {handle && state !== "draft" && !lookingAt() && (
            <button type="button" class="act" aria-busy={write.coming ? "true" : undefined} onClick={write.open}>
              <IconPlus />
              <span>{t("writeGo")}</span>
            </button>
          )}
          {handle && unpicked.summary.orders > 0 && <LabelsButton page={unpicked} tile />}
          {numbers && (
            <button type="button" class="act" onClick={() => (inWeChat() ? setElsewhere(true) : download(page))}>
              <IconDownload />
              <span>{t("csvButton")}</span>
            </button>
          )}
        </div>
        </>}
      </section>

      {!store && <WeeklyStrip page={{ ...page, now }} may={goods} full={showTools} busy={busy !== null} onSet={(weekly) => void everyWeek(weekly)} />}

      {showTools && <>
      {/* buyers were told the goods are in: what they read, a note for the group, a change of words, or taking it back */}
      {offer.arrived && (
        <ArrivedNote line={t("arrivedSaid", { when: whenText(offer.arrived.at) })} note={offer.arrived.note}>
          <div class="row">
            <CopyButton text={arrivedText(page, link)} label={t("arrivedCopy")} />
            {goods && (
              <button type="button" class="btn btn-quiet btn-sm" onClick={() => setArriving(true)}>
                {t("arrivedEdit")}
              </button>
            )}
            {goods && (
              <button type="button" class="btn btn-quiet btn-sm" disabled={busy !== null} onClick={() => void arrive({ do: "unarrived" })}>
                {t("arrivedUndo")}
              </button>
            )}
          </div>
        </ArrivedNote>
      )}

      <dl class="stats" data-many={summary.orders >= 10 ? "" : undefined}>
        <div>
          <dt>{t("statOrders")}</dt>
          <dd>{summary.orders}</dd>
        </div>
        <div>
          <dt>{t("statFresh")}</dt>
          <dd class={count.new ? "stat-hot" : undefined}>{count.new}</dd>
        </div>
        <div>
          <dt>{t("statPaid")}</dt>
          <dd>
            {summary.paid}/{summary.orders}
            <Bar part={summary.paid} of={summary.orders} />
          </dd>
        </div>
        <div>
          <dt>{t("statPicked")}</dt>
          <dd>
            {summary.picked}/{summary.orders}
            <Bar part={summary.picked} of={summary.orders} />
          </dd>
        </div>
      </dl>
      <p class="hint center">
        {t(summary.unweighed ? "dueEstimate" : "due")} {money(dueAll(standing))} · {t("statPaid")} {money(summary.paidTotal)}
        {summary.unweighed > 0 && ` · ${t("statWeigh")} ${summary.unweighed}`}
        {/* 退款入账: what was given back, already off both sums */}
        {summary.refunded > 0 && ` · ${t("statRefunded", { amount: money(summary.refunded) })}`}
      </p>
      {/* (an item that comes only by the case, its last case not full: worth a word in the group before orders close) */}
      {short > 0 && (
        <button type="button" class="link-btn case-warn" onClick={() => setTab("goods")}>
          {t("casesShort", { n: short })}
        </button>
      )}

      <div class="seg" role="group" aria-label={offer.title}>
        {(["orders", "goods", "places"] as const).map((one) => (
          <button type="button" key={one} class="seg-btn" aria-pressed={tab === one} onClick={() => setTab(one)}>
            {t(one === "orders" ? "tabOrders" : one === "goods" ? "tabGoods" : "tabPlaces")}
          </button>
        ))}
      </div>

      {tab === "orders" && state === "open" && <DingRow say={setToast} />}
      </>}

      {tab === "orders" && (
        <>
          {working && (
            <label class="search">
              <IconSearch />
              <SearchInput disabled={busy === "bulk"} name="find" enterKeyHint="search" autoComplete="off" aria-label={findLabel} placeholder={findLabel} value={find} onType={(find) => change({ find })} />
            </label>
          )}
          <div class="filters tabs" role="group" aria-label={t("tabOrders")} ref={chosenInSight}>
            {(["all", "new", "unpaid", "unpicked", "issue", "cancelled"] as const)
              .filter((one) => one === "all" || count[one] > 0 || filter === one)
              .map((one) => (
                <button type="button" key={one} class="tab" disabled={busy === "bulk"} aria-pressed={filter === one} onClick={event => {
                  event.currentTarget.focus({ preventScroll: true });
                  change({ filter: one });
                }}>
                  {t(one === "all" ? "filterAll" : one === "new" ? "filterNew" : one === "unpaid" ? "filterUnpaid" : one === "unpicked" ? "filterUnpicked" : one === "issue" ? "filterIssue" : "filterCancelled", { n: count[one] })}
                </button>
              ))}
          </div>
          {/* 订单批量操作: pick orders to confirm, mark paid or hand over together */}
          {handle && !reviewing && standing.length > 1 && (
            <div class="row-between bulk-bar">
              {bulk ? (
                <>
                  <button type="button" class="link-btn" disabled={busy !== null || (!chosen.size && !selectable.length)} onClick={() => {
                    setRetry(null);
                    setChosen(chosen.size ? new Map() : new Map(selectable.map((one) => [one.code, paymentCheck(one)])));
                  }}>
                    {chosen.size ? t("bulkNone") : t("bulkMatches", { n: selectable.length })}
                  </button>
                  <button type="button" class="link-btn" disabled={busy !== null} onClick={() => {
                    setRetry(null);
                    setChoosing(false);
                    setContinued(null);
                    setChosen(new Map());
                  }}>
                    {t("bulkDone")}
                  </button>
                </>
              ) : (
                <>
                  {/* 收款对账: the bank's notices, matched to orders across the shop */}
                  {count.unpaid > 0 && page.shop.status !== "pending" && (
                    <a class="link-btn" href={`${BASE}/my/s/${page.shop.slug}/pay`}>
                      {t("reconTile")}
                    </a>
                  )}
                  {count.unpaid > 1 && (
                    <button type="button" class="link-btn" aria-busy={owed.coming ? "true" : undefined} onClick={() => owed.open(page.shop, [owesOf(page)])}>
                      {t("wbAskShort")}
                    </button>
                  )}
                  <button type="button" class="link-btn" onClick={() => setChoosing(true)}>
                    {t("bulkStart")}
                  </button>
                </>
              )}
            </div>
          )}
          {summary.places.length > 1 && (
            <label class="field">
              <span class="hidden-words">{t("placeLabel")}</span>
              <select name="place" disabled={busy === "bulk"} value={place} onChange={(event) => change({ place: event.currentTarget.value })}>
                <option value="">{t("placeAll")}</option>
                {summary.places.map((one) => (
                  <option key={`${one.how}:${one.id}`} value={`${one.how}:${one.id}`}>
                    {t(wayOf(page, one.how, one.id))} · {one.name} ({one.orders})
                  </option>
                ))}
              </select>
            </label>
          )}
          {(times.length > 1 || slot) && (
            <label class="field">
              <span class="hidden-words">{t("ordersSlot")}</span>
              <select name="slot" disabled={busy === "bulk"} value={slot} onChange={event => change({ slot: event.currentTarget.value })}>
                <option value="">{t("ordersAnySlot")}</option>
                {times.map(group => (
                  <option key={slotKey(group.slot)} value={slotKey(group.slot)}>{timeName(group.slot)} ({group.orders.length})</option>
                ))}
              </select>
            </label>
          )}
          {/* 预约时间: the next time with orders to hand over, a tap away; the list by time or as they came */}
          {next && (
            <button type="button" class="slot-next" onClick={() => toSlot(next.slot)}>
              <IconClock size={18} />
              <span>{t("slotNext", { when: slotHead(next.slot), n: next.waiting })}</span>
            </button>
          )}
          {timed && (
            <div class="seg" role="group" aria-label={t("slotSort")}>
              <button type="button" class="seg-btn" aria-pressed={!grouped} onClick={() => change({ byTime: false })}>
                {t("slotByOrder")}
              </button>
              <button type="button" class="seg-btn" aria-pressed={grouped} onClick={() => change({ byTime: true })}>
                {t("slotByTime")}
              </button>
            </div>
          )}
          {page.orders.length === 0 ? (
            <p class="hint center">{t("noOrdersYet")}</p>
          ) : listed.length === 0 ? (
            <p class="hint center">{t("noneMatch")}</p>
          ) : (
            <>
              <p class={drawn < listed.length ? "hint order-range" : "hidden-words"} role="status">{t("ordersShowing", { end: drawn, n: listed.length })}</p>
              {Array.from({ length: Math.ceil(drawn / PAGE_SIZE) }, (_, part) => (
                <ul class="orders" key={part}>
                  {ordered.slice(part * PAGE_SIZE, (part + 1) * PAGE_SIZE).map(order => {
                    const head = heads.get(order.code);
                    if (!head) return cardOf(order);
                    const key = slotKey(head.slot);
                    return [
                      <li key={key} id={key} class={`slot-head${head.slot && head.slot.end <= now ? " slot-head-past" : ""}`}>
                        <h2>{head.slot && <IconClock size={16} />}{timeName(head.slot)}</h2>
                        <span class="home-count">{head.count}</span>
                      </li>,
                      cardOf(order),
                    ];
                  })}
                </ul>
              ))}
              {drawn < listed.length && (
                <button type="button" class="btn btn-quiet btn-block" onClick={() => change({ limit: limit + PAGE_SIZE })}>
                  {t("ordersMore", { n: Math.min(PAGE_SIZE, listed.length - drawn) })}
                </button>
              )}
            </>
          )}
        </>
      )}

      {tab === "goods" &&
        (sheet.summary.orders === 0 ? (
          <p class="hint center">{t(store && summary.orders > 0 ? "sheetAllDone" : "sheetEmpty")}</p>
        ) : (
          <section class="panel">
            {store && <p class="hint">{t("sheetPending", { n: sheet.summary.orders })}</p>}
            <table class="sheet-table">
              <thead>
                <tr>
                  <th scope="col">{t("colItem")}</th>
                  <th scope="col">{t("colQty")}</th>
                  <th scope="col">{t("colOrders")}</th>
                  <th scope="col">{t("colAmount")}</th>
                </tr>
              </thead>
              <tbody>
                {sheet.summary.items.map((item) => (
                  <tr key={`${item.itemId}:${item.name}`}>
                    <th scope="row">
                      {item.name}
                      <MealNote meal={item.meal} />
                    </th>
                    <td>
                      {amountOf(item.unit, item.qty)}
                      {weighed(item.unit) && item.actual !== null && <span class="hint actual">{t("weighed", { w: amountOf(item.unit, item.actual) })}</span>}
                      {item.case && <span class={item.case.short ? "hint case-line case-line-short" : "hint case-line"}>{caseText(item.unit, item.case)}</span>}
                    </td>
                    <td>{item.orders}</td>
                    <td>{money(item.amount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {/* 套餐拆开: what the 套餐 hold, added up, with the same goods bought alone (src/engine/meal.ts) */}
            {sheet.summary.meals.length > 0 && (
              <div class="fact meal-totals">
                <h3>{t("mealSplit")}</h3>
                <ul class="meal-list">
                  {sheet.summary.meals.map((one) => (
                    <li key={one.name}>
                      <span>{one.name}</span>
                      <span class="meal-qty">{one.alone > 0 ? t("mealSplitBoth", { n: one.inMeals + one.alone, alone: one.alone, meals: one.inMeals }) : t("mealSplitOnly", { n: one.inMeals })}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <dl class="sums">
              <div>
                <dt>{t("goodsAsOrdered")}</dt>
                <dd>{money(sheet.summary.goods)}</dd>
              </div>
              {sheet.summary.fee > 0 && (
                <div>
                  <dt>{t("sheetFees")}</dt>
                  <dd>{money(sheet.summary.fee)}</dd>
                </div>
              )}
              {/* (满减 and codes: src/engine/deals.ts) */}
              {sheet.summary.off > 0 && (
                <div class="sums-saved">
                  <dt>{t("sheetOff")}</dt>
                  <dd>−{money(sheet.summary.off)}</dd>
                </div>
              )}
              <div class="sums-total">
                <dt>{t(sheet.summary.unweighed ? "dueEstimate" : "due")}</dt>
                <dd>{money(dueAll(sheet.orders.filter((order) => order.status !== "cancelled")))}</dd>
              </div>
            </dl>
            <CopyButton text={goodsText(sheet)} label={t("copySheet")} />
            {cancel && waiting && (
              <button type="button" class="btn btn-quiet btn-block" aria-busy={scarceComing ? "true" : undefined} onClick={() => openScarce("goods")}>
                {t("neOpen")}
              </button>
            )}
          </section>
        ))}
      {/* 赚了多少 (T151): a group buy is over, so it adds up; a shop's own goods do in 销售报表 */}
      {tab === "goods" && page.costs && summary.orders > 0 && <EarnedCard earned={groupEarned(page.orders, page.costs)} coming={costs.coming} onFill={() => costs.show(offer.id)} />}

      {tab === "places" &&
        (sheet.summary.orders === 0 ? (
          <p class="hint center">{t(store && summary.orders > 0 ? "sheetAllDone" : "sheetEmpty")}</p>
        ) : (
          <PackingList page={sheet} now={now} />
        ))}

      <p class="foot">{t("footMoney")}</p>

      {/* Render pickup below the sheets opened by its order cards. */}
      {handle && picking !== null && (
        <PickSheet page={page} first={picking} placeName={placeName} busy={busy !== null}
          render={order => cardOf(order, true)} warning={conflicts} onClose={() => setPicking(null)}
          onPaid={pay} onPicked={hand} onWeigh={order => setWeighing(order.code)} />
      )}
      {orderSheets}

      {goods && opening && offer.opensAt != null && (
        <Sheet
          title={t("opensNowAsk")}
          onClose={() => setOpening(false)}
          footer={
            <div class="row">
              <button type="button" class="btn btn-quiet grow" onClick={() => setOpening(false)}>
                {t("opensNowNo")}
              </button>
              <button type="button" class="btn btn-primary" disabled={busy !== null} onClick={() => void turn("opennow")}>
                {t("opensNowYes")}
              </button>
            </div>
          }
        >
          <p>{page.reminders > 0 ? `${t("opensNowBody", { when: whenText(offer.opensAt) })} ${t("opensNowTold", { n: page.reminders })}` : t("opensNowBody", { when: whenText(offer.opensAt) })}</p>
        </Sheet>
      )}
      {/* (a shop's own goods: the shop's poster, its goods on it and a code to its page) */}
      {goods && sendOn && shared && !store && (
        <Sheet title={t("sendOnTitle")} onClose={() => setSendOn(false)}>
          <div class="stack">
            <GroupMessage text={chainOf(publicPage, link)} />
            <div class="acts">
              <MomentsButton
                busy={moments.coming}
                onClick={() => {
                  setSendOn(false);
                  moments.show();
                }}
              />
              <button
                type="button"
                class="act"
                onClick={() => {
                  setSendOn(false);
                  setPoster(true);
                }}
              >
                <IconPoster />
                <span>{t("posterButton")}</span>
              </button>
              <XhsButton onClick={() => {
                setSendOn(false);
                setXhs(true);
              }} />
              <CopyButton text={link} label={t("copyLink")} icon={<IconLink />} />
            </div>
          </div>
        </Sheet>
      )}
      {xhs && <XhsSheet slug={page.shop.slug} group={store ? undefined : { page, parts: buyParts(page, link) }} onClose={() => setXhs(false)} />}
      {poster && (store ? <ShopPoster slug={page.shop.slug} name={page.shop.name} onClose={() => setPoster(false)} /> : <PosterSheet page={page} link={link} onClose={() => setPoster(false)} />)}
      {reviewing && (
        <div class="dock bulk-dock">
          <div class="confirm-scope" role="status">
            {preview.sent
              ? t(preview.review || preview.rows.length ? "confirmReview" : "confirmResult", { n: preview.done, m: preview.review + preview.rows.length })
              : scope + " · " + t("placeOrders", { n: preview.rows.length })}
          </div>
          <button type="button" class="link-btn" disabled={busy !== null} onClick={() => setPreview(null)}>{t("bulkDone")}</button>
          {preview.rows.length > 0 && (
            <button type="button" class="btn btn-primary btn-block" disabled={busy !== null} aria-busy={busy === "bulk"} onClick={() => void moveChosen("confirm")}>
              {t(preview.sent ? "bulkRetry" : "confirmGroup", { n: preview.rows.length })}
            </button>
          )}
        </div>
      )}
      {/* 订单批量操作: how many picked, and what to do with them together */}
      {tab === "orders" && bulk && chosen.size > 0 && (
        <div class="dock bulk-dock">
          {retry ? (
            <button type="button" class="btn btn-primary btn-sm" disabled={busy !== null} onClick={() => void moveChosen(retry)}>
              {t("bulkRetry", { n: chosen.size })}
            </button>
          ) : (
            <>
              <span class="cust-picked">{t(continued === chosen ? "bulkKeep" : "bulkPicked", { n: chosen.size })}</span>
              {selected.some(order => order.status === "new") && (
                <button type="button" class="btn btn-primary btn-sm" disabled={busy !== null} onClick={() => void moveChosen("confirm")}>
                  {t("bulkConfirm")}
                </button>
              )}
              {selected.some(order => order.paidAt === null) && (
                <button type="button" class="btn btn-quiet btn-sm" disabled={busy !== null} onClick={() => void moveChosen("paid")}>
                  {t("bulkPaid")}
                </button>
              )}
              {selected.some(order => order.pickedAt === null) && (
                <button type="button" class="btn btn-quiet btn-sm" disabled={busy !== null} onClick={() => void moveChosen("picked")}>
                  {t("bulkHanded")}
                </button>
              )}
            </>
          )}
        </div>
      )}
      {write.sheet}
      {moments.sheet}
      {owed.sheet}
      {costs.sheet}
      {goods && arriving && <ArriveSheet first={offer.arrived?.note ?? ""} busy={busy !== null} short={cancel && waiting ? { coming: scarceComing, go: () => openScarce("arrive") } : undefined} onSend={(note) => void arrive({ do: "arrived", note })} onClose={() => setArriving(false)} />}
      {numbers && elsewhere && (
        <Sheet title={t("csvWeChatTitle")} onClose={() => setElsewhere(false)}>
          <p>{t("csvWeChat")}</p>
        </Sheet>
      )}
      <Toast
        text={toast}
        action={tell && tell.text === toast ? tell.act.word : see && see.text === toast ? t("dingSee") : goods && undo !== null && undo === toast ? t("undoButton") : undefined}
        onAction={() => {
          if (tell && tell.text === toast) return tell.act.go();
          if (goods && undo !== null && undo === toast) {
            setToast(null);
            setUndo(null);
            void turn("open");
            return;
          }
          const code = see?.code;
          const opened = page.orders.find((order) => order.code === code);
          if (opened?.hereAt && !opened.hereSeen) void moveOrder(opened.code, { do: "seen", here: opened.hereAt }).catch(() => {});
          setToast(null);
          setTab("orders");
          if (opened && !ordered.slice(0, drawn).some(order => order.code === code)) {
            change({ filter: "all", find: `#${opened.seq}`, place: "", slot: "" });
          }
          requestAnimationFrame(() => document.getElementById(`order-${code}`)?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "center" }));
        }}
      />
    </div>
  );
}

/** How often the merchant's page of a group buy looks for new orders. */
const LOOK_MS = 30_000;
const BULK_LIMIT = 200; // BULK_MAX in the Worker

const orderLabel = (order: Order): string => order.name || `#${order.seq}`;
/** Whose it is as it's handed over: who it's for, and who gives it, where it's a gift (送礼物, T158). */
const handLabel = (order: Order): string => (order.to?.name ? `${order.to.name} · ${t("giftBy", { name: order.name })}` : order.name);

/** 一起点 (T169): several people filled it: what goes in whose bag. */
function BagsNote({ order }: { order: Order }) {
  const bags = bagsOf(order);
  if (bags.length < 2) return null;
  return (
    <div class="gift-order bags-order">
      <IconPeople size={18} />
      <div class="fact">
        <strong>{t("pyOrder", { n: bags.length })}</strong>
        {bags.map(({ name, lines }, n) => (
          <span key={n}>{t("pyHad", { name: name || t("pyNth", { n: n + 1 }), goods: goodsSaid(lines) })}</span>
        ))}
      </div>
    </div>
  );
}

/** 送礼物 (T158): it's for somebody else: who, how to reach them, the card to write, what they asked for; and no price in it. */
function GiftNote({ to }: { to: PresentTo }) {
  return (
    <div class="gift-order">
      <IconPresent size={18} />
      <div class="fact">
        <strong>{to.name ? t("giftFor", { name: to.name }) : t("giftHid")}</strong>
        {to.phone && (
          <a class="link-btn" href={phoneLink(to.phone)} aria-label={t("giftCall", { phone: phoneText(to.phone) })}>
            {phoneText(to.phone)}
          </a>
        )}
        {to.words && <Lines text={t("giftCard", { words: to.words })} />}
        {to.note && <Lines text={t("orderNote", { note: to.note })} />}
        <span class="hint">{t("giftNoPrice")}</span>
      </div>
    </div>
  );
}

/** 催付款: its list, as the text for its group is written from (a shop's own goods are sold for ever: only who's still to pay). */
const owesOf = ({ offer, orders, talks }: Pick<MyOfferPage, "offer" | "orders" | "talks">): OwedList => ({
  id: offer.id, title: offer.kind === "store" ? "" : offer.title, quiet: offer.roster !== "names", whole: offer.kind !== "store",
  orders: orders.filter((order) => order.status !== "cancelled" && (order.paidAt !== null || dueOf(order) > 0)).sort((a, b) => a.seq - b.seq)
    .map((order) => ({ n: order.seq, name: order.name, tail: tailOf(order.phone), due: dueOf(order), weigh: order.final === null, paid: order.paidAt !== null, claimed: order.final !== null && !!talks?.[order.code]?.saidPaid, lines: order.lines })),
});

function GroupMessage({ text }: { text: string }) {
  const [copied, setCopied] = useState<boolean | null>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  async function copy() {
    const ok = await copyText(text);
    setCopied(ok);
    if (!ok) {
      field.current?.focus();
      field.current?.select();
    }
  }
  return (
    <>
      <div class="field"><textarea aria-label={t("groupPreview")} ref={field} readOnly rows={7} value={text} /></div>
      <button type="button" class="btn btn-primary btn-block" aria-live="polite" onClick={() => void copy()}>
        {copied ? <span class="copied-check"><IconCheck /></span> : <IconChat />}
        <span>{t(copied ? "groupCopied" : "copyGroup")}</span>
      </button>
      {copied === false && <p role="alert">{t("groupManual")}</p>}
    </>
  );
}

const chainWords = (page: MyOfferPage): ChainWords => ({
  closes: page.offer.kind === "store" ? t("storeOpen") : t("chainCloses", { when: whenText(page.offer.closesAt) }),
  // (定时开团: said while it's still to open)
  opens: page.offer.opensAt != null && page.now < page.offer.opensAt ? t("chainOpens", { when: whenText(page.offer.opensAt) }) : undefined,
  stops: (n) => t("chainStops", { n }),
  askTime: t("chainAskTime"),
  joined: (n) => t("chainJoined", { n }),
  least: (n) => t("chainLeast", { n }),
  perBuyer: (n) => t("chainPerBuyer", { n }),
  caseSize: (n) => t("chainCaseSize", { n }),
  caseShort: (n) => t("chainCaseShort", { n }),
  deals: (steps) => t("chainDeals", { list: steps.map(spendText).join(t("chainAnd")) }),
  sale: (was, until) => t("chainSale", { m: was, when: whenText(until) }),
  multi: (multi) => multiText(multi),
  and: t("chainAnd"),
  unit: Object.fromEntries(UNITS.map((unit) => [unit, unitName(unit)])) as Record<Unit, string>,
});
/** A word for the group chat that the goods are in: the group buy, the merchant's line, its link. */
const arrivedText = (page: MyOfferPage, link: string): string => [`【${page.shop.name}】${page.offer.title}`, t("arrivedChain"), page.offer.arrived?.note ?? "", t("arrivedChainLink", { link })].filter(Boolean).join("\n");

// A background refresh of the list is not evidence that someone opened this order.
function useSeenHere(order?: Order) {
  const code = order?.code;
  const here = order?.hereAt;
  const waiting = order && !order.hereSeen && !order.pickedAt && order.status !== "cancelled";
  useEffect(() => {
    if (code && here && waiting) void moveOrder(code, { do: "seen", here }).catch(() => {});
  }, [code, here, waiting]);
}

/**
 * At the pickup point: an order found by its code (scanned from the buyer's pickup code, or typed) or
 * by the last digits of its phone number, as its card, to mark it paid and handed over.
 */
const compactMoney = (amount: number) => money(amount).replace(/\.00$/, "");
const handAction = (order: Order, post: boolean) => t(post ? "markSent" : order.how === "delivery" ? "markDelivered" : "handOver");
const handStatus = (order: Order, post: boolean) => t(post ? "statSent" : order.how === "delivery" ? "statDelivered" : "statPicked");

/** As many of a name as are offered to choose from. */
const NAMED_MOST = 8;
function PickSheet({ page, first, placeName, busy, render, warning, onPaid, onPicked, onWeigh, onClose }: {
  page: MyOfferPage;
  first: string;
  placeName: (order: Order) => string;
  busy: boolean;
  render: (order: Order) => JSX.Element;
  warning: ReadonlyMap<string, string>;
  onPaid: (order: Order) => void;
  onPicked: (order: Order) => void;
  onWeigh: (order: Order) => void;
  onClose: () => void;
}) {
  const [typed, setTyped] = useState(first);
  const [choice, setChoice] = useState<string | null>(null);
  const [more, setMore] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  useAlike(typed);
  const search = (value: string) => {
    setTyped(value);
    setChoice(null);
    setMore(false);
  };
  const code = tidyOrderCode(typed);
  const digits = typed.replace(/[\s-]/g, "");
  // (by name too, for whoever may see them: one the shop wrote down itself, 记一单, may have no number)
  const names = page.orders.some(order => order.name);
  const named = names && (/\p{Script=Han}/u.test(typed) || /\p{L}{2}/u.test(typed)) ? page.orders.filter(order => order.status !== "cancelled" && [order.name, order.to?.name ?? ""].some(name => plainOf(name).includes(plainOf(typed.trim())))) : [];
  const found = ORDER_RE.test(code) && page.orders.some(order => order.code === code)
    ? page.orders.filter(order => order.code === code)
    : /^\d{4,}$/.test(digits)
      ? page.orders.filter(order => order.status !== "cancelled" && [order.phone, order.to?.phone].some(phone => phone?.endsWith(digits)))
      : named.length ? named.slice(0, NAMED_MOST) : null;
  const order = found?.length === 1 ? found[0] : found?.find(one => one.code === choice);
  useSeenHere(order);
  const identity = (one: Order) => [`#${one.seq}`, placeName(one), (named.length || !one.phone || one.to) && handLabel(one), one.phone && t("pickTail", { tail: one.phone.slice(-4) })].filter(Boolean).join(" · ");
  const post = !!order && wayOf(page, order.how, order.ruleId) === "post";
  return (
    <Sheet title={t("pickTitle")} onClose={onClose} footer={order && (
      <div class="pick-actions">
        {order.status === "cancelled" ? <strong>{t("statusCancelled")}</strong> : (
          <>
            {order.paidAt !== null && (
              <strong role="status" class="pick-paid"><IconCheck size={18} />{t("paidAmount", { amount: compactMoney(dueOf(order)) })}</strong>
            )}
            {order.final === null ? (
              <button type="button" class="btn btn-primary btn-block" disabled={busy} onClick={() => onWeigh(order)}>{t("weighFirst")}</button>
            ) : order.paidAt === null && (
              <button type="button" class="btn btn-primary btn-block" disabled={busy} onClick={() => onPaid(order)}>
                {t("markPaid", { amount: compactMoney(dueOf(order)) })}
              </button>
            )}
            {order.pickedAt !== null ? <strong role="status">{handStatus(order, post)}</strong> : order.final !== null && (
              <button type="button" class={order.paidAt ? "btn btn-primary btn-block" : "btn btn-quiet btn-block"} disabled={busy} onClick={() => onPicked(order)}>
                {order.paidAt ? handAction(order, post) : t(post ? "sendFirst" : order.how === "delivery" ? "deliverFirst" : "handFirst")}
              </button>
            )}
          </>
        )}
        <div class="row-between">
          <button type="button" class="link-btn" aria-expanded={more} onClick={() => setMore(!more)}>{t("orderMore")}</button>
          <button type="button" class="link-btn" disabled={busy} onClick={() => { search(""); input.current?.focus(); }}>{t("nextCustomer")}</button>
        </div>
      </div>
    )}>
      <label class="field">
        {!order && <span class="field-label">{t(names ? "pickLabelName" : "pickLabel")}</span>}
        <input ref={input} type="text" name="pick" aria-label={t(names ? "pickLabelName" : "pickLabel")} maxLength={12} autocomplete="off" autocapitalize="characters" value={typed} onInput={event => search(event.currentTarget.value)} />
        {!order && <span class="hint">{t("pickHint")}</span>}
      </label>
      {found && !order && (found.length ? (
        <>
          <p>{t(named.length ? "chooseNamed" : "choosePickup")}</p>
          {found.map(one => (
            <button type="button" key={one.code} class="btn btn-quiet" onClick={() => setChoice(one.code)}>
              {identity(one)} · {one.code} · {money(dueOf(one))}
            </button>
          ))}
        </>
      ) : <p class="hint">{t("pickNone")}</p>)}
      {order && (
        <>
          <h3>{identity(order)}</h3>
          {warning.has(order.code) && <p role="alert" class="problem">{warning.get(order.code)}</p>}
          {amountChanged(order) && <p class="problem">{changedBy(order.had?.cents, dueOf(order))}</p>}
          <ul class="sum-lines">
            {order.lines.map(line => (
              <li key={line.itemId}>
                {line.name} × {amountOf(line.unit, line.actual ?? line.qty)}
                <MealNote meal={line.meal} />
              </li>
            ))}
          </ul>
          <dl class="sums">
            <div class="sums-total"><dt>{t(order.final === null ? "dueEstimate" : "due")}</dt><dd>{money(dueOf(order))}</dd></div>
          </dl>
          {more && <ul class="orders">{render(order)}</ul>}
        </>
      )}
    </Sheet>
  );
}

/** Telling buyers the goods are in, with a line on when and where if there's one to say. */
function ArriveSheet({ first, busy, short, onSend, onClose }: { first: string; busy: boolean; /** 有一样不够 (T200): some of it didn't come, and those orders are changed before anybody's told */ short?: { coming: boolean; go: () => void }; onSend: (note: string) => void; onClose: () => void }) {
  const [note, setNote] = useState(first);
  return (
    <Sheet
      title={t("arrivedSheetTitle")}
      onClose={onClose}
      footer={
        <button type="button" class="btn btn-primary btn-block" aria-busy={busy} disabled={busy} onClick={() => onSend(note.trim())}>
          {t("arrivedSend")}
        </button>
      }
    >
      <label class="field">
        <span class="field-label">{t("arrivedNoteLabel")}</span>
        <textarea name="arrived-note" rows={3} maxLength={ARRIVED_NOTE_MAX} value={note} placeholder={t("arrivedNotePlaceholder")} onInput={(event) => setNote(event.currentTarget.value)} />
        <span class="hint">{t("arrivedNoteHint")}</span>
      </label>
      {short && (
        <button type="button" class="btn btn-quiet btn-block" aria-busy={short.coming ? "true" : undefined} onClick={short.go}>
          {t("neOpenFirst")}
        </button>
      )}
    </Sheet>
  );
}

/** The text for a group chat (src/engine/chain.ts), in the merchant's language. */
// (a shop's own goods: by their name in the reader's language, and taking orders any day rather than closing)
const chainOf = (page: MyOfferPage, link: string): string => chainText(page.offer.kind === "store" ? { ...page, offer: { ...page.offer, title: t("shopGoods") } } : page, page.shop.name, page.orders, link, chainWords(page), nowish());

/** A picture of the group buy to send on, or of any one of its goods: what can still be had. */
const onHand = (page: MyOfferPage) => page.items.filter((item) => (leftOf(item) ?? Infinity) >= item.least).map((item) => ({ ...item, left: true }));
const buyParts = (page: MyOfferPage, link: string): FlyerParts =>
  buyFlyer({ ...page, goods: onHand(page), orders: page.offer.roster === "off" ? 0 : page.orders.filter((order) => order.status !== "cancelled").length, link, from: "poster" });

function PosterSheet({ page, link, onClose }: { page: MyOfferPage; link: string; onClose: () => void }) {
  return (
    <PosterView
      name={page.offer.title}
      color={page.shop.look.color}
      onClose={onClose}
      goods={posterGoods(onHand(page), page, page.offer.closesAt, page.offer.id)}
      draw={() => flyerOf(buyParts(page, link))}
    />
  );
}

// (another shop chosen in this tab clears them itself: Desk.tsx)
window.addEventListener("storage", (event) => {
  if (event.key === "changle.session" || event.key === null) clearPacking();
  if (event.key === "tuan.myshop" && event.newValue) clearPacking(event.newValue);
});

/** 打印标签 (T142): a label for each bag, of one place or (`place` left out) of them all; the sheet is a script of its own. */
function LabelsButton({ page, place, tile = false }: { page: MyOfferPage; place?: PlaceTotal; tile?: boolean }) {
  const [part, setPart] = useState<typeof import("./LabelSheet") | null>(null);
  const [lost, setLost] = useState(false);
  const { coming, get } = useSoon(() => import("./LabelSheet"), !tile);
  return (
    <>
      <button type="button" class={tile ? "act" : "btn btn-quiet btn-sm"} aria-busy={coming} onClick={() => {
        setLost(false);
        get(setPart, () => setLost(true));
      }}>
        <IconPrint size={tile ? 24 : 18} />
        <span>{t("labelsButton")}</span>
      </button>
      {lost && <p class="problem" role="alert">{t("netDown")}</p>}
      {part && onBody(<part.LabelSheet page={page} place={place} onClose={() => setPart(null)} />)}
    </>
  );
}

const stopKey = (place: PlaceTotal) => place.how + ":" + place.id;
/** What's in a bag and where it goes, as it's put on paper. */
const paperLines = (order: Order) => (
  <>
    {order.lines.map((line) => <span key={line.itemId}>{line.name} × {amountOf(line.unit, line.qty)}</span>)}
    {order.how === "delivery" && order.address && <span>{order.address}</span>}
    {[order.note, order.to?.note, order.to?.words].map((words, n) => words && <span key={n}>{n === 2 ? t("giftCard", { words }) : t("orderNote", { note: words })}</span>)}
  </>
);

function PackingList({ page, now }: { page: MyOfferPage; now: number }) {
  const { places } = page.summary;
  const [chosen, choose] = useState("");
  const place = places.find(p => stopKey(p) === chosen) ?? places[0];
  const way = (p: PlaceTotal) => wayOf(page, p.how, p.id);
  const label = (p: PlaceTotal) => {
    const single = p.how === "delivery" && !places.some(other => other !== p && way(other) === way(p));
    return `${single ? t(way(p)) : p.name} ${p.orders}`;
  };
  const orders = ordersAt(page, place.how, place.id);
  const [packed, setPacked] = useState(() => packingFor(page.shop.slug, page.offer, now));
  useEffect(() => {
    setPacked(packingFor(page.shop.slug, page.offer, now));
  }, [page]);
  const done = (order: Order) => packed.ticks[order.code] === order.rev;
  const count = orders.filter(done).length;
  const cursor = useRef("");
  function nextBag() {
    const start = orders.findIndex(o => o.code === cursor.current) + 1;
    const next = orders.slice(start).concat(orders.slice(0, start)).find(o => !done(o));
    if (next) document.getElementById("pack-" + next.code)?.focus();
  }
  return (
    <section class="panel">
      {page.offer.kind === "store" && <p class="hint">{t("sheetPending", { n: page.summary.orders })}</p>}
      <div class="pack-stops" role="group" aria-label={t("placeLabel")}>
        {places.map(p => (
          <button key={stopKey(p)} class="seg-btn" type="button" aria-pressed={p === place} onClick={() => choose(stopKey(p))}>
            {label(p)}
          </button>
        ))}
      </div>
      <label class="field pack-select">
        <span class="field-label">{t("placeLabel")}</span>
        <select value={stopKey(place)} onChange={event => choose(event.currentTarget.value)}>
          {places.map(p => <option key={stopKey(p)} value={stopKey(p)}>{label(p)}</option>)}
        </select>
      </label>
      <div>
        <div class="row-between">
          <h2 class="panel-title">{t(way(place))} · {place.name}</h2>
          <span class="hint">{t("placeOrders", { n: place.orders })} · {money(dueAll(orders))}</span>
        </div>
        <p class="hint" role="status">{t(packed.temporary ? "packVisit" : "packDevice")}</p>
      </div>
      <strong class="pack-total">
        {stopQuantities(place).map(([unit, qty]) => amountOf(unit, qty)).join(" · ")}
      </strong>
      <ul class="sum-lines">
        {place.items.map(item => (
          <li key={item.itemId + ":" + item.name}>
            <span>
              {item.name}
              <MealNote meal={item.meal} />
            </span>
            <span>{amountOf(item.unit, item.qty)}</span>
          </li>
        ))}
      </ul>
      <div class="row">
        <CopyButton key={stopKey(place)} text={placeText(page, place)} label={t("copySheet")} />
        <PrintButton
          of={() => ({
            title: `${t(way(place))} · ${place.name}`,
            line: [page.shop.name, page.offer.kind === "store" ? t("shopGoods") : page.offer.title, t("placeOrders", { n: place.orders })].join(" · "),
            parts: [
              { title: t("paperAll"), rows: place.items.map((item) => ({ key: `${item.itemId}:${item.name}`, what: item.name, more: item.meal?.length ? mealText(item.meal) : "", much: amountOf(item.unit, item.qty) })) },
              { title: t("tabPlaces"), ticks: true, rows: orders.map((order) => ({ key: order.code, what: `#${order.seq} ${handLabel(order)} ${orderPhone({ ...order, ...comesFor(order) }, true)}`, more: paperLines(order), much: order.to ? t("giftNoPrice") : order.paidAt === null ? t("paperOwes", { m: money(dueOf(order)) }) : t("paperPaid") })) },
            ],
          })}
        />
        <LabelsButton page={page} place={place} />
      </div>
      <ol class="who">
        {orders.map(order => (
          <li key={order.code} data-packed={done(order) || undefined}>
            <div class="row-between">
              <strong>#{order.seq}</strong>
              <button type="button" class="btn btn-quiet btn-sm" id={"pack-" + order.code} aria-label={`${t("packDone")} #${order.seq}`}
                aria-pressed={done(order)} disabled={packed.expired} onFocus={() => { cursor.current = order.code; }}
                onClick={() => {
                  cursor.current = order.code;
                  setPacked(packingFor(page.shop.slug, page.offer, now, order));
                }}>
                {done(order) && <span aria-hidden="true">✓</span>}
                {t("packDone")}
              </button>
            </div>
            <div class="who-what">
              <strong>{handLabel(order)} <span class="hint">{orderPhone({ ...order, ...comesFor(order) }, true)}</span></strong>
              {order.lines.map(line => <span key={line.itemId}>{line.name} ×{amountOf(line.unit, line.qty)}</span>)}
              {order.how === "delivery" && order.address && <span class="hint">{order.address}</span>}
              {order.note && <span>{t("orderNote", { note: order.note })}</span>}
              {order.to?.note && <span>{t("orderNote", { note: order.to.note })}</span>}
              {order.to && <span>{[order.to.words && t("giftCard", { words: order.to.words }), t("giftNoPrice")].filter(Boolean).join(" · ")}</span>}
              {!done(order) && packed.ticks[order.code] != null && <strong role="status">{t("packCheck")}</strong>}
            </div>
          </li>
        ))}
      </ol>
      <div class="row-between pack-foot">
        <div role="status"><strong key={count}>{t("packProgress", { done: count, total: orders.length })}</strong></div>
        <button type="button" class="btn btn-primary btn-sm" disabled={count === orders.length} onClick={nextBag}>{t("packNext")}</button>
      </div>
    </section>
  );
}

/** A shop's own goods as their sheets count them: the orders still to hand over, and their sums. */
function pendingOf(page: MyOfferPage): MyOfferPage {
  const orders = page.orders.filter((order) => order.pickedAt === null);
  return { ...page, orders, summary: summarize(page, orders) };
}

const csvWords = (): CsvWords => ({
  headers: t("csvHeaders").split(","),
  taxes: t("csvTaxHeaders").split(","),
  status: { new: t("statFresh"), confirmed: t("doneConfirm"), cancelled: t("statusCancelled") },
  how: { pickup: t("pickup"), delivery: t("delivery"), post: t("post") },
  unit: Object.fromEntries(UNITS.map((unit) => [unit, unitName(unit)])) as Record<Unit, string>,
  yes: t("csvYes"),
});

/** Save the orders as a spreadsheet (CSV, which Excel, Numbers and Google Sheets open): "本周大米团 订单 2026-11-14.csv". */
function download(page: MyOfferPage) {
  saveCsv(`${page.offer.title.trim().slice(0, 60)} ${t("csvFile")} ${vancouverClock(page.now).slice(0, 10)}.csv`, ordersCsv(page, page.orders, csvWords()));
}

function changedLine(row: AmountChange): string {
  return t("reconChanged", { before: money(row.expectedDue), after: money(row.due) });
}

function OrderCard({
  detail,
  whole,
  headed,
  order,
  warning,
  place,
  exact,
  post,
  repeat,
  joined,
  brought,
  note,
  issue,
  onIssue,
  talk,
  talkComing,
  onTalk,
  onSteps,
  onBill,
  pick,
  notice,
  handle,
  onTrack,
  busy,
  onConfirm,
  onPaid,
  onReceived,
  onPicked,
  onWeigh,
  onCancel,
  onShort,
  shortComing,
  onGaveBack,
  came,
  here,
  now,
}: {
  detail: boolean;
  /** on a page of its own: everything it can do is out */
  whole: boolean;
  /** in the list by time: its time stands over it already */
  headed: boolean;
  order: BookedOrder;
  warning?: string;
  place: string;
  /** 门牌 (T111): where exactly it's picked up is told on its buyer's ticket, once it's confirmed */
  exact: boolean;
  /** sent by post: handed over is sent */
  post: boolean;
  /** how many orders its buyer placed at this shop before it, still standing */
  repeat: number;
  /** 拼单: the name on the order whose link it came from, or null; how many that stand came from its own */
  joined: string | null;
  brought: number;
  /** 顾客备注和标签: the shop's word about its number, or null */
  note: CustomerNote | null;
  /** 订单有问题: the problem its buyer raised, or null; and opening the sheet that answers it */
  issue: Issue | null;
  /** 订单有问题: only with the right to cancel and refund. */
  onIssue?: () => void;
  /** 订单留言 (T144): where the writing on it stands, or null for none; its sheet, for whoever works the orders, and whether that's on its way */
  talk: TalkState | null;
  talkComing: boolean;
  onTalk?: () => void;
  /** 订单动态: opening its timeline */
  onSteps: () => void;
  onBill: () => void;
  /** 订单批量操作: picked or not, while picking; null when not */
  pick: { locked: boolean; on: boolean; set: (on: boolean) => void } | null;
  /** a delivery with its tracking number: the words to send its buyer, or null */
  notice: string | null;
  handle: boolean;
  onTrack: () => void;
  busy: boolean;
  onConfirm: () => void;
  onPaid: () => void;
  onReceived: () => void;
  onPicked: () => void;
  onWeigh: () => void;
  onCancel?: () => void;
  /** 有一样没货了 (T198): saying what ran out, till it's handed over; and that what was too much has been given back */
  onShort?: () => void;
  shortComing: boolean;
  onGaveBack?: () => void;
  /** it came in while the page was open (ringed until it's confirmed) */
  came: boolean;
  /** 我到了: its buyer is waiting at the pickup point: since when, and the line they added; or null */
  here: { at: number; note: string } | null;
  now: number;
}) {
  const [expanded, setExpanded] = useState(false);
  // 有一样没货了 (T198): about to say the money's been given back
  const [gave, setGave] = useState(false);
  useEffect(() => {
    if (!gave) return;
    const timer = setTimeout(() => setGave(false), 4000);
    return () => clearTimeout(timer);
  }, [gave]);
  // in the list it's brief (T137), as a card of 订单 is: who, what, where, what it comes to and what's next; 更多 has the rest
  const listed = !detail && !whole;
  const brief = listed && !expanded;
  const slot = slotOf(order);
  const gone = order.status === "cancelled";
  const byWeight = order.lines.some((line) => weighed(line.unit));
  const amount = compactMoney(dueOf(order));
  // (weighed again after it was paid for, T204: only the difference is still to come, or to go back)
  const still = stillToCome(order);
  const Where = detail ? "h3" : "h2";
  const wait = t(post ? "sendFirst" : order.how === "delivery" ? "deliverFirst" : "handFirst");
  // 我付好了 (T150): they say so, and it isn't marked; when that's the last they wrote, it's looked for, not read
  const claims = !gone && order.paidAt === null && !!talk?.saidPaid;
  const onlyPaid = !gone && !!talk?.last && !talk.last.byShop && talk.last.ready === "paid";
  const unread = !!talk?.fresh && !(onlyPaid && order.paidAt !== null);
  return (
    <li id={detail ? undefined : `order-${order.code}`} class={`order${gone ? " order-gone" : order.status === "confirmed" ? " order-ok" : " order-new"}${here ? " order-waiting" : ""}`} data-came={came && order.status === "new" ? "" : undefined}>
      <div class={pick ? "order-head order-head-pick" : "order-head"}>
        {pick && (
          <label class="cust-pick order-pick">
            <input type="checkbox" disabled={busy || pick.locked} checked={pick.on} aria-label={t("bulkPick", { n: order.seq, name: orderLabel(order) })} onChange={(event) => pick.set(event.currentTarget.checked)} />
            <span class="tick" aria-hidden="true">
              <IconCheck size={14} />
            </span>
          </label>
        )}
        {!whole && <span class="order-n">{!order.name && "#"}{order.seq}</span>}
        <div class="order-who">
          {/* (on its own page, its name is the page's) */}
          {!whole && (order.name || order.phone) && <strong>{order.name || `···· ${order.phone.slice(-4)}`}</strong>}
          {here && (
            <span class="order-here">
              <span class="here-dot" aria-hidden="true" />
              {now - here.at < 60_000 ? t("hereBadgeJust") : t("hereBadge", { n: Math.floor((now - here.at) / 60_000) })}
            </span>
          )}
          {repeat > 0 && <span class="order-again">{t("repeatBuyer", { n: repeat + 1 })}</span>}
          {joined && <span class="order-again">{t("joinedBy", { name: joined })}</span>}
          {brought > 0 && <span class="order-again">{t("brought", { n: brought })}</span>}
          {note && note.tags.length > 0 && (
            <span class="cust-tags">
              {note.tags.map((tag) => (
                <span key={tag} class="cust-tag">
                  {tag}
                </span>
              ))}
            </span>
          )}
          {note?.note && <span class="cust-note">{note.note}</span>}
          <span class="hint">
            {order.code} · {whenText(order.createdAt)}
          </span>
        </div>
        <div class="order-state">
          {listed && (
            <strong class="order-due">
              {order.final === null && "≈ "}
              {money(dueOf(order))}
            </strong>
          )}
          <span class={`chip${gone ? " chip-bad" : order.status === "confirmed" ? " chip-good" : " chip-new"}`}>{t(gone ? "statusCancelled" : order.status === "confirmed" ? "doneConfirm" : "statFresh")}</span>
        </div>
      </div>
      {/* 我到了: how its buyer said to find them */}
      {here?.note && <p class="order-here-note">{here.note}</p>}

      {/* 我付好了 (T150): what they say, till the shop has marked it */}
      {claims && (
        <p class="wb-claimed">
          <span>{t("wbClaimed", { when: saidAt(talk!.saidPaid!) })}</span>
          {onTalk && (
            <button type="button" class="link-btn" aria-busy={talkComing ? "true" : undefined} onClick={onTalk}>
              {t("wbNotSeen")}
            </button>
          )}
        </p>
      )}
      {/* 订单留言: the last of it; in the list, only what nobody here has read */}
      {onTalk && talk?.last && (unread || !brief) && !(claims && onlyPaid) && (
        <TalkStrip who={unread ? t("saidPart") : talk.last.byShop ? t("saidYou") : orderLabel(order)} last={talk.last} fresh={unread} busy={talkComing} none={t("saidHid")} onOpen={onTalk} />
      )}

      {!brief && (order.phone.length > 4 || order.wechat || (onTalk && !talk?.last)) && <div class="row">
        {order.phone.length > 4 && (
          <a class="btn btn-quiet btn-sm" href={phoneLink(order.phone)} aria-label={t("callPhone", { name: orderLabel(order), phone: phoneText(order.phone) })}>
            <IconPhone />
            {phoneText(order.phone)}
          </a>
        )}
        {onTalk && !talk?.last && (
          <button type="button" class="btn btn-quiet btn-sm" aria-busy={talkComing ? "true" : undefined} aria-label={t("saidOpen", { name: orderLabel(order) })} onClick={onTalk}>
            <IconTalk />
            {t("saidWrite")}
          </button>
        )}
        {order.wechat && <CopyButton text={order.wechat} label={t("copyWechat", { id: order.wechat })} />}
      </div>}

      {/* 订单有问题: what its buyer said went wrong, and what the shop answered */}
      {issue && (
        <div class="issue" data-open={issue.closed ? undefined : ""}>
          <div class="issue-top">
            <span class={`chip ${issue.closed ? "chip-good" : "chip-bad"}`}>{t(issue.closed ? "issueChipClosed" : "issueChipOpen")}</span>
            {onIssue && (
              <button type="button" class="btn btn-quiet btn-sm" disabled={busy} onClick={onIssue}>
                {t(issue.repliedAt === null ? "issueAnswer" : "issueAnswerEdit")}
              </button>
            )}
          </div>
          <IssueSaid code={handle ? order.code : undefined} issue={issue} lines={order.lines} name={orderLabel(order)} />
          <IssueAnswered issue={issue} mine />
        </div>
      )}

      <div class={brief ? "order-facts" : undefined}>
      <div class="fact">
        <Where>
          {t(post ? "post" : order.how)} · {place}
        </Where>
        {/* 预约时间: the time the buyer booked */}
        {!brief && order.point?.address && <Lines text={order.point.address} />}
        {exact && !gone && order.pickedAt === null && (order.status === "new" || detail || whole) && <p class="hint">{t(order.status === "new" ? "doorNotYet" : "doorTold")}</p>}
        {!slot && (order.point?.hours || order.rule?.hours) && <p class="hint">{order.point?.hours || order.rule?.hours}</p>}
        {slot && !(brief && headed) && (
          <p class="order-slot">
            <IconClock size={14} />
            {slotWords(slot)}
          </p>
        )}
        {order.address &&
          (brief ? (
            <CopyButton
              text={order.address}
              label={`${t("copyAddress")} ${order.address}`}
              class="order-address"
              body={(done) => (
                <>
                  <span class="lines">{order.address}</span>
                  {done ? <IconCheck size={18} /> : <IconCopy />}
                </>
              )}
            />
          ) : (
            <Copyable text={order.address} label={t("copyAddress")} />
          ))}
        {order.how === "delivery" && order.track && <p class="hint">{t("trackShown", { track: order.track })}</p>}
        {order.note && <Lines text={t("orderNote", { note: order.note })} />}
        {!gone && order.pickedAt === null && order.ifOut && <p class="hint">{t(IF_OUT_WORDS[order.ifOut])}</p>}
        {order.to && <GiftNote to={order.to} />}
        {order.party && <BagsNote order={order} />}
      </div>
      {/* (订单留言, T144: two ways to reach them at the most; one who left their WeChat has the message under 更多) */}
      {brief && onTalk && !unread && !order.wechat && (
        <button type="button" class="icon-btn" aria-label={t("saidOpen", { name: orderLabel(order) })} aria-busy={talkComing ? "true" : undefined} onClick={onTalk}>
          <IconTalk />
        </button>
      )}
      {brief && order.wechat && <CopyButton text={order.wechat} label={t("copyWechat", { id: order.wechat })} class="icon-btn" body={(done) => (done ? <IconCheck size={20} /> : <IconChat />)} />}
      {brief && order.phone.length > 4 && (
        <a class="icon-btn" href={phoneLink(order.phone)} aria-label={t("callPhone", { name: orderLabel(order), phone: phoneText(order.phone) })}>
          <IconPhone size={20} />
        </a>
      )}
      </div>

      <ul class="sum-lines">
        {order.lines.map((line) => (
          <li key={line.itemId}>
            <span>
              {line.name}{" "}
              <span class="hint">
                × {amountOf(line.unit, line.qty)}
                {line.actual !== null && ` · ${t("weighed", { w: amountOf(line.unit, line.actual) })}`}
              </span>
            </span>
            {!brief && <span>{money(lineAmount(line.price, line.actual ?? line.qty))}</span>}
          </li>
        ))}
      </ul>
      {!brief && <dl class="sums">
        {order.fee > 0 && (
          <div>
            <dt>{t(post ? "postFee" : "fee")}</dt>
            <dd>{money(order.fee)}</dd>
          </div>
        )}
        <DealLines deals={order.deals} />
        {/* 税和小费 (T73) */}
        <TaxLines gst={order.gst} pst={order.pst} tip={order.tip} rates={order.rates} />
        {/* 退款入账: what the shop gave back for a problem with it comes off what's due */}
        {order.refunded > 0 && (
          <div class="sums-saved">
            <dt>{t("orderRefunded")}</dt>
            <dd>−{money(order.refunded)}</dd>
          </div>
        )}
        <div class="sums-total">
          <dt>{t(order.final === null ? "dueEstimate" : "due")}</dt>
          <dd>{money(dueOf(order))}</dd>
        </div>
      </dl>}

      {/* 有一样没货了 (T198): what was changed, and what's to be given back till it has been */}
      {order.short && !gone && !brief && (
        <p class="hint">
          {t("soChanged", { what: order.short.lines.map(({ name, now: left, unit, put }) => `${name} ${left ? `× ${amountOf(unit, left)}` : t("soNone")}${put ? ` → ${put.name} × ${amountOf(put.unit, put.qty)}` : ""}`).join(t("soAnd")) })}
        </p>
      )}
      {owesBack(order) > 0 && (
        <p class="wb-claimed wb-owes">
          <span>{t("soOwes", { m: money(owesBack(order)) })}</span>
          {/* (its buyer is told at once, so it's asked twice) */}
          {onGaveBack && (
            <button type="button" class="link-btn" disabled={busy} data-sure={gave ? "" : undefined} onClick={() => (gave ? onGaveBack() : setGave(true))}>
              {t(gave ? "soGaveSure" : "soGaveBack")}
            </button>
          )}
        </p>
      )}
      {!detail && warning && <p role="alert" class="problem">{warning}</p>}
      {!gone && amountChanged(order) && <p class="problem">{changedBy(order.had?.cents, dueOf(order))}</p>}
      {(!gone || listed) && (
        <div class="order-acts">
          <div class="row">
            {gone ? null : handle ? (
              <>
                {order.status === "new" && (
                  <button type="button" class="btn btn-primary btn-sm" disabled={busy} onClick={onConfirm}>
                    {t("confirm")}
                  </button>
                )}
                {!detail && (order.paidAt !== null ? (
                  <span class="pick-paid"><IconCheck size={18} />{brief ? t("statPaid") : t("paidAmount", { amount })}</span>
                ) : order.final !== null && (
                  <button type="button" class={claims && order.status !== "new" ? "btn btn-primary btn-sm" : "btn btn-quiet btn-sm"} disabled={busy} aria-label={brief && still === null ? `${t("markPaidNow")} ${amount}` : undefined} onClick={onPaid}>
                    {still !== null && still !== 0 ? (still < 0 ? t("soGaveBack") : t("wbGot", { m: money(still) })) : brief ? t("markPaidNow") : t("markPaid", { amount })}
                  </button>
                ))}
                {!detail && (order.pickedAt !== null ? (
                  <span class="chip chip-good">{handStatus(order, post)}</span>
                ) : order.final !== null && (
                  <button type="button" class="btn btn-quiet btn-sm" disabled={busy} aria-label={brief && !order.paidAt ? wait : undefined} onClick={onPicked}>
                    {order.paidAt ? handAction(order, post) : brief ? t(post ? "sendNow" : order.how === "delivery" ? "deliverNow" : "handNow") : wait}
                  </button>
                ))}
                {post && order.pickedAt !== null && (
                  <button type="button" class="btn btn-quiet btn-sm" aria-pressed={!!order.receivedAt} disabled={busy || !!order.receivedAt} onClick={onReceived}>
                    {order.receivedAt && <IconCheck size={18} />}
                    {t("statReceived")}
                  </button>
                )}
                {/* (a round the shop drives itself has a number only now and then: under 更多) */}
                {order.how === "delivery" && (post || !brief) && (
                  <button type="button" class="btn btn-quiet btn-sm" disabled={busy} onClick={onTrack}>
                    {t(order.track ? "trackButton" : "trackAdd")}
                  </button>
                )}
                {notice && <CopyButton text={notice} label={t("trackCopyNote")} />}
                {byWeight && (
                  <button type="button" class="btn btn-quiet btn-sm" disabled={busy} onClick={onWeigh}>
                    {t(order.final === null ? "weighFirst" : "weigh")}
                  </button>
                )}
              </>
            ) : (
              <>
                {order.paidAt !== null && <span class="chip chip-good">{t("statPaid")}</span>}
                {order.pickedAt !== null && <span class="chip chip-good">{handStatus(order, post)}</span>}
              </>
            )}
          </div>
          {listed && (
            <button type="button" class="icon-btn" aria-label={t("orderMore")} aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
              <IconDots />
            </button>
          )}
        </div>
      )}
      {(detail || whole || expanded) && (
        <div class="row">
          {!gone && order.final !== null && (
            <button type="button" class="btn btn-quiet btn-sm" onClick={onBill}>{t(order.paidAt === null ? "orderBill" : "orderReceiptMake")}</button>
          )}
          {!gone && onShort && (
            <button type="button" class="btn btn-quiet btn-sm" disabled={busy} aria-busy={shortComing ? "true" : undefined} onClick={onShort}>{t("soGo")}</button>
          )}
          {!gone && handle && order.paidAt !== null && (
            <button type="button" class="btn btn-quiet btn-sm" disabled={busy} onClick={onPaid}>{t("undoPaid")}</button>
          )}
          {!gone && handle && order.pickedAt !== null && !order.receivedAt && (
            <button type="button" class="btn btn-quiet btn-sm" disabled={busy} onClick={onPicked}>{t("undoHand")}</button>
          )}
          {!gone && onCancel && (
            <button type="button" class="link-btn danger" disabled={busy} onClick={onCancel}>
              {t("cancel")}
            </button>
          )}
          <button type="button" class="link-btn order-steps" onClick={onSteps}>
            <IconClock size={16} />
            {t("stepsOpen")}
          </button>
        </div>
      )}
    </li>
  );
}

/** 万一没货 (T199): what they said they'd like then. */
const IF_OUT_WORDS: Record<Exclude<IfOut, "">, Key> = { drop: "ifOutDrop", swap: "ifOutSwap", cancel: "ifOutCancel" };

/** 订单动态: a step in words: who did what ("团长 确认了订单", "顾客下单"); `post`: handed over is sent. */
function stepWords(step: Step, post: boolean): string {
  const name = step.name || t("stepSomeone");
  switch (step.kind) {
    case "placed":
      return step.who === "shop" ? t("stepWritten", { name }) : t("stepPlaced");
    case "changed":
      return t("stepChanged");
    case "confirmed":
      return t("stepConfirmed", { name });
    case "paid":
      return t("stepPaid", { name });
    case "unpaid":
      return t("stepUnpaid", { name });
    case "picked":
      return t(post ? "stepSent" : "stepPicked", { name });
    case "out":
      return t("stepOut", { name });
    case "unpicked":
      return t(post ? "stepUnsent" : "stepUnpicked", { name });
    case "track":
      return step.note ? t("stepTrack", { name, track: step.note }) : t("stepTrackOff", { name });
    case "weighed":
      return t("stepWeighed", { name });
    case "short":
      return t("stepShort", { name, what: step.note });
    case "back":
      return t("stepBack", { name, m: money(Number(step.note) || 0) });
    case "cancelled":
      return step.who === "buyer" ? t("stepCancelledBuyer") : t("stepCancelled", { name });
    case "issue":
      return t("stepIssue", { kind: issueKindWord(step.note) });
    case "answered":
      return /^\d+$/.test(step.note) ? t("stepAnsweredBack", { name, amount: money(Number(step.note)) }) : t("stepAnswered", { name });
    case "settled":
      return t("stepSettled", { name });
    case "reviewed":
      return /^[1-5]$/.test(step.note) ? t("stepReviewed", { n: Number(step.note) }) : t("stepReviewedPlain");
    case "here":
      return step.note ? t("stepHereNote", { note: step.note }) : t("stepHere");
  }
}

/** 订单动态: an order's timeline, read when it's opened: each step with when, the oldest first; the shop's own steps marked from its buyer's. */
function StepsSheet({ order, post, onClose }: { order: Order; post: boolean; onClose: () => void }) {
  useSeenHere(order);
  const [steps, setSteps] = useState<Step[] | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  useEffect(() => {
    let gone = false;
    getOrderSteps(order.code)
      .then((got) => gone || setSteps(got.steps))
      .catch((e) => gone || setProblem(t(failWord(e))));
    return () => {
      gone = true;
    };
  }, [order.code]);
  return (
    <Sheet title={t("stepsTitle", { n: order.seq, name: orderLabel(order) })} onClose={onClose}>
      {problem ? (
        <p class="problem" role="alert">
          {problem}
        </p>
      ) : !steps ? (
        <Skeleton />
      ) : (
        <>
          <ol class="timeline-steps">
            {steps.map((step, at) => (
              <li key={`${step.at}:${at}`} class="timeline-step" data-who={step.who}>
                <span class="timeline-dot" aria-hidden="true" />
                <span class="timeline-said">
                  <span>{stepWords(step, post)}</span>
                  <span class="hint">{whenText(step.at)}</span>
                </span>
              </li>
            ))}
          </ol>
          {steps.some((step) => step.who === "shop" && !step.name) && <p class="hint">{t("stepsOld")}</p>}
        </>
      )}
    </Sheet>
  );
}

/** What the scale said, for each thing in the order sold by weight. Empty means not weighed yet. */
/**
 * 订单有问题: the shop's answer to an order's problem: a few words, what it gave back (a note for
 * both sides: no more than the order came to; the money goes however the shop pays it), and whether
 * the problem is settled.
 */
function IssueAnswerSheet({ handle, order, issue, busy, onSave, onClose }: { handle: boolean; order: Order; issue: Issue; busy: boolean; onSave: (answer: IssueAnswer) => void; onClose: () => void }) {
  const [reply, setReply] = useHalfway(`fix.${order.code}`, issue.reply);
  const [back, setBack] = useState(issue.refund === null ? "" : centsText(issue.refund));
  const [closed, setClosed] = useState(issue.closed);
  const [problem, setProblem] = useState<string | null>(null);
  // (no more than the order came to before anything was given back)
  const due = grossOf(order);
  function save() {
    const refund = back.trim() ? cents(back) : null;
    if (back.trim() && (refund === null || refund < 1 || refund > due)) return setProblem(t("issueRefundBad", { max: money(due) }));
    if (!reply.trim() && refund === null && !closed) return setProblem(t("issueAnswerEmpty"));
    onSave({ reply, refund, closed });
  }
  return (
    <Sheet
      title={t("issueAnswerTitle", { n: order.seq, name: orderLabel(order) })}
      onClose={onClose}
      footer={
        <button type="button" class="btn btn-primary btn-block" aria-busy={busy} disabled={busy} onClick={save}>
          {t("issueSave")}
        </button>
      }
    >
      <div class="issue">
        <IssueSaid code={handle ? order.code : undefined} issue={issue} lines={order.lines} name={orderLabel(order)} />
      </div>
      <label class="field">
        <span class="field-label">{t("issueReplyField")}</span>
        <textarea name="issue-reply" rows={3} maxLength={ISSUE_REPLY_MAX} placeholder={t("issueReplyHint")} value={reply} onInput={(event) => setReply(event.currentTarget.value)} />
      </label>
      <label class="field">
        <span class="field-label">{t("issueRefundField")}</span>
        <input
          type="text"
          name="issue-refund"
          inputMode="decimal"
          maxLength={9}
          autocomplete="off"
          placeholder="0.00"
          value={back}
          aria-invalid={problem !== null && back.trim() !== "" ? "true" : undefined}
          onInput={(event) => {
            setBack(event.currentTarget.value);
            setProblem(null);
          }}
        />
        <span class="hint">{t("issueRefundHint", { max: money(due) })}</span>
      </label>
      <label class="choice choice-tick">
        <input type="checkbox" name="issue-closed" checked={closed} onChange={(event) => setClosed(event.currentTarget.checked)} />
        <span class="tick" aria-hidden="true">
          <IconCheck size={14} />
        </span>
        <span>{t("issueClosedField")}</span>
      </label>
      {problem && (
        <p class="problem" role="alert">
          {problem}
        </p>
      )}
    </Sheet>
  );
}

/** A delivery's tracking number and carrier, written once it's sent (or taken off). */
function Track({ order, busy, onSave, onClose }: { order: Order; busy: boolean; onSave: (track: string) => void; onClose: () => void }) {
  const [typed, setTyped] = useState(order.track);
  return (
    <Sheet
      title={t("trackTitle", { name: orderLabel(order) })}
      onClose={onClose}
      footer={
        <div class="row">
          {order.track && (
            <button type="button" class="btn btn-quiet" disabled={busy} onClick={() => onSave("")}>
              {t("trackClear")}
            </button>
          )}
          <button type="button" class="btn btn-primary grow" aria-busy={busy} disabled={busy || !typed.trim()} onClick={() => onSave(typed.trim())}>
            {t("trackSave")}
          </button>
        </div>
      }
    >
      <label class="field">
        <span class="field-label">{t("trackField")}</span>
        <input type="text" name="track" maxLength={TRACK_MAX} autocomplete="off" autocapitalize="characters" data-autofocus="" value={typed} onInput={(event) => setTyped(event.currentTarget.value)} />
        <span class="hint">{t("trackHint")}</span>
      </label>
    </Sheet>
  );
}

function Weigh({ order, busy, onSave, onClose }: { order: Order; busy: boolean; onSave: (lines: { itemId: string; actual: number | null }[]) => void; onClose: () => void }) {
  useLang();
  const gramsError = t("weighBadGrams", { max: quantity("g", WEIGHT_MAX) });
  const lines = order.lines.filter((line) => weighed(line.unit));
  const [typed, setTyped] = useState<Record<string, string>>(() => Object.fromEntries(lines.map((line) => [line.itemId, line.actual === null ? "" : quantity(line.unit, line.actual)])));
  /** thousandths of the price unit, null for empty, NaN for something that isn't a weight */
  const read = (unit: Unit, text: string): number | null => {
    const tidy = text.trim().replace(",", ".");
    if (!tidy) return null;
    const valid = unit === "g" ? /^\d{1,5}(\.\d?)?$/ : /^\d{1,3}(\.\d{0,3})?$/;
    if (!weighed(unit) || !valid.test(tidy)) return NaN;
    const qty = weightOf(unit, Number(tidy));
    return qty > WEIGHT_MAX ? NaN : qty;
  };
  const weights = lines.map((line) => ({ itemId: line.itemId, actual: read(line.unit, typed[line.itemId] ?? "") }));
  const bad = weights.some((weight) => Number.isNaN(weight.actual));
  const preview = bad ? null : weighPreview(order, weights);
  const showSubtotal = order.lines.length > 1 || order.fee > 0 || order.off > 0 || order.refunded > 0;
  return (
    <Sheet
      title={t("weighTitle", { name: orderLabel(order) })}
      onClose={onClose}
      footer={
        <button type="button" class="btn btn-primary btn-block" aria-busy={busy} disabled={busy || bad} onClick={() => onSave(weights)}>
          {t("weighSave")}
        </button>
      }
    >
      {lines.map((line, index) => {
        const { actual } = weights[index];
        const wrong = Number.isNaN(actual);
        return (
          <label class="field" key={line.itemId}>
            <span class="field-label">
              {line.name} · {t("weighOrdered", { w: amountOf(line.unit, line.qty) })}
            </span>
            <span class="hint">{t("weighHint", { unit: line.unit })}</span>
            <input type="text" name={`w-${line.itemId}`} inputMode="decimal" maxLength={line.unit === "g" ? undefined : 7} autocomplete="off" placeholder={line.unit} value={typed[line.itemId] ?? ""} aria-invalid={wrong ? "true" : undefined} onInput={(event) => setTyped({ ...typed, [line.itemId]: event.currentTarget.value })} />
            {wrong ? <span class="problem">{line.unit === "g" ? gramsError : t("weighBad")}</span> : showSubtotal && actual !== null && <span class="hint">{money(lineAmount(line.price, actual))}</span>}
          </label>
        );
      })}
      <div role="status" class="weigh-preview">
        {preview && (
          <>
            <p class="hint">{t("weighCheckout", { m: money(preview.checkout) })}</p>
            <strong key={preview.due}>
              {t(preview.estimate ? "weighEstimate" : "weighDue", {
                m: money(preview.due),
                delta: (preview.delta > 0 ? "+" : "") + money(preview.delta),
              })}
            </strong>
          </>
        )}
      </div>
    </Sheet>
  );
}

/** How far along (paid, picked up) as a thin bar under the count. */
const Bar = ({ part, of }: { part: number; of: number }) => <span class="stat-bar" style={{ "--fill": of ? part / of : 0 }} />;

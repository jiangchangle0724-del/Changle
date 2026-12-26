import { came, script } from "../came";
import { preload } from "../pictures";
import { track } from "../track";
// A group buy's own page: the goods by section, a picker for anything sold by weight, the cart at
// the bottom, who's in, and checkout on one screen. The same page changes an order that was placed
// from this phone (…/t/<group buy>?change=<order code>).
import type { ComponentChildren } from "preact";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "preact/hooks";
import type { CodeCheck, GiftView, GoodTalk, OfferPage, OrderInput, OrderPage, PublicItem, ShopGood, StampView } from "../../api";
import { BASE } from "../../base";
import { useLookAgain } from "../back";
import { bestCoupon, fillGoal, fillOrder, type Applied, type Coupon } from "../../engine/deals";
import { lineAmount, MILLI } from "../../engine/money";
import { centsOf, multiKey } from "../../engine/multi";
import { ratesOf, taxesOf, tipOf, TIP_CHOICES, TIP_MAX } from "../../engine/tax";
import { caseFill } from "../../engine/cases";
import { quoteOf, type Quote, deliveryFee, LINES_MAX, ORDERS_PER_PHONE, priceCart } from "../../engine/order";
import { phoneDigits, phoneText, tailOf as lastFour } from "../../engine/phone";
import { STAMP_CODE } from "../../engine/stamps";
import { GIFT_CODE } from "../../engine/gifts";
import type { Gift, PresentRefusal } from "../../engine/present";
import { SOLD_SHOWN } from "../../engine/hot";
import { POSTCODE_RE } from "../../engine/order";
import { fullName, weighed, type How } from "../../engine/types";
import { isAway } from "../../engine/away";
import { timesFor } from "../../engine/days";
import { dayWords, type SlotDay } from "../../engine/slots";
import { vancouverDay } from "../../engine/time";
import { shutLast, signedIn, signInAt, signInFirst } from "../../../../../site/src/lib/door";
import { address, flip, go, replaceAddress } from "../nav";
import { pushStep } from "../step";
import { turnOf } from "../turn";
import { ApiFail, booted, type Cart, mergeCart, most, settle, takePreview, changeOrder, claimCoupon, claimedCoupons, fromOf, getGood, getOffer, getOrder, getOrderHere, handOver, keepFrom, linesHere, lookMine, myOrders, newKey, photoUrl, placeOrder, rememberOrder, removeOrdered, saveCart, savedCart, savedMe, saveMe, sourceOf, tailOf, cameBy } from "../api";
import { amountOf, clockSpan, getLang, leftText, said, slotDayWords, slotWords, soldWords, t, whenText } from "../i18n";
import { paceText } from "./pace";
import { flyToCart, growInto } from "./fly";
import { tick as felt } from "./haptic";
import { CartLines, TogetherDoor } from "./CartLines";
import { CodeField, codeTrouble, DealLines, DockGoal, FillUp, multiText, Perks, SpendNudge } from "./Deals";
import { Apart, dayAsked, dayless, daysOf, LeftOut, SomeDays } from "./Days";
import { ShareDoor } from "./ShareDoor";
import { firstFree, Slip } from "./Slip";
import { SlotPicker, StepTitle, timeToPick } from "./SlotPicker";
import { IconPresent } from "./Stamps";
import { DemoBanner, InviteFrom, SmallPicture, useInvite } from "./ShopParts";
import { TicketHead } from "./Ticket";
import { NextOne, Opening } from "./Opens";
import { Nowhere } from "./NotFound";
import { Options } from "./Options";
import { heardNow, SaleBand, SaleTag } from "./Sale";
import { LastTime, useLastTime } from "./LastTime";
import { SectionTabs } from "./Tabs";
import { HowSheet, ruleText } from "./Ways";
import { WaitBell, WaitButton, type Waiting } from "./Wait";
import { Allergens, Announce, ArrivedNote, awayWords, brandStyle, EmptyArt, Ghosts, IconBack, IconCheck, IconClock, IconNext, IconPlus, initial, kindWord, LangSwitch, Lines, MealNote, money, Note, PayHow, PermitsLine, Price, priceSuffix, priceText, qtyText, Reach, Rests, Roll, Sheet, Stepper, TaxLines, Toast, TopBar, Translated, useDrawn, useLang, useTitle, useWide, Was } from "./common";

// One round trip to Privacy in this document. Only the random marker enters browser history.
let privacyDraft: { key: string; form: Typed; cart: Cart } | null = null;

const lineLimit = () => t("errLines", { n: LINES_MAX });

/** A section's goods as rows: an item alone, or every item of one name that is one of its options, where the first of them stands. */
function rowsOf(items: PublicItem[]): PublicItem[][] {
  const rows: PublicItem[][] = [];
  const named = new Map<string, PublicItem[]>();
  for (const item of items) {
    const row = item.variant ? named.get(item.name) : undefined;
    if (row) row.push(item);
    else {
      rows.push([item]);
      if (item.variant) named.set(item.name, rows[rows.length - 1]);
    }
  }
  return rows;
}
/** 凑单: the most goods suggested under the cart. */
const FILL_MAX = 8;
/** How long a good's page holds what's under its reviews for them, at most (ms). */
const TALK_WAIT = 4_000;

/** A good with options, wherever its options are: its section and its name. */
const goodOf = (item: PublicItem): string => `${item.section}\n${item.name}`;

/**
 * 一起点 (T169, Party.tsx): this page as somebody picks their part of an order several people fill (`put`), or as whoever
 * started it checks it out (`order`), with everybody's goods in the cart.
 */
export interface Together {
  cart: Cart;
  /** over the goods: whose it is; at checkout, over what's in it: who's in it */
  said: ComponentChildren;
  /** the button at the foot, and what it does; it answers what can't be had after all, for the cart to be put right */
  put?: { label: string; go: (cart: Cart) => Promise<{ items: { id: string; left: number }[]; text: string } | null>; keep: (cart: Cart) => void };
  order?: NonNullable<OrderInput["party"]>;
  /** it has been ordered */
  done?: () => void;
  /** back to its own page, with a word on why where there's one */
  leave: (why?: string) => void;
}

/**
 * A group buy's page (or a shop's goods'): its goods, the cart, checkout. With `goodId`, one of its
 * goods on a page of its own (GoodPage.tsx), with the same cart and checkout.
 */
export function OfferView({ offerId, changeCode, query, goodId = null, together }: { query: URLSearchParams; offerId: string; changeCode: string | null; goodId?: string | null; together?: Together }) {
  useLang();
  // (sent inside the page itself, it's drawn whole at once; else asked for: load)
  const [page, setPage] = useState<OfferPage | null>(() => {
    const sent = booted<OfferPage>(`/offers/${offerId}`);
    if (sent) heardNow(sent.now);
    return sent ? getOffer.seed(sent, offerId) : getOffer.kept(offerId);
  });
  // a good's own page: the good on show (an option chosen there takes its place), what buyers who had it say
  const [shown, setShown] = useState<string | null>(goodId);
  const [talk, setTalk] = useState<GoodTalk | null>(() => goodId ? getGood.kept(offerId, goodId) : null);
  // (still on its way: what stands under it waits for it, so nothing in sight moves as it comes)
  const [talkDue, setTalkDue] = useState(() => !!goodId && !talk);
  const [problem, setProblem] = useState<"gone" | "network" | "failed" | null>(null);
  // When editing, both the heading and quantities can come straight from the order just shown.
  const [changing, setChanging] = useState(() => {
    const tail = changeCode && tailOf(changeCode);
    const order = changeCode && tail ? getOrderHere.kept(changeCode, tail)?.page : null;
    return order?.offer.id === offerId && order.mayChange ? order : null;
  });
  const quantities = (order: OrderPage) => Object.fromEntries(order.order.lines.map(line => [line.itemId, line.qty]));
  const [resume] = useState(() => {
    const draft = privacyDraft;
    privacyDraft = null;
    return draft && history.state?.draft === draft.key ? draft : null;
  });
  const [cart, setCartState] = useState<Cart>(() => {
    if (together) return together.cart;
    if (!changeCode) return savedCart(offerId);
    return resume?.cart ?? (changing ? quantities(changing) : {});
  });
  const [sent, setAgain] = useState(() => !changeCode && !together && query.get("go") === "again" ? takePreview(offerId) : null);
  const previewClosed = useRef(false);
  const [checking, setChecking] = useState(false);
  const [notice, setNotice] = useState<"failed" | "againReview" | "againPriceReview" | null>(null);
  const [picking, setPicking] = useState<string | null>(null);
  const [looking, setLooking] = useState<string | null>(null);
  // a good with options: the one on show (its item's id), by good
  const [chosen, setChosen] = useState<Record<string, string>>({});
  // where an item's picture was tapped: it grows from there into its details
  const growFrom = useRef<DOMRect | null>(null);
  // past the title, a slim bar at the top says which group buy this is
  const [past, setPast] = useState(false);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const [cartOpen, setCartOpen] = useState(false);
  const [howOpen, setHowOpen] = useState(false);
  // 下单先登录 (Steve, 2026-12-22): asked as the page opens, so it's known by the time checkout is (an order being changed never asks)
  const [signFirst, setSignFirst] = useState(() => !changeCode && !signedIn() && shutLast("order") === true);
  useEffect(() => {
    if (!changeCode) void signInFirst("order").then(setSignFirst);
  }, []);
  const [screen, setScreen] = useState<"goods" | "checkout" | "direct" | "repeat">(() => {
    if (together) return together.order ? "direct" : "goods";
    if (!changeCode && !goodId && !query.has("item") && (query.get("go") === "checkout" || history.state?.directCheckout)) return "direct";
    return resume ? "checkout" : "goods";
  });
  const direct = screen === "direct";
  // 去结算 tapped on another of this app's pages (a shop's, the carts', an order's): checkout is that tap's own page, no list
  // of goods nobody asked for behind it, and back from it is where it was tapped (T141)
  const [tapped] = useState(() => {
    const from: unknown = history.state?.previous;
    return typeof from === "string" && from.split("?")[0] !== location.pathname;
  });
  const alone = direct && (tapped || !!together);
  const checkout = screen !== "goods" && (!direct || !page ||
    (page.offer.state === "open" && page.now < page.offer.closesAt));
  /**
   * Checkout comes in from the right over the goods and goes back out to the right, as a phone's next
   * screen does (a view transition, where the browser has them; a fade with reduced motion, none when
   * the phone has already drawn its own, a swipe back).
   */
  useEffect(() => {
    if (page && !goodId) track({ kind: "view", page: "buy", shop: page.shop.slug, offer: offerId });
  }, [!!page]);
  const setCheckout = (on: boolean, drawn = false) => {
    const turn = turnOf("goods", "checkout", { back: !on, uaDidIt: drawn, reduced: matchMedia("(prefers-reduced-motion: reduce)").matches });
    flip(turn, async () => {
      setScreen(on ? "checkout" : "goods");
      await Promise.resolve();
    });
  };
  const leaveCheckout = () => (together ? together.leave() : alone ? history.back() : setCheckout(false));
  // 哪几天有 (T155): goods left out of the order being made, that are never had on the days of the rest: they stay in the cart
  const [later, setLater] = useState<readonly string[]>([]);
  useEffect(() => {
    if (!checkout) setLater([]);
  }, [checkout]);
  const [toast, setToast] = useState<{ text: string; undo?: Cart } | null>(null);
  // 拼单: opened from a friend's link, whose it is (an order being changed asks nothing)
  const invite = useInvite(changeCode || together ? null : offerId);
  const [tick, setTick] = useState(0);
  const skew = useRef(page ? page.now - Date.now() : 0);
  /** what's been typed at checkout: kept while the buyer goes back to the goods for one more thing */
  const typed = useRef<Typed | null>(resume?.form ?? null);

  const held = useMemo(() => new Map((changing?.order.status === "cancelled" ? [] : (changing?.order.lines ?? [])).map((line) => [line.itemId, line.qty])), [changing]);
  const setCart = (next: Cart) => {
    setCartState(next);
    if (together) together.put?.keep(next);
    else if (!changeCode) saveCart(offerId, next);
  };

  // (一起点: somebody put something in while it's being checked out)
  const all = together?.order && JSON.stringify(together.cart);
  useEffect(() => {
    if (all) setCartState(together!.cart);
  }, [all]);

  async function load(): Promise<OfferPage | null> {
    try {
      const got = await getOffer(offerId);
      skew.current = got.now - Date.now();
      heardNow(got.now);
      setPage(got);
      setProblem(null);
      return got;
    } catch (e) {
      const why = e instanceof ApiFail ? e.code : "failed";
      // (once the page is showing, a reading that fails leaves it as it is)
      setProblem((was) => (page ? was : why === "notfound" ? "gone" : why === "network" ? "network" : "failed"));
      return null;
    }
  }

  useLayoutEffect(() => {
    let active = true;
    void (async () => {
      const got = await load();
      if (!active || !got || !changeCode) return;
      // changing an order placed from this phone: the cart starts as what the order holds
      const tail = tailOf(changeCode);
      try {
        if (!tail) throw new ApiFail("notfound");
        const order = await getOrder(changeCode, tail);
        if (!active) return;
        if (order.offer.id !== offerId || !order.mayChange) throw new ApiFail("paid");
        setChanging(order);
        // A refresh must not undo edits made since this page opened.
        setCartState(current => !resume && current === cart ? quantities(order) : current);
      } catch {
        if (active) go(`${BASE}/o/${changeCode}`, { replace: true });
      }
    })();
    const timer = setInterval(() => setTick((n) => n + 1), 30_000);
    // (what's said of a good is a page's extra: without it, the page is still the good's)
    if (goodId) getGood(offerId, goodId).then(setTalk, () => undefined).then(() => setTalkDue(false));
    const enough = setTimeout(() => setTalkDue(false), TALK_WAIT);
    return () => { active = false; clearInterval(timer); clearTimeout(enough); };
  }, []);

  // (looked at again after a while: what's left, and for how much)
  useLookAgain(() => void load());
  // a sale starting or over while the page is open: its prices are read again just after (src/engine/sale.ts)
  useEffect(() => {
    if (!page) return;
    const at = Date.now() + skew.current;
    const next = Math.min(...page.items.flatMap((item) => (item.sale ? [item.sale.from > at ? item.sale.from : item.sale.until] : [])));
    if (!Number.isFinite(next)) return;
    const timer = setTimeout(() => void load(), Math.min(Math.max(next - at + 1000, 2000), 2 ** 31 - 1));
    return () => clearTimeout(timer);
  }, [page]);

  // 定时开团: a group buy still to open is read again just after its time (and a little later, if that didn't go), and says it opened
  useEffect(() => {
    if (!page || page.offer.state !== "soon" || page.offer.opensAt === null) return;
    let active = true;
    let timer: ReturnType<typeof setTimeout>;
    const wait = (ms: number) => {
      timer = setTimeout(async () => {
        const got = await load();
        if (!active) return;
        if (!got) wait(5000);
        else if (got.offer.state === "open") setToast({ text: t("opensNowSaid") });
      }, Math.min(Math.max(ms, 1000), 2 ** 31 - 1));
    };
    wait(page.offer.opensAt - (Date.now() + skew.current) + 800);
    return () => { active = false; clearTimeout(timer); };
  }, [page]);

  // what the cart holds is kept to what can be ordered now (something may have sold out since)
  useEffect(() => {
    if (!page || sent) return;
    const fit = mergeCart(cart, {}, page.items, held);
    if (JSON.stringify(fit) !== JSON.stringify(cart)) setCart(fit);
  }, [page, held]);

  // a toast goes away by itself
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), toast.undo ? 6000 : 3500);
    return () => clearTimeout(timer);
  }, [toast]);

  // Consume the entry before creating its single history step. The direct step survives refresh.
  useLayoutEffect(() => {
    if (direct && page && query.get("go") === "checkout") replaceAddress(location.pathname + location.hash);
  }, [!!page]);

  // checkout is a screen of its own: the phone's back button returns to the goods (its step in
  // the history is there the moment the screen is, as a sheet's is)
  useLayoutEffect(() => {
    if (!checkout || !page) return;
    const marker = direct ? "directCheckout" : "checkout";
    if (alone) {
      // (its own step, so reloaded it's checkout again; the goods shown in its place, it's their page's)
      history.replaceState({ ...history.state, [marker]: true }, "");
      window.scrollTo(0, 0);
      return () => {
        if (history.state?.[marker]) history.replaceState({ ...history.state, [marker]: undefined }, "");
      };
    }
    // A confirmed cart or repeat preview already gave its sheet step to checkout.
    if (!history.state?.[marker]) pushStep({ ...history.state, previous: address(), [marker]: true });
    if (screen !== "repeat") window.scrollTo(0, 0);
    let byBack = false;
    const back = (event: PopStateEvent) => {
      byBack = true;
      setCheckout(false, event.hasUAVisualTransition === true);
    };
    window.addEventListener("popstate", back);
    return () => {
      window.removeEventListener("popstate", back);
      if (!byBack && history.state?.[marker]) history.back();
    };
  }, [checkout, !!page]);

  const shownItem = (shown && page?.items.find((item) => item.id === shown)) || null;
  useTitle(problem === "gone" ? t("goneTitle") : !page ? null : changing ? t("changeTitle", { code: changing.order.code }) : checkout ? t("checkoutTitle") : shownItem ? `${fullName(shownItem)} · ${page.shop.name}` : shown ? t("goodGoneTitle") : page.offer.kind === "store" ? page.shop.name : `${page.offer.title} · ${page.shop.name}`);
  // An item link opens its details. Direct checkout was already resolved before the first draw.
  useEffect(() => {
    if (!page) return;
    const want = query.get("item");
    const go = query.get("go");
    if ((!want && !go) || direct) return;
    replaceAddress(location.pathname + location.hash);
    const wanted = want ? page.items.find((item) => item.id === want) : undefined;
    if (wanted) {
      setLooking(wanted.id);
      if (wanted.variant) setChosen((was) => ({ ...was, [goodOf(wanted)]: wanted.id }));
    }
  }, [page !== null]);

  useEffect(() => {
    if (checkout && page && Object.keys(cart).length) track({ kind: "checkout", page: shown ? "good" : "buy", shop: page.shop.slug, offer: offerId });
  }, [checkout, !!page]);

  const sections = useMemo(() => {
    const names: string[] = [];
    for (const item of page?.items ?? []) if (!names.includes(item.section)) names.push(item.section);
    return names;
  }, [page]);

  useEffect(() => {
    const title = titleRef.current;
    if (!title || checkout) return;
    const seen = new IntersectionObserver(([entry]) => setPast(!entry.isIntersecting && entry.boundingClientRect.top < 0));
    seen.observe(title);
    return () => seen.disconnect();
  }, [page !== null, checkout]);

  // 照上次的来一份 (T187): over its goods, for whoever ordered at this shop before (last week's group buy, by the goods' names)
  const listed = page && !changeCode && !together && !goodId && !sent && !query.has("item") && !query.has("go") && page.offer.state === "open" ? page : null;
  const last = useLastTime(listed && { slug: listed.shop.slug, offerId, store: listed.offer.kind === "store", now: listed.now }, listed?.items, (item) => most(item, 0), !Object.keys(cart).length);
  const putLast = () => {
    if (!page || !last) return;
    for (const { good } of last.lines) track({ kind: "add", page: "buy", shop: page.shop.slug, offer: offerId, item: good.id });
    setCart(mergeCart(cart, Object.fromEntries(last.lines.map(({ good, qty }) => [good.id, qty])), page.items));
  };

  /** An item's details. Opened from its picture, the picture grows out of the row into the sheet. */
  const look = (item: PublicItem, from: HTMLElement | null) => {
    growFrom.current = from && item.photo ? from.getBoundingClientRect() : null;
    setLooking(item.id);
  };

  if (problem === "gone") return <Nowhere title={t("goneTitle")} line={t("goneBody")} />;
  if (direct && !page && !problem) {
    return (
      <div class="page page-grouped page-room page-mid" aria-busy="true">
        <CheckoutHeader title={t("checkoutTitle")} onBack={leaveCheckout} />
        {[0, 1].map(key => (
          <div key={key} class="panel checkout-wait" aria-hidden="true">
            <span class="ghost ghost-short" />
            <span class="ghost ghost-pill" />
            <span class="ghost ghost-pill" />
          </div>
        ))}
      </div>
    );
  }
  if (!page || (changeCode && !changing)) {
    return (
      <div class={problem ? "page page-room page-mid" : "page page-cover page-room"}>
        <TopBar />
        {problem ? (
          <div class="empty">
            <p>{t(problem === "network" ? "netDown" : "failed")}</p>
            <button type="button" class="btn btn-quiet" onClick={() => void load()}>
              {t("retry")}
            </button>
          </div>
        ) : (
          <Ghosts kind="offer" />
        )}
      </div>
    );
  }

  void tick;
  const now = Date.now() + skew.current;
  const open = page.offer.state === "open" && now < page.offer.closesAt;
  const store = page.offer.kind === "store";
  // 定时开团: put up and still to open (its time, else null); what's said of that where there's one line for it
  const soon = page.offer.state === "soon" ? page.offer.opensAt : null;
  // (休息几天, T112)
  const away = store && !open && isAway(page.shop.away, now) ? page.shop.away : null;
  const stateLine = page.offer.state === "paused" ? t("paused") : away ? awayWords(away, now) : store ? t(open ? "storeOpen" : "storePaused") : open ? `${t("closesAt", { when: whenText(page.offer.closesAt) })} · ${t("closesIn", { left: leftText(page.offer.closesAt - now) })}` : soon !== null ? `${t("opensSoon")} · ${t("opensAt", { when: whenText(soon) })}` : t("closed");
  const shutLine = page.offer.state === "paused" ? t("pausedLine") : away ? t("restShelf") : store ? t("storePausedLine") : soon !== null ? t("opensLine") : t("closedLine");
  const again = sent && linesHere(sent, page.items);
  const requested = again ? Object.fromEntries(again.map((line) => [line.itemId, line.qty])) : {};
  const available = again && open ? mergeCart({}, requested, page.items) : {};
  const proposed = again || direct ? mergeCart(cart, available, page.items) : cart;
  const basket = priceCart(page.items, later.length ? Object.fromEntries(Object.entries(proposed).filter(([id]) => !later.includes(id))) : proposed, page.deals);
  const { lines, left, total: pay, pieces, estimate } = basket;
  const heldOf = (item: PublicItem) => held.get(item.id) ?? 0;

  const atLimit = (item: PublicItem) => !cart[item.id] && lines.length >= LINES_MAX;
  const setQty = (item: PublicItem, qty: number) => {
    const fit = settle(item, qty, heldOf(item));
    if (fit > 0 && atLimit(item)) {
      setToast({ text: lineLimit() });
      return false;
    }
    const next = { ...cart };
    if (page && fit > (cart[item.id] ?? 0)) track({ kind: "add", page: shown ? "good" : "buy", shop: page.shop.slug, offer: offerId, item: item.id });
    if (fit > 0) next[item.id] = fit;
    else delete next[item.id];
    setCart(next);
    return true;
  };
  const less = (item: PublicItem) => setQty(item, (cart[item.id] ?? 0) - item.step);
  const more = (item: PublicItem) => setQty(item, Math.max(item.least, (cart[item.id] ?? 0) + item.step));
  const canMore = (item: PublicItem) => Math.max(item.least, (cart[item.id] ?? 0) + item.step) <= most(item, heldOf(item));
  // 凑单: what the cart is a little short of (the next 满减, or a coupon claimed here), and the goods
  // not in it yet that one tap of fills it, the nearest first; then the biggest short of it
  const goal = open && lines.length ? fillGoal(page.deals, page.coupons, claimedCoupons(page.offer.id), left) : null;
  const fills = goal
    ? fillOrder(
        page.items
          .filter((item) => !(cart[item.id] > 0) && item.price > 0 && canMore(item))
          .map((item) => ({ item, adds: lineAmount(item.price, Math.max(item.least, item.step)) })),
        goal.need,
        FILL_MAX,
      )
    : [];
  const pickingItem = page.items.find((item) => item.id === picking) ?? null;
  const lookingItem = page.items.find((item) => item.id === looking) ?? null;
  /** A good's options (an item with one: all of its good's), or null. */
  const optionsOf = (item: PublicItem): PublicItem[] | null => (item.variant ? page.items.filter((one) => one.variant && goodOf(one) === goodOf(item)) : null);
  const choose = (item: PublicItem) => setChosen({ ...chosen, [goodOf(item)]: item.id });

  /** The server said some things can't be had in these amounts: take what's left, and show the goods again. */
  const adjust = async (items: { id: string; left: number }[], text: string) => {
    if (together?.order) return together.leave(text);
    const next = { ...cart };
    for (const { id, left } of items) {
      const item = page.items.find((i) => i.id === id);
      const fit = item ? settle({ ...item, left: null, perBuyer: null }, left, 0) : 0;
      if (fit > 0) next[id] = Math.min(next[id] ?? 0, fit);
      else delete next[id];
    }
    setCart(next);
    if (checkout) setCheckout(false);
    setToast({ text });
    await load();
  };

  const notification = (
    <Toast
      text={toast?.text ?? null}
      action={toast?.undo ? t("undo") : undefined}
      onAction={() => {
        if (!toast?.undo) return;
        setCart(toast.undo);
        if (checkout) setCheckout(false);
        setToast(null);
      }}
    />
  );

  if (direct && checkout && !lines.length) {
    return (
      <div class="page page-grouped page-room page-mid">
        <CheckoutHeader title={t("checkoutTitle")} onBack={leaveCheckout} />
        <div class="empty">
          <EmptyArt />
          <h1>{t("checkoutEmpty")}</h1>
          <button type="button" class="btn btn-primary" onClick={() => setCheckout(false)}>{t("checkoutBrowse")}</button>
        </div>
      </div>
    );
  }
  // (an example shop never asks: anyone may see how an order goes there)
  if (checkout && !again && signFirst && !page.shop.demo) return <SignFirst to={together ? location.pathname : `${BASE}/t/${offerId}?go=checkout`} pieces={basket.pieces} onBack={leaveCheckout} />;
  if (again || checkout) {
    const summary = (
      <Checkout
        page={page}
        basket={basket}
        later={page.items.filter((item) => later.includes(item.id))}
        onLater={changeCode || together ? undefined : setLater}
        together={together}
        direct={direct}
        repeat={screen === "repeat"}
        onSubmitOrder={() => setToast(null)}
        onPrivacy={(form) => {
          const key = newKey();
          history.replaceState({ ...history.state, draft: key }, "");
          privacyDraft = { key, form, cart };
        }}
        changing={changing}
        typed={typed.current}
        onTyped={(now) => (typed.current = now)}
        onBack={leaveCheckout}
        onAdjust={adjust}
        onClosed={async () => {
          if (together) return together.leave(t("errClosed"));
          setCheckout(false);
          setToast({ text: t("errClosed") });
          await load();
        }}
        onSignIn={() => setSignFirst(true)}
        onLook={load}
        onWrapped={(token, lines) => {
          removeOrdered(offerId, lines);
          go(`${BASE}/g/${token}`, { replace: true });
        }}
        onDone={(order) => {
          rememberOrder(order, order.order.tail);
          together?.done?.();
          // (拼单: the friend's link has done its part)
          if (!changeCode && !together) {
            removeOrdered(offerId, order.order.lines);
            keepFrom(offerId, null);
          }
          handOver(order);
          // (in checkout's own step: back from the order is the shop, or the group buy, not a checkout with nothing left in it)
          go(`${BASE}/o/${order.order.code}${changeCode ? "" : "?new=1"}`, { replace: true });
        }}
      >
        {screen === "repeat" && notification}
      </Checkout>
    );
    if (!again) return summary;
    // The checkout summary behind the sheet is a draft. Only a confirmed, current cart is saved.
    const closePreview = () => {
      previewClosed.current = true;
      setAgain(null);
    };
    const confirm = async (replace: boolean, button: HTMLButtonElement) => {
      setChecking(true);
      const fresh = await getOffer(offerId).catch(() => null);
      if (previewClosed.current || !button.isConnected) return;
      setChecking(false);
      if (!fresh) return setNotice("failed");
      skew.current = fresh.now - Date.now();
      heardNow(fresh.now);
      setPage(fresh);
      const before = savedCart(offerId);
      const next = mergeCart(replace ? {} : before, requested, fresh.items);
      const expected = replace ? available : proposed;
      const changed = priceCart(fresh.items, next, fresh.deals).total !== priceCart(page.items, next, page.deals).total ||
        fresh.items.some((item) => next[item.id] && page.items.find((old) => old.id === item.id)?.price !== item.price);
      if (fresh.offer.state !== "open" || fresh.now >= fresh.offer.closesAt || changed ||
          JSON.stringify(before) !== JSON.stringify(cart) || JSON.stringify(next) !== JSON.stringify(expected)) {
        setCartState(before);
        setNotice(changed ? "againPriceReview" : "againReview");
        return;
      }
      // Reuse the sheet's history entry and its usual dismissal animation. No intervening goods page.
      history.replaceState({ ...history.state, sheet: false, checkout: true }, "");
      setCart(next);
      setScreen("repeat");
      const scrim = button.closest<HTMLElement>(".scrim");
      if (scrim) scrim.click();
      else closePreview();
      setToast({ text: t(replace ? "againReplaced" : "againAdded"), undo: before });
    };
    const hasCart = Object.keys(cart).length > 0;
    const complete = again.every(line => available[line.itemId] === line.qty);
    const subtotal = (contents: Cart) => {
      const sum = priceCart(page.items, contents, page.deals);
      return (sum.estimate ? t("estimate") + " " : "") + money(sum.total);
    };
    const availableCount = Object.keys(available).length;
    const tooMany = lines.length > LINES_MAX;
    const canAdd = !tooMany && Object.keys(available).some((id) => proposed[id] > (cart[id] ?? 0));
    return (
      <>
        <div inert>{summary}</div>
        <Sheet title={t("orderAgain")} onClose={closePreview} footer={
          <div class="stack">
            {tooMany && <p role="alert">{lineLimit()}</p>}
            {notice && <p role="alert">{t(notice)}</p>}
            <button type="button" class="btn btn-primary btn-block" disabled={checking || !canAdd} onClick={event => void confirm(false, event.currentTarget)}>
              {hasCart ? t("againCombine") : complete ? t("againCheckout", { m: subtotal(available) }) : t("againAdd")}
            </button>
            {hasCart && (
              <button type="button" class="btn btn-quiet btn-block" disabled={checking || !availableCount || availableCount > LINES_MAX} onClick={event => void confirm(true, event.currentTarget)}>
                {t("againReplace")}
              </button>
            )}
          </div>
        }>
          {hasCart && (
            <dl class="sums">
              <div><dt>{t("againCart")}</dt><dd>{subtotal(cart)}</dd></div>
              <div><dt>{t("againSubtotal")}</dt><dd>{subtotal(available)}</dd></div>
            </dl>
          )}
          <ul class="stack">
            {again.map((line) => {
              const item = page.items.find((one) => one.id === line.itemId);
              const extra = (proposed[line.itemId] ?? 0) - (cart[line.itemId] ?? 0);
              const qty = extra > 0 ? extra : available[line.itemId];
              const changed = item && item.price !== line.price;
              return (
                <li key={line.itemId}>
                  <div class="row-between">
                    <strong>
                      {line.name}
                      <MealNote meal={line.meal} />
                    </strong>
                    <span>× {qtyText(line.unit, qty ?? line.qty)}</span>
                  </div>
                  <div class="row-between hint">
                    <span>{t(!qty ? "againGone" : changed ? "againPrice" : "againCan")}</span>
                    {qty && item && <span>{changed && <><s>{money(line.price)}</s> → </>}{money(item.price)}</span>}
                  </div>
                  {available[line.itemId] > extra && (
                    <p class="hint">{t("againRoom", { add: qtyText(line.unit, Math.max(0, extra)), replace: qtyText(line.unit, available[line.itemId]) })}</p>
                  )}
                </li>
              );
            })}
          </ul>
        </Sheet>
      </>
    );
  }

  // 一起点: what's picked goes in with the others'
  const putIn = async () => {
    setChecking(true);
    const wrong = await together!.put!.go(cart).finally(() => setChecking(false));
    if (wrong) await adjust(wrong.items, wrong.text);
  };
  // 到货告诉我 (T126): not while an order is being changed, which has its own business here
  const wait: Wait | null = changing ? null : { offerId, say: (text) => setToast({ text }), onBack: () => void load() };

  // the sheets and the toast: the list's, and a good's own page's
  const sheets = (
    <>
    {lookingItem && (
      <Look
        from={growFrom.current}
        item={lookingItem}
        qty={cart[lookingItem.id] ?? 0}
        before={heldOf(lookingItem)}
        open={open}
        gone={most(lookingItem, heldOf(lookingItem)) < lookingItem.least}
        canMore={canMore(lookingItem)}
        onLess={() => less(lookingItem)}
        onMore={() => more(lookingItem)}
        onPick={() => {
          setLooking(null);
          setPicking(lookingItem.id);
        }}
        options={optionsOf(lookingItem)}
        qtyOf={(one) => cart[one.id] ?? 0}
        onChoose={(one) => {
          choose(one);
          setLooking(one.id);
        }}
        onClose={() => setLooking(null)}
        wait={wait}
      />
    )}
    {pickingItem && <Picker item={pickingItem} qty={cart[pickingItem.id] ?? 0} max={most(pickingItem, heldOf(pickingItem))} onSet={(qty) => setQty(pickingItem, qty)} onClose={() => setPicking(null)} />}

    {cartOpen && (
      <Sheet
        title={t("cart")}
        onClose={() => setCartOpen(false)}
        footer={
          lines.length > 0 && (
            <button
              type="button"
              class="btn btn-primary btn-block btn-lg"
              disabled={checking}
              onClick={() => {
                if (together) return void putIn();
                // the cart's step in the history becomes checkout's: back from checkout shows the goods
                history.replaceState({ ...history.state, sheet: false, checkout: true }, "");
                setCartOpen(false);
                setCheckout(true);
              }}
            >
              {`${together?.put?.label ?? t("checkout")} · ${estimate ? `${t("estimate")} ` : ""}${money(pay)}`}
            </button>
          )
        }
      >
        {lines.length === 0 ? (
          <p class="hint">{t("cartEmpty")}</p>
        ) : (
          <>
            <CartLines lines={lines} mostOf={(item) => most(item, heldOf(item))} onQty={setQty} />
            <SpendNudge deals={page.deals} goods={left} />
            {goal && <FillUp goal={goal} goods={fills.map((item) => ({ id: item.id, name: fullName(item), price: priceText(item.price, item.unit), photo: item.photo }))} onAdd={(id) => {
              const item = page.items.find((one) => one.id === id);
              if (item) more(item);
            }} />}
            {estimate && <p class="hint">{t("weighNote")}</p>}
            {!together && !changing && open && <TogetherDoor offerId={offerId} />}
            <button
              type="button"
              class="link-btn danger"
              onClick={() => {
                setToast({ text: t("cleared"), undo: cart });
                setCart({});
                setCartOpen(false);
              }}
            >
              {t("clear")}
            </button>
          </>
        )}
      </Sheet>
    )}

    {howOpen && <HowSheet points={page.points} rules={page.rules} onClose={() => setHowOpen(false)} />}

    {notification}
    </>
  );

  if (shown) {
    // (its page is a script of its own, which brought this one: a group buy's page and checkout do without it)
    const { GoodGone, GoodPage } = script("good")!;
    if (!shownItem) return <GoodGone page={page} />;
    const item = shownItem;
    const gone = most(item, heldOf(item)) < item.least;
    const options = optionsOf(item);
    // the rest of the group buy's goods, as tiles take them
    const others: ShopGood[] = page.items
      .filter((one) => goodOf(one) !== goodOf(item))
      .map((one) => ({ id: one.id, name: one.name, variant: one.variant, section: one.section, price: one.price, compareAt: one.compareAt, sale: one.sale, multi: one.multi, unit: one.unit, photo: one.photo, days: one.days, left: most(one, heldOf(one)) >= one.least && dayless(page, one) !== "full", step: one.step, least: one.least, most: most(one, heldOf(one)) }));
    return (
      <GoodPage
        page={page}
        item={item}
        talk={talk}
        talkDue={talkDue}
        open={open}
        gone={gone}
        noDay={changing ? null : dayless(page, item)}
        qty={cart[item.id] ?? 0}
        canMore={canMore(item)}
        stateLine={stateLine}
        shutLine={shutLine}
        options={
          options && (
            <Options
              item={item}
              options={options}
              gone={isGone}
              qtyOf={(one) => cart[one.id] ?? 0}
              onChoose={(one) => {
                // (the address follows the option chosen, so a link sent on shows it)
                setShown(one.id);
                replaceAddress(`${BASE}/t/${offerId}/${one.id}`);
              }}
            />
          )
        }
        caseBar={
          item.case !== null &&
          !gone && (
            <section class="panel">
              <CaseBar item={item} qty={cart[item.id] ?? 0} before={heldOf(item)} />
              <p class="hint">{t("caseAbout", { size: amountOf(item.unit, item.case) })}</p>
            </section>
          )
        }
        pieces={pieces}
        total={pay}
        estimate={estimate}
        more={others}
        onAdd={() => more(item)}
        onLess={() => less(item)}
        onPick={() => setPicking(item.id)}
        onCart={() => setCartOpen(true)}
        onCheckout={() => {
          // Buy now calls onAdd and onCheckout in the same tap. Don't submit a different basket.
          if (!gone && atLimit(item)) return;
          setCheckout(true);
        }}
        onHow={() => setHowOpen(true)}
        say={(text) => setToast({ text })}
        onBack={() => void load()}
      >
        {sheets}
      </GoodPage>
    );
  }

  // the first picture of its goods across the top, the page's card sliding over it as it scrolls
  // Keep an independent cover, but don't repeat the first group-buy photo above its row.
  const picture = page.items.find((item) => item.photo)?.photo ?? page.shop.look.cover;
  const cover = changing || (!store && picture === page.items[0]?.photo) ? null : picture;
  // a shop's own goods, to order any day: no closing time, no list of who's in, paused rather than closed
  return (
    <>
    {page.shop.demo && <DemoBanner slug={page.shop.slug} />}
    <div class={`page page-offer page-room${cover ? " page-cover" : ""}${lines.length && open ? " page-with-dock" : ""}`}>
      <TopBar>
        {!changing && !together && !store && (open || soon !== null) && (
          <ShareDoor
            name={said(page.offer.title)}
            by={said(page.shop.name)}
            link={`${location.origin}${BASE}/t/${page.offer.id}`}
            color={page.shop.look.color}
            page="buy"
            offerId={open ? page.offer.id : undefined}
            parts={({ offerFlyer }) => offerFlyer(page, `${location.origin}${BASE}/t/${page.offer.id}`)}
          />
        )}
      </TopBar>
      {cover && (
        <div class="cover" aria-hidden="true">
          <SmallPicture id={cover} />
          {/* (the medium copy, T61: the first thing on the page, asked for first) */}
          <img class="cover-img" src={photoUrl(cover, "m")} alt="" decoding="async" fetchpriority="high" />
        </div>
      )}
      <div class={past ? "mini mini-on" : "mini"} aria-hidden="true">
        <span class="mini-title">{changing ? t("changeTitle", { code: changing.order.code }) : store ? page.shop.name : page.offer.title}</span>
        {open && !store && <span class="mini-left">{t("closesIn", { left: leftText(page.offer.closesAt - now) })}</span>}
      </div>

      <section class="hero hero-offer">
        {/* (whose it is and how many are in, on one line, T139: what's sold comes into the first screen) */}
        <div class="hero-top">
          <a class={page.shop.look.logo ? "shop-name shop-name-logo" : "shop-name"} href={`${BASE}/s/${page.shop.slug}`}>
            {page.shop.look.logo && <img class="shop-name-pic" src={photoUrl(page.shop.look.logo, true)} alt="" width={28} height={28} decoding="async" />}
            {page.shop.name}
            <IconNext size={14} />
          </a>
          {page.offer.roster !== "off" && page.orders > 0 && !changing && (
            <button type="button" class="joined" onClick={() => document.getElementById("roster")?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" })}>
              <Faces rows={page.roster} />
              {t("joinedCount", { n: page.orders })}
              <span class="hidden-words">{t("joinedSee")}</span>
            </button>
          )}
        </div>
        <h1 ref={titleRef}>{changing ? t("changeTitle", { code: changing.order.code }) : store ? t("shopGoods") : page.offer.title}</h1>
        {changing && <p class="hint">{page.offer.title}</p>}
        {invite !== null && !changing && <InviteFrom invite={invite} />}
        {together?.said}
        {changing && (
          <a class="link-btn" href={`${BASE}/o/${changing.order.code}`}>
            {t("leaveAsIs")}
          </a>
        )}
        {soon !== null ? (
          <Opening offerId={page.offer.id} opensAt={soon} skew={skew.current} say={(text) => setToast({ text })} />
        ) : away && !changing ? (
          <Rests away={away} now={now} more={shutLine} />
        ) : (
          <>
            <p class={`state ${open ? "state-open" : "state-shut"}`}>
              <IconClock />
              {stateLine}
              {open && page.offer.weekly && <span class="item-tag">{t("weeklyTag")}</span>}
            </p>
            {!open && <p class="hint">{shutLine}</p>}
            {!changing && page.next && <NextOne offerId={page.offer.id} next={page.next} say={(text) => setToast({ text })} />}
            {/* (an old link in a group chat: nothing to order here, so on to where there may be) */}
            {!changing && !store && page.offer.state === "closed" && !page.next && (
              <a class="btn btn-quiet btn-block" href={`${BASE}/s/${page.shop.slug}`}>
                {t("nextShop")}
              </a>
            )}
          </>
        )}
        {/* (days off to come, T112: it takes orders till then) */}
        {!changing && store && !away && <Rests away={page.shop.away} now={now} />}
        {/* 店铺公告: the line its shop hung, while it hangs */}
        {!changing && <Announce notice={page.shop.notice} />}
        {page.offer.arrived && !changing && <ArrivedNote line={t("arrivedTitle")} note={page.offer.arrived.note} />}
        {page.offer.note && !changing && <Note text={page.offer.note} />}
        <Translated of={[page.shop.name, page.offer.title, page.offer.note, store ? page.shop.away?.say : "", ...page.items.map((item) => item.name)]} />
        <Slip points={page.points} rules={page.rules} slot={firstFree(page.slots)} now={now} onOpen={() => setHowOpen(true)} />
        {!together && <Perks offerId={page.offer.id} coupons={page.coupons} deals={page.deals} stamps={page.shop.stamps} />}
      </section>

      {/* (on a computer beside what it is and how it's had, which stay in sight: T99) */}
      <div class="room-main">
      {last && open && <LastTime again={last} deals={page.deals} onPut={putLast} />}
      {sections.length > 1 && <SectionTabs names={sections.map((name) => name || t("all"))} ids={sections.map((_, at) => `sec-${at}`)} label={t("goods")} />}

      {sections.map((name, at) => (
        <section key={name} id={`sec-${at}`} class="section">
          {/* (the first is right under its own name in the row, T140) */}
          {sections.length > 1 && <h2 class={at ? "section-title" : "hidden-words"}>{name || t("all")}</h2>}
          <ul class="items">
            {rowsOf(page.items.filter((item) => item.section === name)).map((row) => {
              // (a good with options shows the one chosen, else the first that can be had)
              const options = row[0].variant ? row : null;
              const item = options?.find((one) => one.id === chosen[goodOf(one)]) ?? row.find((one) => most(one, heldOf(one)) >= one.least) ?? row[0];
              return (
                <ItemRow key={row[0].id} item={item} store={store} options={options} qtyOf={(one) => cart[one.id] ?? 0} onChoose={choose} qty={cart[item.id] ?? 0} before={heldOf(item)} room={most(item, heldOf(item))} open={open} canMore={canMore(item)} onLess={() => less(item)} onMore={() => more(item)} onPick={() => setPicking(item.id)} onLook={(from) => look(item, from)} wait={wait} />
              );
            })}
          </ul>
        </section>
      ))}

      {/* 邀请有礼: for whoever has ordered; it waits for them under the goods */}
      {!changing && !together && <Perks invite={page.shop.invite} />}
      {page.offer.roster !== "off" && !changing && !together && (
        <section class="panel" id="roster">
          <div class="row-between">
            <h2 class="panel-title">{t("roster")}</h2>
            {page.orders > 0 && <span class="hint">{t("rosterCount", { n: page.orders })}</span>}
          </div>
          <Roster page={page} />
        </section>
      )}

      {!changing && (
        <section class="panel">
          <h2 class="panel-title">{page.shop.name}</h2>
          <p class="hint">{kindWord(page.shop.kind)}</p>
          {page.shop.about && <Lines text={page.shop.about} />}
          <Reach look={page.shop.look} contact={page.shop.contact} />
          <PayHow shop={page.shop} />
          <PermitsLine shop={page.shop} />
          <a class="btn btn-quiet btn-block" href={`${BASE}/s/${page.shop.slug}`}>
            {t("shopMore")}
          </a>
        </section>
      )}

      <p class="foot">{t("footMoney")}</p>
      {/* every group buy's page is where other merchants first see it (docs/tuan.md, 冷启动) */}
      <a class="link-btn foot-link" href={`${BASE}/sell`}>
        {t("footOpen")}
      </a>
      </div>

      {lines.length > 0 && open && (
        <div class="dock dock-ink">
          <button type="button" class="dock-cart" aria-label={`${t("cartCount", { n: pieces })} ${estimate ? `${t("estimate")} ` : ""}${money(pay)}`} onClick={() => setCartOpen(true)}>
            {/* (only the characters that changed roll in: the cart heard the tap) */}
            <span class="dock-count">
              <Roll text={t("cartCount", { n: pieces })} />
            </span>
            <span class="dock-total">
              <Roll text={`${estimate ? `${t("estimate")} ` : ""}${money(pay)}`} />
            </span>
            {/* (at a table of friends, one's own part isn't the order) */}
            {!together && <DockGoal deals={page.deals} goods={left} />}
          </button>
          <button type="button" class="btn btn-primary" disabled={checking} onClick={() => (together ? void putIn() : setCheckout(true))}>
            {together?.put?.label ?? t("checkout")}
          </button>
        </div>
      )}

      {sheets}
    </div>
    </>
  );
}

/** An item's picture in the list: tapped, the large one; one that doesn't come gives way to the item's first character. */
/** A picture: hidden until it has come, then faded in, so it doesn't appear in pieces (one already here just shows). */
function useComing() {
  const img = useRef<HTMLImageElement>(null);
  const [waiting, setWaiting] = useState(false);
  useLayoutEffect(() => {
    if (img.current && !img.current.complete) setWaiting(true);
  }, []);
  return { img, waiting, came: () => setWaiting(false) };
}

/** The small picture for the list (it says nothing a screen reader needs: the row says it) or the large one. */
function Photo({ id, small, name, low = false, onError }: { id: string; small: boolean; name: string; low?: boolean; onError?: () => void }) {
  const { img, waiting, came } = useComing();
  return <img ref={img} class={`${small ? "item-photo" : low ? "look-photo look-photo-low" : "look-photo"}${waiting ? " photo-waiting" : ""}`} src={photoUrl(id, small)} alt={small ? "" : name} width={small ? 72 : undefined} height={small ? 72 : undefined} loading={small ? "lazy" : undefined} decoding="async" onLoad={came} onError={onError} />;
}

/** An item's picture in its row (none for an item without one, as on a menu): it opens the details, growing into them. */
function Thumb({ item, onLook, onGone }: { item: PublicItem; onLook: (from: HTMLElement | null) => void; onGone: () => void }) {
  const [broken, setBroken] = useState(false);
  if (!item.photo || broken) return null;
  return (
    <button type="button" class="item-photo-btn" aria-label={t("look", { name: fullName(item) })} onPointerDown={() => item.photo && preload(photoUrl(item.photo, false))} onClick={(event) => onLook(event.currentTarget.querySelector("img"))}>
      <Photo
        id={item.photo}
        small
        name={fullName(item)}
        onError={() => {
          setBroken(true);
          onGone();
        }}
      />
    </button>
  );
}

/**
 * An item that comes only by the case (src/engine/cases.ts): how far everyone's orders fill it,
 * this cart counted (`qty`, in place of what the order being changed held, `before`).
 */
function CaseBar({ item, qty, before }: { item: PublicItem; qty: number; before: number }) {
  if (item.case === null || item.held === null) return null;
  const fill = caseFill(item.case, Math.max(0, item.held - before + qty));
  const text =
    fill.full === 0 && fill.part === 0
      ? t("caseSize", { n: amountOf(item.unit, fill.size) })
      : fill.short === 0
        ? t("caseFull", { n: fill.full })
        : fill.full
          ? t("caseNext", { full: fill.full, n: amountOf(item.unit, fill.short) })
          : t("caseShort", { n: amountOf(item.unit, fill.short) });
  return (
    <p class={fill.short === 0 ? "case case-full" : "case"}>
      <span class="case-track" aria-hidden="true">
        <span class="case-fill" style={{ "--fill": fill.short === 0 ? 1 : fill.part / fill.size }} />
      </span>
      <span>
        {qty > 0 && <span class="case-you">{t("caseYou")} · </span>}
        {text}
      </span>
    </p>
  );
}

/** Less of it left than an order takes. */
const isGone = (item: PublicItem): boolean => item.left !== null && item.left < item.least;

function ItemRow({ item, store, options, qtyOf, onChoose, qty, before, room, open, canMore, onLess, onMore, onPick, onLook, wait }: { item: PublicItem; store: boolean; options: PublicItem[] | null; qtyOf: (item: PublicItem) => number; onChoose: (item: PublicItem) => void; qty: number; before: number; room: number; open: boolean; canMore: boolean; onLess: () => void; onMore: () => boolean; onPick: () => void; onLook: (from: HTMLElement | null) => void; wait: Wait | null }) {
  const drawn = useDrawn();
  const byWeight = weighed(item.unit);
  const gone = room < item.least;
  // the first one in flies to the cart
  const add = (event: MouseEvent) => {
    if (onMore()) flyToCart(event.currentTarget as Element, item.photo ? photoUrl(item.photo, true) : null);
  };
  const [pictured, setPictured] = useState(Boolean(item.photo));
  return (
    <li class={`item${gone ? " item-gone" : ""}${pictured ? " item-pic" : ""}`}>
      <div class="item-what">
        <h3 class="item-name">{item.name}</h3>
        <MealNote meal={item.meal} />
        {/* (the whole of the words is the way to the item's details: the full text, the large picture) */}
        <button type="button" class="item-open" aria-label={t("details", { name: item.name })} onClick={() => onLook(null)} />
        <p class="item-price">
          <strong>
            <Price cents={item.price} />
          </strong>
          <span>{priceSuffix(item.unit)}</span>
          <Was price={item.price} compareAt={item.compareAt} tag={!gone} />
          {!gone && <SaleTag sale={item.sale} />}
          {!gone && item.multi && <span class="item-tag item-tag-deal">{multiText(item.multi)}</span>}
          {item.days && <span class="item-tag">{daysOf(item)}</span>}
          {item.least > item.step && <span class="item-tag">{t("leastLine", { n: qtyText(item.unit, item.least) })}</span>}
          {item.perBuyer !== null && <span class="item-tag">{t(store ? "perBuyerDay" : "perBuyer", { n: qtyText(item.unit, item.perBuyer) })}</span>}
          {gone ? <span class="item-tag item-tag-warn">{t(item.daily ? "soldOutToday" : "soldOut")}</span> : item.left !== null && item.left <= 5 * MILLI && <span class="item-tag item-tag-warn">{t("left", { n: qtyText(item.unit, item.left) })}</span>}
          {(item.ordered ?? 0) >= SOLD_SHOWN && <span class="item-sold">{t("soldTile", { n: soldWords(item.ordered ?? 0) })}</span>}
        </p>
        {options && <Options item={item} options={options} gone={isGone} qtyOf={qtyOf} onChoose={onChoose} />}
        {gone && open && item.daily && <p class="hint">{t("dailyAgain", { n: amountOf(item.unit, item.daily) })}</p>}
        {item.detail && <p class="item-detail">{item.detail}</p>}
        {item.allergens && <Allergens text={item.allergens} />}
        {!gone && <CaseBar item={item} qty={qty} before={before} />}
      </div>
      <div class="item-side">
        <Thumb item={item} onLook={onLook} onGone={() => setPictured(false)} />
        {/* (到货告诉我, where the + was) */}
        {open && gone && !qty && wait && <WaitBell key={item.id} item={item} {...wait} />}
        {open &&
          !gone &&
          (byWeight ? (
            <button type="button" class={`add${qty ? " add-has" : ""}`} aria-label={t("choose", { name: fullName(item) })} onClick={onPick}>
              {qty ? qtyText(item.unit, qty) : <IconPlus />}
            </button>
          ) : qty ? (
            <Stepper text={qtyText(item.unit, qty)} lessLabel={t("less", { name: fullName(item) })} moreLabel={t("more", { name: fullName(item) })} onLess={onLess} onMore={onMore} canMore={canMore} arrives={drawn.current} />
          ) : (
            <button type="button" class="add" aria-label={t("add", { name: fullName(item) })} onClick={add}>
              <IconPlus />
            </button>
          ))}
      </div>
    </li>
  );
}

/** What 到货告诉我 needs of the page, whichever good it's for (Wait.tsx). */
type Wait = Omit<Waiting, "item">;

/** An item's picture, large, with what it is and the same way into the cart as its row. */
function Look({ from, item, options, qtyOf, onChoose, qty, before, open, gone, canMore, onLess, onMore, onPick, onClose, wait }: { from: DOMRect | null; item: PublicItem; options: PublicItem[] | null; qtyOf: (item: PublicItem) => number; onChoose: (item: PublicItem) => void; qty: number; before: number; open: boolean; gone: boolean; canMore: boolean; onLess: () => void; onMore: () => void; onPick: () => void; onClose: () => void; wait: Wait | null }) {
  const drawn = useDrawn();
  const byWeight = weighed(item.unit);
  // (opened from its picture: the picture grows into its place, once the sheet is on the page)
  const frame = useRef<HTMLDivElement>(null);
  const grown = from !== null && Boolean(item.photo);
  useLayoutEffect(() => {
    if (grown && from && item.photo && frame.current) growInto(frame.current, from, photoUrl(item.photo, true));
  }, []);
  // its pictures, the first first: more than one, a row to swipe through, as a shop's goods open on
  // Taobao, which one of how many on its corner
  const pictures = item.photo ? [item.photo, ...item.photos] : [];
  const [seen, setSeen] = useState(0);
  return (
    <Sheet
      grown={grown}
      title={item.name}
      onClose={onClose}
      footer={
        open && !gone ? (
          byWeight ? (
            <button type="button" class="btn btn-primary btn-block" onClick={onPick}>
              {qty ? t("changeWeight", { qty: qtyText(item.unit, qty) }) : t("pickWeight")}
            </button>
          ) : qty ? (
            <div class="look-step">
              <Stepper large text={qtyText(item.unit, qty)} lessLabel={t("less", { name: fullName(item) })} moreLabel={t("more", { name: fullName(item) })} onLess={onLess} onMore={onMore} canMore={canMore} arrives={drawn.current} />
            </div>
          ) : (
            <button type="button" class="btn btn-primary btn-block" onClick={onMore}>
              {t("addToCart", { m: money(lineAmount(item.price, item.least)) })}
            </button>
          )
        ) : open && gone && !qty && wait ? (
          <WaitButton key={item.id} item={item} {...wait} />
        ) : undefined
      }
    >
      {/* all of the picture, edge to edge, on a blur of itself */}
      {pictures.length > 1 ? (
        <div class="gallery">
          <div class="gallery-track" onScroll={(event) => setSeen(Math.round(event.currentTarget.scrollLeft / Math.max(1, event.currentTarget.clientWidth)))}>
            {pictures.map((id, at) => (
              <div key={id} class="look-frame gallery-slide" ref={at === 0 ? frame : undefined} style={{ "--look-bg": `url("${photoUrl(id, true)}")` }}>
                <SmallPicture id={id} />
                <Photo id={id} small={false} name={t("pictureOf", { name: fullName(item), n: at + 1, of: pictures.length })} />
              </div>
            ))}
          </div>
          <span class="gallery-count" aria-hidden="true">
            {Math.min(seen, pictures.length - 1) + 1}/{pictures.length}
          </span>
        </div>
      ) : (
        item.photo && (
          <div class="look-frame" ref={frame} style={{ "--look-bg": `url("${photoUrl(item.photo, true)}")` }}>
            <SmallPicture id={item.photo} />
            <Photo id={item.photo} small={false} name={fullName(item)} />
          </div>
        )
      )}
      {item.detail && <Lines class="look-detail" text={item.detail} />}
      {item.allergens && <Allergens text={item.allergens} />}
      <SaleBand sale={item.sale} />
      <p class="item-price">
        <strong>
            <Price cents={item.price} />
          </strong>
        <span>{priceSuffix(item.unit)}</span>
        <Was price={item.price} compareAt={item.compareAt} tag={!gone} />
        {item.days && <span class="item-tag">{daysOf(item)}</span>}
        {gone && <span class="item-tag item-tag-warn">{t(item.daily ? "soldOutToday" : "soldOut")}</span>}
        {!gone && item.daily && <span class="item-tag">{t("dailyEach", { n: amountOf(item.unit, item.daily) })}</span>}
      </p>
      {gone && open && item.daily && <p class="hint">{t("dailyAgain", { n: amountOf(item.unit, item.daily) })}</p>}
      {options && <Options item={item} options={options} gone={isGone} qtyOf={qtyOf} onChoose={onChoose} />}
      {item.case !== null && !gone && (
        <>
          <CaseBar item={item} qty={qty} before={before} />
          <p class="hint">{t("caseAbout", { size: amountOf(item.unit, item.case) })}</p>
        </>
      )}
    </Sheet>
  );
}

/** How much of something sold by weight: half a pound at a time, a few amounts to tap, and what it comes to. */
function Picker({ item, qty, max, onSet, onClose }: { item: PublicItem; qty: number; max: number; onSet: (qty: number) => void; onClose: () => void }) {
  const [amount, setAmount] = useState(qty || item.least);
  const fit = (value: number) => Math.max(item.least, Math.min(max, Math.round(value / item.step) * item.step));
  const picks = [1000, 1500, 2000, 3000, 5000].filter((value) => value >= item.least && value <= max && value % item.step === 0);
  return (
    <Sheet
      title={fullName(item)}
      onClose={onClose}
      footer={
        <div class="row">
          {qty > 0 && (
            <button
              type="button"
              class="btn btn-quiet"
              onClick={() => {
                onSet(0);
                onClose();
              }}
            >
              {t("remove")}
            </button>
          )}
          <button
            type="button"
            class="btn btn-primary grow"
            onClick={() => {
              onSet(amount);
              onClose();
            }}
          >
            {t(qty > 0 ? "update" : "addToCart", { m: `${t("estimate")} ${money(lineAmount(item.price, amount))}` })}
          </button>
        </div>
      }
    >
      {item.photo && <Photo id={item.photo} small={false} name={fullName(item)} low />}
      <p class="hint">
        {priceText(item.price, item.unit)} · {t("byWeight")}
      </p>
      <div class="picker">
        <Stepper large text={qtyText(item.unit, amount)} lessLabel={t("less", { name: fullName(item) })} moreLabel={t("more", { name: fullName(item) })} onLess={() => setAmount(fit(amount - item.step))} onMore={() => setAmount(fit(amount + item.step))} canMore={amount + item.step <= max} />
      </div>
      {picks.length > 1 && (
        <div class="picks">
          {picks.map((value) => (
            <button type="button" key={value} class="btn btn-quiet btn-sm" aria-pressed={amount === value} onClick={() => setAmount(value)}>
              {qtyText(item.unit, value)}
            </button>
          ))}
        </div>
      )}
    </Sheet>
  );
}

const FACES = 3;
const FACE_GELS = ["--gel-amber", "--gel-mint", "--gel-rose", "--gel-cyan"];
/** The last few in, as rounds with the start of each name, one over the next (none where the list keeps names back). */
function Faces({ rows }: { rows: OfferPage["roster"] }) {
  const named = rows.filter((row) => row.name).slice(-FACES);
  if (!named.length) return null;
  return (
    <span class="joined-faces" aria-hidden="true">
      {named.map((row, at) => (
        <span key={row.seq} class="joined-face" style={{ "--face": `var(${FACE_GELS[at]})` }}>
          {[...row.name!.trim()][0]}
        </span>
      ))}
    </span>
  );
}

function Roster({ page }: { page: OfferPage }) {
  const [all, setAll] = useState(false);
  if (page.roster.length === 0) return <p class="hint">{t("rosterEmpty")}</p>;
  const shown = all ? page.roster : page.roster.slice(-8);
  return (
    <>
      <ol class="roster">
        {shown.map((row) => (
          <li key={row.seq}>
            <span class="roster-n">{row.seq}</span>
            <span class="roster-name">{row.name ?? t("rosterAnon")}</span>
            <span class="hint">{t("rosterRow", { n: row.pieces })}</span>
          </li>
        ))}
      </ol>
      {!all && page.roster.length > shown.length && (
        <button type="button" class="link-btn" onClick={() => setAll(true)}>
          {t(page.orders > page.roster.length ? "rosterLast" : "rosterMore", { n: page.roster.length })}
        </button>
      )}
    </>
  );
}

type Problems = Partial<Record<"name" | "phone" | "where" | "slot" | "address" | "code" | "form" | "pending", string>> & { /** 送礼物: what's wrong with who it's for, or its card */ gift?: PresentRefusal };
/** 送礼物 (T158): its part of checkout, a script of its own, once it's here. */
let giftPart: typeof import("./GiftPart") | null = null;
const NEW_GIFT: Gift = { name: "", words: "", wrap: "coral", phone: "", ask: true, door: true };
const giftPartComes = () => import("./GiftPart").then((part) => (giftPart = part));

/** What a code takes off so much goods (none under its minimum). */
const worth = (check: CodeCheck | null, goods: number): number => (!check || goods < check.min ? 0 : check.percent ? Math.floor((goods * check.percent) / 100) : Math.min(check.off, goods));
/** Of two codes, the one that takes more off so much goods (the first where they're alike); null when neither takes anything. */
const better = (a: CodeCheck | null, b: CodeCheck | null, goods: number): CodeCheck | null => {
  const best = worth(b, goods) > worth(a, goods) ? b : a;
  return worth(best, goods) > 0 ? best : null;
};

/** A coupon as checkout holds a code. */
const couponCheck = (coupon: Coupon | null): CodeCheck | null => coupon && { code: coupon.code, off: coupon.off, percent: coupon.percent, min: coupon.min };

/** The code an order had, as checkout holds one (its terms as they were given). */
const codeOf = (deals: readonly Applied[]): CodeCheck | null => {
  const had = deals.find((deal) => deal.kind === "code");
  return had ? { code: had.code, off: had.off, percent: had.percent, min: had.min } : null;
};

/** 小费 (T73): none, a share of the goods after what comes off, or an amount of one's own; all of it goes to the shop. */
function TipPick({ base, pick, own, onPick, onOwn }: { base: number; pick: number | "own"; own: string; onPick: (pick: number | "own") => void; onOwn: (typed: string) => void }) {
  const choices: (number | "own")[] = [0, ...TIP_CHOICES, "own"];
  return (
    <fieldset class="tip-pick">
      <legend class="field-label">{t("tipTitle")}</legend>
      <div class="seg">
        {choices.map((choice) => (
          <button type="button" key={String(choice)} class="seg-btn tip-btn" aria-pressed={pick === choice} onClick={() => {
            onPick(choice);
            felt();
          }}>
            {choice === 0 ? t("tipNone") : choice === "own" ? t("tipOwn") : <>{choice}%<small>{money(tipOf(base, choice))}</small></>}
          </button>
        ))}
      </div>
      {pick === "own" && (
        <label class="field">
          <span class="field-label">{t("tipAmount")}</span>
          <input type="text" name="tip" inputMode="decimal" autocomplete="off" placeholder="0.00" value={own} onInput={(event) => onOwn(event.currentTarget.value)} />
        </label>
      )}
      <p class="hint">{t("tipHint")}</p>
    </fieldset>
  );
}
/** 小费: dollars as typed, in cents, no more than the goods; nothing for what isn't an amount. */
function ownTip(typed: string, base: number): number {
  const dollars = Number(typed.trim().replace(/^\$/, ""));
  return Number.isFinite(dollars) && dollars > 0 ? Math.min(Math.round(dollars * 100), base, TIP_MAX) : 0;
}

/** What a buyer fills in at checkout. */
/** How the goods come, as the buyer chooses: picked up, delivered to an area, or by post (sent as a delivery). */
type Way = How | "post";

interface Typed {
  how: Way;
  pickupId: string;
  ruleId: string;
  address: string;
  name: string;
  phone: string;
  wechat: string;
  note: string;
  /** a code the server said this group buy has (src/client/ui/Deals.tsx CodeField); `codeSet`: the buyer chose it (or took it out), so no claimed coupon takes its place */
  code: CodeCheck | null;
  codeSet: boolean;
  /** 预约时间: the start of the time picked, or null */
  slot: number | null;
  /** 小费 (T73): a share of the goods in percent, "own" for an amount typed in (`tipOwn`, dollars), 0 for none; absent in what older pages kept */
  tip?: number | "own";
  tipOwn?: string;
  /** 送礼物 (T158): it's for somebody else, and what's said of that; null or absent: it isn't */
  gift?: Gift | null;
}

/** Keep both versions on screen until the buyer accepts this exact replacement or edits the draft. */
function QuoteReview({ before, after }: { before: Quote; after: Quote }) {
  return (
    <section class="checkout-part" role="alert">
      <h2 class="panel-title problem">{t("quoteChanged")}</h2>
      {[before, after].map((q, index) => {
        const estimate = q.lines.some((line) => weighed(line.unit));
        return (
          <div key={index}>
            <h3>{t(index ? "quoteAfter" : "quoteBefore")}</h3>
            {q.point && <p>{[q.point.name, q.point.address, q.point.hours].filter(Boolean).join(" · ")}</p>}
            {q.rule && <p>{q.rule.label} · {ruleText(q.rule)}</p>}
            {q.slot && <p>{slotWords(q.slot)}</p>}
            <dl class="sums">
              {q.lines.map((line) => (
                <div key={line.itemId}>
                  <dt>
                    {line.name} · {priceText(line.price, line.unit)} × {qtyText(line.unit, line.qty)}
                    <MealNote meal={line.meal} />
                  </dt>
                  <dd>{money(lineAmount(line.price, line.qty))}</dd>
                </div>
              ))}
              <DealLines deals={q.deals} />
              {q.rule && <div><dt>{t(q.rule.kind === "post" ? "postFee" : "fee")}</dt><dd>{money(q.fee)}</dd></div>}
              <TaxLines gst={q.gst} pst={q.pst} tip={q.tip} />
              <div class="sums-total">
                <dt>{t(estimate ? "totalEstimate" : "total")}</dt>
                <dd>{money(q.total)}</dd>
              </div>
            </dl>
            {estimate && <p class="hint">{t("weighNote")}</p>}
          </div>
        );
      })}
    </section>
  );
}

function CheckoutHeader({ title, onBack }: { title: string; onBack: () => void }) {
  return (
    <header class="bar">
      <button type="button" class="bar-back" onClick={onBack}>
        <IconBack />
        {t("back")}
      </button>
      <span class="bar-brand">{title}</span>
      <LangSwitch />
    </header>
  );
}

// Focus without letting the browser scroll the heading away or hide the choice behind the dock.
function focusNext(form: HTMLFormElement, selector: string) {
  const next = form.querySelector<HTMLElement>(selector) ?? form.querySelector<HTMLElement>('.slot-day[aria-pressed="true"]');
  if (!next) return;
  next.focus({ preventScroll: true });
  const heading = next.closest('[aria-labelledby="slot-title"]')?.querySelector("h2");
  const box = next.getBoundingClientRect();
  const top = heading?.getBoundingClientRect().top ?? box.top;
  const bottom = Math.min(innerHeight - (form.querySelector<HTMLElement>(".dock")?.offsetHeight ?? 0),
    form.querySelector(".toast")?.getBoundingClientRect().top ?? innerHeight);
  if (top < 0 || box.bottom > bottom) {
    const start = box.bottom - top <= bottom ? top : box.top;
    window.scrollBy({ top: (start + box.bottom - bottom) / 2, behavior: "instant" });
  }
}

/** In checkout's place on a phone nobody is signed in on, where an order asks for that. The cart waits, and signing in comes back to it. */
function SignFirst({ to, pieces, onBack }: { to: string; pieces: number; onBack: () => void }) {
  return (
    <div class="page page-grouped page-room page-mid">
      <CheckoutHeader title={t("checkoutTitle")} onBack={onBack} />
      <div class="empty">
        <EmptyArt />
        <h1>{t("signFirst")}</h1>
        <p>{t("signFirstWhy", { n: pieces })}</p>
        <a class="btn btn-primary btn-block" href={signInAt(to)}>
          {t("signFirstGo")}
        </a>
      </div>
    </div>
  );
}

/**
 * One screen, one sheet of paper (T79): the order's ticket being filled in, under its shop's head. How
 * to get it, when, who you are, each numbered and ticked once it's done; what it comes to; and the
 * button, with when and where over it. Sent, it's printed as the order's own (Ticket.tsx).
 */
function Checkout({
  children,
  together,
  direct,
  repeat,
  onSubmitOrder,
  page,
  basket,
  later,
  onLater,
  onPrivacy,
  changing,
  typed,
  onTyped,
  onBack,
  onAdjust,
  onClosed,
  onSignIn,
  onLook,
  onWrapped,
  onDone,
}: {
  page: OfferPage;
  children: ComponentChildren;
  together?: Together;
  direct: boolean;
  repeat: boolean;
  onSubmitOrder: () => void;
  basket: ReturnType<typeof priceCart<PublicItem>>;
  /** 哪几天有 (T155): the goods of the cart left for another order; leaving these for one (an order being changed can't) */
  later: readonly PublicItem[];
  onLater?: (ids: readonly string[]) => void;
  onPrivacy: (form: Typed) => void;
  changing: OrderPage | null;
  typed: Typed | null;
  onTyped: (typed: Typed) => void;
  onBack: () => void;
  onAdjust: (items: { id: string; left: number }[], text: string) => Promise<void>;
  onClosed: () => Promise<void>;
  /** the sign-in on this phone is no longer good, or one is asked for since the page opened */
  onSignIn: () => void;
  /** the page is read again: something ran out for the day picked (每天最多做几份) */
  onLook: () => Promise<unknown>;
  /** 送礼物: wrapped, to be sent by its link (nothing's ordered yet) */
  onWrapped: (token: string, lines: { itemId: string; qty: number }[]) => void;
  onDone: (order: OrderPage) => void;
}) {
  const { lines, goods, left, estimate } = basket;
  const me = useMemo(savedMe, []);
  const was = changing?.order;
  const [review, setReview] = useState<{ before: Quote; after: Quote } | null>(null);
  const rulesOf = (way: Way) => page.rules.filter((rule) => (rule.kind === "post") === (way === "post"));
  const ways: Way[] = [...(page.points.length ? (["pickup"] as const) : []), ...(rulesOf("delivery").length ? (["delivery"] as const) : []), ...(rulesOf("post").length ? (["post"] as const) : [])];
  // (a delivery that's by post is chosen as post)
  const wasWay: Way | undefined = was ? (was.how === "delivery" && changing?.rule?.kind === "post" ? "post" : was.how) : undefined;
  const firstWay: Way = wasWay ?? (me.how && ways.includes(me.how) ? me.how : ways[0]);
  // It starts as it was left a moment ago; else as the order being changed has it; else as this
  // phone last ordered (its pickup point too, where this group buy has one by that name). A place
  // is chosen already otherwise only where there's just one to choose.
  const [form, setForm] = useState<Typed>(
    () =>
      typed ?? {
        how: firstWay,
        pickupId: changing?.point?.id ?? (page.points.length === 1 ? page.points[0].id : (page.points.find((point) => me.pickup && point.name === me.pickup)?.id ?? "")),
        ruleId: changing?.rule?.id ?? (rulesOf(firstWay).length === 1 ? rulesOf(firstWay)[0].id : ""),
        address: was?.address || me.address,
        name: was?.name ?? me.name,
        phone: was ? "" : me.phone,
        wechat: was?.wechat ?? me.wechat,
        note: was?.note ?? "",
        // (an order being changed keeps its code, as it was given; and its time)
        code: was ? codeOf(was.deals) : null,
        codeSet: false,
        slot: was?.slot?.at ?? null,
        // (an order being changed keeps its tip, as an amount)
        tip: was?.tip ? "own" : 0,
        tipOwn: was?.tip ? (was.tip / 100).toFixed(2) : "",
      },
  );
  const { how, pickupId, ruleId, address, name, phone, wechat, note } = form;
  // 送礼物 (T158): `asks`: whoever it's for says when and where, from its link
  const [, giftCame] = useState(0);
  const gifted = was ? null : (form.gift ?? null);
  const asks = !!gifted?.ask;
  const giftSoon = () => (giftPart ? Promise.resolve(giftPart) : giftPartComes().then((part) => (giftCame((n) => n + 1), part)));
  useEffect(() => {
    if (gifted) void giftSoon().catch(() => undefined);
  }, []);
  /** Said to be a gift, or not any more, at once: what's asked of one comes a moment after. (Whose door it goes to isn't its giver's.) */
  const giftIs = (on: boolean) => {
    felt();
    set(on ? { gift: NEW_GIFT, address: "" } : { gift: null, address: address || me.address });
    if (on)
      giftSoon().catch(() => {
        set({ gift: null, address: me.address });
        setProblems({ form: t("netDown") });
      });
  };
  // 预约时间: this group buy has times to book, and they're not for what's mailed
  const samePlace = wasWay === how && (how === "pickup" ? pickupId === changing?.point?.id : ruleId === changing?.rule?.id);
  const kept = samePlace ? was?.slot ?? null : null;
  const keeping = samePlace && form.slot === (kept?.at ?? null);
  const booking = !asks && (page.slots !== null || kept !== null) && how !== "post";
  const points = keeping && changing?.point ? page.points.map((point) => point.id === pickupId ? changing.point! : point) : page.points;
  const areas = rulesOf(how).map((area) => keeping && area.id === ruleId && changing?.rule
    ? { ...area, label: changing.rule.label, hours: changing.rule.hours, kind: changing.rule.kind } : area);
  const [takenUp, setTakenUp] = useState<ReadonlySet<number>>(new Set());
  // who's ordering, as this phone last ordered: a card to check at a glance, opened to change
  // (an order being changed shows its fields, its number fixed); the extras, folded until wanted
  const digitsKnown = !was && phoneDigits(me.phone);
  const [whoOpen, setWhoOpen] = useState(() => was !== undefined || !me.name.trim() || !digitsKnown || (typed !== null && (typed.name !== me.name || typed.phone !== me.phone)));
  const [extras, setExtras] = useState(() => !!(form.wechat.trim() || form.note.trim()));
  const [noteOpen, setNoteOpen] = useState(() => !!form.note.trim());
  // 集点卡: this phone's cards at the shop (one for each number it ordered with), and the one for the number now, with a coupon to use
  // (and 店铺券: the coupons the shop sent those numbers)
  const [stampCards, setStampCards] = useState<StampView[]>([]);
  const [gifts, setGifts] = useState<GiftView[]>([]);
  useEffect(() => {
    const held = myOrders();
    if (!held.length) return;
    lookMine(held.map(({ code, tail }) => ({ code, tail }))).then(
      (got) => {
        setStampCards(got.stamps.filter((card) => card.shop.slug === page.shop.slug));
        setGifts(got.gifts.filter((gift) => gift.shop.slug === page.shop.slug));
      },
      () => undefined,
    );
  }, []);
  const tailNow = was ? was.tail : lastFour(phoneDigits(phone) ?? "");
  const stampCard = stampCards.find((card) => card.rewards > 0 && card.tail === tailNow) ?? null;
  const stamp: CodeCheck | null = stampCard && { code: STAMP_CODE, off: stampCard.off, percent: 0, min: stampCard.min };
  // (of the shop's coupons for this number, the one that takes most off now)
  const giftCard = gifts.filter((gift) => gift.tail === tailNow && left >= gift.min).sort((a, b) => b.off - a.off)[0] ?? null;
  const gift: CodeCheck | null = giftCard && { code: GIFT_CODE, off: giftCard.off, percent: 0, min: giftCard.min };
  // what goes on by itself: the claimed coupon, the card's or the shop's, whichever takes most off now
  const auto = was || form.codeSet ? null : better(better(couponCheck(bestCoupon(page.coupons, claimedCoupons(page.offer.id), left)), stamp, left), gift, left);
  const code = was || form.codeSet ? form.code : auto;
  const [problems, setProblems] = useState<Problems>({});
  /** how many times sending it has been turned back */
  const [tries, setTries] = useState(0);
  const [busy, setBusy] = useState(false);
  const wide = useWide();
  const sheet = useRef<HTMLFormElement>(null);
  const set = (change: Partial<Typed>) => {
    if ("how" in change || "pickupId" in change || "ruleId" in change || "slot" in change || "phone" in change || "code" in change) setReview(null);
    const next = { ...form, ...change };
    setForm(next);
    onTyped(next);
    // what was wrong with something stops being said once it's touched
    const still = { ...problems };
    if ("how" in change || "pickupId" in change || "ruleId" in change) delete still.where;
    for (const field of ["name", "phone", "address", "code", "slot"] as const) if (field in change) delete still[field];
    if ("gift" in change) delete still.gift;
    delete still.form;
    delete still.pending;
    if (Object.keys(still).length !== Object.keys(problems).length) setProblems(still);
  };
  const [folded, setFolded] = useState(false);
  const choosePlace = (choice: Pick<Typed, "pickupId"> | Pick<Typed, "ruleId">) => {
    set(choice);
    felt();
    setFolded(true);
  };
  useLayoutEffect(() => {
    if (!folded || !sheet.current) return;
    const times = how === "pickup" && booking && sheet.current.querySelector(".slot, .slot-day");
    focusNext(sheet.current, times ? timeToPick(sheet.current) : whoOpen ? ".checkout-name" : 'button[type="submit"]');
  }, [folded]);

  const turnBack = (found: Problems) => {
    // (something wrong with who: the card opens, so it can be fixed)
    if (found.name || found.phone) setWhoOpen(true);
    setProblems(found);
    setTries((n) => n + 1);
  };

  // turned back: what's wrong is brought into view, and the first field to fix is ready to type in
  useEffect(() => {
    if (!tries) return;
    const field = sheet.current?.querySelector<HTMLElement>('[aria-invalid="true"]');
    if (field) field.focus({ preventScroll: true });
    (field ?? sheet.current?.querySelector('[role="alert"]') ?? sheet.current?.querySelector(".problem"))?.scrollIntoView({ block: "center" });
  }, [tries]);

  // (delivery and post are both delivered: the rule chosen, of the way chosen)
  const rule = asks || how === "pickup" ? null : (areas.find((r) => r.id === ruleId) ?? null);
  const point = !asks && how === "pickup" ? points.find((p) => p.id === pickupId) ?? null : null;
  // (what bringing a gift comes to, the dearest way there is for so much; null: it isn't brought)
  const doors = page.rules.filter((one) => goods >= one.min).map((one) => deliveryFee(one, goods));
  const brought = doors.length ? Math.max(...doors) : null;
  const chosen = point?.name ?? rule?.label;
  useLayoutEffect(() => {
    if (!repeat || !sheet.current) return;
    const target = !chosen ? 'input[type="radio"]'
      : how !== "pickup" && !address.trim() ? "textarea"
      : booking ? timeToPick(sheet.current)
      : whoOpen ? ".checkout-name" : ".who-card";
    focusNext(sheet.current, target);
  }, [repeat]);
  const singlePickup = page.points.length === 1 && !page.rules.length;
  const summary = folded && chosen && (
    <button type="button" class="btn btn-quiet btn-block row-between" onClick={() => setFolded(false)}>
      <strong>{[chosen, point?.address, point?.hours ?? rule?.hours].filter(Boolean).join(" · ")}</strong>
      <span>{t("changePoint")}</span>
    </button>
  );
  const short = rule && goods < rule.min ? rule.min - goods : 0;
  const fee = rule ? deliveryFee(rule, goods) : 0;
  const toFree = rule && fee > 0 && rule.freeFrom !== null ? rule.freeFrom - goods : 0;
  // what comes off, as the server will reckon it: each good's 多件优惠 (above), then on what's left the 满减 it reaches and the code (from its minimum)
  const discounts = basket.discounts(code ? { kind: "code", ...code, uses: null, once: false, shown: false } : null);
  // (哪几天有 and 每天最多做几份, T155, T156: the times all of it can be had at)
  const items = lines.map(({ item, qty }) => ({ ...item, want: qty }));
  const times = timesFor(page.slots ?? [], items);
  const selected = times.flatMap((day) => day.slots).find((slot) => slot.at === form.slot);
  const slot = keeping ? kept : booking && selected ? { at: selected.at, end: selected.end } : null;
  // 税和小费 (T73): as the server will reckon them, on the goods after what comes off
  const shopTax = page.shop.pays?.tax;
  const off = centsOf(discounts);
  const taxes = taxesOf(lines.map(({ item, qty }) => ({ amount: lineAmount(item.price, qty), taxed: item.taxed ?? 0 })), off, fee, ratesOf(shopTax));
  const tipBase = Math.max(0, goods - off);
  const tipPick = shopTax?.tips ? form.tip ?? 0 : 0;
  const tip = tipPick === "own" ? ownTip(form.tipOwn ?? "", tipBase) : tipOf(tipBase, tipPick);
  const quote = review?.after ?? quoteOf({
    lines: lines.map(({ item, qty }) => ({ itemId: item.id, name: fullName(item), unit: item.unit, price: item.price, qty, ...(item.meal?.length ? { meal: item.meal } : {}), ...(item.taxed ? { taxed: item.taxed } : {}) })),
    deals: discounts, goods, fee, point, rule, slot, gst: taxes.gst, pst: taxes.pst, tip,
  });
  const { total } = quote;
  // what the goods' prices before come to over their prices (an estimate for what's weighed)
  const saved = lines.reduce((sum, { item, qty }) => sum + (item.compareAt !== null && item.compareAt > item.price ? lineAmount(item.compareAt, qty) - lineAmount(item.price, qty) : 0), 0);

  async function submit(event: Event) {
    event.preventDefault();
    if (busy) return;
    const found: Problems = {};
    if (!name.trim()) found.name = t("needName");
    const digits = was ? "" : phoneDigits(phone);
    if (!was && !digits) found.phone = t("needPhone");
    if (code && left < code.min) found.code = t("dealCodeMin", { m: money(code.min) });
    const wrong = gifted && giftPart?.giftTrouble(gifted);
    if (wrong) found.gift = wrong;
    if (asks) {
      // (brought only, and not enough of it for that yet)
      if (!page.points.length && brought === null) found.form = t("short", { m: money(Math.min(...page.rules.map((one) => one.min)) - goods) });
      return Object.keys(found).length ? turnBack(found) : void wrapIt();
    }
    if (how === "pickup" && !page.points.some((point) => point.id === pickupId)) found.where = t("needWhere");
    if (how !== "pickup" && !rule) found.where = t(how === "post" ? "needPost" : "needArea");
    if (how !== "pickup" && rule && short > 0) found.where = t("short", { m: money(short) });
    if (how !== "pickup" && !address.trim()) found.address = t("needAddress");
    else if (how === "post" && !POSTCODE_RE.test(address)) found.address = t("needPostcode");
    if (booking && !keeping && !slot && !review) found.slot = t(times.length && times.every((day) => day.slots.length === 1) ? "needDay" : "needSlot");
    if (Object.keys(found).length) return turnBack(found);
    setProblems({});

    // (拼单: from a friend's link, it says whose)
    const from = was ? null : fromOf(page.offer.id);
    const order: OrderInput = {
      key: newKey(), quote, name, phone: was ? "" : phone, wechat, note,
      how: how === "pickup" ? "pickup" : "delivery",
      ...(how === "pickup" ? { pickupId } : { ruleId, address }),
      lines: quote.lines.map(({ itemId, qty, price }) => ({ itemId, qty, price, multi: multiKey(page.items.find((item) => item.id === itemId)?.multi ?? null) })),
      code: code?.code ?? "",
      ...(quote.slot ? { slot: quote.slot.at } : {}),
      ...(quote.tip ? { tip: quote.tip } : {}),
      ...(code?.code === STAMP_CODE && stampCard ? { proof: stampCard.proof } : {}),
      ...(code?.code === GIFT_CODE && giftCard && !was ? { gift: giftCard.id, proof: giftCard.proof } : {}),
      ...(from ? { from } : {}),
      ...(was ? {} : { source: sourceOf(page.offer.id) ?? undefined, ...cameBy(page.offer.id, lines.map(({ item }) => item)) }),
      ...(gifted ? { to: { name: gifted.name, words: gifted.words, phone: gifted.phone } } : {}),
      ...(together?.order ? { party: together.order } : {}),
    };
    onSubmitOrder();
    setBusy(true);
    // (kept on this phone for next time, whether or not this order goes through; a gift's place isn't its giver's)
    if (gifted) saveMe({ ...me, name: name.trim(), phone, wechat: wechat.trim() });
    else if (!was) saveMe({ name: name.trim(), phone, wechat: wechat.trim(), how, address: how !== "pickup" ? address.trim() : me.address, pickup: how === "pickup" ? (page.points.find((point) => point.id === pickupId)?.name ?? me.pickup) : me.pickup });
    try {
      const got = was ? await changeOrder(was.code, tailOf(was.code) ?? was.tail, order) : await placeOrder(page.offer.id, order);
      // (a claimed coupon is used up on this phone once an order has it)
      const used = got.order.deals.find((deal) => deal.kind === "code")?.code;
      if (used && claimedCoupons(page.offer.id).includes(used)) claimCoupon(page.offer.id, used, false);
      onDone(got);
    } catch (e) {
      await failed(e);
    }
  }

  /** 送礼物 (T158): wrapped, for its giver to send; when, where and what bringing it comes to are said by whoever it's for. */
  async function wrapIt() {
    if (!gifted) return;
    onSubmitOrder();
    setBusy(true);
    setProblems({});
    saveMe({ ...me, name: name.trim(), phone, wechat: wechat.trim() });
    const by = cameBy(page.offer.id, lines.map(({ item }) => item));
    try {
      const { wrapPresent } = await giftSoon();
      const wrapped = await wrapPresent(page.offer.id, {
        key: newKey(), name, phone, wechat, note,
        lines: lines.map(({ item, qty }) => ({ itemId: item.id, qty, price: item.price, multi: multiKey(item.multi) })),
        code: code?.code ?? "",
        ...(tip ? { tip } : {}),
        ...(code?.code === STAMP_CODE && stampCard ? { proof: stampCard.proof } : {}),
        ...(code?.code === GIFT_CODE && giftCard ? { gift: giftCard.id, proof: giftCard.proof } : {}),
        source: sourceOf(page.offer.id) ?? undefined, ...by,
        to: { name: gifted.name, words: gifted.words, wrap: gifted.wrap }, door: gifted.door || !page.points.length,
      });
      if (code && claimedCoupons(page.offer.id).includes(code.code)) claimCoupon(page.offer.id, code.code, false);
      onWrapped(wrapped.token, lines.map(({ item, qty }) => ({ itemId: item.id, qty })));
    } catch (e) {
      await failed(e);
    }
  }

  /** It didn't go through: why, said where it's to be put right. */
  async function failed(e: unknown) {
      const why = e instanceof ApiFail ? e.code : "failed";
      const detail = e instanceof ApiFail ? e.detail : {};
      setBusy(false);
      if (why === "to" || why === "cardlink" || why === "tophone") return turnBack({ gift: why });
      if (why === "quote" && detail.newQuote) {
        setReview({ before: quote, after: detail.newQuote });
        return turnBack({});
      }
      if (why === "how" || why === "min" || why === "address" || why === "postcode") setReview(null);
      if (!was && why === "inuse") return turnBack({ pending: t("orderPending") });
      if ((why === "soldout" || why === "perbuyer") && detail.items) return void onAdjust(detail.items, t(why === "soldout" ? "errSoldout" : page.offer.kind === "store" ? "errPerbuyerDay" : "errPerbuyer"));
      if (why === "closed") return void onClosed();
      if (why === "signin") return onSignIn();
      if (why === "lines") return turnBack({ form: lineLimit() });
      if (why === "item" || why === "qty" || why === "empty") return void onAdjust([], t("errGone"));
      // (a price that moved since the page was read: a sale started or over, or the merchant's change; read again, and said)
      if (why === "price") return void onAdjust([], t("errPrice"));
      // (预约时间: a time gone or filled meanwhile: marked so here, and another to pick)
      if (why === "slot" || why === "slotfull") {
        if (form.slot !== null) setTakenUp((had) => new Set([...had, form.slot as number]));
        set({ slot: null });
        return turnBack({ slot: t(why === "slotfull" ? "errSlotFull" : "errSlot") });
      }
      if (why === "dayfull") {
        await onLook();
        set({ slot: null });
        return turnBack({ slot: t("errDayFull") });
      }
      // (a code it can't have: said by it, and taken back unless it only needs more goods)
      if (why === "code" || why === "codeused" || why === "codeonce" || why === "codemin") {
        if (why !== "codemin") set({ code: null, codeSet: true });
        return turnBack({ code: why === "codemin" ? t("dealCodeMin", { m: money(detail.min ?? 0) }) : code?.code === STAMP_CODE ? t("stampGone") : code?.code === GIFT_CODE ? t("giftGone") : codeTrouble(why) });
      }
      const words: Problems =
        why === "name"
          ? { name: t("needName") }
          : why === "phone"
            ? { phone: t("needPhone") }
            : why === "address" || why === "postcode"
              ? { address: t(why === "postcode" ? "needPostcode" : "needAddress") }
              : why === "min"
                ? { where: t("short", { m: money((detail.min ?? goods) - goods) }) }
                : why === "how"
                  ? { where: t(how === "pickup" ? "needWhere" : how === "post" ? "needPost" : "needArea") }
                  : { form: why === "many" && asks && giftPart ? giftPart.tooMany() : why === "many" && page.offer.kind === "store" ? t("errManyStore", { n: ORDERS_PER_PHONE }) : t(why === "many" ? "errMany" : why === "full" ? "errFull" : why === "paid" ? "errPaid" : why === "cancelled" ? "errCancelled" : why === "busy" ? "errBusy" : why === "limit" ? "limit" : why === "network" ? "netDown" : "failed") };
      turnBack(words);
  }

  // on a computer the button is under what it comes to, beside the rest (T99); a price that changed is looked at first
  const aside = wide && !review;
  const wrong = (
    <>
      {problems.pending && (
        <p class="problem center" role="alert">
          {problems.pending} <a href={`${BASE}/me#me-orders`}>{t("myOrders")}</a>
        </p>
      )}
      {problems.form && (
        <p class="problem center" role="alert">
          {problems.form}
        </p>
      )}
    </>
  );
  const dock = (
      <div class="dock">
        {/* (when and where, as picked: the parts that say it have scrolled away by now) */}
        {!review && (slot || chosen) && (
          <p class="dock-when">
            {slot && <strong>{`${slotDayWords(vancouverDay(slot.at), vancouverDay(page.now)).top} ${clockSpan(keeping ? slot.at : (selected?.from ?? slot.at), slot.end)}`}</strong>}
            {chosen && <span>{chosen}</span>}
          </p>
        )}
        <button type="submit" class="btn btn-primary btn-block" disabled={busy || lines.length === 0}>
          {asks ? t(busy ? "presentGoing" : "presentGo") : busy ? t("placing") : t(review ? (was ? "quoteSave" : "quotePlace") : was ? "saveChange" : "place", { m: `${quote.lines.some((line) => weighed(line.unit)) ? `${t("estimate")} ` : ""}${money(total)}` })}
        </button>
      </div>
  );
  return (
    <form class="page page-with-dock page-grouped page-room page-form" data-direct={direct || undefined} onSubmit={submit} noValidate ref={sheet}>
      <CheckoutHeader title={was ? t("changeTitle", { code: was.code }) : t("checkoutTitle")} onBack={onBack} />

      <div class="checkout-ticket" style={brandStyle(page.shop.look.color)}>
      <div class="ticket-head">
        <TicketHead
          name={page.shop.name}
          logo={page.shop.look.logo}
          end={
            // 送礼物 (T158): it may be for somebody else. (Most aren't: a small button at the top, T159, and nothing to read past)
            !was && !review && !together ? (
              <label class="gift-pick" onPointerDown={() => void giftSoon().catch(() => undefined)}>
                <input type="checkbox" name="gift" checked={!!gifted} onChange={(event) => giftIs(event.currentTarget.checked)} />
                <span class="gift-pick-in">
                  {gifted ? <IconCheck size={14} /> : <IconPresent size={16} />}
                  {t("presentToggle")}
                </span>
              </label>
            ) : (
              <span class="ticket-seq">{t("cartCount", { n: basket.pieces })}</span>
            )
          }
        />
      </div>
      {gifted && !review && !giftPart && (
        <div class="checkout-part">
          <Ghosts kind="list" />
        </div>
      )}
      {gifted && !review && giftPart && <giftPart.GiftPart gift={gifted} brought={page.points.length ? brought : null} problem={problems.gift ?? null} onChange={(change) => set({ gift: { ...gifted, ...change } })} />}

      {!review && !asks && <section class="checkout-part">
        <StepTitle done={how === "pickup" ? point !== null : rule !== null && short <= 0 && (how === "post" ? POSTCODE_RE.test(address) : !!address.trim())}>{t(gifted ? "howTheirs" : "howLabel")}</StepTitle>
        {ways.length > 1 && (
          <div class="seg" role="group" aria-label={t(gifted ? "howTheirs" : "howLabel")}>
            {ways.map((way) => (
              <button type="button" key={way} class="seg-btn" aria-pressed={how === way} onClick={() => {
                setFolded(false);
                set({ how: way, ...(rulesOf(way).some((r) => r.id === ruleId) ? {} : { ruleId: rulesOf(way).length === 1 ? rulesOf(way)[0].id : "" }) });
              }}>
                {t(way)}
              </button>
            ))}
          </div>
        )}
        {how === "pickup" ? (
          <fieldset class="choices">
            <legend class="field-label">{t("whereLabel")}</legend>
            {singlePickup ? <span class="choice-what">
              <strong>{chosen}</strong>
              <span class="hint">{[point?.address, point?.hours].filter(Boolean).join(" · ")}</span>
              {point?.exact && <span class="hint">{t("doorLater")}</span>}
            </span> : summary || points.map((point) => (
              <label key={point.id} class="choice">
                <input type="radio" name="pickup" checked={pickupId === point.id} onClick={() => choosePlace({ pickupId: point.id })} />
                <span class="choice-what">
                  <strong>{point.name}</strong>
                  {point.address && <span class="hint">{point.address}</span>}
                  {point.hours && <span class="hint">{point.hours}</span>}
                  {point.exact && pickupId === point.id && <span class="hint">{t("doorLater")}</span>}
                </span>
              </label>
            ))}
          </fieldset>
        ) : (
          <>
            <fieldset class="choices">
              <legend class="field-label">{t(how === "post" ? "postLabel" : "areaLabel")}</legend>
              {summary || areas.map((r) => (
                <label key={r.id} class="choice">
                  <input type="radio" name="area" checked={ruleId === r.id} onClick={() => choosePlace({ ruleId: r.id })} />
                  <span class="choice-what">
                    <strong>{r.label}</strong>
                    <span class="hint">{ruleText(r)}</span>
                  </span>
                </label>
              ))}
            </fieldset>
            {rule && short <= 0 && toFree > 0 && <p class="hint">{t(how === "post" ? "postToFree" : "toFree", { m: money(toFree) })}</p>}
            <label class="field">
              <span class="field-label">{t(how === "post" ? "postAddressLabel" : "addressLabel")}</span>
              <textarea name="address" rows={how === "post" ? 3 : 2} maxLength={200} autocomplete="street-address" placeholder={t(how === "post" ? "postAddressPlaceholder" : "addressPlaceholder")} value={address} aria-invalid={problems.address ? "true" : undefined} onInput={(event) => set({ address: event.currentTarget.value })} />
              {problems.address && <span class="problem">{problems.address}</span>}
            </label>
          </>
        )}
        {problems.where && (
          <p class="problem" role="alert">
            {problems.where}
          </p>
        )}
        {how !== "pickup" && rule && short > 0 && !problems.where && <p class="problem">{t("short", { m: money(short) })}</p>}
        {/* (no times to book here: which days, to go by when they settle one) */}
        {!booking && how !== "post" && <SomeDays goods={items} />}
      </section>}

      {/* 预约时间: a day, then a time (full ones can't be picked); what's mailed books none */}
      {!review && booking && (
        <SlotPicker
          door={how !== "pickup"}
          days={times}
          now={page.now}
          first={dayAsked(page.shop.slug)}
          none={page.slots?.length && !times.length ? <Apart days={page.slots.filter((day) => day.slots.some((slot) => !slot.full))} goods={items} onLeave={onLater} /> : null}
          picked={selected || kept ? form.slot : null}
          kept={kept}
          takenUp={takenUp}
          problem={problems.slot ?? null}
          onPick={(at) => {
            set({ slot: at });
            felt();
            if (how === "pickup" && sheet.current) focusNext(sheet.current, ".checkout-name, .who-card");
          }}
        >
          <SomeDays goods={items} days={page.slots ?? []} />
          <LeftOut goods={later} onBack={() => onLater?.([])} />
        </SlotPicker>
      )}

      <section class="checkout-part">
        <StepTitle done={!!name.trim() && (!!was || !!phoneDigits(phone))}>{t(gifted ? "presentYou" : "contactLabel")}</StepTitle>
        {/* 示例店 (T72): the order is only a demo, and nobody's real name or number belongs in it: made-up ones at a tap */}
        {page.shop.demo && (
          <p class="demo-note" role="note">
            {t("demoCheckout")}
            {whoOpen && !was && (
              <button type="button" class="link-btn" onClick={() => set({ name: t("demoName"), phone: `604555${String(100 + Math.floor(Math.random() * 100)).padStart(4, "0")}` })}>
                {t("demoFill")}
              </button>
            )}
          </p>
        )}
        {whoOpen ? (
          <>
            <label class="field">
              <span class="field-label">{t("name")}</span>
              <input class="checkout-name" type="text" name="name" maxLength={30} autocomplete="name" placeholder={t("namePlaceholder")} value={name} aria-invalid={problems.name ? "true" : undefined} onInput={(event) => set({ name: event.currentTarget.value })} />
              {problems.name ? <span class="problem">{problems.name}</span> : page.offer.roster === "names" && <span class="hint">{t("nameShown")}</span>}
            </label>
            <label class="field">
              <span class="field-label">{t("phone")}</span>
              <input type="tel" name="phone" inputMode="tel" maxLength={24} autocomplete="tel" placeholder={t("phonePlaceholder")} value={was ? `···· ${was.tail}` : phone} readOnly={!!was} aria-invalid={problems.phone ? "true" : undefined} onInput={(event) => set({ phone: event.currentTarget.value })} />
              {problems.phone ? <span class="problem">{problems.phone}</span> : was && <span class="hint">{t("phoneFixed")}</span>}
            </label>
          </>
        ) : (
          <div class="who-card" tabIndex={-1}>
            <span class="who-mark" aria-hidden="true">
              {initial(name)}
            </span>
            <span class="who-what">
              <strong>{name.trim()}</strong>
              <span class="hint">
                {phoneText(phoneDigits(phone) ?? "")}
                {wechat.trim() && ` · ${t("wechatShort")} ${wechat.trim()}`}
              </span>
              {page.offer.roster === "names" && <span class="hint">{t("nameShown")}</span>}
            </span>
            <button type="button" class="link-btn" aria-label={t("whoChangeLabel")} onClick={() => setWhoOpen(true)}>
              {t("whoChange")}
            </button>
          </div>
        )}
        {/* the extras: a WeChat ID (kept with who, so it's on the card once there is one) and a note for this order */}
        {whoOpen && (extras ? (
          <label class="field">
            <span class="field-label">{t("wechat")}</span>
            <input type="text" name="wechat" maxLength={40} autocomplete="off" autocapitalize="off" placeholder={t("wechatPlaceholder")} value={wechat} onInput={(event) => set({ wechat: event.currentTarget.value })} />
          </label>
        ) : (
          <button type="button" class="link-btn more-btn" onClick={() => setExtras(true)}>
            <IconPlus size={16} />
            {t("addExtras")}
          </button>
        ))}
        {(whoOpen ? extras : noteOpen) ? (
          <label class="field">
            <span class="field-label">{t("note")}</span>
            <textarea name="note" rows={2} maxLength={300} placeholder={t("notePlaceholder")} value={note} onInput={(event) => set({ note: event.currentTarget.value })} />
          </label>
        ) : (
          !whoOpen && (
            <button type="button" class="link-btn more-btn" onClick={() => setNoteOpen(true)}>
              <IconPlus size={16} />
              {t("addNote")}
            </button>
          )
        )}
      </section>

      {review ? (
        <>
          {review.after.rule && <p class="hint">{address}</p>}
          <QuoteReview {...review} />
          <button type="button" class="link-btn" onClick={() => setReview(null)}>{t("quoteEdit")}</button>
        </>
      ) : <section class="checkout-part">
        <h2 class="panel-title">{t("goods")}</h2>
        {together?.said}
        <ul class="sum-lines sum-lines-pics">
          {lines.map(({ item, qty, amount }) => (
            <li key={item.id}>
              <span class="sum-what">
                {item.photo ? (
                  <img class="sum-pic" src={photoUrl(item.photo, true)} alt="" width={44} height={44} decoding="async" />
                ) : (
                  <span class="sum-pic sum-pic-none" aria-hidden="true">
                    {initial(item.name)}
                  </span>
                )}
                <span>
                  {fullName(item)} <span class="hint">{`×\u00a0${qtyText(item.unit, qty)}`}</span>
                  <MealNote meal={item.meal} />
                </span>
              </span>
              <span>{money(amount)}</span>
            </li>
          ))}
        </ul>
        {/* a code, where the group buy has codes (or the order being changed has one) */}
        {(page.codes || code) && <CodeField offerId={page.offer.id} phone={was ? "" : phone} goods={left} applied={code} auto={auto !== null} problem={problems.code ?? null} onApplied={(check) => set({ code: check, codeSet: true })} />}
        <SpendNudge deals={page.deals} goods={left} />
        {shopTax?.tips && <TipPick base={tipBase} pick={tipPick} own={form.tipOwn ?? ""} onPick={(pick) => set({ tip: pick })} onOwn={(typed) => set({ tip: "own", tipOwn: typed })} />}
        <dl class="sums">
          {/* (nothing taken off or put on: the total says it) */}
          {(saved > 0 || discounts.length > 0 || (how !== "pickup" && !!rule) || !!(quote.gst || quote.pst || quote.tip)) && (
            <div>
              <dt>{t(estimate ? "goodsEstimate" : "goods")}</dt>
              {/* (at the prices before, where the next line takes off what they save: the lines add up to the total) */}
              <dd>{money(goods + saved)}</dd>
            </div>
          )}
          {/* what its prices before save (src/client/ui/common.tsx Was) */}
          {saved > 0 && (
            <div class="sums-saved">
              <dt>{t("savedLine")}</dt>
              <dd>−{money(saved)}</dd>
            </div>
          )}
          <DealLines deals={discounts} />
          {how !== "pickup" && rule && (
            <div>
              <dt>{t(how === "post" ? "postFee" : "fee")}</dt>
              <dd>{fee ? money(fee) : t("free")}</dd>
            </div>
          )}
          <TaxLines gst={quote.gst} pst={quote.pst} tip={quote.tip} rates={ratesOf(shopTax)} />
          <div class="sums-total">
            <dt>{t(estimate ? "totalEstimate" : "total")}</dt>
            <dd>{money(total)}</dd>
          </div>
        </dl>
        {estimate && <p class="hint">{t("weighNote")}</p>}
        {/* (with how long the shop's word on it usually takes, T188) */}
        <p class="hint">{asks ? t("presentLater") : page.shop.pace ? t("payNowPace", { pace: paceText(page.shop.pace) }) : t("payNow")}</p>
        <PayHow shop={page.shop} heading={null} />
        {aside && wrong}
        {aside && dock}
      </section>}
      </div>

      {!aside && wrong}

      <a class="link-btn foot-link" href={`${BASE}/privacy`} onClick={() => onPrivacy(form)}>{t("privacyLink")}</a>
      {!aside && dock}
      {children}
    </form>
  );
}

came("offer", { OfferView });

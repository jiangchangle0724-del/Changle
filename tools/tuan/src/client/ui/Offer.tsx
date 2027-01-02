import { came, script } from "../came";
import { preload } from "../pictures";
import { track } from "../track";
// A group buy's own page: the goods by section, a picker for anything sold by weight, the cart at
// the bottom, who's in, and checkout on one screen. The same page changes an order that was placed
// from this phone (…/t/<group buy>?change=<order code>).
import type { ComponentChildren } from "preact";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "preact/hooks";
import type { GoodTalk, OfferPage, OrderInput, OrderPage, PublicItem, ShopGood } from "../../api";
import { BASE } from "../../base";
import { useLookAgain } from "../back";
import { MILLI } from "../../engine/money";
import { caseFill } from "../../engine/cases";
import { LINES_MAX, priceCart } from "../../engine/order";
import { SOLD_SHOWN } from "../../engine/hot";
import { fullName, weighed, type How } from "../../engine/types";
import { isAway } from "../../engine/away";
import { shutLast, signedIn, signInAt, signInFirst } from "../../../../../site/src/lib/door";
import { address, flip, go, replaceAddress } from "../nav";
import { placed, pushStep, stays } from "../step";
import { turnOf } from "../turn";
import { ApiFail, booted, type Cart, extraSeen, mergeCart, most, settle, takePreview, getGood, getOffer, getOrder, getOrderHere, handOver, keepFrom, linesHere, newKey, photoUrl, rememberOrder, removeOrdered, saveCart, savedCart, tailOf } from "../api";
import { amountOf, leftText, said, soldWords, t, whenText } from "../i18n";
import { flyToCart } from "./fly";
import { PicStepper } from "./PicStepper";
import type { Typed } from "./Checkout";
import { DockGoal, multiText, Perks } from "./Deals";
import { dayless, daysOf } from "./Days";
import { ShareDoor } from "./ShareDoor";
import { firstFree, Slip } from "./Slip";
import { DemoBanner, InviteFrom, useInvite } from "./ShopParts";
import { NextOne, Opening } from "./Opens";
import { Nowhere } from "./NotFound";
import { Options } from "./Options";
import { SaleTag } from "./Sale";
import { LastTime, useLastTime } from "./LastTime";
import { Mini } from "./Mini";
import { fetched, reopened } from "../again";
import { halfway, leave } from "../halfway";
import { checkoutPages } from "./lazy";
import { useSoon } from "./soon";
import { SectionTabs } from "./Tabs";
import { HowSheet } from "./How";
import { WaitBell, type Waiting } from "./Wait";
import { Allergens, Announce, ArrivedNote, awayWords, EmptyArt, Ghosts, IconBack, IconClock, IconNext, IconPlus, kindWord, LangSwitch, Lines, MealNote, money, Note, Nothing, PayHow, PermitsLine, Price, priceSuffix, qtyText, Reach, Rests, Roll, Sheet, SmallPicture, Toast, TopBar, Translated, useDrawn, useLang, useTitle, Was } from "./common";

/** Its checkout (Checkout.tsx), a script of its own (T189): asked for as soon as it's `likely`, so it's here by the time it opens. */
function useCheckout(likely: boolean) {
  const [, setHere] = useState(false);
  const [failed, setFailed] = useState(false);
  const get = () => {
    setFailed(false);
    checkoutPages().then(() => setHere(true), () => setFailed(true));
  };
  useEffect(() => {
    if (likely && !checkoutPages.ready()) get();
  }, [likely]);
  return { here: checkoutPages.ready(), failed, get };
}

// One round trip to Privacy in this document. Only the random marker enters browser history.
let privacyDraft: { key: string; form: Typed; cart: Cart } | null = null;

export const lineLimit = () => t("errLines", { n: LINES_MAX });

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
const cartScript = (quietly: boolean) => fetched(() => import("./CartSheet"), quietly);
const lookScript = (quietly: boolean) => fetched(() => import("./Look"), quietly);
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
  const titleRef = useRef<HTMLHeadingElement>(null);
  // 购物车, open: a script of its own, here by the time there's something to look at in it
  const [inCart, setInCart] = useState<Awaited<ReturnType<typeof cartScript>> | null>(null);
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
  const paying = useCheckout(screen !== "goods" || sent !== null || Object.keys(cart).length > 0);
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
   * 结算前再看看 (T249, Extra.tsx): the goods on that page, settled as checkout opens (none: straight on), and whether they've gone on
   * from it. It's checkout's own step of the history: back from either is where 去结算 was tapped. Not for 立即购买, an order that's
   * changed or had again, one that several fill, nor the next shop's order after one just placed.
   */
  const extras = useRef<readonly string[] | null>(null);
  const [passed, setPassed] = useState(false);
  const straight = useRef(false);
  const [afterOne] = useState(() => direct && String(history.state?.previous ?? "").startsWith(`${BASE}/o/`));
  if (!checkout) extras.current = null;
  else if (page && paying.here && !extras.current)
    extras.current = page.offer.state !== "open" || changeCode || together || sent || screen === "repeat" || straight.current || afterOne || extraSeen(offerId) ? [] : paying.here.extrasOf(page, cart);
  const asking = checkout && page !== null && !passed && !!extras.current?.length;
  useEffect(() => {
    if (!asking) return;
    extraSeen(offerId, true);
    track({ kind: "extrasee", page: "buy", shop: page.shop.slug, offer: offerId });
  }, [asking]);
  const goOn = () => {
    if (page && extras.current?.some((id) => cart[id])) track({ kind: "extraadd", page: "buy", shop: page.shop.slug, offer: offerId });
    flip(turnOf("goods", "checkout", { back: false, uaDidIt: false, reduced: matchMedia("(prefers-reduced-motion: reduce)").matches }), async () => {
      setPassed(true);
      await Promise.resolve();
      placed();
      scrollTo({ top: 0, behavior: "instant" });
    });
  };
  const cartPart = useSoon(cartScript, !checkout && Object.keys(cart).length > 0);
  const openCart = () => cartPart.get(setInCart, () => setToast({ text: t("netDown") }));
  // (a good's details, and how many pounds: the same)
  const [looks, setLooks] = useState<Awaited<ReturnType<typeof lookScript>> | null>(null);
  const lookPart = useSoon(lookScript, (!checkout || asking) && page !== null);
  useEffect(() => {
    if (looks || (!looking && !picking)) return;
    lookPart.get(setLooks, () => {
      setLooking(null);
      setPicking(null);
      setToast({ text: t("netDown") });
    });
  }, [looking, picking]);
  /**
   * Checkout comes in from the right over the goods and goes back out to the right, as a phone's next
   * screen does (a view transition, where the browser has them; a fade with reduced motion, none when
   * the phone has already drawn its own, a swipe back).
   */
  useEffect(() => {
    if (page && !goodId) track({ kind: "view", page: "buy", shop: page.shop.slug, offer: offerId });
  }, [!!page]);
  // (how far down the goods were as it came over them: back from it, for one more thing, they're there still)
  const goodsAt = useRef(0);
  const setCheckout = (on: boolean, drawn = false) => {
    const turn = turnOf("goods", "checkout", { back: !on, uaDidIt: drawn, reduced: matchMedia("(prefers-reduced-motion: reduce)").matches });
    if (on) goodsAt.current = scrollY;
    flip(turn, async () => {
      setScreen(on ? "checkout" : "goods");
      await Promise.resolve();
      placed();
      if (!on) scrollTo({ top: goodsAt.current, behavior: "instant" });
    });
  };
  const leaveCheckout = () => (together ? together.leave() : alone ? history.back() : setCheckout(false));
  // 哪几天有 (T155): goods left out of the order being made, that are never had on the days of the rest: they stay in the cart
  const [later, setLater] = useState<readonly string[]>([]);
  useEffect(() => {
    if (checkout) return;
    setLater([]);
    setPassed(false);
    straight.current = false;
  }, [checkout]);
  const [toast, setToast] = useState<{ text: string; undo?: Cart } | null>(null);
  // 拼单: opened from a friend's link, whose it is (an order being changed asks nothing)
  const invite = useInvite(changeCode || together ? null : offerId);
  const [tick, setTick] = useState(0);
  const skew = useRef(page ? page.now - Date.now() : 0);
  /** what's been typed at checkout: kept while the buyer goes back to the goods for one more thing */
  const typed = useRef<Typed | null | undefined>();
  // (and on this phone till it's ordered: halfway.ts. An order being changed has its own)
  const typedAt = `order.${offerId}`;
  if (typed.current === undefined) typed.current = resume?.form ?? (changeCode || together ? null : halfway<Typed>(typedAt));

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

  /** Its page, and what the order being changed holds: both from the start again, where the network let it down. */
  const opened = useRef(true);
  async function begin() {
    const got = await load();
    if (!opened.current || !got || !changeCode) return;
    // changing an order placed from this phone: the cart starts as what the order holds
    const tail = tailOf(changeCode);
    try {
      if (!tail) throw new ApiFail("notfound");
      const order = await getOrder(changeCode, tail);
      if (!opened.current) return;
      if (order.offer.id !== offerId || !order.mayChange) throw new ApiFail("paid");
      setChanging(order);
      // A refresh must not undo edits made since this page opened.
      setCartState(current => !resume && current === cart ? quantities(order) : current);
    } catch {
      if (opened.current) go(`${BASE}/o/${changeCode}`, { replace: true });
    }
  }
  useLayoutEffect(() => {
    void begin();
    const timer = setInterval(() => setTick((n) => n + 1), 30_000);
    // (what's said of a good is a page's extra: without it, the page is still the good's)
    if (goodId) getGood(offerId, goodId).then(setTalk, () => undefined).then(() => setTalkDue(false));
    const enough = setTimeout(() => setTalkDue(false), TALK_WAIT);
    return () => { opened.current = false; clearInterval(timer); clearTimeout(enough); };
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
      // (a sheet over it is what closed: a good's details, on the page before it)
      if (history.state?.[marker]) return;
      byBack = true;
      stays();
      setCheckout(false, event.hasUAVisualTransition === true);
    };
    window.addEventListener("popstate", back);
    return () => {
      window.removeEventListener("popstate", back);
      if (!byBack && history.state?.[marker]) history.back();
    };
  }, [checkout, !!page]);

  const shownItem = (shown && page?.items.find((item) => item.id === shown)) || null;
  useTitle(problem === "gone" ? t("goneTitle") : !page ? null : changing ? t("changeTitle", { code: changing.order.code }) : checkout ? t(asking ? "alsoTitle" : "checkoutTitle") : shownItem ? `${fullName(shownItem)} · ${page.shop.name}` : shown ? t("goodGoneTitle") : page.offer.kind === "store" ? page.shop.name : `${page.offer.title} · ${page.shop.name}`);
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
    if (checkout && !asking && page && Object.keys(cart).length) track({ kind: "checkout", page: shown ? "good" : "buy", shop: page.shop.slug, offer: offerId });
  }, [checkout && !asking, !!page]);

  const sections = useMemo(() => {
    const names: string[] = [];
    for (const item of page?.items ?? []) if (!names.includes(item.section)) names.push(item.section);
    return names;
  }, [page]);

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
    return <CheckoutWait onBack={leaveCheckout} />;
  }
  if (!page || (changeCode && !changing)) {
    return (
      <div class={problem ? "page page-room page-mid" : "page page-cover page-room"}>
        <TopBar />
        {problem ? (
          <Nothing say={t(problem === "network" ? "netDown" : "failed")} onAgain={begin} />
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
  const pickingItem = page.items.find((item) => item.id === picking) ?? null;
  const lookingItem = page.items.find((item) => item.id === looking) ?? null;
  /** A good's options (an item with one: all of its good's), or null. */
  const optionsOf = (item: PublicItem): PublicItem[] | null => (item.variant ? page.items.filter((one) => one.variant && goodOf(one) === goodOf(item)) : null);
  const choose = (item: PublicItem) => setChosen({ ...chosen, [goodOf(item)]: item.id });
  /** Which of a good's options stands for it on 结算前再看看: the one chosen in its details, one that's in the cart before one that isn't. */
  const standsFor = (item: PublicItem): PublicItem => {
    const options = optionsOf(item) ?? [];
    const picked = options.find((one) => one.id === chosen[goodOf(item)]);
    return picked && cart[picked.id] ? picked : options.find((one) => cart[one.id]) ?? picked ?? item;
  };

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
  if (checkout && !asking && !again && signFirst && !page.shop.demo) return <SignFirst to={together ? location.pathname : `${BASE}/t/${offerId}?go=checkout`} pieces={basket.pieces} onBack={leaveCheckout} />;
  const Checkout = paying.here?.Checkout;
  if ((again || checkout) && !Checkout) return <CheckoutWait onBack={leaveCheckout} onRetry={paying.failed ? paying.get : undefined} at={direct || again ? undefined : `${location.pathname}?go=checkout`} />;
  if ((again || checkout) && !asking && Checkout) {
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
        onTyped={(now) => {
          typed.current = now;
          if (!changeCode && !together) leave(typedAt, now);
        }}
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
          leave(typedAt, null);
          go(`${BASE}/g/${token}`, { replace: true });
        }}
        onDone={(order) => {
          rememberOrder(order, order.order.tail);
          together?.done?.();
          // (拼单: the friend's link has done its part)
          if (!changeCode && !together) {
            removeOrdered(offerId, order.order.lines);
            keepFrom(offerId, null);
            leave(typedAt, null);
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
      goodsAt.current = scrollY;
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
    {looks && lookingItem && (
      <looks.Look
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
    {looks && pickingItem && <looks.Picker item={pickingItem} qty={cart[pickingItem.id] ?? 0} max={most(pickingItem, heldOf(pickingItem))} onSet={(qty) => setQty(pickingItem, qty)} onClose={() => setPicking(null)} />}

    {inCart && (
      <inCart.CartSheet
        offerId={offerId}
        lines={lines}
        left={left}
        estimate={estimate}
        deals={page.deals}
        coupons={page.coupons}
        shelf={page.items}
        mostOf={(item) => most(item, heldOf(item))}
        shut={!open}
        alone={!!together || !!changing}
        empty={<p class="hint">{t("cartEmpty")}</p>}
        onQty={setQty}
        onClear={() => {
          setToast({ text: t("cleared"), undo: cart });
          setCart({});
          setInCart(null);
        }}
        onClose={() => setInCart(null)}
        footer={
          <button
            type="button"
            class="btn btn-primary btn-block btn-lg"
            disabled={checking}
            onClick={() => {
              if (together) return void putIn();
              // the cart's step in the history becomes checkout's: back from checkout shows the goods
              history.replaceState({ ...history.state, sheet: false, checkout: true }, "");
              setInCart(null);
              setCheckout(true);
            }}
          >
            {`${together?.put?.label ?? t("checkout")} · ${estimate ? `${t("estimate")} ` : ""}${money(pay)}`}
          </button>
        }
      />
    )}

    {howOpen && <HowSheet points={page.points} rules={page.rules} onClose={() => setHowOpen(false)} />}

    {notification}
    </>
  );

  if (asking && paying.here) {
    const { Extra } = paying.here;
    return (
      <>
        <Extra
          page={page}
          goods={extras.current!.flatMap((id) => page.items.find((item) => item.id === id) ?? []).map(standsFor)}
          qtyOf={(item) => cart[item.id] ?? 0}
          canMore={canMore}
          left={left}
          total={pay}
          estimate={estimate}
          onLess={less}
          onMore={more}
          onLook={look}
          onBack={leaveCheckout}
          onGo={goOn}
        />
        {sheets}
      </>
    );
  }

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
        onCart={openCart}
        onCheckout={(now) => {
          // Buy now calls onAdd and onCheckout in the same tap. Don't submit a different basket.
          if (!gone && atLimit(item)) return;
          straight.current = now;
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
            photo={picture}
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
      <Mini of={titleRef} title={changing ? t("changeTitle", { code: changing.order.code }) : store ? page.shop.name : page.offer.title}>
        {open && !store && (
          <span class="mini-left" aria-hidden="true">
            {t("closesIn", { left: leftText(page.offer.closesAt - now) })}
          </span>
        )}
      </Mini>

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
      {sections.length > 1 && <SectionTabs names={sections.map((name) => name || t("all"))} ids={sections.map((_, at) => `sec-${at}`)} counts={sections.map((name) => rowsOf(page.items.filter((item) => item.section === name)).length)} label={t("goods")} />}

      {sections.map((name, at) => (
        <section key={name} id={`sec-${at}`} class="section">
          {/* (the first is right under its own name in the row, T140) */}
          <h2 class={at ? "section-title" : "hidden-words"}>{name || t(sections.length > 1 ? "all" : "goods")}</h2>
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
          <button type="button" class="dock-cart" aria-label={`${t("cartCount", { n: pieces })} ${estimate ? `${t("estimate")} ` : ""}${money(pay)}`} aria-busy={cartPart.coming || undefined} onClick={openCart}>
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
export function Photo({ id, small, name, low = false, onError }: { id: string; small: boolean; name: string; low?: boolean; onError?: () => void }) {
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
export function CaseBar({ item, qty, before }: { item: PublicItem; qty: number; before: number }) {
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
export const isGone = (item: PublicItem): boolean => item.left !== null && item.left < item.least;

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
            <button type="button" class={`add${qty ? " add-has" : ""}`} aria-label={[qty && qtyText(item.unit, qty), t("choose", { name: fullName(item) })].filter(Boolean).join(" · ")} onClick={onPick}>
              {qty ? qtyText(item.unit, qty) : <IconPlus />}
            </button>
          ) : qty ? (
            <PicStepper text={qtyText(item.unit, qty)} name={fullName(item)} last={qty <= item.least} onLess={onLess} onMore={onMore} canMore={canMore} arrives={drawn.current} />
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
export type Wait = Omit<Waiting, "item">;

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

/** Checkout's shape, while what's in it comes; or, with no network for it, a way to ask again. `at`: where it opens by itself, for a page that has to be opened again (again.ts). */
function CheckoutWait({ onBack, onRetry, at }: { onBack: () => void; onRetry?: () => void; at?: string }) {
  useEffect(() => {
    if (onRetry) void reopened(at);
  }, [!onRetry]);
  return (
    <div class="page page-grouped page-room page-mid" aria-busy={onRetry ? undefined : "true"}>
      <CheckoutHeader title={t("checkoutTitle")} onBack={onBack} />
      {onRetry ? (
        <div class="empty">
          <p>{t("netDown")}</p>
          <button type="button" class="btn btn-quiet" onClick={onRetry}>
            {t("retry")}
          </button>
        </div>
      ) : (
        [0, 1].map((key) => (
          <div key={key} class="panel checkout-wait" aria-hidden="true">
            <span class="ghost ghost-short" />
            <span class="ghost ghost-pill" />
            <span class="ghost ghost-pill" />
          </div>
        ))
      )}
    </div>
  );
}

export function CheckoutHeader({ title, onBack }: { title: string; onBack: () => void }) {
  return (
    <header class="bar">
      <button type="button" class="bar-back" onClick={onBack}>
        <IconBack />
        {t("back")}
      </button>
      <span class="bar-brand">
        <span class="bar-name">{title}</span>
      </span>
      <LangSwitch />
    </header>
  );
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

came("offer", { OfferView });

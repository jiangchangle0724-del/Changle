import { fetched } from "../again";
import { came } from "../came";
import { track } from "../track";
// A shop's own page (/tuan/s/<shop>), for buyers, dressed as the shop chose (src/engine/look.ts,
// Steve 2026-11-29: each of 温村好物's shops decorates its own): its cover across the top (or its
// color), its logo beside its name, its name, its line and buttons to reach it; then the parts it
// shows, in its order (its own goods, its group buys taking orders, about it, its photos, its hours,
// how to reach and pay it); then its earlier group buys. Its own goods go into the cart right here,
// the same cart as on their page (kept on this phone), and the cart bar takes the buyer to checkout.
// As on a delivery app's store (Steve 2026-11-30: as professional as Uber): its first screen is there to
// sell (T76, 2026-12-21): its name and what buyers say on two lines, a row of what vouches for it and
// what it tells of itself (each opens in a sheet), its pickup slip, what it gives in one strip, then its
// goods, the first shelf large. A row of the parts of its list stays at the top, and past its name a
// slim bar with it.
import { Fragment, type JSX } from "preact";
import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import type { ShopGood, ShopGoods, ShopPage } from "../../api";
import { BASE } from "../../base";
import { onReturn, useLookAgain } from "../back";
import { go } from "../nav";
import { hadOn } from "../../engine/days";
import type { Part } from "../../engine/look";
import { plainDollars } from "../../engine/money";
import { priceCart } from "../../engine/order";
import { pickupDays, weekdayOf } from "../../engine/slots";
import { vancouverDay } from "../../engine/time";
import { fullName, type How } from "../../engine/types";
import { both, calledSo, useAlike } from "../alike";
import { ApiFail, booted, getMy, session, getShop, getShopGoods, keepShop, keptShops, lastAt, photoUrl, previewCart, saveCart, savedCart, type Cart } from "../api";
import { clearOfDock, flyToCart } from "./fly";
import { keptShopToo } from "./push";
import { CartGood } from "./choose";
import { askDay, dayAsked, DayPick, DayRow } from "./Days";
import { tilesOf } from "./Good";
import { Nowhere } from "./NotFound";
import { SectionTabs } from "./Tabs";
import { LastTime, useLastTime } from "./LastTime";
import { HowSheet, matchesFor, PickupLine, PickupSheet, pickupText, usePickup } from "./Ways";
import { Rating, ReviewItem, ReviewsSheet } from "./Reviews";
import { asWritten, type Key, said, t, translated, whenText } from "../i18n";
import { nowish } from "../now";
import { paceText } from "./pace";
import { DockGoal, Perks } from "./Deals";
import { ShopCart } from "./ShopCart";
import { ReportDoor } from "./ReportDoor";
import { ShareDoor } from "./ShareDoor";
import { Slip } from "./Slip";
import { bookable, BookCard } from "./BookCard";
import { CustomCard, IconMade, leastFrom, makes } from "./CustomCard";
import { Announce, brandStyle, Ghosts, IconClock, IconNext, IconPhoto, IconSearch, IconTalk, initial, Keep, kindWord, Lines, money, Nothing, PayHow, PermitsLine, Reach, Rests, Roll, Sheet, SmallPicture, svg, TopBar, Translated, useLang, useTitle } from "./common";
import { BadgeStack, HealthMark } from "./Badges";
import { DemoBanner, InviteFrom, useInvite } from "./ShopParts";
import type { Worn } from "./Mirror";

/** The cover shown by the shop and warmed on the way in. */
export function shopWindow({ shop: { look }, store, offers }: ShopPage) {
  // the one that closes soonest first; the earlier ones, the latest first (as they come)
  const open = offers.filter((offer) => offer.state === "open").sort((a, b) => a.closesAt - b.closesAt);
  // 定时开团: the ones put up ahead, the soonest to open first, after the ones taking orders
  const coming = offers.filter((offer) => offer.state === "soon").sort((a, b) => (a.opensAt ?? 0) - (b.opensAt ?? 0));
  // no cover of its own: its goods' pictures, three at most, as one (the plan's 好看: the photos are
  // the star): its own goods in its order, those still to be had first, then its group buys' firsts
  const shots = look.cover
    ? []
    : [...new Set([...[...(store?.goods ?? [])].sort((a, b) => Number(b.left) - Number(a.left)).map((good) => good.photo), ...open.map((offer) => offer.photo), ...coming.map((offer) => offer.photo)].filter((photo): photo is string => Boolean(photo)))].slice(0, 3);
  return { open, coming, shots };
}

type Offer = ShopPage["offers"][number];
type Tile = ReturnType<typeof tilesOf<ShopGood>>[number];

/** Goods a shop's page needs before it offers its own search: fewer are quicker looked through than typed for. */
const SEARCH_FROM = 12;

function shopChoices({ windows, shop, now }: ShopPage) {
  const offers = Object.values(windows ?? {}).filter(entry => entry.shop === shop.slug);
  const areas = [...new Set(offers.flatMap(entry => entry.areas))];
  const methods: How[] = [];
  if (areas.length) methods.push("pickup");
  if (offers.some(entry => entry.delivery)) methods.push("delivery");
  // No time plan accepts any day, but contributes no scheduled dates.
  const free = new Set(offers.flatMap(entry => entry.times?.filter(slot => !slot.full).map(slot => vancouverDay(slot.at)) ?? []));
  return { days: pickupDays(now).filter(day => free.has(day)), areas, methods };
}

/** The most a first shelf shows large: more are quicker looked through in rows. */
const LARGE_MOST = 6;
/** The goods a shop needs before its best sellers get a shelf of their own (fewer: a word on each says it, and none stands twice). */
const HOT_FROM = 9;

interface Shelf {
  key: string;
  name: string;
  tiles: Tile[];
  /** how its goods stand: large, sideways; rows, as on a menu; or tiles, two by two */
  as: "large" | "row" | "tile";
}

const firstOf = (tile: Tile) => tile.options?.[0] ?? tile.good;
const pictured = (tiles: Tile[]) => tiles.filter((tile) => (tile.options ?? [tile.good]).some((one) => one.photo)).length;

/**
 * Its goods as shelves: by the parts of its list, in its order; in front of them its best sellers
 * (src/engine/hot.ts) once there are plenty to choose from. The first shelf stands large where its
 * goods have pictures; the rest are rows, as on a menu, or where what's sold is looked at rather than
 * eaten (手作, 护肤, 好物) and pictured, tiles two by two.
 */
function shelvesOf(tiles: Tile[], kind: ShopPage["shop"]["kind"]): Shelf[] {
  const parts: Shelf[] = [];
  for (const tile of tiles) {
    const name = firstOf(tile).section;
    const part = parts.find((one) => one.name === name);
    if (part) part.tiles.push(tile);
    else parts.push({ key: `part-${parts.length}`, name, tiles: [tile], as: "row" });
  }
  // (goods in no part: the rest, among parts; all of them, alone)
  for (const part of parts) if (!part.name) part.name = parts.length > 1 ? t("shopOther") : t("all");
  const hot = tiles.filter((tile) => (firstOf(tile).hot ?? 0) > 0 && (tile.options ?? [tile.good]).some((one) => one.left)).sort((a, b) => (firstOf(a).hot ?? 0) - (firstOf(b).hot ?? 0));
  const shelves: Shelf[] = tiles.length >= HOT_FROM && hot.length >= 2 ? [{ key: "hot", name: t("shopHot"), tiles: hot.slice(0, LARGE_MOST), as: "row" }, ...parts] : parts;
  const looked = kind === "handmade" || kind === "care" || kind === "play" || kind === "salon" || kind === "other";
  for (const [at, shelf] of shelves.entries()) {
    const shown = pictured(shelf.tiles);
    if (looked && shown * 2 >= shelf.tiles.length) shelf.as = "tile";
    else if (at === 0 && shelves.length > 1 && shown === shelf.tiles.length && shown >= 2 && shown <= LARGE_MOST) shelf.as = "large";
  }
  return shelves;
}

/** What a shop tells of itself has a drawing on the first screen's row: a shopfront. */
const IconShopfront = () => svg(18, <path d="M4.500 10v9h15v-9M3.500 9.500L5 5h14l1.500 4.500M3.500 9.500a2.100 2.100 0 0 0 4.250 0 2.100 2.100 0 0 0 4.250 0 2.100 2.100 0 0 0 4.250 0 2.100 2.100 0 0 0 4.250 0M10 19v-4.500h4V19" />, 2);

/**
 * 帮人开店 (T122): its page to whoever it was got ready for, by their link (`given`: "take=<key>"), before it's theirs. What's
 * said around it, and the way to take it, come with ui/Take.tsx, and nothing's drawn before both are here.
 */
export function GivenShop({ slug, given }: { slug: string; given: string }) {
  useLang();
  const [part, setPart] = useState<typeof import("./Take") | null>(null);
  const [state, setState] = useState<"coming" | "here" | "over" | "network" | "failed">("coming");
  const load = () => {
    setState("coming");
    const around = fetched(() => import("./Take"));
    const there = getShop(slug, given).then(
      () => "here" as const,
      (e) => (!(e instanceof ApiFail) ? "failed" : e.code === "over" || e.code === "notfound" ? "over" : e.code === "network" ? "network" : "failed"),
    );
    Promise.all([around, there]).then(
      ([part, state]) => {
        setPart(part);
        setState(state);
      },
      () => setState("network"),
    );
  };
  useEffect(load, []);
  if (!part || state === "coming" || state === "network" || state === "failed") return <Coming problem={state === "network" || state === "failed" ? state : null} onRetry={load} />;
  if (state === "over") return <part.Over />;
  const page = <ShopView slug={slug} previewing={false} mirrored={false} given={given} />;
  // (taken already: it's a shop like any other)
  return getShop.kept(slug, given)?.waiting ? <part.Take given={given}>{page}</part.Take> : page;
}

/** Its page while it's on its way, or why it isn't there. */
function Coming({ problem, onRetry }: { problem: "network" | "failed" | null; onRetry: () => unknown }) {
  return (
    <div class={problem ? "page page-room page-mid" : "page page-cover page-room"}>
      <TopBar />
      {problem ? (
        <Nothing say={t(problem === "network" ? "netDown" : "failed")} onAgain={onRetry} />
      ) : (
        <Ghosts kind="shop" />
      )}
    </div>
  );
}

export function ShopView({ slug, previewing, mirrored, given }: { slug: string; previewing: boolean; mirrored: boolean; /** (GivenShop) */ given?: string }) {
  useLang();
  const pickup = usePickup();
  const [preview, setPreview] = useState<(() => string) | null>(null);
  useEffect(() => {
    const token = session();
    if (!token || !previewing) return;
    let current = true;
    getMy().then(async ({ shops }) => {
      if (!shops.some((shop) => shop.slug === slug && shop.role === "full")) return;
      const { previewLabel } = await fetched(() => import("../i18n-my"), true);
      if (current && session() === token) setPreview(() => previewLabel);
    }).catch(() => {}); // If membership cannot be verified, show the ordinary buyer page.
    return () => { current = false; };
  }, [slug]);
  const asked: [string, string?] = given ? [slug, given] : [slug];
  const byLink = given ? Object.fromEntries(new URLSearchParams(given)) : {};
  const [page, setPage] = useState(() => {
    const sent = given ? null : booted<ShopPage>(`/shops/${slug}`);
    return sent ? getShop.seed(sent, slug) : getShop.kept(...asked);
  });
  const [problem, setProblem] = useState<"gone" | "network" | "failed" | null>(null);
  // 装修店铺 on a computer has this page beside its settings (T97, ui/Mirror.tsx): it wears what's picked there before
  // it's saved, goes where the change shows, and is only looked at
  const [mirror, setMirror] = useState<Worn | null>(null);
  useEffect(() => {
    if (!mirrored) return;
    const hear = (event: MessageEvent) => event.origin === location.origin && event.source === parent && event.data?.worn && setMirror(event.data);
    document.body.inert = true;
    addEventListener("message", hear);
    parent.postMessage({ mirror: slug }, location.origin);
    return () => removeEventListener("message", hear);
  }, []);
  useEffect(() => {
    if (!mirror?.at) return;
    const box = mirror.at === "top" ? null : document.querySelector(`[data-part="${mirror.at}"]`)?.getBoundingClientRect();
    // (this page's own scroll: scrollIntoView would move the settings it stands beside too)
    if (box !== undefined) scrollTo({ top: box ? scrollY + box.top + box.height / 2 - innerHeight / 2 : 0, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }, [mirror]);
  // a photo of its album, large
  const [seeing, setSeeing] = useState<number | null>(null);
  // the cart of its own goods: the one their page keeps on this phone
  const [cart, setCart] = useState<Cart>(() => page?.store ? savedCart(page.store.id) : {});
  const [howOpen, setHowOpen] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  // 哪几天有 (T155): the day its goods are looked at for (its checkout starts there: ui/Days.tsx)
  const [menuDay, setMenuDay] = useState(() => dayAsked(slug));
  // 店铺介绍: its about, photos, hours and ways to reach it, in a sheet from the first screen, open at the part tapped
  const [introAt, setIntroAt] = useState<Told | null>(null);
  // what's typed in its own search: a name, an option, a part of its list
  const [find, setFind] = useState("");
  const query = find.trim();
  useAlike(query);
  const [catalog, setCatalog] = useState<ShopGoods | null>(page?.store ?? null);
  /** what was typed that `catalog` is the answer to ("": all it sells) */
  const [answers, setAnswers] = useState("");
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  const end = useRef<HTMLParagraphElement>(null);
  const [prices, setPrices] = useState<ShopGood[]>(() => {
    const ids = Object.keys(cart).join(",");
    return ids ? getShopGoods.kept(slug, { ids })?.goods ?? [] : [];
  });
  const [priceFailed, setPriceFailed] = useState(false);
  // all of its reviews, a page at a time
  const [reviewing, setReviewing] = useState(false);
  // kept on this phone (收藏): home has it near the top
  const [kept, setKept] = useState(() => keptShops().includes(slug));
  // past its name, a slim bar at the top says which shop this is
  const [pastName, setPastName] = useState(false);
  const nameRef = useRef<HTMLHeadingElement>(null);
  const storeId = page?.store?.id ?? null;
  // 邀请有礼: opened from a friend's link, whose it is (T143)
  const invite = useInvite(given || previewing || mirrored ? null : storeId);
  // (what the answer brings is drawn with it, the cart and the goods: a moment later, the page was there first without them, T220)
  useLayoutEffect(() => {
    if (!storeId) return;
    setCart(savedCart(storeId));
    // (back from their page, or back to this tab: the cart as it was left there)
    return onReturn(() => setCart(savedCart(storeId)));
  }, [storeId]);
  // Keep prices independent of the visible shelves. Ignore replies for a previous cart.
  useEffect(() => {
    setPriceFailed(false);
    const ids = Object.keys(cart);
    if (!storeId || !ids.length) {
      setPrices([]);
      return;
    }
    let current = true;
    getShopGoods(slug, { ids: ids.join(",") }).then(
      result => { if (current) setPrices(result.goods); },
      () => { if (current) setPriceFailed(true); },
    );
    return () => { current = false; };
  }, [slug, cart, page, retry]);

  // Restart from the embedded page when clearing search. Each observer requests one page.
  useLayoutEffect(() => {
    let current = true;
    setFailed(false);
    if (!query || !storeId) {
      setCatalog(page?.store ?? null);
      setAnswers("");
      return;
    }
    const timer = setTimeout(() => {
      getShopGoods(slug, { q: query, ...byLink }).then(
        result => {
          if (!current) return;
          setCatalog(result);
          setAnswers(query);
        },
        () => { if (current) setFailed(true); },
      );
    }, 180);
    return () => { current = false; clearTimeout(timer); };
  }, [slug, page, query, retry]);

  useEffect(() => {
    const after = catalog?.next;
    if (!after || !end.current || failed || answers !== query) return;
    let current = true;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      getShopGoods(slug, { after, q: query, ...byLink }).then(result => {
        if (!current) return;
        const unique = new Map([...catalog.goods, ...result.goods].map(good => [good.id, good]));
        setCatalog({ goods: [...unique.values()], next: result.next });
      }, () => { if (current) setFailed(true); });
    }, { rootMargin: "400px" });
    observer.observe(end.current);
    return () => { current = false; observer.disconnect(); };
  }, [slug, catalog, query, answers, failed]);

  useEffect(() => {
    const name = nameRef.current;
    if (!name) return;
    const seen = new IntersectionObserver(([entry]) => setPastName(!entry.isIntersecting && entry.boundingClientRect.top < 0));
    seen.observe(name);
    return () => seen.disconnect();
  }, [page !== null]);
  // 照上次的来一份 (T187)
  const mine = page?.store && !page.store.rests && !given && !previewing && !mirrored ? page.store : null;
  const last = useLastTime(mine && page ? { slug, offerId: mine.id, store: true, now: page.now } : null, mine?.goods, (good) => (good.left ? good.most : 0), !!mine && !Object.keys(savedCart(mine.id)).length);
  useTitle(problem === "gone" ? t("shopGoneTitle") : page ? page.shop.name : null);

  async function load() {
    try {
      setPage(await getShop(...asked));
      setProblem(null);
    } catch (e) {
      const why = e instanceof ApiFail ? e.code : "failed";
      setProblem(why === "notfound" ? "gone" : why === "network" ? "network" : "failed");
    }
  }
  // (sent inside the page itself, it's drawn whole at once; else asked for)
  useLayoutEffect(() => void load(), []);
  // (looked at again after a while: what's left, and for how much. Not while something is searched for, nor once more of
  // its goods than a page were read: they'd be read from the top)
  useLookAgain(() => {
    if (!query && (catalog?.goods.length ?? 0) <= (page?.store?.goods.length ?? 0)) void load();
  });
  // a sale on its goods starting or over while the page is open: they're read again just after (src/engine/sale.ts)
  useEffect(() => {
    const at = nowish();
    const next = Math.min(...[...(catalog?.goods ?? []), ...prices].flatMap((good) => (good.sale ? [good.sale.from > at ? good.sale.from : good.sale.until] : [])));
    if (!Number.isFinite(next)) return;
    const timer = setTimeout(() => void load(), Math.min(Math.max(next - at + 1000, 2000), 2 ** 31 - 1));
    return () => clearTimeout(timer);
  }, [catalog, prices]);

  if (problem === "gone") return <Nowhere title={t("shopGoneTitle")} line={t("shopGoneBody")} />;
  if (!page) return <Coming problem={problem} onRetry={load} />;

  const shop = mirror ? { ...page.shop, ...mirror.worn } : page.shop;
  // 卫生许可 (T75): 1 registered, 2 checked by Van Finds
  const health = page.badges?.find((badge) => badge.id === "health")?.level ?? 0;
  const available = matchesFor(page.windows, pickup.filter, page.now);
  const choices = shopChoices(page);
  const offers = pickup.active ? page.offers.filter(one => available.offers.has(one.id)).map(one => ({ ...one, pickup: available.offers.get(one.id) })) : page.offers;
  const { look } = shop;
  // the cover's pictures come from the whole shop, whatever the filter (and are warmed on the way in: shopWindow)
  const { shots } = shopWindow(page);
  // the one that closes soonest first; the earlier ones, the latest first (as they come)
  const open = offers.filter((offer) => offer.state === "open").sort((a, b) => a.closesAt - b.closesAt);
  // 定时开团: the ones put up ahead, the soonest to open first, after the ones taking orders
  const coming = offers.filter((offer) => offer.state === "soon").sort((a, b) => (a.opensAt ?? 0) - (b.opensAt ?? 0));
  const past = offers.filter((offer) => offer.state !== "open" && offer.state !== "soon");
  const store = pickup.active && page.store && !available.offers.has(page.store.id) ? null : page.store;
  /** A good's amount in the cart: kept at once, where their page will find it. */
  const put = (good: ShopGood, qty: number) => {
    if (!store) return;
    const next = { ...cart };
    if (qty > 0) next[good.id] = qty;
    else delete next[good.id];
    if (qty > (cart[good.id] ?? 0)) track({ kind: "add", page: "shop", shop: slug, offer: store.id, item: good.id });
    if (qty && !cart[good.id]) setPrices(previous => [...previous.filter(item => item.id !== good.id), good]);
    setCart(next);
    saveCart(store.id, next);
  };
  /** The first of it flies into the cart. */
  const land = (good: ShopGood, from: Element) => {
    flyToCart(from, good.photo ? photoUrl(good.photo, true) : null);
    clearOfDock(from);
  };
  const more = (good: ShopGood, from: Element | null) => {
    const qty = Math.max(good.least, (cart[good.id] ?? 0) + good.step);
    if (qty > good.most) return;
    put(good, qty);
    if (from) land(good, from);
  };
  /** 照上次的来一份 (T187): all of it at once; where some of it isn't on this page yet, by way of 再来一单, which has all there is. */
  const putLast = () => {
    if (!store || !last) return;
    if (store.next && last.gone.length) {
      previewCart(store.id, lastAt(slug)?.lines ?? []);
      return go(`${BASE}/t/${store.id}?go=again`);
    }
    const next = { ...cart };
    for (const { good, qty } of last.lines) {
      next[good.id] = Math.min(good.most, (next[good.id] ?? 0) + qty);
      track({ kind: "add", page: "shop", shop: slug, offer: store.id, item: good.id });
    }
    setPrices((had) => [...had.filter((one) => !last.lines.some(({ good }) => good.id === one.id)), ...last.lines.map(({ good }) => good)]);
    setCart(next);
    saveCart(store.id, next);
  };
  const less = (good: ShopGood) => {
    const qty = (cart[good.id] ?? 0) - good.step;
    put(good, qty < good.least ? 0 : qty);
  };
  // (after its 多件优惠 and 满减, as checkout will have it)
  const { lines: inCart, left: cartLeft, total: cartTotal, pieces, estimate } = priceCart(prices, cart, store?.deals ?? []);
  // 哪几天有 (T155): where some of its goods are had on some days only, the days as a row over them (a day picked on home already is said there instead)
  /** (its answer still on its way: what was found a letter ago and what's here already, as far as it's called so, T223) */
  const asking = query !== answers;
  const all = asking && query ? calledSo(query, (good) => [fullName(good), good.section].flatMap(both), answers ? catalog?.goods : null, page.store?.goods) : catalog?.goods ?? [];
  const times = store ? page.windows?.[store.id]?.times : null;
  const menuDays = store && !pickup.filter.day && all.some((good) => good.days) ? (times ? times.map((slot) => vancouverDay(slot.at)) : pickupDays(page.now).slice(0, 7)) : [];
  const day = pickup.filter.day ?? menuDays.find((one) => one === menuDay);
  const tiles = tilesOf(all.filter((good) => (!pickup.active || good.left) && (!day || (hadOn(good, weekdayOf(day)) && !good.full?.includes(day)))));
  // searching: what's found, on one shelf
  const shelves: Shelf[] = query ? [{ key: "found", name: "", tiles, as: "row" }] : shelvesOf(tiles, shop.kind);
  /** Its menu has parts, whose names are a row of their own: the days go first in it (T159), else they're a row themselves. (By all it sells: a day with one part of it keeps the row.) */
  const inParts = !query && (shelves.length > 1 || (menuDays.length > 1 && shelvesOf(tilesOf(all), shop.kind).length > 1));
  const pickDay = (one: string | null) => {
    setMenuDay(one);
    askDay(slug, one);
  };

  const parts: Record<Part, () => JSX.Element | null> = {
    // its own goods, while they're taking orders: by shelf, each to its own page, and into the cart from its picture's corner
    goods: store?.goods.length
      ? () => (
          <section class="shop-part" key="goods" data-part="goods">
            {/* (among shelves each says its own name, and the row of them which is where) */}
            <h2 class={inParts ? "hidden-words" : "shop-part-title"}>{t("shopGoods")}</h2>
            {/* its own search, once there are a good many to look through */}
            {(store.next || tilesOf(store.goods).length >= SEARCH_FROM) && (
              <label class="search">
                <IconSearch />
                <input type="search" name="find" enterKeyHint="search" autoComplete="off" aria-label={t("shopFind")} placeholder={t("shopFind")} value={find} onInput={(event) => setFind(event.currentTarget.value)} />
              </label>
            )}
            {/* (a day or a way remembered from home still holds here: said, with the way to clear it) */}
            {pickup.active && <PickupLine {...pickup} choices={choices} />}
            {menuDays.length > 1 && !query && !inParts && <DayRow days={menuDays} day={day} onDay={pickDay} />}
            {query && !(failed && !tiles.length) && <p class="hint">{tiles.length ? t("shopFound", { n: tiles.length }) : t(asking ? "searching" : "shopNoneFound")}</p>}
            {inParts && (
              <SectionTabs names={shelves.map((shelf) => shelf.name)} ids={shelves.map((shelf) => `shelf-${shelf.key}`)} label={t("shopGoods")}>
                {menuDays.length > 1 && <DayPick days={menuDays} day={day} goods={all} onDay={pickDay} />}
              </SectionTabs>
            )}
            {day && !query && catalog && !catalog.next && !tiles.length && <p class="hint">{t("daysNone")}</p>}
            {shelves.map((shelf, nth) => (
              <Fragment key={shelf.key}>
              <section id={`shelf-${shelf.key}`} class="shelf">
                {/* (the first is right under its own name in the row, T140) */}
                {shelves.length > 1 && <h3 class={nth ? "shelf-title" : "hidden-words"}>{shelf.name}</h3>}
                <ul class={shelf.as === "large" ? "goods goods-large" : shelf.as === "row" ? "goods goods-menu" : "goods"} data-scroll-row={shelf.as === "large" ? "large" : undefined}>
                  {shelf.tiles.map(({ good, options }, at) => (
                    <CartGood
                      key={good.id}
                      filtered={false}
                      as={shelf.as}
                      good={good}
                      options={options}
                      offerId={store.id}
                      color={look.color}
                      first={nth === 0 && at < 2}
                      qtyOf={(one) => cart[one.id] ?? 0}
                      onSet={(one, qty, from) => {
                        put(one, qty);
                        if (from) land(one, from);
                      }}
                      onMore={store.rests ? undefined : (from) => more(good, from)}
                      onLess={() => less(good)}
                    />
                  ))}
                </ul>
              </section>
              {/* 定制: after its first goods, which are what the first screen is for; its pill is up there (T140) */}
              {nth === 0 && !query && page.custom && <CustomCard slug={slug} plan={page.custom} small />}
              </Fragment>
            ))}
            {failed || priceFailed ? (
              <button type="button" class="btn btn-quiet" onClick={() => setRetry(n => n + 1)}>{t("retry")}</button>
            ) : !asking && (!catalog || catalog.next) && <p ref={end} class="hint">{t("loading")}</p>}
          </section>
        )
      : () => null,
    // (only while some are taking orders, or about to: most shops sell without them)
    buys: open.length + coming.length
      ? () => (
          <Fragment key="buys">
            {open.length > 0 && (
              <section class="shop-part" data-part="buys">
                <h2 class="shop-part-title">{t("shopBuys")}</h2>
                <ul class="shop-buys">
                  {open.map((offer) => (
                    <Buy key={offer.id} offer={offer} />
                  ))}
                </ul>
              </section>
            )}
            {coming.length > 0 && (
              <section class="shop-part">
                <h2 class="shop-part-title">{t("opensSoon")}</h2>
                <ul class="shop-buys">
                  {coming.map((offer) => (
                    <Buy key={offer.id} offer={offer} />
                  ))}
                </ul>
              </section>
            )}
          </Fragment>
        )
      : () => null,
    about: hasPart("about", shop, look)
      ? () => (
          <section class="shop-part" key="about" data-part="about">
            <h2 class="shop-part-title">{t("shopAbout")}</h2>
            <Lines text={shop.about} class="shop-about-text" />
          </section>
        )
      : () => null,
    gallery: look.gallery.length
      ? () => (
          <section class="shop-part" key="gallery" data-part="gallery">
            <h2 class="shop-part-title">{t("shopGallery")}</h2>
            <ul class="shop-gallery">
              {look.gallery.map((photo, at) => (
                <li key={photo}>
                  <button type="button" class="shop-pic" aria-label={t("shopPhotoOf", { shop: shop.name, n: at + 1 })} onClick={() => setSeeing(at)}>
                    <img src={photoUrl(photo, true)} alt="" loading="lazy" decoding="async" />
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )
      : () => null,
    hours: look.hours
      ? () => (
          <section class="shop-part" key="hours" data-part="hours">
            <h2 class="shop-part-title">{t("shopHours")}</h2>
            <div class="shop-hours">
              <IconClock size={18} />
              <Lines text={look.hours} />
            </div>
          </section>
        )
      : () => null,
    contact:
      shop.contact || shop.pay || shop.pays?.ways.length
        ? () => (
            <section class="shop-part" key="contact" data-part="contact">
              <h2 class="shop-part-title">{t("shopReach")}</h2>
              <Reach contact={shop.contact} />
              {shop.pace && <p class="hint">{paceText(shop.pace)}</p>}
              <PayHow shop={shop} />
            </section>
          )
        : () => null,
  };
  const shown = look.parts.map((part) => parts[part]()).filter((part): part is JSX.Element => part !== null);
  /** its own words on this page, any of which may be translated */
  const words = [shop.name, shop.tagline, shop.about, shop.away?.say, shop.notice?.text, ...(store?.goods ?? []).map((good) => good.name), ...page.offers.map((offer) => offer.title)];
  // 店铺介绍 (Steve 2026-12-20: 相册、营业时间、关于我们、联系付款 sat below every good): what it tells of itself, a
  // button each on the first screen, whole in a sheet; the ones its order puts after its goods (the ones before
  // them are on the first screen already)
  const goodsAt = store?.goods.length ? look.parts.indexOf("goods") : -1;
  const told = TOLD.filter((part) => look.parts.includes(part) && hasPart(part, shop, look));
  const later = told.filter((part) => look.parts.indexOf(part) > goodsAt && goodsAt >= 0);
  const next = store ? available.offers.get(store.id)?.slot : null;

  const address = `${location.origin}${BASE}/s/${slug}`;
  /** 定制: what it costs from */
  const madeFrom = page.custom ? leastFrom(page.custom) : null;
  /** Its own goods are on its page now, 定制 among them. */
  const shelved = !!store?.goods.length && look.parts.includes("goods");
  /** It has goods to sell now: what buyers say comes after them. A place that's only booked, or only makes to order, says it right after that. */
  const sells = !!page.store?.goods.length || page.offers.length > 0;
  /** what buyers say: the latest, and the way to the rest */
  const reviews = page.reviews.count > 0 && (
    <section class="shop-part" id="reviews">
      <h2 class="shop-part-title">{t("reviewsTitle")}</h2>
      {shop.demo && <p class="hint">{t("reviewsDemo")}</p>}
      <ul class={page.reviews.latest.length > 1 ? "reviews reviews-row" : "reviews"} data-scroll-row="reviews">
        {page.reviews.latest.map((review) => (
          <ReviewItem key={`${review.at}:${review.name}`} review={review} />
        ))}
      </ul>
      {page.reviews.count > page.reviews.latest.length && (
        <button type="button" class="btn btn-quiet btn-block" onClick={() => setReviewing(true)}>
          {t("reviewsAll", { n: page.reviews.count })}
        </button>
      )}
    </section>
  );
  return (
    <>
    {shop.demo && <DemoBanner slug={shop.slug} books={!!page.booking && !page.store && !page.offers.length} />}
    <div class={`page page-cover page-room shop-page ${look.theme === "warm" ? "theme-warm" : look.theme === "bold" ? "theme-bold" : "theme-clean"}${look.font === "serif" ? " font-serif" : ""}${inCart.length || page.waiting ? " page-with-dock" : ""}`} style={brandStyle(look.color)}>
      <TopBar>
        {!given && !previewing && !mirrored && (
          <ShareDoor name={said(shop.name)} by="" link={address} photo={look.cover} color={look.color} page="shop" offerId={page.store && !page.store.rests ? page.store.id : undefined} parts={({ shopFlyer }) => shopFlyer(page, address, "friend", [...(page.custom ? makes(page.custom) : []), ...(page.booking ? bookable(page.booking.plan) : [])])} />
        )}
      </TopBar>
      {preview && <div class="preview-note" role="status">{preview()}</div>}
      {/* its cover across the top; where it has none, its goods' pictures; else its color */}
      <div class="cover" aria-hidden="true">
        {look.cover ? (
          <>
            <SmallPicture id={look.cover} />
            {/* (the medium copy, T61: the first thing on the page, asked for first; the worker's page asks for it too, src/server/worker.ts) */}
            <img class="cover-img" src={photoUrl(look.cover, "m")} alt="" decoding="async" fetchpriority="high" />
          </>
        ) : shots.length ? (
          <div class={shots.length === 3 ? "cover-shots cover-shots-3" : shots.length === 2 ? "cover-shots cover-shots-2" : "cover-shots"}>
            {shots.map((photo) => (
              <span key={photo} class="cover-shot">
                <SmallPicture id={photo} />
                <img src={photoUrl(photo, "m")} alt="" decoding="async" />
              </span>
            ))}
          </div>
        ) : (
          <span class="store-blank" />
        )}
      </div>
      <div class={pastName ? "mini mini-on" : "mini"} aria-hidden="true">
        <span class="mini-title">{shop.name}</span>
      </div>

      <section class="shop-head">
        <div class="shop-title">
          <span class="shop-logo" aria-hidden="true">
            {look.logo ? <img src={photoUrl(look.logo, true)} alt="" decoding="async" /> : initial(shop.name)}
          </span>
          <div class="shop-who">
            <h1 ref={nameRef}>{shop.name}</h1>
            {/* (said in another language, its own name beside it: what its sign and its WeChat say; and the way to all of it as written) */}
            {translated(...words) && (
              <p class="shop-said">
                {translated(shop.name) && !asWritten() && (
                  <span class="shop-own" translate={false}>
                    {shop.name}
                  </span>
                )}
                <Translated of={words} brief />
              </p>
            )}
            {/* what buyers say (the way to their reviews), its kind, how many come back */}
            <p class="shop-facts">
              {page.reviews.count > 0 && (
                <button type="button" class="shop-stars" onClick={() => document.getElementById("reviews")?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" })}>
                  <Rating stars={page.reviews.stars} count={page.reviews.count} />
                </button>
              )}
              <span>{kindWord(shop.kind)}</span>
              {/* 回头客: how many of its buyers came back, once it has enough of them */}
              {page.again !== null && page.again !== undefined && <span class="shop-again">{t("shopAgain", { p: page.again })}</span>}
            </p>
          </div>
          <Keep
            name={shop.name}
            kept={kept}
            onKeep={(on) => {
              if (on) track({ kind: "keep", page: "shop", shop: slug });
              setKept(keepShop(slug, on, { name: shop.name, kind: shop.kind, logo: look.logo, color: look.color }).includes(slug));
              // (上新提醒 on: this one joins it, or leaves)
              void keptShopToo(slug, on);
            }}
          />
        </div>
        {/* Group buys and a shelf hidden by the remembered filter still need a way to clear it. */}
        {(!store?.goods.length || !look.parts.includes("goods")) && (!page.booking || store || page.offers.length > 0) && <PickupLine {...pickup} choices={choices} />}
        {pickup.active && !store && !open.length && !page.booking && <p class="hint">{t("noPickupMatch")}</p>}
        {invite !== null && <InviteFrom invite={invite} shop />}
        {shop.tagline && <p class="shop-tagline">{shop.tagline}</p>}
        {/* 店铺公告: the line the shop hung, while it hangs */}
        <Rests away={shop.away} now={page.now} />
        <Announce notice={shop.notice} />
        {/* what vouches for it (its permits, 卫生许可 checked or on file; the badges it has earned), then what it tells of itself */}
        <ul class="shop-chips" data-scroll-row="chips">
          {page.custom && shelved && (
            <li>
              <a class="shop-chip shop-chip-made" href={`${BASE}/s/${slug}/custom`}>
                <IconMade />
                {madeFrom === null ? t("customTitle") : t("customPill", { m: plainDollars(madeFrom) })}
              </a>
            </li>
          )}
          {(health > 0 || !!shop.permits?.kinds.length || !!shop.permit) && (
            <li>
              <HealthMark level={health}>
                <PermitsLine shop={shop} />
              </HealthMark>
            </li>
          )}
          {(page.badges ?? []).some((badge) => badge.id !== "health" && badge.level > 0) && (
            <li>
              <BadgeStack badges={page.badges} />
            </li>
          )}
          {later.map((part) => (
            <li key={part}>
              <button type="button" class="shop-chip" onClick={() => setIntroAt(part)}>
                {part === "gallery" ? <IconPhoto size={18} /> : part === "hours" ? <IconClock size={18} /> : part === "about" ? <IconShopfront /> : <IconTalk size={18} />}
                {t(TOLD_WORDS[part])}
              </button>
            </li>
          ))}
        </ul>
        {/* when and where its own goods are to be had */}
        {store && <Slip points={store.points} rules={store.rules} slot={next} now={page.now} onOpen={() => setHowOpen(true)} />}
        <Perks offerId={store?.id} coupons={store?.coupons} deals={store?.deals} stamps={shop.stamps} invite={shop.invite} />
        <Reach look={look} heading={null} />
      </section>

      {/* (on a computer beside its head, which stays in sight: T99) */}
      <div class="room-main">
      {last && store && <LastTime again={last} deals={store.deals} more={!!store.next && last.gone.length > 0} onPut={putLast} />}
      {/* 在线预约 (T80): what's free now, and the next times, before all it sells */}
      {page.booking && <BookCard slug={slug} booking={page.booking} now={page.now} />}
      {/* 定制 (T83): beside group buys, one line high; for a shop that only makes to order, all of it (among its own goods: after the first of them) */}
      {page.custom && !shelved && <CustomCard slug={slug} plan={page.custom} small={sells} />}

      {!sells && reviews}

      {shown.length ? shown : !page.booking && !page.custom && <p class="hint center">{t("shopNoParts")}</p>}

      {sells && reviews}

      {past.length > 0 && (
        <section class="shop-part">
          <h2 class="shop-part-title">{t("shopPast")}</h2>
          <ul class="mine">
            {past.map((offer) => (
              <li key={offer.id}>
                <a href={`${BASE}/t/${offer.id}`}>
                  <span class="mine-what">
                    <strong>{offer.title}</strong>
                    <span class="hint">{offer.state === "paused" ? t("paused") : t("closed")}</span>
                  </span>
                  <IconNext />
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}

      <p class="foot">{t("footMoney")}</p>
      {!page.waiting && (
        <a class="link-btn foot-link" href={`${BASE}/sell`}>
          {t("footOpen")}
        </a>
      )}
      {/* 告诉温村好物 (T201): only of a real shop that's open to anyone */}
      {!page.waiting && !shop.demo && <ReportDoor about={{ shop: shop.slug }} name={shop.name} word="rpShop" />}
      </div>

      {/* the cart, as on a group buy's page: what's in it, or straight to checkout */}
      {store && !store.rests && inCart.length > 0 && (
        <div class="dock dock-ink">
          <button type="button" class="dock-cart" aria-label={`${t("cartCount", { n: pieces })} ${estimate ? `${t("estimate")} ` : ""}${money(cartTotal)}`} onClick={() => setCartOpen(true)}>
            <span class="dock-count">
              <Roll text={t("cartCount", { n: pieces })} />
            </span>
            <span class="dock-total">
              <Roll text={`${estimate ? `${t("estimate")} ` : ""}${money(cartTotal)}`} />
            </span>
            <DockGoal deals={store.deals} goods={cartLeft} />
          </button>
          <a class="btn btn-primary" href={`${BASE}/t/${store.id}?go=checkout`}>
            {t("checkout")}
          </a>
        </div>
      )}

      {cartOpen && store && !store.rests && (
        <ShopCart
          store={store}
          goods={prices}
          shelf={catalog?.goods ?? store.goods}
          cart={cart}
          onQty={(good, qty) => put(good, qty < good.least ? 0 : Math.min(qty, good.most))}
          onCart={(next) => {
            setCart(next);
            saveCart(store.id, next);
          }}
          onClose={() => setCartOpen(false)}
        />
      )}

      <PickupSheet {...pickup} choices={choices} />
      {howOpen && store && <HowSheet points={store.points} rules={store.rules} onClose={() => setHowOpen(false)} />}
      {introAt && <IntroSheet parts={told} at={introAt} shop={shop} look={look} onClose={() => setIntroAt(null)} onPhoto={setSeeing} />}
      {reviewing && <ReviewsSheet slug={slug} shop={shop.name} first={page.reviews.latest} count={page.reviews.count} shots={page.reviews.shots ?? 0} onClose={() => setReviewing(false)} />}

      {seeing !== null && look.gallery[seeing] && (
        <Sheet title={t("shopPhotoOf", { shop: shop.name, n: seeing + 1 })} onClose={() => setSeeing(null)}>
          <div class="look-frame" style={{ "--look-bg": `url("${photoUrl(look.gallery[seeing], true)}")` }}>
            <img class="look-photo" src={photoUrl(look.gallery[seeing], false)} alt="" decoding="async" />
          </div>
        </Sheet>
      )}
    </div>
    </>
  );
}

/** The parts a shop tells of itself (店铺介绍), as `look.parts` names them. */
const TOLD = ["gallery", "hours", "about", "contact"] as const;
type Told = (typeof TOLD)[number];
const TOLD_WORDS = { gallery: "shopGallery", hours: "shopHours", about: "shopAbout", contact: "shopReach" } as const satisfies Record<Told, Key>;
type Look = ShopPage["shop"]["look"];

function hasPart(part: Told, shop: ShopPage["shop"], look: Look): boolean {
  // (the same words as its line's, which stands under its name: said once)
  if (part === "about") return !["", shop.tagline.trim()].includes(shop.about.trim());
  if (part === "gallery") return look.gallery.length > 0;
  if (part === "hours") return !!look.hours.trim();
  return !!(shop.contact || shop.pay || shop.pays?.ways.length);
}

/** 店铺介绍 whole, the part tapped first, the rest in the shop's own order (a photo opens over it). */
function IntroSheet({ parts, at, shop, look, onClose, onPhoto }: { parts: Told[]; at: Told; shop: ShopPage["shop"]; look: Look; onClose: () => void; onPhoto: (at: number) => void }) {
  const ordered = [at, ...look.parts.filter((part): part is Told => part !== at && (parts as readonly string[]).includes(part))];
  return (
    <Sheet title={t("shopIntro")} onClose={onClose}>
      {ordered.map((part) => (
        <div class="fact" key={part}>
          <h3>{t(TOLD_WORDS[part])}</h3>
          {part === "about" && <Lines text={shop.about} class="shop-about-text" />}
          {part === "gallery" && (
            <ul class="shop-gallery">
              {look.gallery.map((photo, at) => (
                <li key={photo}>
                  <button type="button" class="shop-pic" aria-label={t("shopPhotoOf", { shop: shop.name, n: at + 1 })} onClick={() => onPhoto(at)}>
                    <img src={photoUrl(photo, true)} alt="" loading="lazy" decoding="async" />
                  </button>
                </li>
              ))}
            </ul>
          )}
          {part === "hours" && (
            <div class="shop-hours">
              <IconClock size={18} />
              <Lines text={look.hours} />
            </div>
          )}
          {part === "contact" && (
            <>
              <Reach contact={shop.contact} heading="h4" />
              {shop.pace && <p class="hint">{paceText(shop.pace)}</p>}
              <PayHow shop={shop} heading="h4" />
            </>
          )}
        </div>
      ))}
    </Sheet>
  );
}

/** A group buy taking orders, as a card: its first picture, its title, when it closes, its first goods. */
function Buy({ offer }: { offer: Offer }) {
  return (
    <li>
      <a class="buy" href={`${BASE}/t/${offer.id}`}>
        <span class="buy-pic">{offer.photo ? <img src={photoUrl(offer.photo, true)} alt="" loading="lazy" decoding="async" /> : <span class="store-blank" />}</span>
        <span class="buy-words">
          <strong class="buy-title">{offer.title}</strong>
          {offer.opensAt !== null ? <span class="hint buy-soon">{t("opensAt", { when: whenText(offer.opensAt) })}</span> : <span class="hint">{t("closesAt", { when: whenText(offer.closesAt) })}</span>}
          {offer.pickup && <span class="hint">{pickupText(offer.pickup, false)}</span>}
          {offer.goods.length > 0 && <span class="buy-goods">{offer.goods.map(said).join(t("homeAnd"))}</span>}
        </span>
      </a>
    </li>
  );
}

came("shop", { ShopView, GivenShop, shopWindow });

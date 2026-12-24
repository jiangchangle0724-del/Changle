import { looksPersonal } from "../../engine/personal";
import { go, replaceAddress } from "../nav";
import { came } from "../came";
import { track } from "../track";
// Home: what's open now, to browse and search (T77, 2026-12-21: shorter, and each thing once). What
// it is, with one warm line under its name, and the search; 为你推荐, first and for everybody (T113, Steve
// 2026-12-22: a shop will be able to put its goods forward there); the kinds of shop, and the days
// something can be picked up, a tap each; the group buys open at the shops that are shown here (a merchant can keep theirs off: ShopEdit.tsx),
// soonest to close first, as tickets to swipe (their first picture, and on the stub when they close,
// when they can be picked up and how many are in); what's on sale; then the shops, each a card in its
// own color with a few of its goods, a tap from each of them, kept on this phone with its heart (收藏,
// as on a delivery app; the kept ones in a row near the top); the group buys still to open, a line
// each; the way in for merchants and for anyone with an order code. This phone's own orders are in the
// cart (Me.tsx), but for a number in a line. A buyer mostly arrives by a merchant's link; this is where the site's Tools tab
// leads, and where someone looks for what else is on. What's typed in the search finds the group buys
// and the shops here at once, and asks the server for goods (any good taking orders at a shop shown
// here, picture or not, a group buy's too: GET /tuan/api/search); it stays in the address (?q=), so
// back from a good finds the same, and this phone keeps its last few searches to tap again.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "preact/hooks";
import type { ForYouPage, ForYouWhy, HomeOffer, HomePage, HomeShop, SearchPage, ShopGood } from "../../api";
import { BASE } from "../../base";
import { otherNames, plainOf, useAlike } from "../alike";
import { useLookAgain } from "../back";
import { areas } from "../../engine/areas";
import { homeRow } from "../../engine/foryou";
import { ORDER_RE, tidyOrderCode } from "../../engine/ids";
import { plainDollars } from "../../engine/money";
import { clockOf, pickupDays } from "../../engine/slots";
import { vancouverDay } from "../../engine/time";
import { priceUnit, SHOP_KINDS, weighed, type ShopKind } from "../../engine/types";
import { booted, forgetSearches, getForYou, getHome, keepShop, keptGoods, keptShops, myOrders, photoUrl, pickupArgs, recentSearches, rememberSearch, searchGoods, searchAlso } from "../api";
import { getLang, leftText, said, slotDayWords, t, whenText } from "../i18n";
import { brandStyle, IconCalendar, IconMoon, IconNext, IconSearch, initial, Keep, KindIcon, kindWord, lineIn, TabBar, TopBar, useLang, useTitle } from "./common";
import { CountSeal, Medal } from "./Badges";
import { MyNumbers, unitCount } from "./BookCard";
import { IconMade } from "./CustomCard";
import { DayStrip, freeDays, matchesFor, pickupHere, PickupLine, PickupSheet, TimedGood, usePickup } from "./Ways";
import { Good, tilesOf } from "./Good";
import { countedAs, openedTop, saidOf, TileMark, useFront, useSeen, YoursTile } from "./Top";
import { Rating } from "./Reviews";
import { keptShopToo } from "./push";
import { heardNow, SaleClock, saleNow, saleState } from "./Sale";
import { seen, whenNear } from "../pictures";

const DAY = 24 * 60 * 60 * 1000;

/** Give new shops a month in the spotlight to help them get their first orders. */
const NEW_SHOP_DAYS = 30;

/** Between a name and its tag: a space goes when the line breaks there, where a margin would push the tag in. */
const GAP = "\u2002";
/** A name's last word (or two characters), which its medals stand beside: they never go to a line by themselves. */
function lastWord(name: string): [before: string, word: string] {
  const word = /(?:\p{Script=Han}{1,2}|[^\s\p{Script=Han}]{1,12})$/u.exec(name)?.[0] ?? "";
  return [name.slice(0, name.length - word.length), word];
}

/** The areas (src/engine/areas.ts) as people call them, each once; one that isn't said is left out. */
function areaNames(ids: readonly string[]): string[] {
  const lang = getLang();
  return areas.filter((area) => area.id !== "other" && ids.includes(area.id)).map((area) => ("short" in area ? area.short : area)[lang]);
}

/** How long typing rests before the server is asked for goods. */
const SEARCH_WAIT = 250;

/** What's typed finds a name as its merchant wrote it, and as it's read here. */
const both = (text: string): string[] => [text, said(text)];

/** As in findGoods, show full matches first, then Chinese names that omit 子 or 儿, and the same thing by another name; however either is written (T127). */
function matchingQuery<T>(rows: T[], query: string, fields: (row: T) => string[]): T[] {
  if (!query) return rows;
  const wanted = plainOf(query);
  const near = otherNames(wanted);
  if (/^\p{Script=Han}+[子儿]$/u.test(wanted)) near.push(wanted.slice(0, -1));
  const exact: T[] = [], others: T[] = [];
  for (const row of rows) {
    const words = fields(row).map(plainOf);
    if (words.some(word => word.includes(wanted))) exact.push(row);
    else if (near.some(one => words.some(word => word.includes(one)))) others.push(row);
  }
  return exact.concat(others);
}

/** 为你推荐's why, as its tile says it beside the shop. */
const WHY: Record<ForYouWhy, "whyAgain" | "whyKept" | "whySale" | "whyNew" | "whyKeptShop" | "whyBoughtShop"> = {
  again: "whyAgain",
  kept: "whyKept",
  sale: "whySale",
  new: "whyNew",
  keptShop: "whyKeptShop",
  boughtShop: "whyBoughtShop",
};

function recommendations() {
  const orders = myOrders().map(({ code, tail }) => ({ code, tail }));
  const shops = keptShops().slice(0, 30);
  const goods = keptGoods().map(({ offerId, itemId }) => ({ offerId, itemId }));
  return orders.length || shops.length || goods.length ? { orders, shops, goods } : null;
}

export function warmHome(search: URLSearchParams) {
  const forYou = recommendations();
  const q = search.get("q")?.normalize("NFKC").trim().toLowerCase();
  const args = pickupArgs(pickupHere());
  return Promise.all([getHome.warm(...args), forYou && getForYou.warm(forYou), q && searchGoods.warm(q, ...args)]);
}

/** Home can be drawn whole at once: its answer (and the search's) is already on this phone. */
export function homeKept(search: URLSearchParams) {
  const q = search.get("q")?.normalize("NFKC").trim().toLowerCase();
  const args = pickupArgs(pickupHere());
  return !!getHome.kept(...args) && (!q || !!searchGoods.kept(q, ...args));
}

export function Home({ search }: { search: URLSearchParams }) {
  useLang();
  useTitle(t("homeTitle"));
  // (sent inside the page itself, it's drawn whole at once; else asked for)
  const pickup = usePickup();
  const args = useMemo(() => pickupArgs(pickup.filter), [pickup.filter]);
  const [key = ""] = args;
  const [raw, setPage] = useState(() => {
    const sent = booted<HomePage>("/home");
    return sent ? getHome.seed(sent) : getHome.kept();
  });
  const [filtered, setFiltered] = useState<{ key: string; page: HomePage } | null>(() => {
    const page = key && getHome.kept(...args);
    return page ? { key, page } : null;
  });
  const available = useMemo(() => matchesFor(raw?.windows, pickup.filter, raw?.now ?? Date.now()), [raw, pickup.filter]);
  const previewGoods = <G extends ShopGood & { offerId: string }>(goods: G[]) =>
    goods.filter(good => good.left && available.offers.has(good.offerId)).map(good => ({ ...good, pickup: available.offers.get(good.offerId) }));
  const tileTime = (good: ShopGood & { offerId: string }) => good.left ? good.pickup ?? available.offers.get(good.offerId) : undefined;
  const page = useMemo(() => {
    // While the server searches the entire directory, narrow the embedded preview.
    if (key && filtered?.key === key) return filtered.page;
    if (!raw || !key) return raw;
    const offers = raw.offers.filter(one => available.offers.has(one.id)).map(one => ({ ...one, pickup: available.offers.get(one.id) }));
    return {
      ...raw, offers,
      shops: raw.shops.filter(shop => available.shops.has(shop.slug)).map(shop => ({
        ...shop, pickup: available.shops.get(shop.slug), open: offers.filter(one => one.shop.slug === shop.slug).length,
      })),
      goods: previewGoods(raw.goods),
      sales: previewGoods(raw.sales),
    };
  }, [raw, available, key, filtered]);
  const [failed, setFailed] = useState(false);
  // (what was being searched for comes back with the address: back from a good, a reload)
  const [query, setQuery] = useState(() => search.get("q") ?? "");
  const q = query.normalize("NFKC").trim().toLowerCase();
  const alike = useAlike(q);
  const [found, setFound] = useState<{ q: string; key: string; page: SearchPage } | null>(() => {
    const page = searchGoods.kept(q, ...args);
    return page && { q, key, page };
  });
  const [searchState, setSearchState] = useState<"pending" | "done" | "failed">("pending");
  const [retry, setRetry] = useState(0);
  const [also, setAlso] = useState(() => searchAlso.kept(q));
  const [recent, setRecent] = useState(() => recentSearches().filter(word => !looksPersonal(word)));
  const [focused, setFocused] = useState(false);
  const [kind, setKind] = useState<ShopKind | null>(null);
  const changePickup: typeof pickup.change = next => {
    setKind(null);
    pickup.change(next);
  };
  // finding an order by its code: a link until it's wanted
  const [finding, setFinding] = useState(false);
  // the shops kept on this phone
  const [kept, setKept] = useState(keptShops);
  const keep = (shop: HomeShop, on: boolean) => {
    if (on) track({ kind: "keep", page: "home", shop: shop.slug });
    setKept(keepShop(shop.slug, on, { name: shop.name, kind: shop.kind, logo: shop.logo, color: shop.color }));
    // (上新提醒 on: this one joins it, or leaves)
    void keptShopToo(shop.slug, on);
  };
  const hero = useRef<HTMLElement>(null);
  // (a phone that has ordered or kept something here knows the place: the words step aside, what's on comes up)
  const [known] = useState(() => myOrders().length + keptShops().length + keptGoods().length > 0);
  // (03, T61: something typed, the title and its words step aside for what's found; not while a Chinese word is still being put together)
  const [composing, setComposing] = useState(false);
  const away = known || (q !== "" && !composing);
  /** Searching from further down: back up to where what's found begins, under the search. */
  const toFound = () => {
    const top = (hero.current?.getBoundingClientRect().bottom ?? 0) + scrollY;
    if (scrollY > top) scrollTo({ top });
  };
  /** A kind picked from further down: the same, to the kinds, which 为你推荐 stands over. */
  const picking = useRef<HTMLDivElement>(null);
  const toPicked = () => {
    const el = picking.current;
    if (el && el.getBoundingClientRect().top < parseFloat(getComputedStyle(el).scrollMarginTop)) el.scrollIntoView();
  };

  // (looked at again after a while: what's on now)
  const [round, setRound] = useState(0);
  useLookAgain(() => setRound((n) => n + 1), 5 * 60_000);
  useEffect(() => {
    let current = true;
    setFailed(false);
    const show = (page: HomePage) => {
      if (!current) return;
      if (key) setFiltered({ key, page });
      else setPage(page);
    };
    const kept = getHome.kept(...args);
    if (kept) show(kept);
    getHome(...args).then(show, () => { if (current) setFailed(true); });
    return () => { current = false; };
  }, [args, round]);

  const publicQuery = looksPersonal(query) ? "" : query.trim();
  // the goods: asked of the server once typing rests (only the latest answer counts)
  useLayoutEffect(() => {
    setSearchState("pending");
    const kept = searchGoods.kept(q, ...args);
    setFound(was => kept ? { q, key, page: kept } : was?.q === q ? was : null);
    setAlso(searchAlso.kept(q));
    if (!q) return;
    let active = true;
    let timer = setTimeout(() => {
      searchGoods(q, ...args).then((page) => {
        if (!active) return;
        setFound({ q, key, page });
        setSearchState("done");
        if (key || page.goods.length >= 3 || Array.from(q).length < 2) {
          setAlso({ terms: [], goods: [] });
          return;
        }
        timer = setTimeout(() => {
          searchAlso(q).then((extra) => active && setAlso(extra), () => active && setAlso({ terms: [], goods: [] }));
        }, 1000);
      }, () => { if (active) setSearchState("failed"); });
    }, SEARCH_WAIT);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [q, args, retry]);
  useLayoutEffect(() => {
    const url = new URL(BASE + "/", location.origin);
    url.search = search.toString();
    url.hash = location.hash;
    if (publicQuery) url.searchParams.set("q", publicQuery);
    else url.searchParams.delete("q");
    replaceAddress(url);
  }, [publicQuery]);
  const remember = () => publicQuery && setRecent(rememberSearch(publicQuery).filter(word => !looksPersonal(word)));
  const offers = useMemo(() => matchingQuery(
    (page?.offers ?? []).filter(offer => !kind || offer.shop.kind === kind), q, offer => [offer.title, offer.shop.name, ...offer.goods].flatMap(both),
  ), [page, kind, q, alike]);
  const shops = useMemo(() => matchingQuery(
    (page?.shops ?? []).filter(shop => !kind || shop.kind === kind), q, shop => [shop.name, shop.tagline, shop.about, ...(shop.makes ? [...shop.makes, t("customChip")] : [])].flatMap(both),
  ), [page, kind, q, alike]);
  // Only real shops get a turn in the new shops row. Keep the server order when filtering.
  const isNew = (shop: HomeShop) => !shop.demo && page !== null && page.now - shop.since < NEW_SHOP_DAYS * DAY;
  const newShops = shops.filter(isNew);
  const olderShops = shops.filter((shop) => !shop.demo && !isNew(shop));
  const storeCard = (shop: HomeShop, at: number) => (
    <Store key={shop.slug} shop={shop} at={at} isNew={isNew(shop)} goods={shelf.get(shop.slug) ?? []} bare={!!q} places={placeOf(shop.slug)} now={page!.now} kept={kept.includes(shop.slug)} onKeep={(on) => keep(shop, on)} />
  );
  // Only preview the previous response while waiting. The server can find items beyond both limits.
  const searchResults = useMemo(() => {
    if (!q || found?.q !== q) return null;
    if (found.key === key) return found.page.goods;
    return key ? previewGoods(found.page.goods) : null;
  }, [found, q, key, available]);
  const kinds = SHOP_KINDS.filter(each => page?.shops.some(shop => shop.kind === each) || searchResults?.some(good => good.shop.kind === each));
  // goods: searching, the server's (until it answers, home's own found the same way); else home's own,
  // from the shops' own goods (by their shop's kind)
  const goods = useMemo(() => {
    if (searchResults) return searchResults.filter(good => !kind || good.shop.kind === kind);
    const kindOf = new Map((page?.shops ?? []).map((shop) => [shop.slug, shop.kind]));
    const preview = (page?.goods ?? []).filter(good => !kind || kindOf.get(good.shop.slug) === kind);
    return matchingQuery(preview, q, good => [good.name, good.shop.name].flatMap(both)).map(good => ({ ...good, store: true }));
  }, [page, kind, q, searchResults, alike]);
  // 限时特价: what's on sale now at the shops here (by their kind), the soonest to end first; each gone
  // from the row as it ends (`ended` counts them, so the row is looked at again)
  const [ended, setEnded] = useState(0);
  useEffect(() => {
    if (page) heardNow(page.now);
  }, [page]);
  const sales = useMemo(() => {
    const kindOf = new Map((page?.shops ?? []).map((shop) => [shop.slug, shop.kind]));
    const at = saleNow();
    return (page?.sales ?? []).filter((good) => saleState(good.sale, at) === "on" && (!kind || kindOf.get(good.shop.slug) === kind));
  }, [page, kind, ended]);
  const deals = tilesOf(sales, (good) => `${good.offerId}\n${good.name}`);
  const nextEnd = Math.min(...sales.map((good) => good.sale?.until ?? Infinity));
  // (what to mark in a name found: what was typed, or what it's called instead)
  const words = q.split(" ").filter(Boolean).map(plainOf).flatMap((word) => [word, ...otherNames(word)]);
  // (a good's options are one tile; not searching, each shop's card has its own: none stands twice)
  const finds = q ? tilesOf(goods, (good) => `${good.offerId}\n${good.name}`) : [];
  // a few of each shop's goods, for its card
  const shelf = useMemo(() => {
    const byShop = new Map<string, NonNullable<HomePage["goods"]>>();
    for (const good of page?.goods ?? []) byShop.set(good.shop.slug, [...(byShop.get(good.shop.slug) ?? []), good]);
    return byShop;
  }, [page]);
  const free = useMemo(() => freeDays(raw?.windows), [raw]);
  // where each shop's own goods are picked up, by area: its card says so beside the time (and a group buy's ticket, its own)
  const placeOf = (slug: string) => areaNames(Object.values(raw?.windows ?? {}).filter((entry) => entry.shop === slug).flatMap((entry) => entry.areas));
  const matches = shops.length + offers.length + finds.length;
  const extra = useMemo(() => {
    if (key || !also?.terms.length || found?.q !== q) return [];
    const shown = new Set(goods.map(good => `${good.offerId}:${good.id}`));
    return tilesOf(also.goods.filter(good =>
      !shown.has(`${good.offerId}:${good.id}`) && (!kind || good.shop.kind === kind),
    ), good => `${good.offerId}\n${good.name}`);
  }, [also, found, q, goods, kind, page, key]);
  // Wait for the extra tiles, but never count a late answer a second time.
  const counted = useRef<typeof found>(null);
  useEffect(() => {
    if (!page || !q || found?.q !== q || found.key !== key || counted.current === found) return;
    const count = () => {
      counted.current = found;
      track({ kind: "search", page: "home", q, n: matches, helped: extra.length });
    };
    if (also) return count();
    const deadline = setTimeout(count, 3000);
    return () => clearTimeout(deadline);
  }, [found, !!page, q, key, also]);
  const nothing = page !== null && !shops.length && !offers.length && !goods.length && !extra.length;
  // Local previews and an earlier filter's response cannot establish an empty result.
  const searchFailed = q && searchState === "failed";
  const searching = q && !searchFailed && (searchState === "pending" || found?.q !== q || found.key !== key || (nothing && !also));
  // 定时开团: the group buys taking orders, and the ones put up ahead (the soonest to open first)
  const openNow = offers.filter((offer) => offer.opensAt === null);
  const comingUp = offers.filter((offer) => offer.opensAt !== null);
  const tickets = (
    <section class="home-block" aria-labelledby="home-open">
      <h2 class="home-title" id="home-open">
        {t("homeOpen")}
        <span class="home-count">{openNow.length}</span>
      </h2>
      <ul class={openNow.length > 1 ? "deck deck-row" : "deck"} data-scroll-row="deck">
        {openNow.map((offer, at) => (
          <Deal key={offer.id} offer={offer} places={areaNames(raw?.windows?.[offer.id]?.areas ?? [])} color={page?.shops.find((shop) => shop.slug === offer.shop.slug)?.color ?? "amber"} now={page?.now ?? 0} at={at} />
        ))}
      </ul>
    </section>
  );
  // (nothing open and no shop: nothing to search)
  const bare = !pickup.active && page !== null && !page.offers.length && !page.shops.length;

  return (
    // (a tap on what was found keeps the search on this phone)
    <div class="page page-home page-tabs page-room" onClick={(event) => q && event.target instanceof Element && event.target.closest(".goods a, .stores a, .deck a, .soon a") && remember()}>
      <TopBar at="home" />
      <section class={away ? "hero home-hero home-hero-away" : "hero home-hero"} ref={hero}>
        {!away && <Sunrise />}
        {/* (T113: Steve's line, right under the name, for everybody) */}
        <p class="home-wish">{t("homeWish")}</p>
        <h1 class={away ? "hidden-words" : undefined}>{t("homeTitle")}</h1>
        {!away && <p>{t("homeLine")}</p>}
      </section>

      {!bare && (
        <div class="finder">
          <label class="search">
            <IconSearch />
            <input
              type="search"
              name="q"
              enterKeyHint="search"
              autocomplete="off"
              aria-label={t("homeSearch")}
              placeholder={t("homeSearch")}
              value={query}
              onInput={(event) => {
                toFound();
                setQuery(event.currentTarget.value);
              }}
              onFocus={() => setFocused(true)}
              onBlur={() => setFocused(false)}
              onCompositionStart={() => setComposing(true)}
              onCompositionEnd={() => setComposing(false)}
              // (the keyboard's search key puts the keyboard away: what's found is already there, and the phone keeps the search)
              onKeyDown={(event) => {
                if (event.key !== "Enter") return;
                remember();
                event.currentTarget.blur();
              }}
            />
          </label>
          {/* the box open and empty: this phone's last searches, to tap again */}
          {focused && !query && recent.length > 0 && (
            <div class="recent">
              <div class="row-between">
                <span class="field-label">{t("searchRecent")}</span>
                <button
                  type="button"
                  class="link-btn"
                  onPointerDown={(event) => event.preventDefault()}
                  onClick={() => {
                    forgetSearches();
                    setRecent([]);
                  }}
                >
                  {t("searchClear")}
                </button>
              </div>
              <div class="recent-words">
                {recent.map((word) => (
                  <button key={word} type="button" class="chip recent-word" onPointerDown={(event) => event.preventDefault()} onClick={() => setQuery(word)}>
                    {word}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
      {/* (a number in a line is minutes from its turn: over everything else) */}
      {!q && <MyNumbers />}
      {!q && raw && <ForYou page={raw} />}
      {!bare && (
        <div class="home-pick" ref={picking}>
          {kinds.length > 1 && (
            <div class="tabs home-kinds" role="group" aria-label={t("homeKinds")}>
              <button
                type="button"
                class="tab cat"
                aria-pressed={kind === null}
                onClick={() => {
                  toPicked();
                  setKind(null);
                }}
              >
                <span class="cat-icon" aria-hidden="true">
                  <KindIcon kind="all" />
                </span>
                {t("homeAll")}
              </button>
              {kinds.map((each) => (
                <button
                  key={each}
                  type="button"
                  class="tab cat"
                  data-kind={each}
                  aria-pressed={kind === each}
                  onClick={() => {
                    toPicked();
                    setKind(kind === each ? null : each);
                  }}
                >
                  <span class="cat-icon" aria-hidden="true">
                    <KindIcon kind={each} />
                  </span>
                  {kindWord(each)}
                </button>
              ))}
            </div>
          )}
          {/* the days to pick up (T77); while no shop here lets a time be booked, the day is a choice like the others */}
          {free.size ? <DayStrip {...pickup} change={changePickup} free={free} /> : <PickupLine {...pickup} change={changePickup} />}
        </div>
      )}

      {searchFailed ? (
        <div class="row center" role="alert">
          <p class="problem">{t("searchFailed")}</p>
          <button type="button" class="btn btn-quiet" onClick={() => setRetry(n => n + 1)}>{t("retry")}</button>
        </div>
      ) : searching && !nothing && <p class="hint center" role="status">{t("searching")}</p>}

      {page && <Kept shops={kept.map((slug) => page.shops.find((shop) => shop.slug === slug)).filter((shop): shop is HomeShop => shop !== undefined)} />}

      {/* the group buys open now, as tickets to swipe: they close, so they come first */}
      {!q && openNow.length > 0 && page && tickets}

      {/* 限时特价: what's on sale now, a row that scrolls sideways; in the last day of the next to end, the time left */}
      {!q && deals.length > 0 && (
        <section class="home-block" aria-labelledby="home-sales">
          <div class="home-head">
            <h2 class="home-title" id="home-sales">
              {t("homeSales")}
            </h2>
            <SaleClock until={nextEnd} onEnd={() => setEnded((n) => n + 1)} />
          </div>
          <ul data-scroll-row="sales" class={deals.length > 2 ? "goods goods-row" : "goods"}>
            {deals.map(({ good, options }, at) => (
              <TimedGood filtered={pickup.active} pickup={tileTime(good)} key={`${good.offerId}:${good.id}`} good={good} options={options} offerId={good.offerId} shop={good.store ? good.shop.name : `${good.shop.name} · ${t("searchGroup")}`} />
            ))}
          </ul>
        </section>
      )}

      {/* searching: the goods found, as a grid to look through, each with its shop, a group buy's said so, and what was typed marked */}
      {finds.length > 0 && (
        <section class="home-block" aria-labelledby="home-goods">
          <h2 class="home-title" id="home-goods">
            {t("searchGoods")}
            <span class="home-count">{finds.length}</span>
          </h2>
          <ul class="goods">
            {finds.map(({ good, options }, at) => (
              <TimedGood filtered={pickup.active} pickup={tileTime(good)} key={`${good.offerId}:${good.id}`} good={good} options={options} offerId={good.offerId} shop={good.store ? good.shop.name : `${good.shop.name} · ${t("searchGroup")}`} mark={words} first={at < 3} />
            ))}
          </ul>
          {found?.q === q && found.key === key && found.page.more && <p class="hint">{t("searchMore", { n: found.page.goods.length })}</p>}
        </section>
      )}

      {!q && newShops.length > 0 && olderShops.length >= 3 && (
        <section class="home-block" aria-labelledby="home-new">
          <h2 class="home-title" id="home-new">
            {t("homeNew")}
          </h2>
          <ul data-scroll-row="new" class="stores stores-row">{newShops.map(storeCard)}</ul>
        </section>
      )}

      {/* then the shops: they are what this place is for */}
      {(!page || shops.length > 0) && (
        <section class="home-block" aria-labelledby="home-shops">
          <h2 class="home-title" id="home-shops">
            {t("homeShops")}
            {page && <span class="home-count">{shops.length}</span>}
          </h2>
          {!page ? (
            failed ? (
              <p class="problem">{t("homeFailed")}</p>
            ) : (
              // (the shape of what's coming, while it comes)
              <div class="stores" role="status" aria-label={t("loading")}>
                <span class="deal-ghost" />
                <span class="deal-ghost" />
              </div>
            )
          ) : (
            <ul class="stores">{shops.map(storeCard)}</ul>
          )}
        </section>
      )}

      {q && openNow.length > 0 && page && tickets}
      {/* 定时开团: the ones put up ahead, the soonest to open first, a line each */}
      {comingUp.length > 0 && page && (
        <section class="home-block" aria-labelledby="home-soon">
          <h2 class="home-title" id="home-soon">
            {t("homeSoon")}
            <span class="home-count">{comingUp.length}</span>
          </h2>
          <ul class="soon">
            {comingUp.map((offer) => (
              <Soon key={offer.id} offer={offer} />
            ))}
          </ul>
        </section>
      )}
      {also && extra.length > 0 && (
        <section class="home-block" aria-labelledby="home-also">
          <p class="hint" id="home-also">{t("searchAlso", { terms: also.terms.join(" · ") })}</p>
          <ul class="goods goods-also">
            {extra.map(({ good, options }) => (
              <TimedGood filtered={pickup.active} pickup={tileTime(good)} key={`${good.offerId}:${good.id}`} good={good} options={options} offerId={good.offerId} shop={good.store ? good.shop.name : `${good.shop.name} · ${t("searchGroup")}`} />
            ))}
          </ul>
        </section>
      )}
      {nothing && !searchFailed && (
        <p class="hint home-none" role="status">
          {t(searching ? "searching" : pickup.active ? "noPickupMatch" : q || kind ? "homeNothing" : "homeNone")}
        </p>
      )}

      <section class="panel home-cta">
        <h2 class="panel-title">{t("homeCta")}</h2>
        <p>{t("homeCtaLine")}</p>
        <div class="row">
          <a class="btn btn-primary" href={`${BASE}/sell`}>
            {t("homeCtaButton")}
          </a>
          <a class="link-btn" href={`${BASE}/my`}>
            {t("myLink")}
          </a>
        </div>
      </section>

      {finding ? (
        <FindOrder />
      ) : (
        <button type="button" class="link-btn home-find" onClick={() => setFinding(true)}>
          {t("findOrder")}
        </button>
      )}

      <p class="foot">{t("footMoney")}</p>
      <a class="link-btn foot-link" href={`${BASE}/privacy`}>{t("privacyLink")}</a>
      <PickupSheet {...pickup} change={changePickup} />
      <TabBar at="home" />
    </div>
  );
}

/**
 * 为你推荐 (T113): first on home, for everybody. At its front the best sellers and what merchants put there today, marked as
 * what they are (Top.tsx); then what this phone may like at the shops it kept or bought from, each with why (asked as home
 * opens; a phone that remembers nothing asks nothing); then goods of the shops here (src/engine/foryou.ts homeRow). What's
 * picked under it, a kind or a day, leaves it as it is: nothing moves under a finger.
 */
function ForYou({ page }: { page: HomePage }) {
  const [input] = useState(recommendations);
  // (null: on its way, its place kept after the front, which is here with home)
  const [mine, setMine] = useState<ForYouPage["goods"] | null>(() => (input ? (getForYou.kept(input)?.goods ?? null) : []));
  useEffect(() => {
    if (input) getForYou(input).then((got) => setMine(got.goods), () => setMine((had) => had ?? []));
  }, []);
  const front = useFront(page.top, page.now);
  const demo = useMemo(() => new Set(page.shops.filter((shop) => shop.demo).map((shop) => shop.slug)), [page]);
  const tiles = useMemo(() => {
    const at = saleNow();
    const apart = new Set(page.sales.filter((good) => saleState(good.sale, at) === "on").map((good) => `${good.offerId}:${good.id}`));
    return tilesOf(homeRow(front.goods, mine ?? [], mine ? page.goods : [], demo, apart), (good) => `${good.offerId}\n${good.name}`);
  }, [front, mine, page]);
  const row = useRef<HTMLUListElement>(null);
  useSeen(row, front);
  if (mine && !tiles.length) return null;
  return (
    <section class="home-block" aria-labelledby="home-for-you" aria-busy={mine === null}>
      <h2 class="home-title" id="home-for-you">
        {t("homeForYou")}
      </h2>
      {mine === null && <span class="hidden-words" role="status">{t("loading")}</span>}
      <ul data-scroll-row="picks" class={!mine || tiles.length > 1 ? "goods goods-row goods-picks" : "goods goods-picks"} ref={row}>
        {tiles.map(({ good, options }, at) => {
          const said = saidOf(front, good);
          return (
            <Good
              key={`${good.offerId}:${good.id}`}
              good={good}
              options={options}
              offerId={good.offerId}
              shop={"why" in good ? `${good.shop.name} · ${t(WHY[good.why])}` : good.shop.name}
              first={at < 3}
              badge={<TileMark said={said} demo={demo.has(good.shop.slug)} />}
              {...(said ? { mine: countedAs(good), onOpen: () => openedTop(good) } : {})}
            />
          );
        })}
        {mine === null
          ? [0, 1, 2].map((at) => (
              <li key={at} class="good-cell good-ghost" aria-hidden="true">
                <span class="ghost ghost-pic" />
                <span class="ghost ghost-line" />
                <span class="ghost ghost-short" />
              </li>
            ))
          : tiles.length > 1 && <YoursTile key="yours" />}
      </ul>
    </section>
  );
}

/** The mark's sun over its water, large, behind home's words: it comes up as the page opens. */
function Sunrise() {
  return (
    <svg class="home-sun" viewBox="0 0 208 150" aria-hidden="true" focusable="false">
      <defs>
        <clipPath id="sun-over-water">
          <rect width="208" height="112" />
        </clipPath>
      </defs>
      <g clip-path="url(#sun-over-water)">
        <circle class="home-sun-disc" cx="132" cy="92" r="58" />
      </g>
      <path class="home-sun-sea" d="M66 118c11-6 22-6 33 0s22 6 33 0 22-6 33 0 22 6 33 0M88 134c10-5.500 20-5.500 30 0s20 5.500 30 0 20-5.500 30 0" />
    </svg>
  );
}

/** A card's picture (T61, 09): the medium copy, asked for once the card comes near the screen (its box keeps its size and
 * color meanwhile, so nothing moves) and faded in as it comes (main.tsx); one this page has shown already, at once. */
function CardPicture({ id, first = false }: { id: string; /** among the first the page shows: asked for at once */ first?: boolean }) {
  const src = photoUrl(id, "m");
  const img = useRef<HTMLImageElement>(null);
  const [come, setCome] = useState(() => first || seen(src));
  useEffect(() => {
    const el = img.current;
    if (come || !el) return;
    return whenNear(el, () => setCome(true));
  }, [come]);
  return <img ref={img} src={come ? src : undefined} alt="" decoding="async" fetchpriority={first ? "high" : undefined} />;
}

/** A moment as short as it can be said: 今天 20:00, 周五 20:00 within the week; further on, its date. */
function shortWhen(at: number, now: number): string {
  const day = vancouverDay(at);
  const { top, date } = slotDayWords(day, vancouverDay(now));
  return at - now < 6.5 * DAY ? `${top} ${clockOf(at)}` : date;
}

/** One fact on a ticket's stub: a word over it. */
const Fact = ({ name, children }: { name: string; children: string }) => (
  <span class="stub-fact">
    <span class="stub-name">{name}</span>
    <strong>{children}</strong>
  </span>
);

/**
 * A group buy open now, as a ticket: its first picture with its title and its shop on it; along a
 * torn line under it the stub, when it closes, when it can be picked up (or where: `places`; or how many places
 * there are) and how many are in. `at`: its place in the row (the first few come up one after another).
 */
function Deal({ offer, places, color, now, at }: { offer: HomeOffer; places: string[]; color: HomeShop["color"]; now: number; at: number }) {
  const left = offer.closesAt - now;
  const slot = offer.pickup?.slot;
  return (
    <li style={{ "--at": Math.min(at, 6) }}>
      <a class="deal-link" href={`${BASE}/t/${offer.id}`} style={brandStyle(color)}>
        <span class={offer.photo ? "deal-cover" : "deal-cover deal-cover-plain"}>
          {offer.photo && <CardPicture id={offer.photo} first={at < 2} />}
          <span class="deal-badges">
            {left < DAY && <span class="badge badge-soon">{t("closesIn", { left: leftText(left) })}</span>}
            {offer.freeFrom !== null && <span class="badge">{t("homeFree", { amount: plainDollars(offer.freeFrom) })}</span>}
            {offer.spend && <span class="badge">{t("dealSpend", { min: plainDollars(offer.spend.min), off: plainDollars(offer.spend.off) })}</span>}
          </span>
          <span class="deal-words">
            <strong class="deal-title">{offer.title}</strong>
            <span class="deal-shop">
              {offer.shop.name}
              {offer.demo && <>{GAP}<span class="demo-chip">{t("demoChip")}</span></>}
            </span>
            {/* (no picture to say what's in it: its first goods do) */}
            {!offer.photo && offer.goods.length > 0 && <span class="deal-goods">{offer.goods.slice(0, 5).map(said).join(t("homeAnd"))}</span>}
          </span>
        </span>
        <span class="deal-stub">
          <Fact name={t("stubCloses")}>{shortWhen(offer.closesAt, now)}</Fact>
          {slot ? (
            <Fact name={t("stubPickup")}>{shortWhen(slot.at, now)}</Fact>
          ) : offer.pickups > 0 ? (
            <Fact name={t("stubPickup")}>{places.length ? `${places[0]}${offer.pickups > 1 ? ` +${offer.pickups - 1}` : ""}` : t("stubPlaces", { n: offer.pickups })}</Fact>
          ) : (
            offer.areas.length > 0 && <Fact name={t("stubDelivery")}>{t("stubAreas", { n: offer.areas.length })}</Fact>
          )}
          {offer.orders ? <Fact name={t("stubJoined")}>{t("stubOrders", { n: offer.orders })}</Fact> : <Fact name={t("stubGoods")}>{t("stubKinds", { n: offer.items })}</Fact>}
        </span>
      </a>
    </li>
  );
}

/** A group buy still to open: its picture small, its title, when it opens and whose it is. */
function Soon({ offer }: { offer: HomeOffer }) {
  return (
    <li>
      <a class="soon-link" href={`${BASE}/t/${offer.id}`}>
        <span class="soon-pic">{offer.photo ? <img src={photoUrl(offer.photo, true)} alt="" loading="lazy" decoding="async" /> : <span class="soon-initial">{initial(offer.shop.name)}</span>}</span>
        <span class="soon-words">
          <strong class="soon-title">{offer.title}</strong>
          <span class="soon-when">{t("opensAt", { when: whenText(offer.opensAt!) })}</span>
          <span class="hint">
            {offer.shop.name}
            {offer.demo && <>{GAP}<span class="demo-chip">{t("demoChip")}</span></>}
          </span>
        </span>
        <IconNext size={16} />
      </a>
    </li>
  );
}

/** A good's price as a small label has room for: "$22", "$4.99/lb", and "$14+" where its options cost from that. */
function priceTag(options: HomePage["goods"]): string {
  const lowest = options.reduce((a, b) => (b.price < a.price ? b : a));
  return `${plainDollars(lowest.price)}${weighed(lowest.unit) ? `/${priceUnit(lowest.unit)}` : options.some((one) => one.price !== lowest.price) ? "+" : ""}`;
}

/**
 * A shop, a card in its own color: its logo, its name, what buyers say, its kind and its permit, when
 * and where its goods can be had; under them a few of its goods, each the way to it (T77: what a shop
 * sells says more of it than its cover); its heart beside its name. The card is the way in: its link
 * lies under the goods' and the heart, not around them.
 */
function Store({ shop, at, isNew, goods, bare, places, now, kept, onKeep }: { shop: HomeShop; at: number; isNew: boolean; goods: HomePage["goods"]; /** searching: its words alone, the goods found are above */ bare: boolean; places: string[]; now: number; kept: boolean; onKeep: (keep: boolean) => void }) {
  const line = said(shop.tagline) || lineIn(said(shop.about), getLang());
  const slot = shop.pickup?.slot;
  const tiles = bare ? [] : tilesOf(goods, (good) => good.name).slice(0, 3);
  // when and where its own goods can be had, where it says a day or an area; else its line; else how many places it's picked up at
  const { pickups = 0, areas = [], post = false } = shop.ways ?? {};
  const day = [slot ? t("pickupAt", { when: shortWhen(slot.at, now) }) : "", places.slice(0, 2).join(t("homeAnd"))].filter(Boolean);
  const facts = day.length || line ? day : pickups ? [t("storePlaces", { n: pickups })] : [];
  const when = facts.length ? [...facts, areas.length ? t("slipDoorToo") : post ? t("postCount") : ""].filter(Boolean).join(" · ") : line || (areas.length ? t("storeDoor") : "");
  const wide = bare ? [] : shop.cover ? [shop.cover] : shop.shots;
  const tag = isNew ? <span class="store-new">{t("homeNewTag")}</span> : shop.demo ? <span class="demo-chip">{t("demoChip")}</span> : null;
  // 勋章: how many it has earned, in a seal beside its tag, or its name's last word
  const medals = (shop.badges ?? 0) > (shop.health ? 1 : 0);
  const [name, word] = medals && !tag ? lastWord(shop.name) : [shop.name, ""];
  return (
    <li class="store-cell" style={{ "--at": Math.min(at, 6), ...brandStyle(shop.color) }}>
      <a class="store" href={`${BASE}/s/${shop.slug}`}>
        <span class="store-logo" aria-hidden="true">
          {shop.logo ? <img src={photoUrl(shop.logo, true)} alt="" decoding="async" /> : initial(shop.name)}
        </span>
        <span class="store-body">
          <strong class="store-name">
            {name}
            {tag && GAP}
            {medals ? <span class="store-name-end">{word}{tag} <CountSeal n={shop.badges ?? 0} /></span> : tag}
          </strong>
          <span class="store-meta">
            {shop.reviews > 0 && <Rating stars={shop.stars} count={shop.reviews} />}
            <span class="store-kind">{kindWord(shop.kind)}</span>
            {/* 休息几天 (T112) */}
            {shop.away && (
              <span class="store-away">
                <IconMoon size={14} />
                {t("restChip", { day: slotDayWords(shop.away, vancouverDay(now)).date })}
              </span>
            )}
            {/* 在线预约 (T80) */}
            {shop.books && (
              <span class="store-books">
                {shop.books.free ? <span class="live-dot" aria-hidden="true" /> : <IconCalendar size={14} />}
                {shop.books.free ? t("bookFreeNow", { what: unitCount(shop.books.unit, shop.books.free) }) : t("bookChip")}
              </span>
            )}
            {/* 定制 (T83) */}
            {shop.makes && (
              <span class="store-makes">
                <IconMade size={14} />
                {t("customChip")}
              </span>
            )}
            {shop.health && (
              <span class={shop.health === 2 ? "store-health store-health-on" : "store-health"}>
                <Medal kind="shop" badge={{ id: "health", level: shop.health, top: 2 }} size="xs" />
                {t(shop.health === 2 ? "healthShort2" : "healthShort1")}
              </span>
            )}
          </span>
          {when && <span class="store-when">{when}</span>}
        </span>
      </a>
      <Keep name={shop.name} kept={kept} onKeep={onKeep} class="keep-card" />
      {tiles.length > 1 ? (
        <ul class="store-goods">
          {tiles.map(({ good, options }) => (
            <li key={good.id} class="good-cell">
              <a class="good store-good" href={`${BASE}/t/${good.offerId}/${good.id}`}>
                <span class="good-pic">
                  <img src={photoUrl(good.photo!, true)} alt="" loading={at < 1 ? undefined : "lazy"} decoding="async" />
                  <span class="store-good-price">{priceTag(options ?? [good])}</span>
                </span>
                <span class="store-good-name">{good.name}</span>
              </a>
            </li>
          ))}
        </ul>
      ) : (
        wide.length > 0 && (
          <span class="store-wide" aria-hidden="true">
            {wide.map((photo) => (
              <CardPicture key={photo} id={photo} />
            ))}
          </span>
        )
      )}
    </li>
  );
}

/** The shops kept on this phone, the last kept first, sideways: small cards, the way back to each. */
function Kept({ shops }: { shops: HomeShop[] }) {
  if (!shops.length) return null;
  return (
    <section class="home-block" aria-labelledby="home-kept">
      <h2 class="home-title" id="home-kept">
        {t("homeKept")}
      </h2>
      <ul class="again">
        {shops.map((shop) => (
          <li key={shop.slug}>
            <a class="kept-card" href={`${BASE}/s/${shop.slug}`} style={brandStyle(shop.color)}>
              <span class="store-logo kept-logo" aria-hidden="true">
                {shop.logo ? <img src={photoUrl(shop.logo, true)} alt="" decoding="async" /> : initial(shop.name)}
              </span>
              <strong class="kept-name">{shop.name}</strong>
              <span class="hint">{kindWord(shop.kind)}</span>
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}

function FindOrder() {
  const [code, setCode] = useState("");
  const tidy = tidyOrderCode(code);
  const field = useRef<HTMLInputElement>(null);
  // (asked for just now: the field is ready to type in)
  useEffect(() => field.current?.focus(), []);
  return (
    <form
      class="panel"
      onSubmit={(event) => {
        event.preventDefault();
        if (ORDER_RE.test(tidy)) go(`${BASE}/o/${tidy}`);
      }}
    >
      <h2 class="panel-title">{t("findOrder")}</h2>
      <label class="field">
        <span class="field-label">{t("codeLabel")}</span>
        <input ref={field} type="text" name="code" maxLength={8} autocomplete="off" autocapitalize="characters" class="code-input" value={code} onInput={(event) => setCode(event.currentTarget.value)} />
        <span class="hint">{t("findHint")}</span>
      </label>
      <button type="submit" class="btn btn-quiet" disabled={!ORDER_RE.test(tidy)}>
        {t("open")}
      </button>
    </form>
  );
}

came("home", { Home, homeKept, warmHome });

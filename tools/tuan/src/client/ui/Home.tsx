import { looksPersonal } from "../../engine/personal";
import { came } from "../came";
import { track } from "../track";
// Home: things to buy, and nothing else (T129; Steve, 2026-12-24: "这样首页就只有各种商品"; the shops have a place of their
// own along the bottom, 商家, Shops.tsx). What it is, with one warm line under its name, and the search; 为你推荐, first and
// for everybody (T113, Steve 2026-12-22: a shop puts its goods forward there, Top.tsx); the kinds of shop, and the days
// something can be picked up, a tap each; the group buys at the shops shown here (a merchant can keep theirs off:
// ShopEdit.tsx) as tickets to swipe, those open now first, soonest to close first (their first picture, and on the stub when
// they close, when they can be picked up and how many are in), then those put up ahead, soonest to open first; what's on
// sale; then every good that can be had, which goes on as it's scrolled (AllGoods.tsx), the kinds beside the search
// meanwhile. This phone's own orders are in the cart (Me.tsx), but for a number in a line. A buyer mostly arrives by a
// merchant's link; this is where the site's Tools tab leads, and where someone looks for what else is on. What's typed in
// the search finds the group buys and the shops here at once, and asks the server for goods (any good taking orders at a
// shop shown here, picture or not, a group buy's too: GET /tuan/api/search); it stays in the address with the kind picked
// (?q=, ?kind=), so back from a good finds the same, and this phone keeps its last few searches to tap again.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "preact/hooks";
import type { ForYouPage, ForYouWhy, GoodsPage, HomeOffer, HomePage, HomeShop, SearchPage, ShopGood } from "../../api";
import { BASE } from "../../base";
import { both, calledSo, matchingQuery, otherNames, plainOf, useAlike } from "../alike";
import { useLookAgain } from "../back";
import { hadOn } from "../../engine/days";
import { homeRow, onceAShop } from "../../engine/foryou";
import { hintsOf } from "../../engine/hints";
import { weekdayOf } from "../../engine/slots";
import { plainDollars } from "../../engine/money";
import { SHOP_KINDS, type ShopKind } from "../../engine/types";
import { booted, getHome, keptGoods, keptShops, myOrders } from "../api";
import { forgetSearches, getForYou, getGoods, goodsQuery, pickupArgs, recentSearches, rememberSearch, searchGoods, searchAlso } from "../api-home";
import { getLang, leftText, said, t } from "../i18n";
import { AllGoods, nameOf } from "./AllGoods";
import { MyNumbers } from "./BookCard";
import { areaNames, CardPicture, DAY, Finder, GAP, Kinds, KindsComing, kindIn, shopSays, shortWhen, SmallShops, typed, useAddress } from "./Cards";
import { brandStyle, kindWord, TabBar, TopBar, useLang, useTitle } from "./common";
import { DayStrip, freeDays, matchesFor, pickupHere, PickupLine, PickupSheet, usePickup } from "./Ways";
import { tilesOf } from "./Good";
import { QuickGood } from "./Quick";
import { countedAs, openedAt, useSeen } from "./seen";
import { asideOf, saidOf, TileMark, useFront, YoursTile, type Front } from "./Top";
import { Up } from "./Up";
import { nowish } from "../now";
import { SaleClock, saleState } from "./Sale";

/** How long typing rests before the server is asked for goods. */
const SEARCH_WAIT = 250;
/** So many of each row above the list of all goods are in sight as it opens: they come later in the list. */
const IN_SIGHT = 4;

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
  const q = typed(search.get("q") ?? "");
  const kind = kindIn(search);
  const args = pickupArgs(pickupHere());
  return Promise.all([getHome.warm(...args), forYou && getForYou.warm(forYou), q && searchGoods.warm(q, ...args), kind && getGoods.warm(goodsQuery(kind, args[0]))]);
}

/** Home can be drawn whole at once: its answer (and the search's, and the kind's that's picked) is already on this phone. */
export function homeKept(search: URLSearchParams) {
  const q = typed(search.get("q") ?? "");
  const kind = kindIn(search);
  const args = pickupArgs(pickupHere());
  return !!getHome.kept(...args) && (!q || !!searchGoods.kept(q, ...args)) && (!kind || !!getGoods.kept(goodsQuery(kind, args[0])));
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
    goods.filter(good => good.left && available.offers.has(good.offerId) && (!pickup.filter.day || hadOn(good, weekdayOf(pickup.filter.day)))).map(good => ({ ...good, pickup: available.offers.get(good.offerId) }));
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
      all: raw.all && { goods: previewGoods(raw.all.goods), total: 0, kinds: raw.all.kinds },
    };
  }, [raw, available, key, filtered]);
  const [failed, setFailed] = useState(false);
  // (what was being searched for, and the kind picked, come back with the address: back from a good, a reload)
  const [query, setQuery] = useState(() => search.get("q") ?? "");
  const q = typed(query);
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
  const [kind, setKind] = useState<ShopKind | null>(() => kindIn(search));
  const changePickup: typeof pickup.change = next => {
    setKind(null);
    pickup.change(next);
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

  // 全部商品 (AllGoods.tsx): its first page comes with home; one kind of shop's is asked for. What there is of that kind on
  // home already is shown at once, and they're the first of them: the server's list goes on from there
  const goodsAt = useCallback((from: number) => goodsQuery(kind, key, from), [kind, key]);
  const [picked, setPicked] = useState<{ at: string; page: GoodsPage } | null>(() => {
    const page = kind && getGoods.kept(goodsAt(0));
    return page ? { at: goodsAt(0), page } : null;
  });
  const [kindFailed, setKindFailed] = useState(false);
  useLayoutEffect(() => {
    setKindFailed(false);
    if (!kind) return;
    let current = true;
    const at = goodsAt(0);
    const kept = getGoods.kept(at);
    if (kept) setPicked({ at, page: kept });
    getGoods(at).then((page) => { if (current) setPicked({ at, page }); }, () => { if (current) setKindFailed(true); });
    return () => { current = false; };
  }, [goodsAt, round]);
  const kindHere = kind !== null && picked?.at === goodsAt(0);
  const coming = (key !== "" && filtered?.key !== key) || (kind !== null && !kindHere);
  const first = useMemo<GoodsPage | null>(() => {
    if (kindHere) return picked!.page;
    if (!page) return null;
    const all = page.all ?? { goods: [], total: 0 };
    return kind ? { goods: all.goods.filter((good) => good.shop.kind === kind), total: 0 } : all;
  }, [page, kind, kindHere, picked]);
  const demo = useMemo(() => new Set((raw?.shops ?? []).filter((shop) => shop.demo).map((shop) => shop.slug)), [raw]);
  // (T243: what the empty search says there is)
  const lang = getLang();
  const hints = useMemo(() => hintsOf((raw?.all?.goods ?? []).map(({ name, shop }) => ({ name: said(name), shop }))), [raw, lang]);
  const colors = useMemo(() => new Map((raw?.shops ?? []).map((shop) => [shop.slug, shop.color])), [raw]);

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
  useAddress("/", search, { q: publicQuery, kind: kind ?? "" });
  const remember = () => publicQuery && setRecent(rememberSearch(publicQuery).filter(word => !looksPersonal(word)));
  const offers = useMemo(() => matchingQuery(
    (page?.offers ?? []).filter(offer => !kind || offer.shop.kind === kind), q, offer => [offer.title, offer.shop.name, ...offer.goods].flatMap(both),
  ), [page, kind, q, alike]);
  // the shops a search finds: before the goods where one is called that, else after everything
  const shops = useMemo(() => q ? matchingQuery((page?.shops ?? []).filter(shop => !kind || shop.kind === kind), q, shopSays) : [], [page, kind, q, alike]);
  const named = useMemo(() => matchingQuery(shops, q, shop => both(shop.name)).length > 0, [shops]);
  // Only preview the previous response while waiting. The server can find items beyond both limits.
  const searchResults = useMemo(() => {
    if (!q || found?.q !== q) return null;
    if (found.key === key) return found.page.goods;
    return key ? previewGoods(found.page.goods) : null;
  }, [found, q, key, available]);
  // (the kinds of the shops with something to sell here, now or in a group buy still to open; searching, of every shop)
  const kinds = SHOP_KINDS.filter((each) =>
    page?.all?.kinds.includes(each) || page?.offers.some((offer) => offer.shop.kind === each) || (q !== "" && (page?.shops.some((shop) => shop.kind === each) || searchResults?.some((good) => good.shop.kind === each))));
  // searching: the goods the server finds (until it answers, those found a letter ago and those here already, found the same way)
  const foundLast = useRef<SearchPage["goods"]>([]);
  if (!q) foundLast.current = [];
  else if (found?.key === key) foundLast.current = found.page.goods;
  const goods = useMemo(() => {
    if (!q) return [];
    const ofKind = <G extends { shop: { kind: ShopKind } }>(all: readonly G[]) => all.filter(good => !kind || good.shop.kind === kind);
    if (searchResults) return onceAShop(ofKind(searchResults));
    return onceAShop(ofKind(calledSo(q, good => [good.name, good.shop.name].flatMap(both), foundLast.current, page?.all?.goods)));
  }, [page, kind, q, searchResults, alike]);
  // 限时特价: what's on sale now at the shops here (by their kind), the soonest to end first; each gone
  // from the row as it ends (`ended` counts them, so the row is looked at again)
  const [ended, setEnded] = useState(0);
  const sales = useMemo(() => {
    const kindOf = new Map((page?.shops ?? []).map((shop) => [shop.slug, shop.kind]));
    const at = nowish();
    return (page?.sales ?? []).filter((good) => saleState(good.sale, at) === "on" && (!kind || kindOf.get(good.shop.slug) === kind));
  }, [page, kind, ended]);
  const deals = tilesOf(sales, (good) => `${good.offerId}\n${good.name}`);
  const nextEnd = Math.min(...sales.map((good) => good.sale?.until ?? Infinity));
  // (what to mark in a name found: what was typed, or what it's called instead)
  const words = q.split(" ").filter(Boolean).map(plainOf).flatMap((word) => [word, ...otherNames(word)]);
  // (a good's options are one tile)
  const finds = q ? tilesOf(goods, (good) => `${good.offerId}\n${good.name}`) : [];
  const free = useMemo(() => freeDays(raw?.windows), [raw]);
  // where each shop's own goods are picked up, by area: a group buy's ticket says its own beside the time
  const matches = shops.length + offers.length + finds.length;
  const extra = useMemo(() => {
    if (key || !also?.terms.length || found?.q !== q) return [];
    const shown = new Set(goods.map(good => `${good.offerId}:${good.id}`));
    return tilesOf(onceAShop(also.goods.filter(good =>
      !shown.has(`${good.offerId}:${good.id}`) && (!kind || good.shop.kind === kind),
    )), good => `${good.offerId}\n${good.name}`);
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
  const nothing = page !== null && !offers.length && (q ? !shops.length && !goods.length && !extra.length : !coming && !deals.length && !first?.goods.length);
  // Local previews and an earlier filter's response cannot establish an empty result.
  const searchFailed = q && searchState === "failed";
  const searching = q && !searchFailed && (searchState === "pending" || found?.q !== q || found.key !== key || (nothing && !also));

  // 为你推荐's front, and what stands in sight in the rows over the list of all goods
  const front = useFront(raw?.top, raw?.now ?? 0);
  const above = useMemo(() => {
    if (!raw) return new Set<string>();
    const at = nowish();
    const row = (goods: { offerId: string; name: string; shop: { slug: string } }[]) => [...new Set(goods.map(nameOf))].slice(0, IN_SIGHT);
    const apart = onSale(raw, at);
    return new Set([...row(homeRow(front.goods, [], raw.goods, demo, apart)), ...row(raw.sales.filter((good) => apart.has(`${good.offerId}:${good.id}`)))]);
  }, [raw, front]);

  // The kinds follow the reader down the list: once they're out of sight, by name under the search. One picked there keeps
  // the list where it's read, from its start.
  const [docked, setDocked] = useState(false);
  const pictured = useRef<HTMLDivElement>(null);
  const all = useRef<HTMLElement>(null);
  const toAll = useRef(false);
  // (nothing open and no shop: nothing to search)
  const bare = !pickup.active && page !== null && !page.offers.length && !page.shops.length;
  const several = !bare && kinds.length > 1;
  useEffect(() => {
    const el = pictured.current;
    if (!el || typeof IntersectionObserver === "undefined") return setDocked(false);
    // (gone by is up under the search, which stays at the top. All that's below counts as in sight: a jump past them, from
    // under the screen's foot to over its top, is a change too, and heard of)
    const under = document.querySelector<HTMLElement>(".finder")?.offsetHeight ?? 0;
    const watch = new IntersectionObserver((entries) => setDocked(!entries[entries.length - 1].isIntersecting), { rootMargin: `-${under}px 0px 1000000px 0px` });
    watch.observe(el);
    return () => watch.disconnect();
  }, [several]);
  useLayoutEffect(() => {
    if (!toAll.current) return;
    toAll.current = false;
    all.current?.scrollIntoView();
  }, [kind]);

  const tickets = offers.length > 0 && page && (
    <section class="home-block" aria-labelledby="home-open">
      <h2 class="home-title" id="home-open">
        {t("homeDeck")}
        <span class="home-count">{offers.length}</span>
      </h2>
      <ul class={offers.length > 1 ? "deck deck-row" : "deck"} data-scroll-row="deck">
        {offers.map((offer, at) => (
          <Deal key={offer.id} offer={offer} places={areaNames(raw?.windows?.[offer.id]?.areas ?? [])} color={colors.get(offer.shop.slug) ?? "amber"} now={page.now} at={at} />
        ))}
      </ul>
    </section>
  );
  const foundShops = <SmallShops shops={shops} id="home-found" title={t("tabShops")} count />;

  return (
    // (a tap on what was found keeps the search on this phone)
    <div class="page page-home page-tabs page-room" onClick={(event) => q && event.target instanceof Element && event.target.closest(".goods a, .again a, .deck a") && remember()}>
      <TopBar at="home" />
      <section class={away ? "hero home-hero home-hero-away" : "hero home-hero"} ref={hero}>
        {!away && <Sunrise />}
        {/* (T113: Steve's line, right under the name, for everybody) */}
        <p class="home-wish">{t("homeWish")}</p>
        <h1 class={away ? "hidden-words" : undefined}>{t("homeTitle")}</h1>
        {!away && <p>{t("homeLine")}</p>}
      </section>

      {!bare && (
        <Finder
          label={t("homeSearch")}
          hints={hints}
          value={query}
          onType={(value) => {
            toFound();
            setQuery(value);
          }}
          onFocus={setFocused}
          onComposing={setComposing}
          onDone={remember}
        >
          {/* the box open and empty: this phone's last searches, to tap again */}
          {focused && !query && recent.length > 0 ? (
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
          ) : (
            docked &&
            !q &&
            several && (
              <div class="tabs finder-kinds" role="group" aria-label={t("homeKinds")}>
                {[null, ...kinds].map((each) => (
                  <button
                    key={each ?? "all"}
                    type="button"
                    class="tab"
                    aria-pressed={kind === each}
                    onClick={() => {
                      toAll.current = kind !== each;
                      setKind(each);
                    }}
                  >
                    {each ? kindWord(each) : t("homeAll")}
                  </button>
                ))}
              </div>
            )
          )}
        </Finder>
      )}
      {/* (a number in a line is minutes from its turn: over everything else) */}
      {!q && <MyNumbers />}
      {!q && raw && <ForYou page={raw} front={front} demo={demo} />}
      {/* (till home's answer is here: what's over the goods keeps its place, in the order it comes in, T220) */}
      {!q && !page && !failed && <ComingFirst />}
      {!bare && (page || failed) && (
        <div class="home-pick" ref={picking}>
          <Kinds
            at={pictured}
            kinds={kinds}
            kind={kind}
            onPick={(next) => {
              toPicked();
              setKind(next);
            }}
          />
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

      {named && foundShops}
      {/* the group buys, as tickets to swipe: they close, so they come first */}
      {!q && tickets}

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
            {deals.map(({ good, options }) => (
              <QuickGood slug={good.shop.slug} filtered={pickup.active} pickup={tileTime(good)} key={`${good.offerId}:${good.id}`} good={good} options={options} offerId={good.offerId} shop={good.store ? good.shop.name : `${good.shop.name} · ${t("searchGroup")}`} aside={asideOf(undefined, demo.has(good.shop.slug))} />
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
              <QuickGood slug={good.shop.slug} filtered={pickup.active} pickup={tileTime(good)} key={`${good.offerId}:${good.id}`} good={good} options={options} offerId={good.offerId} shop={good.store ? good.shop.name : `${good.shop.name} · ${t("searchGroup")}`} mark={words} first={at < 3} color={colors.get(good.shop.slug)} aside={asideOf(undefined, demo.has(good.shop.slug))} wide />
            ))}
          </ul>
          {found?.q === q && found.key === key && found.page.more && <p class="hint">{t("searchMore", { n: found.page.goods.length })}</p>}
        </section>
      )}
      {q && tickets}
      {!named && foundShops}
      {also && extra.length > 0 && (
        <section class="home-block" aria-labelledby="home-also">
          <p class="hint" id="home-also">{t("searchAlso", { terms: also.terms.join(" · ") })}</p>
          <ul class="goods goods-also">
            {extra.map(({ good, options }) => (
              <QuickGood slug={good.shop.slug} filtered={pickup.active} pickup={tileTime(good)} key={`${good.offerId}:${good.id}`} good={good} options={options} offerId={good.offerId} shop={good.store ? good.shop.name : `${good.shop.name} · ${t("searchGroup")}`} aside={asideOf(undefined, demo.has(good.shop.slug))} wide />
            ))}
          </ul>
        </section>
      )}
      {nothing && !searchFailed && (
        <div class="found-none" role="status">
          <p class="hint">{t(searching ? "searching" : pickup.active ? "noPickupMatch" : q || kind ? "homeNothing" : "homeNoGoods")}</p>
          {!searching && (pickup.active || q || kind ? (
            <button
              type="button"
              class="btn btn-quiet btn-sm"
              onClick={() => {
                setQuery("");
                changePickup({});
              }}
            >
              {t("homeSeeAll")}
            </button>
          ) : (
            <a class="btn btn-quiet btn-sm" href={`${BASE}/shops`}>{t("allToShops")}</a>
          ))}
        </div>
      )}

      {!q && (
        <AllGoods
          first={first}
          coming={coming}
          failed={(failed && !page) || kindFailed}
          onRetry={() => setRound((n) => n + 1)}
          query={goodsAt}
          above={above}
          timed={pickup.active}
          timeOf={tileTime}
          demo={demo}
          colors={colors}
          round={round}
          at={all}
        />
      )}

      <p class="foot">{t("footMoney")}</p>
      <a class="link-btn foot-link" href={`${BASE}/privacy`}>{t("privacyLink")}</a>
      <PickupSheet {...pickup} change={changePickup} />
      <Up />
      <TabBar at="home" />
    </div>
  );
}

/** What's in 限时特价 this moment ("offerId:id"). */
const onSale = (page: HomePage, at: number): Set<string> => new Set(page.sales.filter((good) => saleState(good.sale, at) === "on").map((good) => `${good.offerId}:${good.id}`));

/**
 * 为你推荐 (T113): first on home, for everybody. At its front the best sellers and what merchants put there today, marked as
 * what they are (Top.tsx); then what this phone may like at the shops it kept or bought from, each with why (asked as home
 * opens; a phone that remembers nothing asks nothing); then goods of the shops here (src/engine/foryou.ts homeRow). What's
 * picked under it, a kind or a day, leaves it as it is: nothing moves under a finger.
 */
function ForYou({ page, front, demo }: { page: HomePage; front: Front; demo: ReadonlySet<string> }) {
  const [input] = useState(recommendations);
  // (null: on its way, its place kept after the front, which is here with home)
  const [mine, setMine] = useState<ForYouPage["goods"] | null>(() => (input ? (getForYou.kept(input)?.goods ?? null) : []));
  useEffect(() => {
    if (input) getForYou(input).then((got) => setMine(got.goods), () => setMine((had) => had ?? []));
  }, []);
  const tiles = useMemo(
    () => tilesOf(homeRow(front.goods, mine ?? [], mine ? page.goods : [], demo, onSale(page, nowish())), (good) => `${good.offerId}\n${good.name}`),
    [front, mine, page],
  );
  const row = useRef<HTMLUListElement>(null);
  useSeen(row, "home", front, front.goods.length > 0);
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
            <QuickGood
              key={`${good.offerId}:${good.id}`}
              slug={good.shop.slug}
              filtered={false}
              good={good}
              options={options}
              offerId={good.offerId}
              shop={"why" in good ? `${good.shop.name} · ${t(WHY[good.why])}` : good.shop.name}
              first={at < 3}
              aside={asideOf(said, demo.has(good.shop.slug))}
              badge={<TileMark said={said} />}
              {...(said ? { mine: countedAs(good), onOpen: () => openedAt("home", good), onAdd: () => openedAt("home", good) } : {})}
            />
          );
        })}
        {mine === null ? ghosts(3) : tiles.length > 1 && <YoursTile key="yours" />}
      </ul>
    </section>
  );
}
/** The places of so many tiles on their way. */
const ghosts = (n: number) =>
  Array.from({ length: n }, (_, at) => (
    <li key={at} class="good-cell good-ghost" aria-hidden="true">
      <span class="ghost ghost-pic" />
      <span class="ghost ghost-line" />
      <span class="ghost ghost-short" />
    </li>
  ));
/** Home's first rows while its answer is on its way: 为你推荐 and the kinds, where they'll be. */
function ComingFirst() {
  return (
    <>
      <section class="home-block" aria-labelledby="home-for-you" aria-busy="true">
        <h2 class="home-title" id="home-for-you">
          {t("homeForYou")}
        </h2>
        <span class="hidden-words" role="status">{t("loading")}</span>
        {/* (as many as a computer's width shows) */}
        <ul class="goods goods-row goods-picks">{ghosts(5)}</ul>
      </section>
      <div class="home-pick">
        <KindsComing />
      </div>
    </>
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

/** One fact on a ticket's stub: a word over it. */
const Fact = ({ name, children }: { name: string; children: string }) => (
  <span class="stub-fact">
    <span class="stub-name">{name}</span>
    <strong>{children}</strong>
  </span>
);

/**
 * A group buy, as a ticket: its first picture with its title and its shop on it; along a torn line under it the stub, when
 * it closes, when it can be picked up (or where: `places`; or how many places there are) and how many are in. One put up
 * ahead (定时开团) says when it opens instead. `at`: its place in the row (the first few come up one after another).
 */
function Deal({ offer, places, color, now, at }: { offer: HomeOffer; places: string[]; color: HomeShop["color"]; now: number; at: number }) {
  const left = offer.closesAt - now;
  const slot = offer.pickup?.slot;
  const opens = offer.opensAt === null ? null : shortWhen(offer.opensAt, now);
  return (
    <li style={{ "--at": Math.min(at, 6) }}>
      <a class="deal-link" href={`${BASE}/t/${offer.id}`} style={brandStyle(color)}>
        <span class={offer.photo ? "deal-cover" : "deal-cover deal-cover-plain"}>
          {offer.photo && <CardPicture id={offer.photo} first={at < 2} />}
          <span class="deal-badges">
            {opens ? <span class="badge">{t("homeSoon")}</span> : left < DAY && <span class="badge badge-soon">{t("closesIn", { left: leftText(left) })}</span>}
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
          <Fact name={t(opens ? "stubOpens" : "stubCloses")}>{opens ?? shortWhen(offer.closesAt, now)}</Fact>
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

came("home", { Home, homeKept, warmHome });

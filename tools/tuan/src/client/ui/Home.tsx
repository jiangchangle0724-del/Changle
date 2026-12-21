import { looksPersonal } from "../../engine/personal";
import { go, replaceAddress } from "../nav";
import { track } from "../track";
// Home: what's open now, to browse and search. The group buys open at the shops that are shown
// here (a merchant can keep theirs off: ShopEdit.tsx), soonest to close first, as cards with their
// first picture; the shops, each saying how its goods get to the buyer and kept on this phone with
// its heart (收藏, as on a delivery app; the kept ones in a row near the top); this phone's own orders;
// the way in for merchants and for anyone with an order code. A buyer mostly arrives by a merchant's link; this is where the site's Tools tab
// leads, and where someone looks for what else is on. What's typed in the search finds the group buys
// and the shops here at once, and asks the server for goods (any good taking orders at a shop shown
// here, picture or not, a group buy's too: GET /tuan/api/search); it stays in the address (?q=), so
// back from a good finds the same, and this phone keeps its last few searches to tap again.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "preact/hooks";
import type { ForYouPage, ForYouWhy, HomeOffer, HomePage, HomeShop, SearchPage, ShopGood } from "../../api";
import { BASE } from "../../base";
import { ORDER_RE, tidyOrderCode } from "../../engine/ids";
import { SHOP_KINDS, type ShopKind } from "../../engine/types";
import { booted, forgetSearches, getForYou, getHome, keepShop, keptGoods, keptShops, myOrders, photoUrl, pickupArgs, recentSearches, rememberSearch, searchGoods, searchAlso } from "../api";
import { leftText, t, whenText } from "../i18n";
import { brandStyle, IconSearch, Keep, KindIcon, kindWord, money, TabBar, TopBar, useLang, useTitle } from "./common";
import { IconSeal, Medal } from "./Badges";
import { spendText } from "./Deals";
import { matchesFor, pickupHere, PickupLine, PickupSheet, pickupText, TimedGood, usePickup } from "./Ways";
import { tilesOf } from "./Good";
import { Rating } from "./Reviews";
import { keptShopToo } from "./push";
import { heardNow, SaleClock, saleNow, saleState } from "./Sale";
import { seen, whenNear } from "../pictures";

const DAY = 24 * 60 * 60 * 1000;

/** Give new shops a month in the spotlight to help them get their first orders. */
const NEW_SHOP_DAYS = 30;

/** How long typing rests before the server is asked for goods. */
const SEARCH_WAIT = 250;

/** As in findGoods, show full matches first, then Chinese names that omit 子 or 儿. */
function matchingQuery<T>(rows: T[], query: string, fields: (row: T) => string[]): T[] {
  if (!query) return rows;
  const stem = /^\p{Script=Han}+[子儿]$/u.test(query) ? query.slice(0, -1) : "";
  const exact: T[] = [], shorter: T[] = [];
  for (const row of rows) {
    const words = fields(row).map(word => word.normalize("NFKC").toLowerCase());
    if (words.some(word => word.includes(query))) exact.push(row);
    else if (stem && words.some(word => word.includes(stem))) shorter.push(row);
  }
  return exact.concat(shorter);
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
  return Promise.all([getHome.warm(...args), !args.length && forYou && getForYou.warm(forYou), q && searchGoods.warm(q, ...args)]);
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
  // (03, T61: something typed, the title and its words step aside for what's found; not while a Chinese word is still being put together)
  const [composing, setComposing] = useState(false);
  /** Searching from further down: back up to where what's found begins, under the search. */
  const toFound = () => {
    const top = (hero.current?.getBoundingClientRect().bottom ?? 0) + scrollY;
    if (scrollY > top) scrollTo({ top });
  };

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
  }, [args]);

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
    (page?.offers ?? []).filter(offer => !kind || offer.shop.kind === kind), q, offer => [offer.title, offer.shop.name, ...offer.goods],
  ), [page, kind, q]);
  const shops = useMemo(() => matchingQuery(
    (page?.shops ?? []).filter(shop => !kind || shop.kind === kind), q, shop => [shop.name, shop.tagline, shop.about],
  ), [page, kind, q]);
  // Only real shops get a turn in the new shops row. Keep the server order when filtering.
  const isNew = (shop: HomeShop) => !shop.demo && page !== null && page.now - shop.since < NEW_SHOP_DAYS * DAY;
  const newShops = shops.filter(isNew);
  const olderShops = shops.filter((shop) => !shop.demo && !isNew(shop));
  const storeCard = (shop: HomeShop, at: number) => (
    <Store key={shop.slug} shop={shop} at={at} isNew={isNew(shop)} kept={kept.includes(shop.slug)} onKeep={(on) => keep(shop, on)} />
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
    return matchingQuery(preview, q, good => [good.name, good.shop.name]).map(good => ({ ...good, store: true }));
  }, [page, kind, q, searchResults]);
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
  // 为你推荐: what this phone may like at the shops it kept or bought from (asked as home opens; a phone
  // that remembers nothing asks nothing), by the kind picked, the ones in 限时特价 there only
  const [input] = useState(recommendations);
  const [forYou, setForYou] = useState<ForYouPage["goods"] | null>(() => input && (getForYou.kept(input)?.goods ?? null));
  useEffect(() => {
    if (!pickup.active && input) getForYou(input).then((got) => setForYou(got.goods), () => undefined);
  }, [pickup.active]);
  const inSales = new Set(sales.map((good) => `${good.offerId}:${good.id}`));
  const picks = useMemo(() => {
    const kindOf = new Map((page?.shops ?? []).map((shop) => [shop.slug, shop.kind]));
    if (pickup.active) return [];
    return (forYou ?? []).filter((good) => !inSales.has(`${good.offerId}:${good.id}`) && (!kind || kindOf.get(good.shop.slug) === kind));
  }, [forYou, page, kind, sales, pickup.active]);
  const liked = tilesOf(picks, (good) => `${good.offerId}\n${good.name}`);
  const words = q.split(" ").filter(Boolean);
  // (a good's options are one tile; not searching, the ones in 限时特价 and 为你推荐 are there only)
  const onSale = new Set(q ? [] : [...inSales, ...picks.map((good) => `${good.offerId}:${good.id}`)]);
  const finds = tilesOf(
    goods.filter((good) => !onSale.has(`${good.offerId}:${good.id}`)),
    (good) => `${good.offerId}\n${good.name}`,
  );
  const matches = shops.length + offers.length + finds.length;
  // (T61: the first row of pictures home shows is asked for at once and first; the rest as the browser gets near them)
  const lead = !q && deals.length ? "sales" : !q && liked.length ? "picks" : "goods";
  const first = (row: typeof lead, at: number) => row === lead && at < 3;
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
  // (nothing open and no shop: nothing to search)
  const bare = !pickup.active && page !== null && !page.offers.length && !page.shops.length;

  return (
    // (a tap on what was found keeps the search on this phone)
    <div class="page page-home page-tabs" onClick={(event) => q && event.target instanceof Element && event.target.closest(".goods a, .stores a, .deck a") && remember()}>
      <TopBar />
      <section class={q && !composing ? "hero home-hero home-hero-away" : "hero home-hero"} ref={hero}>
        <h1 class={q && !composing ? "hidden-words" : undefined}>{t("homeTitle")}</h1>
        {!(q && !composing) && <p>{t("homeLine")}</p>}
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
          <PickupLine {...pickup} change={changePickup} />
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
          {kinds.length > 1 && (
            <div class="tabs home-kinds" role="group" aria-label={t("homeKinds")}>
              <button
                type="button"
                class="tab cat"
                aria-pressed={kind === null}
                onClick={() => {
                  toFound();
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
                    toFound();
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
        </div>
      )}

      {searchFailed ? (
        <div class="row center" role="alert">
          <p class="problem">{t("searchFailed")}</p>
          <button type="button" class="btn btn-quiet" onClick={() => setRetry(n => n + 1)}>{t("retry")}</button>
        </div>
      ) : searching && !nothing && <p class="hint center" role="status">{t("searching")}</p>}

      <Mine />
      {page && <Kept shops={kept.map((slug) => page.shops.find((shop) => shop.slug === slug)).filter((shop): shop is HomeShop => shop !== undefined)} />}

      {/* 限时特价 first: what's on sale now, a row that scrolls sideways, the next to end counting down */}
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
              <TimedGood filtered={pickup.active} pickup={tileTime(good)} key={`${good.offerId}:${good.id}`} good={good} options={options} offerId={good.offerId} shop={good.store ? good.shop.name : `${good.shop.name} · ${t("searchGroup")}`} first={first("sales", at)} />
            ))}
          </ul>
        </section>
      )}

      {/* 为你推荐: each with why, beside its shop */}
      {!q && liked.length > 0 && (
        <section class="home-block for-you" aria-labelledby="home-for-you">
          <h2 class="home-title" id="home-for-you">
            {t("homeForYou")}
          </h2>
          <ul data-scroll-row="picks" class={liked.length > 2 ? "goods goods-row" : "goods"}>
            {liked.map(({ good, options }, at) => (
              <TimedGood filtered={pickup.active} pickup={tileTime(good)} key={`${good.offerId}:${good.id}`} good={good} options={options} offerId={good.offerId} shop={`${good.shop.name} · ${t(WHY[good.why])}`} first={first("picks", at)} />
            ))}
          </ul>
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

      {/* goods, pictures: the shops' own, to order any day; more than a few, a row that scrolls
          sideways, so the shops and the group buys stay near */}
      {finds.length > 0 && (
        <section class="home-block" aria-labelledby="home-goods">
          <h2 class="home-title" id="home-goods">
            {t(q ? "searchGoods" : "homeGoods")}
            {q && <span class="home-count">{finds.length}</span>}
          </h2>
          {/* (searching: what's found, as a grid to look through, each with its shop, a group buy's said so, and what was typed marked) */}
          <ul data-scroll-row="goods" class={!q && finds.length > 4 ? "goods goods-row" : "goods"}>
            {finds.map(({ good, options }, at) => (
              <TimedGood filtered={pickup.active} pickup={tileTime(good)} key={`${good.offerId}:${good.id}`} good={good} options={options} offerId={good.offerId} shop={good.store ? good.shop.name : `${good.shop.name} · ${t("searchGroup")}`} mark={words} first={first("goods", at)} />
            ))}
          </ul>
          {q && found?.q === q && found.key === key && found.page.more && <p class="hint">{t("searchMore", { n: found.page.goods.length })}</p>}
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

      {openNow.length > 0 && page && (
        <section class="home-block" aria-labelledby="home-open">
          <h2 class="home-title" id="home-open">
            {t("homeOpen")}
            <span class="home-count">{openNow.length}</span>
          </h2>
          <ul class="deck">
            {openNow.map((offer, at) => (
              <Deal key={offer.id} offer={offer} now={page.now} at={at} />
            ))}
          </ul>
        </section>
      )}
      {/* 定时开团: the ones put up ahead, the soonest to open first */}
      {comingUp.length > 0 && page && (
        <section class="home-block" aria-labelledby="home-soon">
          <h2 class="home-title" id="home-soon">
            {t("homeSoon")}
            <span class="home-count">{comingUp.length}</span>
          </h2>
          <ul class="deck">
            {comingUp.map((offer, at) => (
              <Deal key={offer.id} offer={offer} now={page.now} at={at} />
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

/** A card's picture (T61, 09): the medium copy, asked for once the card comes near the screen (its box keeps its size and
 * color meanwhile, so nothing moves) and faded in as it comes (main.tsx); one this page has shown already, at once. */
function CardPicture({ id }: { id: string }) {
  const src = photoUrl(id, "m");
  const img = useRef<HTMLImageElement>(null);
  const [come, setCome] = useState(() => seen(src));
  useEffect(() => {
    const el = img.current;
    if (come || !el) return;
    return whenNear(el, () => setCome(true));
  }, [come]);
  return <img ref={img} src={come ? src : undefined} alt="" decoding="async" />;
}

/** A group buy open now (or put up ahead: when it opens instead): its first picture across the top, what it is, whose, when it closes, how it gets to you. `at`: its place in the list (the first few come up one after another). */
function Deal({ offer, now, at }: { offer: HomeOffer; now: number; at: number }) {
  const left = offer.closesAt - now;
  const goods = offer.goods.slice(0, 4).join(t("homeAnd"));
  return (
    <li style={{ "--at": Math.min(at, 6) }}>
      <a class="deal-link" href={`${BASE}/t/${offer.id}`}>
        <span class={offer.photo ? "deal-cover" : "deal-cover deal-cover-plain"}>
          {offer.photo ? (
            <CardPicture id={offer.photo} />
          ) : (
            <span class="deal-initial" aria-hidden="true">
              {[...offer.shop.name.trim()][0] ?? ""}
            </span>
          )}
          <span class="deal-badges">
            {offer.opensAt !== null ? <span class="badge badge-soon">{t("opensSoon")}</span> : left < DAY && <span class="badge badge-soon">{t("closesIn", { left: leftText(left) })}</span>}
            {offer.freeFrom !== null && <span class="badge">{t("homeFree", { amount: money(offer.freeFrom) })}</span>}
            {offer.spend && <span class="badge">{spendText(offer.spend)}</span>}
          </span>
        </span>
        <span class="deal-body">
          <strong class="deal-title">{offer.title}</strong>
          <span class="deal-shop">
            {offer.shop.name}
            {offer.demo && <span class="demo-chip">{t("demoChip")}</span>} · {kindWord(offer.shop.kind)}
          </span>
          <span class="deal-meta">
            {offer.opensAt !== null ? t("opensAt", { when: whenText(offer.opensAt) }) : t("closesAt", { when: whenText(offer.closesAt) })}
            {offer.orders !== null && offer.orders > 0 && ` · ${t("homeOrders", { n: offer.orders })}`}
          </span>
          {offer.pickup && <span class="hint">{pickupText(offer.pickup, false)}</span>}
          {goods && <span class="deal-goods">{offer.items > 4 ? t("homeGoodsMore", { goods, n: offer.items }) : goods}</span>}
          <span class="deal-tags">
            {offer.pickups > 0 && <span class="item-tag">{t("homePickups", { n: offer.pickups })}</span>}
            {offer.areas.length > 0 && <span class="item-tag">{t("homeDelivers", { areas: offer.areas.slice(0, 3).join(t("homeAnd")) + (offer.areas.length > 3 ? "…" : "") })}</span>}
            {offer.weighed && <span class="item-tag">{t("homeWeighed")}</span>}
          </span>
        </span>
      </a>
    </li>
  );
}

/** How a shop's own goods get to the buyer, as tags: pickup points, the areas it delivers to, by post. */
function Ways({ ways }: { ways: NonNullable<HomeShop["ways"]> }) {
  if (!ways.pickups && !ways.areas.length && !ways.post) return null;
  return (
    <span class="deal-tags">
      {ways.pickups > 0 && <span class="item-tag">{t("homePickups", { n: ways.pickups })}</span>}
      {ways.areas.length > 0 && <span class="item-tag">{t("homeDelivers", { areas: ways.areas.slice(0, 3).join(t("homeAnd")) + (ways.areas.length > 3 ? "…" : "") })}</span>}
      {ways.post && <span class="item-tag">{t("postCount")}</span>}
    </span>
  );
}

/** A shop as a large card dressed as its page is: its cover across the top (or its goods' pictures, or its color), its logo on the cover's edge, its name and line, its kind, how its goods get to the buyer; its heart on the cover's corner (beside the card's link, not in it). */
function Store({ shop, at, isNew, kept, onKeep }: { shop: HomeShop; at: number; isNew: boolean; kept: boolean; onKeep: (keep: boolean) => void }) {
  const line = shop.tagline || (shop.about.split("\n").find((one) => one.trim()) ?? "");
  return (
    <li class="store-cell" style={{ "--at": Math.min(at, 6) }}>
      <a class="store" href={`${BASE}/s/${shop.slug}`} style={brandStyle(shop.color)}>
        <span class="store-cover">
          {isNew && <span class="store-new">{t("homeNewTag")}</span>}
          {shop.cover ? (
            <CardPicture id={shop.cover} />
          ) : shop.shots.length ? (
            // no cover of its own: its goods' pictures, as its page wears them
            <span class={shop.shots.length === 3 ? "cover-shots cover-shots-3" : shop.shots.length === 2 ? "cover-shots cover-shots-2" : "cover-shots"}>
              {shop.shots.map((photo) => (
                <CardPicture key={photo} id={photo} />
              ))}
            </span>
          ) : (
            <span class="store-blank" />
          )}
        </span>
        <span class="store-logo" aria-hidden="true">
          {shop.logo ? <img src={photoUrl(shop.logo, true)} alt="" decoding="async" /> : ([...shop.name.trim()][0] ?? "")}
        </span>
        <span class="store-body">
          <strong class="store-name">
            {shop.name}
            {shop.demo && <span class="demo-chip">{t("demoChip")}</span>}
          </strong>
          {line && <span class="store-line">{line}</span>}
          <span class="store-meta">
            <Rating stars={shop.stars} count={shop.reviews} />
            {shop.health && (
              <span class={shop.health === 2 ? "store-health store-health-on" : "store-health"}>
                <Medal kind="shop" badge={{ id: "health", level: shop.health, top: 2 }} size="xs" />
                {t(shop.health === 2 ? "healthShort2" : "healthShort1")}
              </span>
            )}
            {(shop.badges ?? 0) > (shop.health ? 1 : 0) && (
              <span class="store-badges">
                <IconSeal />
                {t("homeBadges", { n: shop.badges ?? 0 })}
              </span>
            )}
            <span class="store-kind">{kindWord(shop.kind)}</span>
            {shop.open > 0 && <span class="store-open">{t("homeShopOpen", { n: shop.open })}</span>}
            {shop.pickup && <span class="hint">{pickupText(shop.pickup)}</span>}
            {shop.ways && <Ways ways={shop.ways} />}
          </span>
        </span>
      </a>
      <Keep name={shop.name} kept={kept} onKeep={onKeep} class="keep-cover" />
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
                {shop.logo ? <img src={photoUrl(shop.logo, true)} alt="" decoding="async" /> : ([...shop.name.trim()][0] ?? "")}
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

/** This phone's orders, newest first, sideways: the way back to each. */
function Mine() {
  const orders = myOrders();
  if (!orders.length) return null;
  return (
    <section class="home-block" aria-labelledby="home-mine">
      <h2 class="home-title" id="home-mine">
        {t("myOrders")}
      </h2>
      <ul class="again">
        {orders.map((order) => (
          <li key={order.code}>
            <a class="again-card" href={`${BASE}/o/${order.code}`}>
              <strong>{order.title}</strong>
              <span class="hint">
                {order.shop} · {whenText(order.at)}
              </span>
              <span class="code again-code">{order.code}</span>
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

export function NotFound() {
  useLang();
  useTitle(t("notFoundTitle"));
  return (
    <div class="page">
      <TopBar />
      <div class="empty">
        <h1>{t("notFoundTitle")}</h1>
        <p>{t("notFoundBody")}</p>
        <a class="btn btn-quiet" href={`${BASE}/`}>
          {t("brand")}
        </a>
      </div>
    </div>
  );
}

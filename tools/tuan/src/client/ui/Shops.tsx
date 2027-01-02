// 商家 (/tuan/shops, T129; Steve, 2026-12-24: "商家也许在下面开第四个分类"): the shops, one of the app's four places along the
// bottom (TabBar, common.tsx); home has the goods. The way in for whoever runs one; the box to search in, which finds a
// shop by its name and its words at once, and by what it sells as the server answers (GET /tuan/api/search, as home's
// does), with what was found on its card; the kinds of shop; what a shop offers, a tap each (a table free now, bookings,
// made to order, delivery, a health permit, a group buy open), only what some here have and some don't; the shops kept on
// this phone (收藏); the new ones; then all of them, each a card in its own color with a few of its goods, a tap from each
// of them, kept with its heart. What's typed and picked stays in the address (?q=, ?kind=, ?has=), so back from a shop
// it's as it was. The same answer as home's (GET /tuan/api/home), so going from one to the other asks for nothing.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "preact/hooks";
import type { HomePage, HomeShop, SearchPage } from "../../api";
import { BASE } from "../../base";
import { plainDollars } from "../../engine/money";
import { looksPersonal } from "../../engine/personal";
import { vancouverDay } from "../../engine/time";
import { priceUnit, SHOP_KINDS, weighed, type ShopKind } from "../../engine/types";
import { both, calledSo, matchingQuery, useAlike } from "../alike";
import { booted, getHome, keepShop, keptShops, photoUrl, savedPlaces } from "../api";
import { searchGoods } from "../api-home";
import { useLookAgain } from "../back";
import { came } from "../came";
import { getLang, said, slotDayWords, t, type Key } from "../i18n";
import { track } from "../track";
import { CountSeal, Medal } from "./Badges";
import { unitCount } from "./BookCard";
import { areaNames, CardPicture, DAY, Finder, GAP, Kinds, KindsComing, kindIn, shopSays, shortWhen, SmallShops, typed, useAddress } from "./Cards";
import { brandStyle, IconCalendar, IconMoon, IconNext, initial, Keep, kindWord, lineIn, TabBar, TopBar, useLang, useTitle } from "./common";
import { IconMade } from "./CustomCard";
import { tilesOf } from "./Good";
import { keptShopToo } from "./push";
import { Rating } from "./Reviews";
import { Up } from "./Up";

/** Give new shops a month in the spotlight to help them get their first orders. */
const NEW_SHOP_DAYS = 30;
/** How long typing rests before the server is asked which shops sell it. */
const SEARCH_WAIT = 250;

/** What a shop may offer, to look for: the word on its button, and whether a shop does. */
const OFFERS: Record<string, { word: Key; does: (shop: HomeShop) => boolean }> = {
  free: { word: "shopsFree", does: (shop) => !!shop.books?.free },
  book: { word: "bookChip", does: (shop) => !!shop.books },
  make: { word: "customChip", does: (shop) => !!shop.makes },
  group: { word: "homeOpen", does: (shop) => shop.open > 0 },
  door: { word: "delivery", does: (shop) => !!shop.ways?.areas.length },
  health: { word: "healthShort1", does: (shop) => !!shop.health },
};
const offersIn = (search: URLSearchParams): string[] => (search.get("has") ?? "").split(",").filter((one) => one in OFFERS);

type Shelf = HomePage["goods"];
/** Goods by their shop, in their order. */
function byShop(goods: Shelf): Map<string, Shelf> {
  const shelf = new Map<string, Shelf>();
  for (const good of goods) shelf.set(good.shop.slug, [...(shelf.get(good.shop.slug) ?? []), good]);
  return shelf;
}

export function warmShops(search: URLSearchParams) {
  const q = typed(search.get("q") ?? "");
  return Promise.all([getHome.warm(), q && searchGoods.warm(q)]);
}
/** The page can be drawn whole at once: its answer is already on this phone. */
export const shopsKept = (search: URLSearchParams): boolean => {
  const q = typed(search.get("q") ?? "");
  return !!getHome.kept() && (!q || !!searchGoods.kept(q));
};

export function Shops({ search }: { search: URLSearchParams }) {
  useLang();
  useTitle(t("tabShops"));
  // (sent inside the page itself, it's drawn whole at once; else asked for)
  const [page, setPage] = useState(() => {
    const sent = booted<HomePage>("/home");
    return sent ? getHome.seed(sent) : getHome.kept();
  });
  const [failed, setFailed] = useState(false);
  // (looked at again after a while: who has a table free now)
  const [round, setRound] = useState(0);
  useLookAgain(() => setRound((n) => n + 1), 5 * 60_000);
  useEffect(() => {
    let current = true;
    setFailed(false);
    getHome().then((page) => { if (current) setPage(page); }, () => { if (current) setFailed(true); });
    return () => { current = false; };
  }, [round]);

  const [query, setQuery] = useState(() => search.get("q") ?? "");
  const q = typed(query);
  const alike = useAlike(q);
  const [kind, setKind] = useState<ShopKind | null>(() => kindIn(search));
  const [wanted, setWanted] = useState(() => offersIn(search));
  const publicQuery = looksPersonal(query) ? "" : query.trim();
  useAddress("/shops", search, { q: publicQuery, kind: kind ?? "", has: wanted.join(",") });

  // which shops sell what's typed: asked of the server once typing rests (only the latest answer counts)
  const [sold, setSold] = useState(() => (q ? searchGoods.kept(q) : null));
  const [asking, setAsking] = useState(false);
  useLayoutEffect(() => {
    setSold(q ? searchGoods.kept(q) : null);
    setAsking(q !== "");
    if (!q) return;
    let current = true;
    const timer = setTimeout(() => {
      searchGoods(q).then((page) => { if (current) setSold(page); }, () => undefined).then(() => { if (current) setAsking(false); });
    }, SEARCH_WAIT);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [q]);

  // the shops kept on this phone
  const [kept, setKept] = useState(keptShops);
  const keep = (shop: HomeShop, on: boolean) => {
    if (on) track({ kind: "keep", page: "shops", shop: shop.slug });
    setKept(keepShop(shop.slug, on, { name: shop.name, kind: shop.kind, logo: shop.logo, color: shop.color }));
    // (上新提醒 on: this one joins it, or leaves)
    void keptShopToo(shop.slug, on);
  };

  const all = page?.shops ?? [];
  const kinds = SHOP_KINDS.filter((each) => all.some((shop) => shop.kind === each));
  const ofKind = all.filter((shop) => !kind || shop.kind === kind);
  // (what some of them have and some don't: the rest would change nothing. One that's on stays, to take off)
  const choices = Object.keys(OFFERS).filter((one) => wanted.includes(one) || (ofKind.some(OFFERS[one].does) && !ofKind.every(OFFERS[one].does)));
  const able = ofKind.filter((shop) => wanted.every((one) => OFFERS[one].does(shop)));
  // a few of each shop's goods, for its card; searching, the ones found
  const shelf = useMemo(() => byShop(page?.goods ?? []), [page]);
  // (till the server answers, those found a letter ago and those here already that are called so)
  const soldLast = useRef<SearchPage["goods"]>([]);
  if (!q) soldLast.current = [];
  else if (sold) soldLast.current = sold.goods;
  const selling = useMemo(() => sold?.goods ?? (q ? calledSo(q, (good) => [good.name, good.shop.name].flatMap(both), soldLast.current, page?.goods) : []), [sold, q, page, alike]);
  const found = useMemo(() => byShop(selling.filter((good) => good.photo && good.left)), [selling]);
  const shops = useMemo(() => {
    if (!q) return able;
    const called = matchingQuery(able, q, (shop) => [...shopSays(shop), kindWord(shop.kind)]);
    const sellers = new Set(selling.map((good) => good.shop.slug));
    return [...called, ...able.filter((shop) => !called.includes(shop) && sellers.has(shop.slug))];
  }, [page, kind, wanted, q, selling, alike]);
  // Only real shops get a turn in the new shops row. Keep the server order when filtering.
  const isNew = (shop: HomeShop) => !shop.demo && page !== null && page.now - shop.since < NEW_SHOP_DAYS * DAY;
  const newShops = all.filter(isNew);
  const olderShops = all.filter((shop) => !shop.demo && !isNew(shop));
  // (as it opens: everything, nothing picked)
  const whole = !q && !kind && !wanted.length;
  // where each shop's own goods are picked up, by area: its card says so beside the time
  const placeOf = (slug: string) => areaNames(Object.values(page?.windows ?? {}).filter((entry) => entry.shop === slug).flatMap((entry) => entry.areas));
  const storeCard = (shop: HomeShop, at: number) => (
    <Store key={shop.slug} shop={shop} at={at} isNew={isNew(shop)} goods={(q && found.get(shop.slug)) || (shelf.get(shop.slug) ?? [])} places={placeOf(shop.slug)} now={page!.now} kept={kept.includes(shop.slug)} onKeep={(on) => keep(shop, on)} />
  );
  // (counted once a search has rested and its answer is in)
  useEffect(() => {
    if (!q || asking || !page) return;
    const timer = setTimeout(() => track({ kind: "search", page: "shops", q, n: shops.length }), 1000);
    return () => clearTimeout(timer);
  }, [q, asking, !!page]);

  return (
    <div class="page page-home page-tabs page-room">
      <TopBar at="shops" />
      <section class="me-head shops-head">
        <h1>{t("tabShops")}</h1>
        {/* (whoever runs one goes straight to it) */}
        <a class="shops-mine" href={`${BASE}/my`}>
          {t(savedPlaces().length ? "shopsMine" : "myLink")}
          <IconNext size={16} />
        </a>
      </section>

      <Finder label={t("shopsSearch")} value={query} onType={setQuery} />
      {/* (till its answer is here, their place: T220) */}
      {!page && !failed && (
        <div class="home-pick">
          <KindsComing />
          <div class="tabs shops-has" aria-hidden="true">
            {[0, 1, 2, 3].map((at) => (
              <span key={at} class="tab ghost ghost-tab" />
            ))}
          </div>
        </div>
      )}
      {(kinds.length > 1 || choices.length > 0) && (
        <div class="home-pick">
          <Kinds kinds={kinds} kind={kind} onPick={setKind} />
          {choices.length > 0 && (
            <div class="tabs shops-has" role="group" aria-label={t("shopsHas")}>
              {choices.map((one) => (
                <button key={one} type="button" class="tab" aria-pressed={wanted.includes(one)} onClick={() => setWanted(wanted.includes(one) ? wanted.filter((had) => had !== one) : [...wanted, one])}>
                  {one === "free" && <span class="live-dot" aria-hidden="true" />}
                  {t(OFFERS[one].word)}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {page && whole && <SmallShops shops={kept.map((slug) => all.find((shop) => shop.slug === slug)).filter((shop): shop is HomeShop => shop !== undefined)} id="shops-kept" title={t("homeKept")} />}

      {whole && newShops.length > 0 && olderShops.length >= 3 && (
        <section class="home-block" aria-labelledby="home-new">
          <h2 class="home-title" id="home-new">
            {t("homeNew")}
          </h2>
          <ul data-scroll-row="new" class="stores stores-row">{newShops.map(storeCard)}</ul>
        </section>
      )}

      {(!page || shops.length > 0) && (
        <section class="home-block" aria-labelledby="home-shops">
          <h2 class="home-title" id="home-shops">
            {t("homeShops")}
            {page && <span class="home-count">{shops.length}</span>}
          </h2>
          {page ? (
            <ul class="stores">{shops.map(storeCard)}</ul>
          ) : failed ? (
            <div class="row center" role="alert">
              <p class="problem">{t("netDown")}</p>
              <button type="button" class="btn btn-quiet" onClick={() => setRound((n) => n + 1)}>
                {t("retry")}
              </button>
            </div>
          ) : (
            // (the shape of what's coming, while it comes)
            <div class="stores" role="status" aria-label={t("loading")}>
              <span class="deal-ghost" />
              <span class="deal-ghost" />
            </div>
          )}
        </section>
      )}
      {page && !shops.length && (
        <div class="found-none" role="status">
          <p class="hint">{t(asking ? "searching" : whole ? "homeNone" : "shopsNothing")}</p>
          {!whole && !asking && (
            <button
              type="button"
              class="btn btn-quiet btn-sm"
              onClick={() => {
                setQuery("");
                setKind(null);
                setWanted([]);
              }}
            >
              {t("shopsAll")}
            </button>
          )}
        </div>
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
      <p class="foot">{t("footMoney")}</p>
      <a class="link-btn foot-link" href={`${BASE}/privacy`}>{t("privacyLink")}</a>
      <Up />
      <TabBar at="shops" />
    </div>
  );
}

/** A name's last word (or two characters), which its medals stand beside: they never go to a line by themselves. */
function lastWord(name: string): [before: string, word: string] {
  const word = /(?:\p{Script=Han}{1,2}|[^\s\p{Script=Han}]{1,12})$/u.exec(name)?.[0] ?? "";
  return [name.slice(0, name.length - word.length), word];
}

/** A good's price as a small label has room for: "$22", "$4.99/lb", and "$14+" where its options cost from that. */
function priceTag(options: Shelf): string {
  const lowest = options.reduce((a, b) => (b.price < a.price ? b : a));
  return `${plainDollars(lowest.price)}${weighed(lowest.unit) ? `/${priceUnit(lowest.unit)}` : options.some((one) => one.price !== lowest.price) ? "+" : ""}`;
}

/**
 * A shop, a card in its own color: its logo, its name, what buyers say, its kind and its permit, when
 * and where its goods can be had; under them a few of its goods, each the way to it (T77: what a shop
 * sells says more of it than its cover); its heart beside its name. The card is the way in: its link
 * lies under the goods' and the heart, not around them.
 */
function Store({ shop, at, isNew, goods, places, now, kept, onKeep }: { shop: HomeShop; at: number; isNew: boolean; goods: Shelf; places: string[]; now: number; kept: boolean; onKeep: (keep: boolean) => void }) {
  const line = said(shop.tagline) || lineIn(said(shop.about), getLang());
  const slot = shop.pickup?.slot;
  const tiles = tilesOf(goods, (good) => good.name).slice(0, 3);
  // when and where its own goods can be had, where it says a day or an area; else its line; else how many places it's picked up at
  const { pickups = 0, areas = [], post = false } = shop.ways ?? {};
  const day = [slot ? t("pickupAt", { when: shortWhen(slot.at, now) }) : "", places.slice(0, 2).join(t("homeAnd"))].filter(Boolean);
  const facts = day.length || line ? day : pickups ? [t("storePlaces", { n: pickups })] : [];
  const when = facts.length ? [...facts, areas.length ? t("slipDoorToo") : post ? t("postCount") : ""].filter(Boolean).join(" · ") : line || (areas.length ? t("storeDoor") : "");
  const wide = shop.cover ? [shop.cover] : shop.shots;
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

came("shops", { Shops, shopsKept, warmShops });

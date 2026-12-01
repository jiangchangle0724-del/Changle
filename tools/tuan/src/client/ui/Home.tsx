// Home: what's open now, to browse and search. The group buys open at the shops that are shown
// here (a merchant can keep theirs off: ShopEdit.tsx), soonest to close first, as cards with their
// first picture; the shops, each saying how its goods get to the buyer and kept on this phone with
// its heart (收藏, as on a delivery app; the kept ones in a row near the top); this phone's own orders;
// the way in for merchants and for anyone with an order code. A buyer mostly arrives by a merchant's link; this is where the site's Tools tab
// leads, and where someone looks for what else is on.
import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import type { HomeOffer, HomePage, HomeShop } from "../../api";
import { BASE } from "../../base";
import { ORDER_RE, tidyOrderCode } from "../../engine/ids";
import { SHOP_KINDS, type ShopKind } from "../../engine/types";
import { getHome, keepShop, keptShops, myOrders, photoUrl } from "../api";
import { leftText, t, whenText } from "../i18n";
import { brandStyle, Keep, kindWord, money, TopBar, useLang, useTitle } from "./common";
import { Good, tilesOf } from "./Good";

/** Each kind's picture on its tile (the phone's own emoji: in color everywhere, nothing to download). */
const KIND_ICONS: Record<ShopKind, string> = { kitchen: "🍲", bakery: "🥐", handmade: "💍", care: "🧼", farm: "🌱", leader: "🧺", other: "✨" };
const DAY = 24 * 60 * 60 * 1000;

/** Whether what's typed is in any of these words (case and width set aside, as a buyer types). */
const has = (query: string, ...words: string[]) => words.some((word) => word.normalize("NFKC").toLowerCase().includes(query));

export function Home() {
  useLang();
  const [page, setPage] = useState<HomePage | null>(null);
  const [failed, setFailed] = useState(false);
  const [query, setQuery] = useState("");
  const [kind, setKind] = useState<ShopKind | null>(null);
  // finding an order by its code: a link until it's wanted
  const [finding, setFinding] = useState(false);
  // the shops kept on this phone
  const [kept, setKept] = useState(keptShops);
  const keep = (slug: string, on: boolean) => setKept(keepShop(slug, on));
  const hero = useRef<HTMLElement>(null);
  /** Searching from further down: back up to where what's found begins, under the search. */
  const toFound = () => {
    const top = (hero.current?.getBoundingClientRect().bottom ?? 0) + scrollY;
    if (scrollY > top) scrollTo({ top });
  };

  useEffect(() => {
    getHome().then(setPage, () => setFailed(true));
  }, []);

  const q = query.normalize("NFKC").trim().toLowerCase();
  const offers = useMemo(() => (page?.offers ?? []).filter((offer) => (!kind || offer.shop.kind === kind) && (!q || has(q, offer.title, offer.shop.name, ...offer.goods))), [page, kind, q]);
  const shops = useMemo(() => (page?.shops ?? []).filter((shop) => (!kind || shop.kind === kind) && (!q || has(q, shop.name, shop.tagline, shop.about))), [page, kind, q]);
  // (a kind is offered only where there's something of it)
  const kinds = SHOP_KINDS.filter((each) => page?.shops.some((shop) => shop.kind === each));
  // goods from the shops' own, found the same way (by their shop's kind, by their name or their shop's)
  const goods = useMemo(() => {
    const kindOf = new Map((page?.shops ?? []).map((shop) => [shop.slug, shop.kind]));
    return (page?.goods ?? []).filter((good) => (!kind || kindOf.get(good.shop.slug) === kind) && (!q || has(q, good.name, good.shop.name)));
  }, [page, kind, q]);
  // (a good's options are one tile)
  const finds = tilesOf(goods, (good) => `${good.offerId}\n${good.name}`);
  const nothing = page !== null && !shops.length && !offers.length && !goods.length;
  // (nothing open and no shop: nothing to search)
  const bare = page !== null && !page.offers.length && !page.shops.length;

  return (
    <div class="page page-home">
      <TopBar />
      <section class="hero home-hero" ref={hero}>
        <h1>{t("homeTitle")}</h1>
        <p>{t("homeLine")}</p>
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
              // (the keyboard's search key puts the keyboard away: what's found is already there)
              onKeyDown={(event) => event.key === "Enter" && event.currentTarget.blur()}
            />
          </label>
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
                  🛍️
                </span>
                {t("homeAll")}
              </button>
              {kinds.map((each) => (
                <button
                  key={each}
                  type="button"
                  class="tab cat"
                  aria-pressed={kind === each}
                  onClick={() => {
                    toFound();
                    setKind(kind === each ? null : each);
                  }}
                >
                  <span class="cat-icon" aria-hidden="true">
                    {KIND_ICONS[each]}
                  </span>
                  {kindWord(each)}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      <Mine />
      {page && <Kept shops={kept.map((slug) => page.shops.find((shop) => shop.slug === slug)).filter((shop): shop is HomeShop => shop !== undefined)} />}

      {/* goods first, pictures: the shops' own, to order any day; more than a few, a row that scrolls
          sideways, so the shops and the group buys stay near */}
      {finds.length > 0 && (
        <section class="home-block" aria-labelledby="home-goods">
          <h2 class="home-title" id="home-goods">
            {t("homeGoods")}
          </h2>
          <ul class={finds.length > 4 ? "goods goods-row" : "goods"}>
            {finds.map(({ good, options }) => (
              <Good key={`${good.offerId}:${good.id}`} good={good} options={options} offerId={good.offerId} shop={good.shop.name} />
            ))}
          </ul>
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
            <ul class="stores">
              {shops.map((shop, at) => (
                <Store key={shop.slug} shop={shop} at={at} kept={kept.includes(shop.slug)} onKeep={(on) => keep(shop.slug, on)} />
              ))}
            </ul>
          )}
        </section>
      )}

      {offers.length > 0 && page && (
        <section class="home-block" aria-labelledby="home-open">
          <h2 class="home-title" id="home-open">
            {t("homeOpen")}
            <span class="home-count">{offers.length}</span>
          </h2>
          <ul class="deck">
            {offers.map((offer, at) => (
              <Deal key={offer.id} offer={offer} now={page.now} at={at} />
            ))}
          </ul>
        </section>
      )}
      {nothing && <p class="hint home-none">{t(q || kind ? "homeNothing" : "homeNone")}</p>}

      <section class="panel home-cta">
        <h2 class="panel-title">{t("homeCta")}</h2>
        <p>{t("homeCtaLine")}</p>
        <div class="row">
          <a class="btn btn-primary" href={`${BASE}/my`}>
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
    </div>
  );
}

/** A group buy open now: its first picture across the top, what it is, whose, when it closes, how it gets to you. `at`: its place in the list (the first few come up one after another). */
function Deal({ offer, now, at }: { offer: HomeOffer; now: number; at: number }) {
  const left = offer.closesAt - now;
  const goods = offer.goods.slice(0, 4).join(t("homeAnd"));
  return (
    <li style={{ "--at": Math.min(at, 6) }}>
      <a class="deal-link" href={`${BASE}/t/${offer.id}`}>
        <span class={offer.photo ? "deal-cover" : "deal-cover deal-cover-plain"}>
          {offer.photo ? (
            <img src={photoUrl(offer.photo, false)} alt="" loading="lazy" decoding="async" />
          ) : (
            <span class="deal-initial" aria-hidden="true">
              {[...offer.shop.name.trim()][0] ?? ""}
            </span>
          )}
          <span class="deal-badges">
            {left < DAY && <span class="badge badge-soon">{t("closesIn", { left: leftText(left) })}</span>}
            {offer.freeFrom !== null && <span class="badge">{t("homeFree", { amount: money(offer.freeFrom) })}</span>}
          </span>
        </span>
        <span class="deal-body">
          <strong class="deal-title">{offer.title}</strong>
          <span class="deal-shop">
            {offer.shop.name} · {kindWord(offer.shop.kind)}
          </span>
          <span class="deal-meta">
            {t("closesAt", { when: whenText(offer.closesAt) })}
            {offer.orders !== null && offer.orders > 0 && ` · ${t("homeOrders", { n: offer.orders })}`}
          </span>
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

/** A shop as a large card dressed as its page is: its cover across the top (or its color), its logo on the cover's edge, its name and line, its kind, how its goods get to the buyer; its heart on the cover's corner (beside the card's link, not in it). */
function Store({ shop, at, kept, onKeep }: { shop: HomeShop; at: number; kept: boolean; onKeep: (keep: boolean) => void }) {
  const line = shop.tagline || (shop.about.split("\n").find((one) => one.trim()) ?? "");
  return (
    <li class="store-cell" style={{ "--at": Math.min(at, 6) }}>
      <a class="store" href={`${BASE}/s/${shop.slug}`} style={brandStyle(shop.color)}>
        <span class="store-cover">{shop.cover ? <img src={photoUrl(shop.cover, false)} alt="" loading={at > 1 ? "lazy" : undefined} decoding="async" /> : <span class="store-blank" />}</span>
        <span class="store-logo" aria-hidden="true">
          {shop.logo ? <img src={photoUrl(shop.logo, true)} alt="" decoding="async" /> : ([...shop.name.trim()][0] ?? "")}
        </span>
        <span class="store-body">
          <strong class="store-name">{shop.name}</strong>
          {line && <span class="store-line">{line}</span>}
          <span class="store-meta">
            <span class="store-kind">{kindWord(shop.kind)}</span>
            {shop.open > 0 && <span class="store-open">{t("homeShopOpen", { n: shop.open })}</span>}
          </span>
          {shop.ways && <Ways ways={shop.ways} />}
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
        if (ORDER_RE.test(tidy)) location.assign(`${BASE}/o/${tidy}`);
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

function IconSearch() {
  return (
    <svg class="search-icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.5-3.5" />
    </svg>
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

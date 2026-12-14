// 我的 (/tuan/me) and the carts (/tuan/cart): two of the app's three places along the bottom (TabBar,
// common.tsx), as a phone app has them (Steve 2026-11-30). Nothing here is an account: what this phone
// remembers (src/client/api.ts), and where its orders stand now, asked with each one's last four.
// 我的: the orders, filtered as a shop app does (all, under way, to review), each with where it
// stands; the shops kept; the reviews written. The carts: every group buy's and shop's cart with
// something in it, what it holds and comes to, the way to checkout, and to empty it.
import { useEffect, useState } from "preact/hooks";
import type { CouponsPage, GiftView, LookPage, MineCard, NewsPage, OfferPage, ShopNews, StampView } from "../../api";
import { BASE } from "../../base";
import { lineAmount, MILLI } from "../../engine/money";
import { centsOf, multiFor } from "../../engine/multi";
import { fullName, weighed } from "../../engine/types";
import { allCarts, BACK_MS, claimedEvery, dropClaimed, getOffer, keepGood, keptCards, keptGoods, lookCoupons, lookGoods, lookMine, markLooked, myOrders, photoUrl, saveCart, shopNews, type Cart } from "../api";
import { GiftTicket, MyCoupon } from "./Deals";
import { dayText, slotWords, t, whenText } from "../i18n";
import { Good, tilesOf } from "./Good";
import { brandStyle, EmptyArt, Ghosts, IconClock, IconNext, kindWord, money, qtyText, TabBar, Toast, TopBar, useLang, useTitle } from "./common";
import { StampCard } from "./Stamps";
import { Stars } from "./Reviews";
import { InstallCard } from "./install";
import { pushCan, PushToggle } from "./push";

type Stage = "cancelled" | "going" | "review" | "done";
const stageOf = (card: MineCard): Stage => (card.status === "cancelled" ? "cancelled" : !card.picked ? "going" : card.mayReview ? "review" : "done");
/** Where an order stands, in a word, as its buyer would put it. */
function standing(card: MineCard): string {
  const stage = stageOf(card);
  if (stage === "cancelled") return t("statusCancelled");
  if (stage === "review") return t("stateReview");
  if (stage === "done") return t("stateDone");
  if (card.status === "new") return t("stateNew");
  return t(card.how === "post" ? "statePost" : card.how === "delivery" ? "stateDelivery" : "statePickup");
}

function inputs() {
  const mine = myOrders();
  const kept = keptCards();
  const goods = keptGoods();
  return {
    mine, kept, goods, claims: claimedEvery(),
    orders: mine.map(({ code, tail }) => ({ code, tail })),
    slugs: kept.map(shop => shop.slug),
    items: goods.map(({ offerId, itemId }) => ({ offerId, itemId })),
  };
}

export function warmMe() {
  const { orders, items, claims, slugs } = inputs();
  return Promise.all([
    orders.length && lookMine.warm(orders),
    items.length && lookGoods.warm(items),
    claims.length && lookCoupons.warm(claims),
    slugs.length && shopNews.warm(slugs),
  ]);
}

export function Me() {
  useLang();
  useTitle(t("tabMe"));
  const [input] = useState(inputs);
  const { mine, orders, items, kept, slugs } = input;
  const [last] = useState(() => lookMine.kept(orders));
  const [cards, setCards] = useState<MineCard[] | null>(last?.orders ?? (mine.length ? null : []));
  const [stamps, setStamps] = useState<StampView[]>(last?.stamps ?? []);
  // 店铺券: the coupons shops sent the numbers this phone ordered with
  const [gifts, setGifts] = useState<GiftView[]>(last?.gifts ?? []);
  const [failed, setFailed] = useState(false);
  const [filter, setFilter] = useState<"all" | "going" | "review">("all");
  const [toast, setToast] = useState<string | null>(null);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(timer);
  }, [toast]);
  // the goods kept, and how they stand now (a gone one: null)
  const [goods, setGoods] = useState(input.goods);
  const [looked, setLooked] = useState<LookPage | null>(() => lookGoods.kept(items));
  useEffect(() => {
    let active = true;
    if (goods.length)
      lookGoods(items).then(
        (got) => {
          if (!active) return;
          // (what was out and can be had now came back: 到货了, for a few days)
          setGoods(markLooked(got.goods));
          setLooked(got);
        },
        () => undefined,
      );
    return () => { active = false; };
  }, []);
  // 我的券: the coupons claimed here, as they stand (each group buy's that's still there)
  const [claims, setClaims] = useState(input.claims);
  const [coupons, setCoupons] = useState<CouponsPage | null>(() => lookCoupons.kept(claims));
  useEffect(() => {
    if (claims.length) lookCoupons(claims).then(setCoupons, () => undefined);
  }, []);
  // (to use first, the soonest to close first; then the ones that can't be, and those not there at all to clear)
  const tickets = (coupons?.offers ?? [])
    .flatMap((offer) => offer.coupons.map((coupon) => ({ offer, coupon, usable: offer.open && !coupon.gone })))
    .filter(({ offer, coupon }) => claims.some((claim) => claim.offerId === offer.offerId && claim.codes.includes(coupon.code)))
    .sort((a, b) => Number(b.usable) - Number(a.usable) || a.offer.closesAt - b.offer.closesAt);
  const spent = coupons
    ? claims.flatMap(({ offerId, codes }) => codes.filter((code) => !tickets.some(({ offer, coupon, usable }) => usable && offer.offerId === offerId && coupon.code === code)).map((code) => ({ offerId, code })))
    : [];
  // what's new at the shops kept: the last week's goods and group buys
  const [news, setNews] = useState<NewsPage | null>(() => shopNews.kept(slugs));
  useEffect(() => {
    if (kept.length)
      shopNews(slugs).then(
        (got) => setNews(got),
        () => undefined,
      );
  }, []);
  const gone = looked ? goods.filter((_, at) => looked.goods[at] === null) : [];
  useEffect(() => {
    if (!mine.length) return;
    lookMine(orders).then(
      (got) => {
        setCards(got.orders);
        setStamps(got.stamps);
        setGifts(got.gifts);
      },
      () => setFailed(true),
    );
  }, []);
  const count = (stage: "going" | "review") => (cards ?? []).filter((card) => stageOf(card) === stage).length;
  // 集点卡: the cards with coupons to use first; a shop this phone ordered from with two numbers shows which is which
  const cardsShown = [...stamps].sort((a, b) => b.rewards - a.rewards);
  const twice = (slug: string) => stamps.filter((card) => card.shop.slug === slug).length > 1;
  const promos = new Map<string, { code: string; tail: string; name: string }>();
  for (const { shop, code } of cards ?? []) {
    const tail = mine.find(one => one.code === code)?.tail;
    if (!tail) continue;
    const key = shop.slug + ":" + tail;
    if (!promos.has(key)) promos.set(key, { code, tail, name: shop.name });
  }
  const shown = (cards ?? []).filter((card) => filter === "all" || stageOf(card) === filter);
  const reviewed = (cards ?? []).filter((card) => card.stars !== null);

  return (
    <div class="page page-home page-tabs page-grouped">
      <TopBar />
      <section class="me-head">
        <h1>{t("tabMe")}</h1>
        <p class="hint">{t("meHint")}</p>
      </section>
      <InstallCard />

      {news && news.shops.length > 0 && (
        <section class="home-block" aria-labelledby="me-news">
          <h2 class="home-title" id="me-news">
            {t("meNews")}
          </h2>
          {news.shops.map((shop) => (
            <News key={shop.slug} shop={shop} />
          ))}
        </section>
      )}

      <section class="home-block" aria-labelledby="me-orders">
        <h2 class="home-title" id="me-orders">
          {t("myOrders")}
        </h2>
        {failed ? (
          // (what's remembered here, without where it stands)
          <>
            <p class="hint">{t("meLookFailed")}</p>
            <ul class="me-orders">
              {mine.map((order) => (
                <li key={order.code}>
                  <a class="me-order" href={`${BASE}/o/${order.code}`}>
                    <strong>{order.shop}</strong>
                    <span>{order.title}</span>
                    <span class="hint">{dayText(order.at)}</span>
                  </a>
                </li>
              ))}
            </ul>
          </>
        ) : cards === null ? (
          <Ghosts kind="list" />
        ) : cards.length === 0 ? (
          <div class="me-none">
            <EmptyArt />
            <p class="hint">{t("meNone")}</p>
            <a class="btn btn-quiet" href={`${BASE}/`}>
              {t("toLook")}
            </a>
          </div>
        ) : (
          <>
            {/* all of this phone's orders under way, told as they move (push.tsx): new ones join by themselves */}
            {pushCan() !== "no" && (cards ?? []).some((card) => stageOf(card) === "going") && (
              <div class="me-notify">
                <p class="me-notify-line">{t("meNotifyLine")}</p>
                <PushToggle where={{ kind: "mine", orders: (cards ?? []).filter((card) => stageOf(card) === "going").flatMap((card) => mine.filter((one) => one.code === card.code).map(({ code, tail }) => ({ code, tail }))) }} label={t("meNotify")} say={setToast} />
              </div>
            )}
            <div class="tabs" role="group" aria-label={t("myOrders")}>
              {(["all", "going", "review"] as const).map((one) => (
                <button key={one} type="button" class="tab" aria-pressed={filter === one} onClick={() => setFilter(one)}>
                  {one === "all" ? t("meAll", { n: cards.length }) : t(one === "going" ? "meGoing" : "meToReview", { n: count(one) })}
                </button>
              ))}
            </div>
            <ul class="me-orders">
              {shown.map((card) => (
                <li key={card.code}>
                  <a class="me-order" href={`${BASE}/o/${card.code}`}>
                    <span class="me-order-top">
                      <strong>{card.shop.name}</strong>
                      <span class={`chip${stageOf(card) === "review" ? " chip-new" : stageOf(card) === "cancelled" ? " chip-bad" : stageOf(card) === "done" ? " chip-good" : ""}`}>{standing(card)}</span>
                    </span>
                    <span>{card.store ? t("shopGoods") : card.title}</span>
                    {/* 预约时间: the time booked, while it's still to come */}
                    {card.slot && stageOf(card) === "going" && (
                      <span class="order-slot">
                        <IconClock size={14} />
                        {t("orderSlot", { when: slotWords(card.slot) })}
                      </span>
                    )}
                    <span class="hint">
                      {t("cartCount", { n: card.pieces })} · {money(card.due)} · {dayText(card.createdAt)} · {card.code}
                    </span>
                  </a>
                  {card.mayReview && (
                    <a class="btn btn-primary btn-sm me-review" href={`${BASE}/o/${card.code}`}>
                      {t("meReviewIt")}
                    </a>
                  )}
                </li>
              ))}
            </ul>
          </>
        )}
      </section>

      {pushCan() !== "no" && promos.size > 0 && (
        <section class="home-block" aria-labelledby="me-promos">
          <h2 class="home-title" id="me-promos">{t("promoTitle")}</h2>
          {[...promos.values()].map(({ code, tail, name }) => (
            <div key={code} class="me-notify" role="group" aria-label={`${name} · ••••${tail}`}>
              <p class="me-notify-line">{name} · ••••{tail}</p>
              <PushToggle where={{ kind: "promo", code, tail }} label={t("promoLabel")} say={setToast} />
            </div>
          ))}
        </section>
      )}

      {cardsShown.length > 0 && (
        <section class="home-block" aria-labelledby="me-stamps">
          <h2 class="home-title" id="me-stamps">
            {t("meStamps")}
            {cardsShown.some((card) => card.rewards > 0) && <span class="home-count">{cardsShown.reduce((sum, card) => sum + card.rewards, 0)}</span>}
          </h2>
          <ul class="me-stamps">
            {cardsShown.map((card) => (
              <li key={`${card.shop.slug} ${card.tail}`}>
                <StampCard name={twice(card.shop.slug) ? `${card.shop.name} · ···· ${card.tail}` : card.shop.name} terms={card} have={card.have} rewards={card.rewards} href={`${BASE}/s/${card.shop.slug}`} />
              </li>
            ))}
          </ul>
        </section>
      )}

      {tickets.length + gifts.length > 0 && (
        <section class="home-block" aria-labelledby="me-coupons">
          <h2 class="home-title" id="me-coupons">
            {t("meCoupons")}
            {gifts.length + tickets.filter((ticket) => ticket.usable).length > 0 && <span class="home-count">{gifts.length + tickets.filter((ticket) => ticket.usable).length}</span>}
          </h2>
          <ul class="me-coupons">
            {/* (the shops' own, sent to this phone's numbers: the soonest to run out first) */}
            {gifts.map((gift) => (
              <GiftTicket key={gift.id} gift={gift} />
            ))}
            {tickets.map(({ offer, coupon }) => (
              <MyCoupon key={`${offer.offerId}:${coupon.code}`} offer={offer} coupon={coupon} now={Date.now()} />
            ))}
          </ul>
          {spent.length > 0 && (
            <p class="hint">
              {t("meCouponsGone", { n: spent.length })}{" "}
              <button type="button" class="link-btn" onClick={() => setClaims(dropClaimed(spent))}>
                {t("meGoodsClear")}
              </button>
            </p>
          )}
        </section>
      )}

      {goods.length > 0 && (
        <section class="home-block" aria-labelledby="me-goods">
          <h2 class="home-title" id="me-goods">
            {t("meGoods")}
          </h2>
          {/* 收藏提醒: every good kept here, told when one costs less, goes on sale or is back (push.tsx); one kept later joins by itself */}
          {pushCan() !== "no" && (
            <div class="me-notify">
              <p class="me-notify-line">{t("meGoodsNotifyLine")}</p>
              <PushToggle where={{ kind: "goods", goods: goods.map(({ offerId, itemId }) => ({ offerId, itemId })) }} label={t("meGoodsNotify")} say={setToast} />
            </div>
          )}
          <ul class={goods.length > gone.length ? "goods" : "hidden-words"}>
            {goods.map((one, at) => {
              const now = looked?.goods[at];
              if (now === null) return null;
              // (as kept until the look comes back; then as it is now, and cheaper than then, said so)
              const tile = now
                ? { id: now.itemId, name: now.variant ? `${now.name} · ${now.variant}` : now.name, variant: "", section: "", price: now.price, compareAt: now.compareAt, sale: now.sale, multi: null, unit: now.unit, photo: now.photo, left: now.left, step: 1, least: 1, most: 0 }
                : { id: one.itemId, name: one.name, variant: "", section: "", price: one.price, compareAt: null, sale: null, multi: null, unit: one.unit, photo: one.photo, left: true, step: 1, least: 1, most: 0 };
              // (said of it: cheaper than when it was kept; else back in stock lately)
              const back = now?.left && one.back !== undefined && Date.now() - one.back < BACK_MS;
              return <Good key={`${one.offerId}:${one.itemId}`} good={tile} offerId={one.offerId} shop={now?.shop.name} note={now && now.price < one.price ? t("goodCheaper", { m: money(one.price - now.price) }) : back ? t("meBack") : undefined} noteBack={!(now && now.price < one.price) && !!back} />;
            })}
          </ul>
          {gone.length > 0 && (
            <p class="hint">
              {t("meGoodsGone", { n: gone.length })}{" "}
              <button
                type="button"
                class="link-btn"
                onClick={() => {
                  for (const one of gone) keepGood(one, false);
                  setGoods(keptGoods());
                  setLooked((was) => was && { goods: was.goods.filter((good) => good !== null) });
                }}
              >
                {t("meGoodsClear")}
              </button>
            </p>
          )}
        </section>
      )}

      {kept.length > 0 && (
        <section class="home-block" aria-labelledby="me-kept">
          <h2 class="home-title" id="me-kept">
            {t("homeKept")}
          </h2>
          {/* 上新提醒: every shop kept here, told when one starts a group buy or adds goods (push.tsx); one kept later joins by itself */}
          {pushCan() !== "no" && (
            <div class="me-notify">
              <p class="me-notify-line">{t("meShopsNotifyLine")}</p>
              <PushToggle where={{ kind: "shops", shops: kept.map((shop) => shop.slug) }} label={t("meShopsNotify")} say={setToast} />
            </div>
          )}
          <ul class="again">
            {kept.map((shop) => (
              <li key={shop.slug}>
                <a class="kept-card" href={`${BASE}/s/${shop.slug}`} style={brandStyle(shop.color ?? "amber")}>
                  <span class="store-logo kept-logo" aria-hidden="true">
                    {shop.logo ? <img src={photoUrl(shop.logo, true)} alt="" decoding="async" /> : ([...(shop.name ?? shop.slug).trim()][0] ?? "")}
                  </span>
                  <strong class="kept-name">{shop.name ?? shop.slug}</strong>
                  {shop.kind && <span class="hint">{kindWord(shop.kind)}</span>}
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}

      {reviewed.length > 0 && (
        <section class="home-block" aria-labelledby="me-reviews">
          <h2 class="home-title" id="me-reviews">
            {t("meReviews")}
          </h2>
          <ul class="me-orders">
            {reviewed.map((card) => (
              <li key={card.code}>
                <a class="me-order" href={`${BASE}/o/${card.code}`}>
                  <span class="me-order-top">
                    <strong>{card.shop.name}</strong>
                    <Stars n={card.stars ?? 0} />
                  </span>
                  <span class="hint">
                    {card.store ? t("shopGoods") : card.title} · {dayText(card.createdAt)}
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}

      <Toast text={toast} />
      <TabBar at="me" />
    </div>
  );
}

/** One cart as its card shows it: from its group buy's page, what it holds and comes to. */
function CartCard({ offerId, cart, page, onEmpty }: { offerId: string; cart: Cart; page: OfferPage | "gone" | undefined; onEmpty: () => void }) {
  if (page === undefined) return <li class="deal-ghost" aria-hidden="true" />;
  if (page === "gone") {
    return (
      <li class="me-cart">
        <strong>{t("cartsGone")}</strong>
        <button type="button" class="btn btn-quiet btn-sm" onClick={onEmpty}>
          {t("cartsEmpty")}
        </button>
      </li>
    );
  }
  const lines = page.items.filter((item) => (cart[item.id] ?? 0) > 0).map((item) => ({ item, qty: cart[item.id], amount: lineAmount(item.price, cart[item.id]) }));
  // (after the goods' 多件优惠, as checkout will have it)
  const total = lines.reduce((sum, line) => sum + line.amount, 0) - centsOf(multiFor(page.items, (id) => cart[id] ?? 0));
  const pieces = lines.reduce((sum, line) => sum + (weighed(line.item.unit) ? 1 : line.qty / MILLI), 0);
  const open = page.offer.state === "open";
  return (
    <li class="me-cart">
      <a class="me-order" href={`${BASE}/t/${offerId}`}>
        <span class="me-order-top">
          <strong>{page.shop.name}</strong>
          <span class="hint">{t("cartCount", { n: pieces })}</span>
        </span>
        <span>{page.offer.kind === "store" ? t("shopGoods") : page.offer.title}</span>
        <span class="hint">
          {lines
            .slice(0, 3)
            .map(({ item, qty }) => `${fullName(item)} × ${qtyText(item.unit, qty)}`)
            .join(t("homeAnd"))}
          {lines.length > 3 && ` ${t("cartsMore", { n: lines.length - 3 })}`}
        </span>
      </a>
      <div class="row-between">
        <strong>{money(total)}</strong>
        <div class="row">
          <button type="button" class="btn btn-quiet btn-sm" onClick={onEmpty}>
            {t("cartsEmpty")}
          </button>
          {open ? (
            <a class="btn btn-primary btn-sm" href={`${BASE}/t/${offerId}?go=checkout`}>
              {t("checkout")}
            </a>
          ) : (
            <span class="hint">{t("cartsClosed")}</span>
          )}
        </div>
      </div>
    </li>
  );
}

export function Carts() {
  useLang();
  useTitle(t("tabCart"));
  const [carts, setCarts] = useState(allCarts);
  const [pages, setPages] = useState<Record<string, OfferPage | "gone">>(() => {
    const pages: Record<string, OfferPage> = {};
    for (const { offerId } of carts) {
      const page = getOffer.kept(offerId);
      if (page) pages[offerId] = page;
    }
    return pages;
  });
  useEffect(() => {
    for (const { offerId } of carts) {
      getOffer(offerId).then(
        (page) => setPages((all) => ({ ...all, [offerId]: page })),
        () => setPages((all) => ({ ...all, [offerId]: "gone" })),
      );
    }
  }, []);
  return (
    <div class="page page-home page-tabs page-grouped">
      <TopBar />
      <section class="me-head">
        <h1>{t("tabCart")}</h1>
      </section>
      {carts.length === 0 ? (
        <div class="me-none">
          <EmptyArt />
          <p class="hint">{t("cartsNone")}</p>
          <a class="btn btn-quiet" href={`${BASE}/`}>
            {t("toLook")}
          </a>
        </div>
      ) : (
        <ul class="me-orders">
          {carts.map(({ offerId, cart }) => (
            <CartCard
              key={offerId}
              offerId={offerId}
              cart={cart}
              page={pages[offerId]}
              onEmpty={() => {
                saveCart(offerId, {});
                setCarts(allCarts());
              }}
            />
          ))}
        </ul>
      )}
      <TabBar at="cart" />
    </div>
  );
}

/** A kept shop's news: who, what's new in a line, its new goods in a row, its new group buys. */
function News({ shop }: { shop: ShopNews }) {
  const what = [shop.goods.length ? t("meNewGoods", { n: shop.goods.length }) : "", shop.offers.length ? t("meNewOffers", { n: shop.offers.length }) : ""].filter(Boolean).join(" · ");
  return (
    <article class="news-shop">
      <a class="news-head" href={`${BASE}/s/${shop.slug}`} style={brandStyle(shop.color)}>
        <span class="store-logo news-logo" aria-hidden="true">
          {shop.logo ? <img src={photoUrl(shop.logo, true)} alt="" decoding="async" /> : ([...shop.name.trim()][0] ?? "")}
        </span>
        <span class="news-who">
          <strong>{shop.name}</strong>
          <span class="hint">{what}</span>
        </span>
        <IconNext />
      </a>
      {shop.store && shop.goods.length > 0 && (
        <ul class="goods goods-row">
          {tilesOf(shop.goods).map(({ good, options }) => (
            <Good key={good.id} good={good} options={options} offerId={shop.store!} />
          ))}
        </ul>
      )}
      {shop.offers.map((offer) => (
        <a key={offer.id} class="news-offer" href={`${BASE}/t/${offer.id}`}>
          <span class="news-offer-title">
            <span class="item-tag item-tag-deal">{t("meNewOffer")}</span> {offer.title}
          </span>
          <span class="hint">{t("closesAt", { when: whenText(offer.closesAt) })}</span>
        </a>
      ))}
    </article>
  );
}

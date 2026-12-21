// 我的 (/tuan/me) and the carts (/tuan/cart): two of the app's three places along the bottom (TabBar,
// common.tsx), as a phone app has them (Steve 2026-11-30). Nothing here is an account: what this phone
// remembers (src/client/api.ts), and where its orders stand now, asked with each one's last four.
// 我的: the orders, filtered as a shop app does (all, under way, to review), each with where it
// stands; the shops kept; the reviews written. The carts: every group buy's and shop's cart with
// something in it, what it holds and comes to, the way to checkout, and to empty it.
import { useEffect, useState } from "preact/hooks";
import type { CouponsPage, GiftView, LookPage, MineCard, NewsPage, ShopNews, StampView } from "../../api";
import { BASE } from "../../base";
import { priceCart } from "../../engine/order";
import { fullName } from "../../engine/types";
import { ApiFail, allCarts, BACK_MS, claimedEvery, dropClaimed, getOffer, keepGood, keptCards, keptGoods, lookCoupons, lookGoods, lookMine, markLooked, myOrders, photoUrl, saveCart, shopNews, type Cart, type KeptGood } from "../api";
import { GiftTicket, MyCoupon } from "./Deals";
import { dayText, pickupStage, slotWords, t, whenText } from "../i18n";
import { Good, tilesOf } from "./Good";
import { brandStyle, EmptyArt, Ghosts, IconClock, IconNext, Keep, kindWord, money, priceText, Was, qtyText, TabBar, Toast, TopBar, useLang, useTitle } from "./common";
import { BadgeCheer, BadgeWall, buyerHow, freshBadges, mayCheer, seeBadges, type BadgeView } from "./Badges";
import { SaleTag } from "./Sale";
import { StampCard } from "./Stamps";
import { Stars } from "./Reviews";
import { InstallCard } from "./install";
import { pushCan, PushToggle } from "./push";

type Stage = "cancelled" | "going" | "review" | "done";
const stageOf = (card: MineCard): Stage => (card.status === "cancelled" ? "cancelled" : !card.picked ? "going" : card.mayReview ? "review" : "done");
/** Where an order stands, in a word, as its buyer would put it. */
function standing(card: MineCard, arrived: boolean): string {
  const stage = stageOf(card);
  if (stage === "cancelled") return t("statusCancelled");
  if (stage === "review") return t("stateReview");
  if (stage === "done") return t("stateDone");
  if (card.how === "pickup") return t(pickupStage(card.status, arrived));
  if (card.status === "new") return t("stateNew");
  return t(card.how === "post" ? "statePost" : "stateDelivery");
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
  // MineCard has no arrival flag. Ask once per active offer, never infer arrival from confirmation.
  const [arrived, setArrived] = useState(new Set<string>());
  const [stamps, setStamps] = useState<StampView[]>(last?.stamps ?? []);
  // 店铺券: the coupons shops sent the numbers this phone ordered with
  const [gifts, setGifts] = useState<GiftView[]>(last?.gifts ?? []);
  // 我的勋章 (T75): what this phone's numbers have done; one newly earned is cheered once
  const [badges, setBadges] = useState<BadgeView[]>(last?.badges ?? []);
  const [cheer, setCheer] = useState<BadgeView[] | null>(null);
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
  // A heart can be cleared before the lookup returns. Match against the original request.
  const indexOf = (one: KeptGood) => items.findIndex(item => item.offerId === one.offerId && item.itemId === one.itemId);
  const current = (one: KeptGood) => looked?.goods[indexOf(one)];
  useEffect(() => {
    let active = true;
    if (goods.length)
      lookGoods(items).then(
        (got) => {
          if (!active) return;
          // (what was out and can be had now came back: 到货了, for a few days)
          setGoods(markLooked(keptGoods().map(one => got.goods[indexOf(one)] ?? null)));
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
  const gone = goods.filter(one => current(one) === null);
  async function removeSaved(one: KeptGood, row: HTMLLIElement) {
    keepGood(one, false);
    row.dataset.removing = "";
    await Promise.allSettled(row.getAnimations().map(animation => animation.finished));
    const neighbor = row.nextElementSibling ?? row.previousElementSibling;
    const focus = neighbor?.querySelector<HTMLButtonElement>(".keep") ?? document.getElementById("me-orders");
    setGoods(keptGoods());
    focus?.focus();
  }
  useEffect(() => {
    if (!mine.length) return;
    let active = true;
    lookMine(orders).then(
      (got) => {
        if (!active) return;
        setCards(got.orders);
        const pickups = got.orders.filter(card => card.how === "pickup" && stageOf(card) === "going");
        for (const id of new Set(pickups.map(card => card.offerId))) {
          getOffer(id).then(({ offer }) => {
            if (active && offer.arrived) setArrived(previous => new Set(previous).add(id));
          }, () => undefined);
        }
        setStamps(got.stamps);
        setGifts(got.gifts);
        const earned = got.badges ?? [];
        setBadges(earned);
        const fresh = freshBadges("me", earned);
        if (fresh.length && mayCheer()) {
          seeBadges("me", earned);
          setCheer(fresh);
        }
      },
      () => setFailed(true),
    );
    return () => { active = false; };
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

  const savedFirst = cards !== null && !count("going");
  const saved = goods.length > 0 && (
    <section class="home-block" aria-labelledby="me-goods">
      <h2 class="home-title" id="me-goods">{t("meGoods", { n: goods.length })}</h2>
      <p class="saved-device">{t("savedHere")}</p>
      {goods.length > gone.length && (
        <ul class="saved-list">
          {goods.map(one => {
            const now = current(one);
            if (now === null) return null;
            const name = now ? fullName(now) : one.name;
            const { photo, price, unit } = now ?? one;
            const cheaper = price < one.price;
            const back = now?.left && one.back !== undefined && Date.now() - one.back < BACK_MS;
            let row: HTMLLIElement;
            return (
              <li key={`${one.offerId}:${one.itemId}`} ref={element => { if (element) row = element; }} class="saved-row">
                <a class={now && !now.left ? "good good-out" : "good"} href={`${BASE}/t/${one.offerId}/${one.itemId}`}>
                  <span class="good-pic">
                    {photo ? <img src={photoUrl(photo, true)} alt="" loading="lazy" /> : <span class="good-initial">{[...name][0]}</span>}
                  </span>
                  <span class="good-name">{name}</span>
                  <span class="good-price">{priceText(price, unit)} <Was price={price} compareAt={now?.compareAt ?? null} /></span>
                  {now && <span class="good-shop">{now.shop.name}</span>}
                  {now && (!now.left ? <span class="item-tag">{t("goodSoldOut")}</span> : <SaleTag sale={now.sale} />)}
                  {cheaper ? <span class="item-tag item-tag-deal good-note">{t("goodCheaper", { m: money(one.price - price) })}</span>
                    : back && <span class="item-tag item-tag-back good-note">{t("meBack")}</span>}
                </a>
                <Keep name={name} kept label={t("removeGood", { name })} onKeep={() => void removeSaved(one, row)} />
              </li>
            );
          })}
        </ul>
      )}
      {gone.length > 0 && (
        <p class="hint">
          {t("meGoodsGone", { n: gone.length })}{" "}
          <button
            type="button"
            class="link-btn"
            onClick={() => {
              for (const one of gone) keepGood(one, false);
              setGoods(keptGoods());
            }}
          >
            {t("meGoodsClear")}
          </button>
        </p>
      )}
      {/* 收藏提醒: every good kept here, told when one costs less, goes on sale or is back (push.tsx); one kept later joins by itself */}
      {pushCan() !== "no" && (
        <div class="me-notify">
          <p class="me-notify-line">{t("meGoodsNotifyLine")}</p>
          <PushToggle where={{ kind: "goods", goods: goods.map(({ offerId, itemId }) => ({ offerId, itemId })) }} label={t("meGoodsNotify")} say={setToast} />
        </div>
      )}
    </section>
  );

  return (
    <div class="page page-home page-tabs page-grouped">
      <TopBar />
      <section class="me-head">
        <h1>{t("tabMe")}</h1>
        <p class="hint">{t("meHint")}</p>
      </section>
      {savedFirst && saved}

      <section class="home-block" aria-labelledby="me-orders">
        <h2 class="home-title" id="me-orders" tabIndex={-1}>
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
                      <span class={`chip${stageOf(card) === "review" ? " chip-new" : stageOf(card) === "cancelled" ? " chip-bad" : stageOf(card) === "done" ? " chip-good" : ""}`}>{standing(card, arrived.has(card.offerId))}</span>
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

      {!savedFirst && saved}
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

      {badges.length > 0 && (
        <section class="home-block" aria-labelledby="me-badges">
          <h2 class="home-title" id="me-badges">
            {t("badgesMine")}
            <span class="home-count">{t("badgesCount", { n: badges.filter((badge) => badge.level > 0).length, all: badges.length })}</span>
          </h2>
          <BadgeWall kind="buyer" badges={badges} how={buyerHow} />
        </section>
      )}
      {cheer && <BadgeCheer kind="buyer" fresh={cheer} onClose={() => setCheer(null)} />}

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
function CartCard({ offerId, cart, onEmpty }: { offerId: string; cart: Cart; onEmpty: () => void }) {
  const [page, setPage] = useState(() => getOffer.kept(offerId));
  const [problem, setProblem] = useState<"cartsGone" | "netDown" | "failed" | null>(null);
  const load = () => {
    setProblem(null);
    getOffer(offerId).then(setPage, error => {
      const code = error instanceof ApiFail ? error.code : "failed";
      setProblem(code === "notfound" ? "cartsGone" : code === "network" ? "netDown" : "failed");
    });
  };
  useEffect(load, [offerId]);
  if (problem) {
    return (
      <li class="me-cart">
        <strong>{page ? page.shop.name + " · " + page.offer.title : offerId}</strong>
        <p role="alert">{t(problem)}</p>
        <div class="row">
          <button type="button" class="btn btn-primary btn-sm" onClick={load}>{t("cartsRetry")}</button>
          {problem === "cartsGone" && (
            <button type="button" class="btn btn-quiet btn-sm" onClick={onEmpty}>{t("cartsEmpty")}</button>
          )}
        </div>
      </li>
    );
  }
  if (!page) return <li class="deal-ghost" aria-hidden="true" />;
  const { lines, total, pieces, estimate } = priceCart(page.items, cart, page.deals);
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
        <strong>{estimate && t("estimate") + " "}{money(total)}</strong>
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

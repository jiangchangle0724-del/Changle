// 我的 (/tuan/me) and the carts (/tuan/cart): two of the app's three places along the bottom (TabBar,
// common.tsx), as a phone app has them (Steve 2026-11-30). Nothing here is an account: what this phone
// remembers (src/client/api.ts), and where its orders stand now, asked with each one's last four.
// 我的: the orders still to come, as their tickets (Ticket.tsx, T78), the soonest first; the ones before,
// a line each, those to review first; the shops kept; the reviews written. The carts: what's under way first
// (T113, Steve 2026-12-22: orders, bookings and what's being made, on home before), then every group buy's and shop's cart with
// something in it, what it holds and comes to, the way to checkout, and to empty it.
import { useEffect, useRef, useState } from "preact/hooks";
import type { CouponsPage, GiftView, LookedGood, LookPage, MineCard, NewsPage, ShopGood, ShopNews, StampView } from "../../api";
import { BASE } from "../../base";
import { useLookAgain } from "../back";
import { priceCart } from "../../engine/order";
import { ORDER_RE, tidyOrderCode } from "../../engine/ids";
import { PRESENT_MS } from "../../engine/present";
import { MILLI } from "../../engine/money";
import { fullName } from "../../engine/types";
import { dropPresent, getPresent, myPresents, presentOrdered } from "../presents";
import { keepAccountOrders, allCarts, ApiFail, type Cart, getOffer, keepGood, keptCards, type KeptGood, keptGoods, lookMine, myBookings, myCustoms, myOrders, photoUrl, saveCart, most, seenGoods, setSeen, settle, seatsHere } from "../api";
import { accountOrders, BACK_MS, claimedEvery, dropClaimed, keepStands, LOOK_MAX, lookCoupons, lookGoods, markLooked, shopNews } from "../api-me";
import { signedIn, signInAt } from "../../../../../site/src/lib/door";
import { CartLines } from "./CartLines";
import { GiftTicket, MyCoupon, SpendNudge } from "./Deals";
import { came } from "../came";
import { myParties, orderGoing, partyGoing, underWay } from "../going";
import { dropParty, getParty } from "../parties";
import { dayText, said, t, whenText } from "../i18n";
import { nowish } from "../now";
import { go } from "../nav";
import { Good, tilesOf } from "./Good";
import { brandStyle, EmptyArt, Ghosts, IconNext, IconPeople, initial, Keep, kindWord, money, priceText, qtyText, Stars, TabBar, Toast, TopBar, useLang, useTitle, Was } from "./common";
import { BadgeCheer, BadgeWall, buyerHow, freshBadges, mayCheer, seeBadges, type BadgeView } from "./Badges";
import { SaleTag } from "./Sale";
import { IconPresent, StampCard } from "./Stamps";
import { MineTicket, stageOf, standing, toCome } from "./Ticket";
import { MyBookings, MyNumbers, MySeats } from "./BookCard";
import { MyCustoms } from "./CustomCard";
import { Visits } from "./Visits";
import { InstallCard } from "./install";
import { pushCan, PushToggle } from "./push";

const isAt = (a: { offerId: string; itemId: string }, b: { offerId: string; itemId: string }) => a.offerId === b.offerId && a.itemId === b.itemId;
function inputs() {
  const mine = myOrders();
  const kept = keptCards();
  const goods = keptGoods();
  const seen = seenGoods();
  return {
    mine, kept, goods, seen, claims: claimedEvery(),
    orders: mine.map(({ code, tail }) => ({ code, tail })),
    slugs: kept.map(shop => shop.slug),
    // (one look for the goods kept and those seen)
    items: [...goods, ...seen.filter((one) => !goods.some((other) => isAt(one, other)))].slice(0, LOOK_MAX).map(({ offerId, itemId }) => ({ offerId, itemId })),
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

/** The orders before that 我的 lists at first; the rest at a tap. */
const PAST_SHOWN = 5;

/** One seen lately, as a tile takes it: as it stands now, till then as it was seen. */
const tileOf = (one: KeptGood, now: LookedGood | undefined): ShopGood => {
  const { name, variant, price, compareAt, sale, unit, photo, left } = now ?? { ...one, variant: "", compareAt: null, sale: null, left: true };
  return { id: one.itemId, name, variant, price, compareAt, sale, unit, photo, left, section: "", multi: null, step: MILLI, least: MILLI, most: MILLI };
};

/** 我的. Signed in to changle.ca (下单先登录), the orders its account placed from another phone join this one's. */
export function Me() {
  const [round, setRound] = useState(0);
  // (till they're here, a phone with none of its own has no word on them: it said 还没有订单 first, and then they came, T220)
  const [account, setAccount] = useState<Account>(() => (signedIn() ? "coming" : "here"));
  const askAccount = () => {
    setAccount("coming");
    accountOrders().then(
      (got) => {
        if (keepAccountOrders(got.orders)) setRound((n) => n + 1);
        setAccount("here");
      },
      () => setAccount("failed"),
    );
  };
  useEffect(() => {
    if (signedIn()) askAccount();
  }, []);
  // (looked at again after a while: how its orders stand now)
  useLookAgain(() => setRound((n) => n + 1));
  return <MePage key={round} account={account} onAccount={askAccount} onOrder={() => setRound((n) => n + 1)} />;
}
/** The orders of the account signed in here: on their way, here, or not to be read just then. */
type Account = "coming" | "here" | "failed";

/** 送礼物 (T158): the gifts given from this phone that nobody has taken yet. One taken since is an order, and goes with the others (`onOrder`). */
function MyPresents({ onOrder }: { onOrder: () => void }) {
  const [list] = useState(() => myPresents().filter((one) => one.key && Date.now() - one.at < PRESENT_MS + 86_400_000).slice(0, 6));
  const [stands, setStands] = useState(() => new Map(list.map(({ token }) => [token, getPresent.kept(token)])));
  useEffect(() => {
    for (const { token } of list)
      getPresent(token).then(
        (page) => {
          setStands((was) => new Map(was).set(token, page));
          if (presentOrdered(page)) onOrder();
        },
        (e) => void (e instanceof ApiFail && e.code === "notfound" && dropPresent(token)),
      );
  }, []);
  const waiting = list.filter(({ token }) => (stands.get(token)?.state ?? "wrapped") === "wrapped");
  if (!waiting.length) return null;
  return (
    <section class="home-block" aria-labelledby="me-gifts">
      <h2 class="home-title" id="me-gifts">
        {t("presentMine")}
      </h2>
      <ul class="mine-tickets">
        {waiting.map(({ token, to, shop }) => {
          const page = stands.get(token);
          return (
            <li key={token}>
              <a class="ticket mine-ticket" style={brandStyle(page?.wrap ?? "coral")} href={`${BASE}/g/${token}`}>
                <span class="ticket-day">
                  <IconPresent size={26} />
                </span>
                <span class="mine-ticket-words">
                  <strong class="mine-ticket-shop">{t("presentFor", { name: to })}</strong>
                  <span class="mine-ticket-what">{shop}</span>
                  <span class="mine-ticket-end">
                    <span class={page?.mine?.openedAt ? "chip chip-good" : "chip chip-new"}>{t(page?.mine?.openedAt ? "presentSeen" : "presentWaits")}</span>
                  </span>
                </span>
                <IconNext size={16} />
              </a>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function MePage({ account, onAccount, onOrder }: { account: Account; onAccount: () => void; onOrder: () => void }) {
  useLang();
  useTitle(t("tabMe"));
  const [input] = useState(inputs);
  const { mine, orders, items, kept, slugs } = input;
  const [last] = useState(() => lookMine.kept(orders));
  // (as this phone last saw them, till the answer comes: every one it has a card for, or none)
  const [cards, setCards] = useState<MineCard[] | null>(() => last?.orders ?? (mine.every((one) => one.card) ? mine.map((one) => one.card!) : null));
  const [stamps, setStamps] = useState<StampView[]>(last?.stamps ?? []);
  // 店铺券: the coupons shops sent the numbers this phone ordered with
  const [gifts, setGifts] = useState<GiftView[]>(last?.gifts ?? []);
  // 我的勋章 (T75): what this phone's numbers have done; one newly earned is cheered once
  const [badges, setBadges] = useState<BadgeView[]>(last?.badges ?? []);
  const [cheer, setCheer] = useState<BadgeView[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [allPast, setAllPast] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(timer);
  }, [toast]);
  // the goods kept and those seen, and how they stand now (a gone one: null)
  const [goods, setGoods] = useState(input.goods);
  const [seen, putSeen] = useState(input.seen);
  // (最近看过 cleared, T177: said, and put back at a tap)
  const [wiped, setWiped] = useState<KeptGood[] | null>(null);
  const wipe = (left: KeptGood[], was: KeptGood[] | null) => {
    setSeen(left);
    putSeen(left);
    setWiped(was);
  };
  useEffect(() => {
    if (!wiped) return;
    const timer = setTimeout(() => setWiped(null), 5000);
    return () => clearTimeout(timer);
  }, [wiped]);
  const [looked, setLooked] = useState<LookPage | null>(() => lookGoods.kept(items));
  // A heart can be cleared before the lookup returns. Match against the original request.
  const indexOf = (one: KeptGood) => items.findIndex(item => isAt(item, one));
  const current = (one: KeptGood) => looked?.goods[indexOf(one)];
  useEffect(() => {
    let active = true;
    if (items.length)
      lookGoods(items).then(
        (got) => {
          if (!active) return;
          // (what was out and can be had now came back: 到货了, for a few days)
          if (goods.length) setGoods(markLooked(keptGoods().map(one => got.goods[indexOf(one)] ?? null)));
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
  // 最近看过 (T177): as they stand now; what's gone isn't there, nor what's among the goods kept, on this same page
  const lately = seen.flatMap((one) => {
    const now = current(one);
    return now === null || goods.some((other) => isAt(one, other)) ? [] : [{ one, now }];
  });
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
        keepStands(got.orders);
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
  const going = toCome(cards ?? []);
  // (nothing ordered, but a time booked or something made: no "nothing here yet")
  const elsewhere = !mine.length && myBookings().length + seatsHere().length + myCustoms().length > 0;
  // (to review first, then the latest)
  const past = (cards ?? []).filter((card) => stageOf(card) !== "going").sort((a, b) => Number(b.mayReview) - Number(a.mayReview) || b.createdAt - a.createdAt);
  // 集点卡: the cards with coupons to use first; a shop this phone ordered from with two numbers shows which is which
  const cardsShown = [...stamps].sort((a, b) => b.rewards - a.rewards);
  const twice = (slug: string) => stamps.filter((card) => card.shop.slug === slug).length > 1;
  // (店铺券's bell: one a shop, for the number of its latest order)
  const promos = new Map<string, { code: string; tail: string; name: string }>();
  for (const { shop, code } of cards ?? []) {
    const tail = mine.find(one => one.code === code)?.tail;
    if (tail && !promos.has(shop.slug)) promos.set(shop.slug, { code, tail, name: shop.name });
  }
  const reviewed = (cards ?? []).filter((card) => card.stars !== null);

  const savedFirst = cards !== null && !going.length;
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
                    {photo ? <img src={photoUrl(photo, true)} alt="" loading="lazy" /> : <span class="good-initial">{initial(name)}</span>}
                  </span>
                  <span class="good-name">{name}</span>
                  <span class="good-price">{priceText(price, unit)} <Was price={price} compareAt={now?.compareAt ?? null} /></span>
                  {now && <span class="good-shop">{now.shop.demo ? `${now.shop.name} · ${t("topExample")}` : now.shop.name}</span>}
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
    <div class="page page-home page-tabs page-grouped page-room page-mid">
      <TopBar at="me" />
      <section class="me-head">
        <h1>{t("tabMe")}</h1>
        <p class="hint">{t(signedIn() ? "meIn" : "meHint")}</p>
        {!signedIn() && <a class="btn btn-quiet btn-sm" href={signInAt(`${BASE}/me`)}>{t("meSignIn")}</a>}
      </section>
      {savedFirst && saved}
      <MyNumbers />
      <MyPresents onOrder={onOrder} />
      <MyBookings />
      <MySeats />
      <MyCustoms />
      <Visits />

      {!elsewhere && ((failed && !cards) || cards === null || going.length > 0 || !past.length) ? (
        <section class="home-block" aria-labelledby="me-orders">
          <h2 class="home-title" id="me-orders" tabIndex={-1}>
            {t(going.length ? "meGoing" : "myOrders")}
            {going.length > 1 && <span class="home-count">{going.length}</span>}
          </h2>
          {cards === null && failed ? (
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
          ) : cards === null || (!mine.length && account === "coming") ? (
            <Ghosts kind="list" />
          ) : !mine.length && account === "failed" ? (
            <div class="row center" role="alert">
              <p class="problem">{t("meAccountFailed")}</p>
              <button type="button" class="btn btn-quiet btn-sm" onClick={onAccount}>
                {t("retry")}
              </button>
            </div>
          ) : going.length === 0 ? (
            <div class="me-none">
              <EmptyArt />
              <p class="hint">{t("meNone")}</p>
              <a class="btn btn-quiet" href={`${BASE}/`}>
                {t("toLook")}
              </a>
            </div>
          ) : (
            <>
              <ul class="mine-tickets">
                {going.map((card) => (
                  <li key={card.code}>
                    <MineTicket card={card} />
                  </li>
                ))}
              </ul>
              {/* all of this phone's orders under way, told as they move (push.tsx): new ones join by themselves */}
              {pushCan() !== "no" && (
                <div class="me-notify">
                  <p class="me-notify-line">{t("meNotifyLine")}</p>
                  <PushToggle where={{ kind: "mine", orders: going.flatMap((card) => mine.filter((one) => one.code === card.code).map(({ code, tail }) => ({ code, tail }))) }} label={t("meNotify")} say={setToast} />
                </div>
              )}
            </>
          )}
        </section>
      ) : null}

      {past.length > 0 && (
        <section class="home-block" aria-labelledby={going.length ? "me-past" : "me-orders"}>
          <h2 class="home-title" id={going.length ? "me-past" : "me-orders"} tabIndex={-1}>
            {t(going.length ? "mePast" : "myOrders")}
          </h2>
          <ul class="me-past">
            {past.slice(0, allPast ? past.length : PAST_SHOWN).map((card) => (
              <li key={card.code} style={brandStyle(card.shop.color)}>
                <a class="me-order" href={`${BASE}/o/${card.code}`}>
                  <span class="store-logo me-order-logo" aria-hidden="true">
                    {card.shop.logo ? <img src={photoUrl(card.shop.logo, true)} alt="" decoding="async" /> : initial(card.shop.name)}
                  </span>
                  <span class="me-order-words">
                    <strong>{card.shop.name}</strong>
                    <span class="hint">
                      {t("cartCount", { n: card.pieces })} · {money(card.due)} · {dayText(card.createdAt)}
                    </span>
                    <span class="me-order-end">
                      <span class={stageOf(card) === "review" ? "me-state me-state-review" : stageOf(card) === "cancelled" ? "me-state me-state-bad" : "me-state"}>{standing(card)}</span>
                      {card.told && <span class="chip chip-new">{t("talkNew")}</span>}
                      <span class="code">{card.code}</span>
                    </span>
                  </span>
                  {!card.mayReview && <IconNext size={16} />}
                </a>
                {card.mayReview && (
                  <a class="btn btn-primary btn-sm" href={`${BASE}/o/${card.code}`}>
                    {t("meReviewIt")}
                  </a>
                )}
              </li>
            ))}
          </ul>
          {past.length > PAST_SHOWN && !allPast && (
            <button type="button" class="btn btn-quiet btn-block" onClick={() => setAllPast(true)}>
              {t("mePastAll", { n: past.length })}
            </button>
          )}
        </section>
      )}

      {!savedFirst && saved}
      {lately.length > 0 && (
        <section class="home-block" aria-labelledby="me-seen">
          <div class="row-between">
            <h2 class="home-title" id="me-seen">
              {t("seenTitle")}
            </h2>
            <button type="button" class="link-btn" onClick={() => wipe([], seen)}>
              {t("searchClear")}
            </button>
          </div>
          <ul class="goods goods-row goods-seen">
            {lately.map(({ one, now }) => (
              <Good
                key={`${one.offerId}:${one.itemId}`}
                good={tileOf(one, now)}
                offerId={one.offerId}
                shop={now && said(now.shop.name)}
                aside={now?.shop.demo && t("topExample")}
                note={now?.left && now.price < one.price ? t("seenCheaper", { m: money(one.price - now.price) }) : undefined}
              />
            ))}
          </ul>
        </section>
      )}
      <InstallCard say={setToast} />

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
            <div key={code} class="me-notify" role="group" aria-label={name}>
              <p class="me-notify-line">{name}</p>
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
              <MyCoupon key={`${offer.offerId}:${coupon.code}`} offer={offer} coupon={coupon} now={nowish()} />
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
                    {shop.logo ? <img src={photoUrl(shop.logo, true)} alt="" decoding="async" /> : initial(shop.name ?? shop.slug)}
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

      <FindOrder />
      <p class="foot">
        <a class="link-btn" href={`${BASE}/privacy`}>{t("privacyLink")}</a>
      </p>
      <Toast
        text={wiped ? t("cleared") : toast}
        action={wiped ? t("undo") : undefined}
        onAction={() => wiped && wipe(wiped, null)}
      />
      <TabBar at="me" />
    </div>
  );
}

/** One cart as its card shows it: whose it is, in the shop's color, what it holds, to change there and then, what it comes to and the way to checkout. */
function CartCard({ offerId, cart, onCart }: { offerId: string; cart: Cart; onCart: (cart: Cart) => void }) {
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
            <button type="button" class="btn btn-quiet btn-sm" onClick={() => onCart({})}>{t("cartsEmpty")}</button>
          )}
        </div>
      </li>
    );
  }
  if (!page) return <li class="deal-ghost" aria-hidden="true" />;
  const { lines, left, total, pieces, estimate } = priceCart(page.items, cart, page.deals);
  const open = page.offer.state === "open";
  const store = page.offer.kind === "store";
  return (
    <li class="me-cart" style={brandStyle(page.shop.look.color)}>
      <a class="me-cart-head" href={store ? `${BASE}/s/${page.shop.slug}` : `${BASE}/t/${offerId}`}>
        <span class="store-logo me-cart-logo" aria-hidden="true">
          {page.shop.look.logo ? <img src={photoUrl(page.shop.look.logo, true)} alt="" decoding="async" /> : initial(page.shop.name)}
        </span>
        <span class="me-cart-who">
          <strong>{page.shop.name}</strong>
          {!store && <span class="hint">{page.offer.title}</span>}
        </span>
        <span class="me-cart-count">{t("cartCount", { n: pieces })}</span>
        <IconNext size={16} />
      </a>
      <CartLines
        lines={lines}
        mostOf={(item) => most(item, 0)}
        onQty={(item, qty) => {
          const next = { ...cart };
          const fit = settle(item, qty, 0);
          if (fit > 0) next[item.id] = fit;
          else delete next[item.id];
          onCart(next);
        }}
      />
      {open && <SpendNudge deals={page.deals} goods={left} />}
      <div class="row-between">
        <button type="button" class="link-btn" onClick={() => onCart({})}>
          {t("cartsEmpty")}
        </button>
        <div class="me-cart-pay">
          <strong>
            {estimate && t("estimate") + " "}
            {money(total)}
          </strong>
          {open ? (
            <a class="btn btn-primary" href={`${BASE}/t/${offerId}?go=checkout`}>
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

/** The orders asked about, and the tickets shown over a cart with something in it (the rest a tap away). */
const TICKETS_LOOKED = 12;
const TICKETS_SHOWN = 2;

/** This phone's orders still to come (T113: on home before), as their tickets, the soonest first. Drawn at once from what the phone last saw of them. */
function OrdersGoing({ short, onLooked }: { short: boolean; onLooked: () => void }) {
  const [open] = useState(() => myOrders().filter(({ card }) => !card || orderGoing(card)).slice(0, TICKETS_LOOKED).map(({ code, tail, card }) => ({ code, tail, card })));
  const [cards, setCards] = useState(() => open.flatMap(({ card }) => card ?? []));
  const [all, setAll] = useState(false);
  useEffect(() => {
    if (!open.length) return;
    let active = true;
    lookMine(open.map(({ code, tail }) => ({ code, tail }))).then((got) => {
      keepStands(got.orders);
      if (!active) return;
      setCards(got.orders);
      onLooked();
    }, () => undefined);
    return () => {
      active = false;
    };
  }, []);
  const going = toCome(cards);
  if (!going.length) return null;
  const shown = short && !all ? going.slice(0, TICKETS_SHOWN) : going;
  return (
    <section class="home-block" aria-labelledby="cart-going">
      <h2 class="home-title" id="cart-going">
        {t("meGoing")}
        {shown.length < going.length ? (
          <button type="button" class="link-btn" onClick={() => setAll(true)}>
            {t("mineAll", { n: going.length })}
          </button>
        ) : (
          going.length > 1 && <span class="home-count">{going.length}</span>
        )}
      </h2>
      <ul class="mine-tickets">
        {shown.map((card) => (
          <li key={card.code}>
            <MineTicket card={card} />
          </li>
        ))}
      </ul>
    </section>
  );
}

export function Carts() {
  // (looked at again after a while: how what's under way stands now)
  const [round, setRound] = useState(0);
  useLookAgain(() => setRound((n) => n + 1));
  return <CartsPage key={round} />;
}

/** 一起点 (T169): the orders this phone fills with others, still open; and what it owes whoever paid for one. */
function MyParties() {
  const [list, setList] = useState(() => myParties().filter((one) => partyGoing(one)));
  useEffect(() => {
    if (!list.length) return;
    const again = () => setList(myParties().filter((one) => partyGoing(one)));
    void Promise.all(list.map(({ token }) => getParty(token).catch((e) => void (e instanceof ApiFail && e.code === "notfound" && dropParty(token))))).then(again);
  }, []);
  if (!list.length) return null;
  return (
    <section class="home-block" aria-labelledby="cart-parties">
      <h2 class="home-title" id="cart-parties">
        {t("togMine")}
      </h2>
      <ul class="mine-tickets">
        {list.map(({ token, host, by, shop, color, state, owe }) => (
          <li key={token}>
            <a class="ticket mine-ticket" style={brandStyle(color)} href={`${BASE}/p/${token}`}>
              <span class="ticket-day">
                <IconPeople size={26} />
              </span>
              <span class="mine-ticket-words">
                <strong class="mine-ticket-shop">{shop}</strong>
                <span class="mine-ticket-what">{host ? t("togYours") : t("togTheirs", { name: by })}</span>
                <span class="mine-ticket-end">
                  <span class={state === "open" ? "chip chip-new" : "chip chip-good"}>{t(state === "open" ? "togFilling" : "togOrdered")}</span>
                  {owe > 0 && <strong class="mine-ticket-due">{money(owe)}</strong>}
                </span>
              </span>
              <IconNext size={16} />
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}

function CartsPage() {
  useLang();
  useTitle(t("tabCart"));
  const [carts, setCarts] = useState(allCarts);
  const [going, setGoing] = useState(() => underWay() > 0);
  // (emptied, by its last − or all at once: said, and put back at a tap)
  const [undo, setUndo] = useState<{ offerId: string; cart: Cart } | null>(null);
  useEffect(() => {
    if (!undo) return;
    const timer = setTimeout(() => setUndo(null), 5000);
    return () => clearTimeout(timer);
  }, [undo]);
  const keep = (offerId: string, cart: Cart) => {
    saveCart(offerId, cart);
    setCarts(allCarts());
  };
  return (
    <div class="page page-home page-tabs page-grouped page-room page-mid">
      <TopBar at="cart" />
      <section class="me-head">
        <h1>{t("tabCart")}</h1>
        {/* (T131: why there's a 去结算 for each) */}
        {carts.length > 1 && <p>{t("eachPaid")}</p>}
      </section>
      {/* 进行中的 (T113): what's ordered, booked or being made, over what isn't ordered yet */}
      <MyNumbers />
      <MyParties />
      <OrdersGoing short={carts.length > 0} onLooked={() => setGoing(underWay() > 0)} />
      <MyBookings />
      <MyCustoms />
      {carts.length > 0 ? (
        <section class="home-block" aria-labelledby={going ? "cart-in" : undefined} aria-label={going ? undefined : t("tabCart")}>
          {going && (
            <h2 class="home-title" id="cart-in">
              {t("cartsIn")}
            </h2>
          )}
          <ul class="me-orders">
            {carts.map(({ offerId, cart }) => (
              <CartCard
                key={offerId}
                offerId={offerId}
                cart={cart}
                onCart={(next) => {
                  keep(offerId, next);
                  setUndo(Object.keys(next).length ? null : { offerId, cart });
                }}
              />
            ))}
          </ul>
        </section>
      ) : going ? (
        <div class="cart-empty">
          <p class="hint">{t("cartsNone")}</p>
          <a class="btn btn-quiet btn-sm" href={`${BASE}/`}>
            {t("toLook")}
          </a>
        </div>
      ) : (
        <div class="me-none">
          <EmptyArt />
          <p class="hint">{t("cartsNone")}</p>
          <a class="btn btn-quiet" href={`${BASE}/`}>
            {t("toLook")}
          </a>
        </div>
      )}
      <FindOrder />
      <Toast
        text={undo && t("cleared")}
        action={t("undo")}
        onAction={() => {
          if (undo) keep(undo.offerId, undo.cart);
          setUndo(null);
        }}
      />
      <TabBar at="cart" />
    </div>
  );
}

/** 用订单号查单: an order placed from another phone, by its code; a quiet link until it's wanted. */
function FindOrder() {
  const [finding, setFinding] = useState(false);
  return finding ? (
    <FindForm />
  ) : (
    <button type="button" class="link-btn home-find" onClick={() => setFinding(true)}>
      {t("findOrder")}
    </button>
  );
}
function FindForm() {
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

/** A kept shop's news: who, what's new in a line, its new goods in a row, its new group buys. */
function News({ shop }: { shop: ShopNews }) {
  const what = [shop.goods.length ? t("meNewGoods", { n: shop.goods.length }) : "", shop.offers.length ? t("meNewOffers", { n: shop.offers.length }) : ""].filter(Boolean).join(" · ");
  return (
    <article class="news-shop">
      <a class="news-head" href={`${BASE}/s/${shop.slug}`} style={brandStyle(shop.color)}>
        <span class="store-logo news-logo" aria-hidden="true">
          {shop.logo ? <img src={photoUrl(shop.logo, true)} alt="" decoding="async" /> : initial(shop.name)}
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

came("me", { Carts, Me, warmMe });

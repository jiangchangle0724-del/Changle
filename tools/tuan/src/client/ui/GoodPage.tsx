import { fetched } from "../again";
import { track } from "../track";
// A good's own page (/tuan/t/<group buy>/<good>), as a shop's product page is on Shopify or Taobao:
// its pictures edge to edge, what it is and costs, its options, how it gets to the buyer, what
// buyers who had it say, how many orders had it, and the rest of the group buy's goods. Its link can
// be sent on by itself: the card it becomes has its picture and price (src/server/worker.ts). The
// cart, the weight picker and checkout are its group buy's (Offer.tsx OfferView), so whatever is
// added here is in that group buy's cart, and the bar along the bottom is that cart's.
import type { ComponentChildren } from "preact";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "preact/hooks";
import type { GoodTalk, OfferPage, PublicItem, PublicQuestion, ShopGood } from "../../api";
import { BASE } from "../../base";
import { lineAmount } from "../../engine/money";
import { fullName, weighed } from "../../engine/types";
import { QUESTION_MAX } from "../../engine/questions";
import { ApiFail, askQuestion, getHome, getShop, keepGood, keptGoods, photoUrl, seeGood } from "../api";
import { came } from "../came";
import { useHalfway } from "../halfway";
import { keptToo } from "./push";
import { amountOf, leftText, packPrice, said, soldWords, t, whenText } from "../i18n";
import { multiText, Perks } from "./Deals";
import { SaleBand } from "./Sale";
import { DemoBanner } from "./ShopParts";
import { Good, tilesOf } from "./Good";
import { Mini } from "./Mini";
import { BuyerShots, Rating, ReviewItem } from "./Reviews";
import { pickupMatch } from "../../engine/areas";
import { timesFor } from "../../engine/days";
import { daysLeft, daysOf } from "./Days";
import { NextOne } from "./Opens";
import { ReportDoor } from "./ReportDoor";
import { ShareDoor } from "./ShareDoor";
import { firstFree, Slip } from "./Slip";
import { usePickup } from "./Ways";
import { WaitButton } from "./Wait";
import { OfferView } from "./Offer";
import { Allergens, brandStyle, IconCheck, IconClock, IconNext, initial, Keep, KindIcon, kindWord, money, Note, Price, priceSuffix, priceText, qtyText, Roll, Sheet, SmallPicture, Stepper, TopBar, Translated, useTurned, Was } from "./common";

/** Orders a good needs before its page says how many it has had. */
const SOLD_FROM = 3;
/** Of the rest of the group buy's goods, how many go along the foot of the page. */
const MORE_MAX = 10;


export interface GoodPageProps {
  page: OfferPage;
  item: PublicItem;
  /** what buyers who had it say (null until it's come, or if it doesn't) */
  talk: GoodTalk | null;
  /** …and it's still on its way */
  talkDue: boolean;
  /** taking orders now; this one can't be had now */
  open: boolean;
  gone: boolean;
  /** no day that can be booked has it: all are full, or its days aren't open yet (ui/Days.tsx) */
  noDay: "full" | "later" | null;
  /** how much of it is in the cart; whether one more step fits */
  qty: number;
  canMore: boolean;
  /** what the state line says, and under it when orders aren't taken */
  stateLine: string;
  shutLine: string;
  /** its options to choose from, and how far its case has got (Offer.tsx's) */
  options: ComponentChildren;
  caseBar: ComponentChildren;
  /** the cart: how many things, what they come to, whether by weight some of it is a guess */
  pieces: number;
  total: number;
  estimate: boolean;
  /** the rest of the group buy's goods, as tiles take them (each to its own page, as home's are) */
  more: ShopGood[];
  onAdd: () => void;
  onLess: () => void;
  onPick: () => void;
  onCart: () => void;
  /** `now`: 立即购买, which goes straight there */
  onCheckout: (now: boolean) => void;
  onHow: () => void;
  /** 到货告诉我: the page's toast, and it's there after all */
  say: (text: string) => void;
  onBack: () => void;
  /** the sheets and the toast, which are the group buy's */
  children: ComponentChildren;
}

export function GoodPage(props: GoodPageProps) {
  const { page, item, talk, talkDue, open, gone, noDay, qty } = props;
  const pickup = usePickup();
  // (another of its options picked: what's in that pack lights up)
  const turned = useTurned(item.id);
  // (哪几天有 and 每天最多做几份, T155, T156: its times are those of the days it can be had)
  const least = { ...item, want: item.least };
  const slots = page.slots && timesFor(page.slots, [least]);
  const soonest = firstFree(slots);
  const thatDay = !pickup.filter.day || timesFor([{ day: pickup.filter.day }], [least]).length > 0;
  const few = open && !noDay && page.slots ? daysLeft(page.slots, item) : "";
  const match = thatDay ? pickupMatch({ ...page.offer, points: page.points, rules: page.rules, slots, inStock: !gone }, pickup.filter, page.now) : null;
  // Checkout supplies the time. Only the directory carries remaining capacity.
  // A direct link can show the good straight away while that count arrives.
  const { slug } = page.shop;
  const offerId = page.offer.id;
  const [directory, setDirectory] = useState(() => getShop.kept(slug) ?? getHome.kept());
  const scheduled = !!match?.slot;
  useEffect(() => {
    if (!scheduled) return;
    let current = true;
    getShop(slug).then(shop => { if (current) setDirectory(shop); }, () => undefined);
    return () => { current = false; };
  }, [slug, scheduled]);
  if (match?.slot) {
    const { at, end } = match.slot;
    const exact = directory?.windows?.[offerId]?.times?.find(slot => slot.at === at && slot.end === end);
    if (exact) match.slot = exact;
  }
  const [seen, setSeen] = useState(0);
  const name = fullName(item);
  const here = { offerId: page.offer.id, itemId: item.id, name, photo: item.photo, price: item.price, unit: item.unit };
  useEffect(() => {
    track({ kind: "view", page: "good", shop: page.shop.slug, offer: page.offer.id, item: item.id });
  }, [item.id]);
  // (最近看过, T177: on this phone alone; noted as it's drawn, since whoever chose one may step straight back)
  useLayoutEffect(() => seeGood(here, page.items.filter((one) => one.name === item.name && one.section === item.section).map((one) => one.id)), [item.id]);
  // kept on this phone (我的 lists it), and what it cost then: cheaper now, it says so
  const [saved, setSaved] = useState(keptGoods);
  const kept = saved.find((one) => one.offerId === page.offer.id && one.itemId === item.id) ?? null;
  const cheaper = kept && item.price < kept.price ? kept.price - item.price : 0;
  const pictures = item.photo ? [item.photo, ...item.photos] : [];
  const store = page.offer.kind === "store";
  const nameRef = useRef<HTMLHeadingElement>(null);
  const skew = useMemo(() => page.now - Date.now(), [page.now]);
  const stateLine = open && !store
    ? `${t("orderBefore", { when: whenText(page.offer.closesAt) })} · ${t("closesIn", { left: leftText(page.offer.closesAt - Date.now() - skew) })}`
    : props.stateLine;
  const shopHref = `${BASE}/s/${page.shop.slug}`;
  const byWeight = weighed(item.unit);
  const link = `${location.origin}${BASE}/t/${page.offer.id}/${item.id}`;
  // (nobody has said or asked anything of it yet: one line says both, not two empty panels)
  const quiet = talk !== null && !talk.count && !talk.questionCount;
  // (a good with options is one tile; this one's own aren't among the rest)
  const tiles = tilesOf(props.more, (good) => `${good.section}\n${good.name}`).slice(0, MORE_MAX);
  const dock = open && (!noDay || qty > 0 || props.pieces > 0);
  const canBuy = open && !gone && !noDay && qty === 0;
  const buyNow = () => {
    props.onAdd();
    props.onCheckout(true);
  };
  return (
    <>
    {page.shop.demo && <DemoBanner slug={page.shop.slug} />}
    <div class={dock ? "page page-cover page-good page-room page-with-dock" : "page page-cover page-good page-room"}>
      <TopBar>
        <ShareDoor
          name={said(name)}
          by={said(page.shop.name)}
          link={link}
          price={priceText(item.price, item.unit)}
          photo={item.photo}
          color={page.shop.look.color}
          page="good"
          parts={({ goodFlyer }) => goodFlyer({ good: item, shop: page.shop, stars: talk?.stars, closesAt: store || !open ? null : page.offer.closesAt, points: page.points, rules: page.rules, link, from: "friend" })}
        />
      </TopBar>
      <Mini of={nameRef} title={name} />
      {/* all of each picture, edge to edge, on a blur of itself; more than one, a row to swipe through. (On a computer it stays
          in sight beside the words, as far as they go: T248.) */}
      <div class="detail-side">
      <div class="detail-media">
        {pictures.length ? (
          <div class="gallery-track" role="group" aria-label={name} tabIndex={pictures.length > 1 ? 0 : undefined} onScroll={(event) => setSeen(Math.round(event.currentTarget.scrollLeft / Math.max(1, event.currentTarget.clientWidth)))}>
            {pictures.map((id, at) => (
              <div key={id} class="look-frame detail-slide" style={{ "--look-bg": `url("${photoUrl(id, true)}")` }}>
                <SmallPicture id={id} />
                <img class="look-photo detail-photo" fetchpriority={at ? "low" : "high"} src={photoUrl(id, false)} alt={pictures.length > 1 ? t("pictureOf", { name, n: at + 1, of: pictures.length }) : name} decoding="async" loading={at ? "lazy" : undefined} />
              </div>
            ))}
          </div>
        ) : (
          <div class="detail-slide detail-plain" style={brandStyle(page.shop.look.color)} aria-hidden="true">
            <KindIcon kind={page.shop.kind} size={80} />
          </div>
        )}
        {pictures.length > 1 && (
          <span class="gallery-count" aria-hidden="true">
            {Math.min(seen, pictures.length - 1) + 1}/{pictures.length}
          </span>
        )}
      </div>
      </div>

      {/* (on a computer beside its pictures: T99) */}
      <div class="room-main">
      <section class="detail-info">
        <h1 class="detail-name" ref={nameRef}>
          {item.name}
        </h1>
        <p class="item-price detail-price">
          <strong>
            <Price cents={item.price} />
          </strong>
          <span key={item.id} class={item.pack ? "pack-line" : undefined} data-new={turned}>{item.pack ? packPrice(item.unit, item.pack) : priceSuffix(item.unit)}</span>
          <Was price={item.price} compareAt={item.compareAt} tag={!gone} />
          {!gone && item.multi && <span class="item-tag item-tag-deal">{multiText(item.multi)}</span>}
          {gone && <span class="item-tag item-tag-warn">{t(item.daily ? "soldOutToday" : "soldOut")}</span>}
          {item.days && <span class="item-tag">{daysOf(item)}</span>}
          {!gone && noDay === "full" && <span class="item-tag item-tag-warn">{t("daysFull")}</span>}
          {!gone && item.daily && <span class="item-tag">{t("dailyEach", { n: amountOf(item.unit, item.daily) })}</span>}
          {(item.ordered ?? 0) >= SOLD_FROM && <span class="item-sold">{t("soldTile", { n: soldWords(item.ordered ?? 0) })}</span>}
        </p>
        {/* (why it costs that, and how long it does) */}
        <SaleBand sale={item.sale} />
        {gone && open && item.daily && <p class="hint">{t("dailyAgain", { n: amountOf(item.unit, item.daily) })}</p>}
        {/* what it is, in its shop's words, before anything else to do with it */}
        {item.detail && <Note text={item.detail} />}
        {item.allergens && <Allergens text={item.allergens} />}
        <Translated of={[item.name, item.variant, item.detail, item.allergens]} />
        {!match && pickup.active && <p class="hint">{t("noPickupMatch")}</p>}
        {props.options}
        <Slip points={page.points} rules={page.rules} slot={match?.slot ?? soonest} onOpen={props.onHow} />
        {open && noDay && <p class="hint">{t(noDay === "full" ? "daysFullHint" : "daysNotYet")}</p>}
        {few && <p class="hint">{few}</p>}
        <div class="row-between">
          {/* whose it is, and what's said of them (the shop's own stars: this good's reviews are below) */}
          <a class="detail-by" href={shopHref} style={brandStyle(page.shop.look.color)} data-back>
            <span class="store-logo" aria-hidden="true">
              {page.shop.look.logo ? <img src={photoUrl(page.shop.look.logo, true)} alt="" decoding="async" /> : initial(page.shop.name)}
            </span>
            <span class="detail-by-what">
              <strong>
                {page.shop.name}
                <IconNext size={14} />
              </strong>
              <span class="detail-meta">
                {!talkDue && (
                  <span>
                    {talk && talk.count > 0 && <Rating stars={talk.stars} count={talk.count} />}
                    {kindWord(page.shop.kind)}
                  </span>
                )}
              </span>
            </span>
          </a>
          <div class="detail-acts">
            <Keep
              key={item.id}
              name={name}
              kept={kept !== null}
              label={t("keepGood", { name })}
              onKeep={(keep) => {
                setSaved(keepGood(here, keep));
                // (收藏提醒 on: this one joins it, or leaves)
                void keptToo({ offerId: page.offer.id, itemId: item.id }, keep);
              }}
            />
          </div>
        </div>
        <Perks offerId={page.offer.id} coupons={page.coupons} deals={page.deals} />
        {cheaper > 0 && <p class="save-nudge">{t("goodCheaper", { m: money(cheaper) })}</p>}
        {qty > 0 && open && (
          <div class="detail-buy">
            <span class="hint">{t("goodInCart")}</span>
            {byWeight ? (
              <button type="button" class="btn btn-quiet btn-sm" onClick={props.onPick}>
                {t("changeWeight", { qty: qtyText(item.unit, qty) })}
              </button>
            ) : (
              <Stepper text={qtyText(item.unit, qty)} lessLabel={t("less", { name })} moreLabel={t("more", { name })} onLess={props.onLess} onMore={props.onAdd} canMore={props.canMore} />
            )}
          </div>
        )}
        {/* (a shop's own goods can be had any day: when is said above) */}
        {(!store || !open) && (
          <p class={`state ${open ? "state-open" : "state-shut"}`}>
            <IconClock />
            {stateLine}
          </p>
        )}
        {!open && <p class="hint">{props.shutLine}</p>}
        {!open && page.next && <NextOne offerId={page.offer.id} next={page.next} say={props.say} />}
        {!store && (
          <a class="link-btn detail-group" href={`${BASE}/t/${page.offer.id}`}>
            {t("goodGroup", { title: page.offer.title })}
          </a>
        )}
      </section>

      {/* the way to have it: along the foot of a phone, under what it is on a computer */}
      {dock && (
        <div class="dock dock-ink">
          {props.pieces > 0 && (
            <button type="button" class="dock-cart" aria-label={`${t("cartCount", { n: props.pieces })} ${props.estimate ? `${t("estimate")} ` : ""}${money(props.total)}`} onClick={props.onCart}>
              <span class="dock-count">
                <Roll text={t("cartCount", { n: props.pieces })} />
              </span>
              <span class="dock-total">
                <Roll text={`${props.estimate ? `${t("estimate")} ` : ""}${money(props.total)}`} />
              </span>
            </button>
          )}
          {qty === 0 && gone ? (
            <WaitButton key={item.id} offerId={page.offer.id} item={item} say={props.say} onKept={() => setSaved(keptGoods())} onBack={props.onBack} />
          ) : qty === 0 && !noDay ? (
            <button type="button" class={props.pieces > 0 ? "btn btn-primary" : canBuy ? "btn btn-quiet detail-add" : "btn btn-primary detail-add"} onClick={byWeight ? props.onPick : props.onAdd}>
              {byWeight ? t("pickWeight") : t("addToCart", { m: money(lineAmount(item.price, item.least)) })}
            </button>
          ) : (
            <button type="button" class="btn btn-primary" onClick={() => props.onCheckout(false)}>
              {t("checkout")}
            </button>
          )}
          {canBuy && (
            <button type="button" class={props.pieces ? "btn btn-quiet" : "btn btn-primary detail-buy-now"} onClick={buyNow}>
              {t("buyNow")}
            </button>
          )}
        </div>
      )}

      {/* 套餐: each of what's in it and how many, for the chosen option (src/engine/meal.ts) */}
      {item.meal?.length ? (
        <section class="panel">
          <h2 class="panel-title">{t("mealTitle")}</h2>
          <ul class="meal-list">
            {item.meal.map((line, at) => (
              <li key={`${at}:${line.name}`}>
                <span>{line.name}</span>
                <span class="meal-qty">×{line.qty}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      {props.caseBar}

      {/* 大家晒的图: the pictures in its reviews, before the reviews */}
      {talk && (talk.shots?.length ?? 0) > 0 && <BuyerShots reviews={talk.shots} count={talk.shotCount} />}

      {!quiet && <section class="panel" id="good-reviews">
        <div class="row-between">
          <h2 class="panel-title">{t("goodReviews")}</h2>
          {talk && <Rating stars={talk.stars} count={talk.count} />}
        </div>
        {page.shop.demo && talk && talk.count > 0 && <p class="hint">{t("reviewsDemo")}</p>}
        {talkDue ? (
          <div class="ghosts" role="status" aria-busy="true" aria-label={t("loading")} data-waiting>
            <span class="ghost ghost-short" />
            <span class="ghost ghost-title" />
            <span class="ghost ghost-line" />
          </div>
        ) : !talk ? (
          <a class="link-btn" href={`${shopHref}#reviews`}>{t("goodVisitShop")}</a>
        ) : talk.reviews.length ? (
          <ul class="reviews">
            {talk.reviews.map((review) => (
              <ReviewItem key={`${review.at}:${review.name}`} review={review} />
            ))}
          </ul>
        ) : <p class="hint">{t(talk.count ? "goodReviewOthers" : "goodReviewFirst")}</p>}
        {talk && talk.count > talk.reviews.length && (
          <a class="btn btn-quiet btn-block" href={`${shopHref}#reviews`}>
            {t("goodShopReviews", { n: talk.count })}
          </a>
        )}
      </section>}

      {/* 问大家: what's been asked about it and answered, and a question of one's own */}
      {!talkDue && <AskPanel offerId={page.offer.id} itemId={item.id} name={name} talk={talk} quiet={quiet} demo={page.shop.demo} />}

      </div>

      {!talkDue && tiles.length > 0 && (
        <section class="detail-more">
          <h2 class="section-title">{t(store ? "goodMoreShop" : "goodMoreGroup")}</h2>
          <ul class={tiles.length > 2 ? "goods goods-row" : "goods"}>
            {tiles.map(({ good, options }) => (
              <Good key={good.id} good={good} options={options} offerId={page.offer.id} />
            ))}
          </ul>
        </section>
      )}

      {!talkDue && <NearSoon key={item.name} offerId={page.offer.id} itemId={item.id} />}
      {!talkDue && !page.shop.demo && <ReportDoor about={{ shop: page.shop.slug, good: `${page.offer.id}.${item.id}` }} name={`${page.shop.name} · ${item.name}`} word="rpGood" />}

      {props.children}
    </div>
    </>
  );
}

/** 类似商品 · 为你推荐 (T175, Near.tsx), and the foot of the page: fetched as somebody gets near its end. (A good's options share one: what's here doesn't change as one is picked.) */
function NearSoon({ offerId, itemId }: { offerId: string; itemId: string }) {
  const foot = useRef<HTMLParagraphElement>(null);
  const [part, setPart] = useState<typeof import("./Near") | null>(null);
  useEffect(() => {
    const get = () => void fetched(() => import("./Near"), true).then(setPart, () => undefined);
    if (!foot.current || typeof IntersectionObserver === "undefined") return get();
    const watch = new IntersectionObserver(([{ isIntersecting }]) => {
      if (!isIntersecting) return;
      watch.disconnect();
      get();
    }, { rootMargin: "100% 0px" });
    watch.observe(foot.current);
    return () => watch.disconnect();
  }, []);
  return (
    <>
      {part && <part.Near offerId={offerId} itemId={itemId} />}
      <p class="foot" ref={foot}>
        {t("footMoney")}
      </p>
    </>
  );
}

/** A good that isn't in its group buy (any more): where to look instead. */
export function GoodGone({ page }: { page: OfferPage }) {
  const store = page.offer.kind === "store";
  return (
    <div class="page page-room page-mid">
      <TopBar />
      <div class="empty">
        <h1>{t("goodGoneTitle")}</h1>
        <p>{t("goodGoneBody")}</p>
        <a class="btn btn-primary" href={store ? `${BASE}/s/${page.shop.slug}` : `${BASE}/t/${page.offer.id}`}>
          {t(store ? "goodGoneShop" : "goodGoneGroup")}
        </a>
      </div>
    </div>
  );
}

/** 问大家's few on the page; the rest open in a sheet. */
const ASKED_SHOWN = 3;

/**
 * 商品问答 (问大家): the questions about this good that have an answer, and this phone's own waiting,
 * the latest first: a few here, all of them in a sheet; and the way to ask one.
 */
function AskPanel({ offerId, itemId, name, talk, quiet, demo }: { offerId: string; itemId: string; name: string; talk: GoodTalk | null; /** no reviews of it either */ quiet: boolean; demo?: boolean }) {
  const [mine, setMine] = useState<PublicQuestion[]>([]);
  const [asking, setAsking] = useState(false);
  const [all, setAll] = useState(false);
  const [sent, setSent] = useState(false);
  const known = talk?.questions ?? [];
  const list = [...mine.filter((one) => !known.some((had) => had.id === one.id)), ...known];
  const answered = talk?.questionCount ?? 0;
  return (
    <section class="panel" id="good-questions">
      <div class="row-between">
        <h2 class="panel-title">{answered ? t("askTitleN", { n: answered }) : t("askTitle")}</h2>
        <button type="button" class="btn btn-quiet btn-sm" onClick={() => setAsking(true)}>
          {t("askButton")}
        </button>
      </div>
      {sent && (
        <p class="gift-sent" role="status">
          <IconCheck size={16} />
          {t("askSent")}
        </p>
      )}
      {demo && known.length > 0 && <p class="hint">{t("askDemo")}</p>}
      {list.length ? (
        <ul class="questions">
          {list.slice(0, ASKED_SHOWN).map((one) => (
            <QuestionItem key={one.id} question={one} />
          ))}
        </ul>
      ) : (
        talk && !sent && <p class="hint">{t(quiet ? "askNoneEither" : "askNone")}</p>
      )}
      {list.length > ASKED_SHOWN && (
        <button type="button" class="btn btn-quiet btn-block" onClick={() => setAll(true)}>
          {t("askAll", { n: list.length })}
        </button>
      )}
      {asking && (
        <AskSheet
          offerId={offerId}
          itemId={itemId}
          name={name}
          onClose={() => setAsking(false)}
          onAsked={(question) => {
            setMine((had) => [question, ...had]);
            setAsking(false);
            setSent(true);
          }}
        />
      )}
      {all && (
        <Sheet title={t("askAllTitle", { name })} onClose={() => setAll(false)}>
          <ul class="questions">
            {list.map((one) => (
              <QuestionItem key={one.id} question={one} />
            ))}
          </ul>
        </Sheet>
      )}
    </section>
  );
}

/** A question and its answers (the shop's first), each saying whose; one of this phone's own, waiting, says so. */
function QuestionItem({ question: one }: { question: PublicQuestion }) {
  return (
    <li class="question">
      <p class="question-words">
        <span class="qa-mark qa-ask" aria-hidden="true">
          {t("askMarkQ")}
        </span>
        <span>{one.words}</span>
      </p>
      {one.answers.length ? (
        one.answers.map((answer, at) => (
          <p key={at} class="answer">
            <span class="qa-mark" aria-hidden="true">
              {t("askMarkA")}
            </span>
            <span>
              <span class="answer-words">{answer.words}</span>
              <span class="hint"> · {answer.shop ? t("askByShop") : t("askByBuyer", { name: answer.name })}</span>
            </span>
          </p>
        ))
      ) : (
        <p class="hint">{t("askWaiting")}</p>
      )}
      {one.count > one.answers.length && <p class="hint">{t("askMore", { n: one.count })}</p>}
    </li>
  );
}

/** A question of one's own about the good: a line, sent; it waits for an answer, seen on this phone. */
function AskSheet({ offerId, itemId, name, onClose, onAsked }: { offerId: string; itemId: string; name: string; onClose: () => void; onAsked: (question: PublicQuestion) => void }) {
  const [words, setWords, sent] = useHalfway(`ask.${offerId}.${itemId}`, "");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  async function send(event: Event) {
    event.preventDefault();
    if (!words.trim()) return setProblem(t("askEmpty"));
    setBusy(true);
    setProblem(null);
    try {
      const got = await askQuestion(offerId, itemId, words);
      sent();
      onAsked(got);
    } catch (e) {
      const why = e instanceof ApiFail ? e.code : "failed";
      setProblem(t(why === "limit" ? "askLimit" : why === "network" ? "netDown" : "failed"));
    }
    setBusy(false);
  }
  return (
    <Sheet
      title={t("askSheetTitle")}
      onClose={onClose}
      footer={
        <button type="submit" form="ask-form" class="btn btn-primary btn-block" disabled={busy}>
          {t("askSend")}
        </button>
      }
    >
      <form id="ask-form" class="stack" onSubmit={(event) => void send(event)}>
        <p class="hint">{t("askLead", { name })}</p>
        <label class="field">
          <span class="field-label">{t("askField")}</span>
          <textarea name="question" rows={3} maxLength={QUESTION_MAX} value={words} onInput={(event) => setWords(event.currentTarget.value)} />
        </label>
        {problem && (
          <p class="problem" role="alert">
            {problem}
          </p>
        )}
      </form>
    </Sheet>
  );
}

// (drawn by its group buy's page, whose cart and checkout it has: OfferView with a good to show)
came("good", { GoodPage, GoodGone, OfferView });
export { OfferView };

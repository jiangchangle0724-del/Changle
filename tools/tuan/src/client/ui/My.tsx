// A merchant's home: their shops and the group buys in each, with what's waiting. Signed in with
// their changle.ca account (the site keeps the sign-in on the phone; these pages share its
// storage). Not signed in: a button to the site's sign-in, and the page looks again on return.
// An account that runs no shop asks for one here (Apply.tsx); a shop it asked for says where the
// asking stands. The site's owner answers the applications at the top (Review.tsx), and also gets
// the panel that sets shops up and starts group buys by hand (Owner.tsx). Each shop's panel opens
// on how it's doing, as a shop admin's home does (Shopify): today, the last seven days, what's
// waiting, what sells best (src/engine/pulse.ts).
import type { ComponentChildren } from "preact";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import type { Application, MyOffer, MyQuestion, MyReview, MyShop } from "../../api";
import { can } from "../../engine/helpers";
import { REPLY_MAX } from "../../engine/review";
import { ANSWER_MAX } from "../../engine/questions";
import type { Pulse } from "../../engine/pulse";
import { weighed } from "../../engine/types";
import { replaceAddress } from "../nav";
import { BASE } from "../../base";
import { answerReview, ApiFail, dingOn, getMy, savedDraft, getMyQuestions, getMyReviews, hideAnswer, keepMyShop, moveQuestion, myShopHere, session, startStore } from "../api";
import { t, unitName, whenText, type Key } from "../i18n";
import { ApplyAsk, ApplyIntro, Asked, mayApply } from "./Apply";
import { CopyButton, IconCheck, IconNext, IconPlus, money, qtyText, Sheet, Toast, TopBar, Skeleton, useKept, useLang, useTitle, IconCalendar } from "./common";
import { ShopBadges } from "./MyBadges";
import { ding, DingRow, useSoundReady } from "./ding";
import { IconStar, Rating, ReviewItem } from "./Reviews";
import { IconChart, IconChat, IconCoins, IconEye, IconLink, IconPalette, IconPeople, IconPoster, IconTicket } from "./icons-my";
import { shopLink, ShopPoster } from "./ShopPoster";
import { XhsButton, XhsSheet } from "./XhsSheet";
import { Cheer, cheerDue } from "./Cheer";
import { GiftSheet } from "./Gifts";
import { FirstThings, OwnerLocked, OwnerPanel } from "./Owner";
import { Review } from "./Review";
import { SignInForm } from "./SignIn";
import { lookingAt } from "../look";

/** Why a merchant's page can't show what it's for. `signin`: nobody is signed in on this phone; `stale`: the sign-in it has is no longer good. */
export type Trouble = "signin" | "stale" | "forbidden" | "notfound" | "down" | "limit" | "network" | "failed";
export function troubleOf(e: unknown): Trouble {
  const code = e instanceof ApiFail ? e.code : "failed";
  return code === "signin" ? "stale" : code === "forbidden" || code === "notfound" || code === "down" || code === "limit" || code === "network" ? code : "failed";
}
/** Is this trouble about who's asking (so nothing they were shown should stay on the screen)? */
export const shutOut = (trouble: Trouble): boolean => trouble === "signin" || trouble === "stale" || trouble === "forbidden" || trouble === "notfound";

/** Run `again` whenever this page is looked at again: back from signing in, back from another app. Returns how to stop. */
export function onReturn(again: () => void): () => void {
  const seen = () => document.visibilityState === "visible" && again();
  const shown = (event: PageTransitionEvent) => event.persisted && again();
  document.addEventListener("visibilitychange", seen);
  window.addEventListener("pageshow", shown);
  return () => {
    document.removeEventListener("visibilitychange", seen);
    window.removeEventListener("pageshow", shown);
  };
}

/** Keep a first reading through a brief outage, but never after access is refused.
 * Signing in from the trouble panel starts a first read even if the page opened signed out. */
export function useMerchant<T>(path: string | null, read: () => Promise<T>) {
  const [signedIn, setSignedIn] = useState(() => !!session());
  const { data, setData, error, reload, loading } = useKept(signedIn ? path : null, read);
  const why = !path ? null : !signedIn ? "signin" : error ? troubleOf(error) : null;
  const trouble = why && (!data || shutOut(why)) ? why : null;
  useEffect(() => {
    if (trouble && shutOut(trouble)) setData(null);
  }, [trouble]);
  const load = useCallback(() => {
    if (signedIn !== !!session()) return setSignedIn(!signedIn);
    if (signedIn) return reload();
  }, [signedIn, reload]);
  return { page: trouble ? null : data, setPage: setData, trouble, load, loading, error };
}

/** What a merchant's page says in place of its content. `home`: it's the merchant's home, where a shop is asked for. */
export function TroublePanel({ trouble, onRetry, home = false }: { trouble: Trouble; onRetry: () => void; home?: boolean }) {
  if (trouble === "signin" || trouble === "stale") {
    return (
      <>
        <section class="panel">
          <h2 class="panel-title">{t("signInTitle")}</h2>
          {trouble === "stale" && (
            <p class="problem" role="alert">
              {t("signInStale")}
            </p>
          )}
          <p>{t("signInHere")}</p>
          <SignInForm onIn={onRetry} />
          <a class="link-btn" href="/login">
            {t("signInElsewhere")}
          </a>
        </section>
        {home && <ApplyAsk />}
      </>
    );
  }
  return (
    <div class="empty">
      <p>{t(trouble === "forbidden" ? "troubleForbidden" : trouble === "notfound" ? "troubleMissing" : trouble === "down" ? "troubleDown" : trouble === "limit" ? "limit" : trouble === "network" ? "netDown" : "failed")}</p>
      {trouble === "forbidden" || trouble === "notfound" ? (
        <a class="btn btn-quiet" href={`${BASE}/my`}>
          {t("myTitle")}
        </a>
      ) : (
        <button type="button" class="btn btn-quiet" onClick={onRetry}>
          {t("retry")}
        </button>
      )}
    </div>
  );
}

/** Draft, taking orders, or closed (by the merchant or by the clock); soon: 定时开团, put up and still to open (src/engine/opens.ts). */
export const offerState = (offer: Pick<MyOffer, "status" | "closesAt"> & { opensAt?: number | null }, now: number): "draft" | "soon" | "open" | "closed" =>
  offer.status === "draft" ? "draft" : offer.status === "open" && now < offer.closesAt ? (offer.opensAt != null && now < offer.opensAt ? "soon" : "open") : "closed";
/** …and in a line: "接单中 · 截单 12月12日 周六 20:00", "即将开团 · 12月12日 周六 10:00 开团". */
export const stateLine = (offer: Pick<MyOffer, "closesAt"> & { opensAt?: number | null }, state: "draft" | "soon" | "open" | "closed"): string =>
  `${stateWord(state)} · ${state === "soon" && offer.opensAt != null ? t("opensAt", { when: whenText(offer.opensAt) }) : t("closesAt", { when: whenText(offer.closesAt) })}`;
export const stateWord = (state: "draft" | "soon" | "open" | "closed"): string => t(state === "draft" ? "stateDraft" : state === "soon" ? "stateSoon" : state === "open" ? "stateOpen" : "stateClosed");

/** The chip on a shop that isn't taking orders: paused, or still asking (waiting, sent back, turned down). */
function chipOf(shop: MyShop, asked: Application | undefined): Key | null {
  if (shop.status === "live") return null;
  if (shop.status === "paused") return "shopPaused";
  if (asked?.state === "returned") return "applyChipReturned";
  if (asked?.state === "declined") return "applyChipDeclined";
  return "shopPending";
}

/** A local draft opens in the new-offer editor. A saved one has its own edit address. */
function GroupStart({ shop, pending = false }: { shop: MyShop; pending?: boolean }) {
  const local = savedDraft(shop.slug);
  const draft = !local && shop.offers.find(offer => offer.kind === "group" && offer.status === "draft");
  return (
    <a class="btn btn-primary" href={draft ? `${BASE}/my/t/${draft.id}/edit` : `${BASE}/my/new/${shop.slug}`}>
      {t(local || draft ? "resumeGroup" : pending ? "applyDoneFirst" : "firstGroup")}
    </a>
  );
}

function FirstSteps({ shop, listed, starting }: { shop: MyShop; listed: boolean; starting: boolean }) {
  const shelf = shop.offers.find(offer => offer.kind === "store");
  const steps = [
    { key: "firstSell", done: listed },
    { key: "firstOrder", done: shop.offers.some(offer => offer.orders > 0) },
    { key: "firstDress", done: shop.dressed },
  ] as const;
  const previous = useRef(steps);
  const before = previous.current;
  useEffect(() => { previous.current = steps; });
  const n = steps.filter(step => step.done).length;
  if (n === steps.length) return null;
  return (
    <div class="setup">
      <div class="setup-head">
        <h3 class="setup-title">{t("firstTitle")}</h3>
        <span class="setup-count">{t("firstCount", { n })}</span>
      </div>
      <div class="progress-segs" role="progressbar" aria-label={t("firstTitle")} aria-valuemin={0} aria-valuemax={steps.length} aria-valuenow={n}>
        {steps.map((step, at) => <span key={step.key} class="progress-seg" data-done={at < n ? "" : undefined} />)}
      </div>
      {starting && (
        <>
          <p class="hint">{t("firstFree")}</p>
          <div class="merchant-pair">
            <GroupStart shop={shop} />
            {shelf ? (
              <a class="btn btn-quiet" href={`${BASE}/my/t/${shelf.id}/edit`}>{t("firstShelf")}</a>
            ) : <StoreStart slug={shop.slug} first />}
          </div>
          <p class="hint">{t("firstSellLine")}</p>
        </>
      )}
      {n > 0 && <ul class="setup-steps">
        {steps.map((step, at) => step.done && (
          <li class="setup-step" key={step.key} data-done="">
            <span class="setup-icon" data-new={!before[at].done ? "" : undefined} aria-hidden="true"><IconCheck size={16} /></span>
            <span>{t(step.key)}<span class="first-said">{t("firstDone")}</span></span>
          </li>
        ))}
      </ul>}
      {listed && !steps[1].done && <p class="hint">{t("firstOrderLine")}</p>}
    </div>
  );
}

function ShopTools({ folded, children }: { folded: boolean; children: ComponentChildren }) {
  if (!folded) return <>{children}</>;
  return (
    <details class="shop-tools">
      <summary>{t("shopTools")}</summary>
      <div class="stack">
        <p class="hint">{t("firstDressLine")}</p>
        {children}
      </div>
    </details>
  );
}

/** How the shop is doing: today and the last seven days (what came in, how many orders, a bar a day, today's in ink), what's waiting, what sells best. Nothing in the last 30 days: nothing to show. */
function PulseCard({ pulse }: { pulse: Pulse }) {
  if (!pulse.days.some((day) => day.orders > 0) && !pulse.best.length && !pulse.todo.hand && !pulse.low.length) return null;
  const today = pulse.days[pulse.days.length - 1];
  const top = Math.max(1, ...pulse.days.map((day) => day.sales));
  const letters = t("pulseDays").split(",");
  const waiting = ([["pulseConfirm", pulse.todo.confirm], ["pulsePay", pulse.todo.pay], ["pulseHand", pulse.todo.hand]] as const).filter(([, n]) => n > 0);
  return (
    <div class="pulse">
      <div class="pulse-nums">
        <p class="pulse-num">
          <span class="field-label">{t("pulseToday")}</span>
          <strong>{money(today.sales)}</strong>
          <span class="hint">{t("pulseOrders", { n: today.orders })}</span>
        </p>
        <p class="pulse-num">
          <span class="field-label">{t("pulseWeek")}</span>
          <strong>{money(pulse.week.sales)}</strong>
          <span class="hint">
            {t("pulseOrders", { n: pulse.week.orders })}
            {pulse.week.orders > 0 && ` · ${t("pulseAvg", { m: money(Math.round(pulse.week.sales / pulse.week.orders)) })}`}
          </span>
        </p>
      </div>
      {/* (the numbers above say it; the bars show its shape, when there's a shape: a week of nothing is no chart) */}
      {pulse.days.some((day) => day.sales > 0) && (
      <ol class="pulse-bars" aria-hidden="true">
        {pulse.days.map((day, at) => (
          <li key={day.day} class={at === pulse.days.length - 1 ? "pulse-bar pulse-today" : "pulse-bar"} style={{ "--h": day.sales / top }}>
            <span class="pulse-fill" />
            <span class="pulse-day">{letters[new Date(`${day.day}T12:00:00Z`).getUTCDay()]}</span>
          </li>
        ))}
      </ol>
      )}
      {waiting.length > 0 && (
        <p class="pulse-todo">
          {waiting.map(([key, n]) => (
            <span key={key} class="chip">
              {t(key, { n })}
            </span>
          ))}
        </p>
      )}
      {/* goods running low, the fewest left first: as a shop admin's stock warnings */}
      {pulse.low.length > 0 && (
        <div class="pulse-low">
          <span class="field-label">{t("pulseLow")}</span>
          <ul>
            {pulse.low.map((good) => (
              <li key={good.name}>
                <span class="pulse-good">{good.name}</span>
                <span class={good.out ? "pulse-left pulse-out" : "pulse-left"}>{good.out ? t("soldOut") : t("left", { n: `${qtyText(good.unit, good.left)}${weighed(good.unit) ? "" : ` ${unitName(good.unit)}`}` })}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
      {pulse.best.length > 0 && (
        <div class="pulse-best">
          <span class="field-label">{t("pulseBest")}</span>
          <ol>
            {pulse.best.map((good) => (
              <li key={good.name}>
                <span class="pulse-good">{good.name}</span>
                <span class="hint">{t("pulseOrders", { n: good.orders })}</span>
              </li>
            ))}
          </ol>
        </div>
      )}
    </div>
  );
}

/** A shop's reviews for its people, the newest first: each with the way to answer it; the site's owner also takes one down. */
function ReviewsDesk({ slug, name, owner, onClose, onChange }: { slug: string; name: string; owner: boolean; onClose: () => void; onChange: () => void }) {
  const [reviews, setReviews] = useState<MyReview[] | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    getMyReviews(slug).then(
      (got) => setReviews(got.reviews),
      () => setFailed(true),
    );
  }, []);
  return (
    <Sheet title={t("deskReviews", { shop: name })} onClose={onClose}>
      {failed ? (
        <p class="problem" role="alert">
          {t("failed")}
        </p>
      ) : reviews === null ? (
        <Skeleton />
      ) : reviews.length === 0 ? (
        <p class="hint">{t("reviewsNone")}</p>
      ) : (
        <ul class="reviews">
          {reviews.map((review) => (
            <DeskReview
              key={review.code}
              review={review}
              owner={owner}
              onDone={(one) => {
                setReviews((all) => all?.map((each) => (each.code === one.code ? one : each)) ?? null);
                onChange();
              }}
            />
          ))}
        </ul>
      )}
    </Sheet>
  );
}

/** 商品问答: a shop's questions, the latest first, each to answer (or change its answer), hide, or show again; buyers' answers each to hide. */
function QuestionsDesk({ slug, name, onClose, onChange }: { slug: string; name: string; onClose: () => void; onChange: () => void }) {
  const [questions, setQuestions] = useState<MyQuestion[] | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    getMyQuestions(slug).then(
      (got) => setQuestions(got.questions),
      () => setFailed(true),
    );
  }, []);
  const done = (got: { questions: MyQuestion[] }) => {
    setQuestions(got.questions);
    onChange();
  };
  return (
    <Sheet title={t("askDesk", { shop: name })} onClose={onClose}>
      {failed ? (
        <p class="problem" role="alert">
          {t("failed")}
        </p>
      ) : questions === null ? (
        <Skeleton />
      ) : questions.length === 0 ? (
        <p class="hint">{t("askDeskNone")}</p>
      ) : (
        <ul class="questions">
          {/* (those waiting for the shop's answer first, then the rest, each the latest first) */}
          {[...questions]
            .sort((a, b) => Number(waits(b)) - Number(waits(a)))
            .map((one) => (
              <DeskQuestion key={one.id} question={one} onDone={done} />
            ))}
        </ul>
      )}
    </Sheet>
  );
}

/** A question still waiting for its shop's answer (one hidden doesn't wait). */
const waits = (one: MyQuestion): boolean => !one.hidden && !one.answers.some((answer) => answer.shop);

/** One question on its shop's desk: the shop's answer to write or change; it or a buyer's answer hidden or shown. */
function DeskQuestion({ question: one, onDone }: { question: MyQuestion; onDone: (got: { questions: MyQuestion[] }) => void }) {
  const ours = one.answers.find((answer) => answer.shop);
  const [answer, setAnswer] = useState(ours?.words ?? "");
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  async function send(move: () => Promise<{ questions: MyQuestion[] }>) {
    setBusy(true);
    setFailed(false);
    try {
      onDone(await move());
    } catch {
      setFailed(true);
    }
    setBusy(false);
  }
  return (
    <li class="question">
      <p class="hint">
        {one.good} · {whenText(one.at)}
      </p>
      <p class="question-words">
        <span class="qa-mark qa-ask" aria-hidden="true">
          {t("askMarkQ")}
        </span>
        <span>{one.words}</span>
      </p>
      {one.hidden && <span class="chip chip-bad review-hidden">{t("askHidden")}</span>}
      {one.answers
        .filter((each) => !each.shop)
        .map((each) => (
          <div key={each.id} class="answer">
            <span class="qa-mark" aria-hidden="true">
              {t("askMarkA")}
            </span>
            <span class="grow">
              <span class="answer-words">{each.words}</span>
              <span class="hint"> · {t("askByBuyer", { name: each.name })}</span>
              {each.hidden && <span class="hint"> · {t("askHidden")}</span>}
            </span>
            <button type="button" class="link-btn" disabled={busy} onClick={() => void send(() => hideAnswer(each.id, !each.hidden))}>
              {t(each.hidden ? "askShow" : "askHide")}
            </button>
          </div>
        ))}
      <label class="field">
        <span class="field-label">{t("askShopAnswer")}</span>
        <textarea name="answer" rows={2} maxLength={ANSWER_MAX} value={answer} onInput={(event) => setAnswer(event.currentTarget.value)} />
      </label>
      <div class="row">
        <button type="button" class="btn btn-primary btn-sm" disabled={busy || answer.trim() === (ours?.words ?? "")} onClick={() => void send(() => moveQuestion(one.id, { answer }))}>
          {t(ours ? "askChange" : "askAnswer")}
        </button>
        <button type="button" class="btn btn-quiet btn-sm" disabled={busy} onClick={() => void send(() => moveQuestion(one.id, { hidden: !one.hidden }))}>
          {t(one.hidden ? "askShow" : "askHideQuestion")}
        </button>
      </div>
      {failed && (
        <p class="problem" role="alert">
          {t("failed")}
        </p>
      )}
    </li>
  );
}

/** One review on its shop's desk: its answer to write or change; taken down or put back by the site's owner. */
function DeskReview({ review, owner, onDone }: { review: MyReview; owner: boolean; onDone: (review: MyReview) => void }) {
  const [reply, setReply] = useState(review.reply);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  async function send(move: { reply?: string; hidden?: boolean }) {
    setBusy(true);
    setFailed(false);
    try {
      onDone(await answerReview(review.code, move));
    } catch {
      setFailed(true);
    }
    setBusy(false);
  }
  return (
    <ReviewItem review={review} helpful="count">
      {review.hidden && <span class="chip chip-bad review-hidden">{t("reviewHidden")}</span>}
      <label class="field">
        <span class="field-label">{t("replyField")}</span>
        <textarea name="reply" rows={2} maxLength={REPLY_MAX} value={reply} onInput={(event) => setReply(event.currentTarget.value)} />
      </label>
      <div class="row">
        <button type="button" class="btn btn-quiet btn-sm" disabled={busy || reply.trim() === review.reply} onClick={() => void send({ reply })}>
          {t(review.reply ? "replyChange" : "replySend")}
        </button>
        {owner && (
          <button type="button" class="btn btn-quiet btn-sm" disabled={busy} onClick={() => void send({ hidden: !review.hidden })}>
            {t(review.hidden ? "reviewShow" : "reviewHide")}
          </button>
        )}
      </div>
      {failed && (
        <p class="problem" role="alert">
          {t("failed")}
        </p>
      )}
    </ReviewItem>
  );
}

/** A group buy's row on the merchant's home: what it is, how it stands, what's come in, what waits. */
function OfferRow({ offer, now, came }: { offer: MyOffer; now: number; came: ReadonlySet<string> }) {
  const state = offerState(offer, now);
  const amount = offer.unweighed ? (offer.orders === 1 ? "offerEstimateOne" : "offerEstimate") : (offer.orders === 1 ? "offerRowOne" : "offerRow");
  return (
    <li data-came={came.has(offer.id) && offer.fresh > 0 ? "" : undefined}>
      <a href={`${BASE}/my/t/${offer.id}`}>
        <span class="mine-what">
          <strong>{offer.kind === "store" ? t("shopGoods") : offer.title}</strong>
          <span class="hint">
            <span class={state === "open" ? "mine-dot mine-on" : "mine-dot"} />
            {offer.kind === "store" ? (state === "open" ? t("storeOpen") : stateWord(state)) : stateLine(offer, state)}
          </span>
          <span class="hint">
            {t(amount, { n: offer.orders, m: money(offer.total) })}
            {offer.fresh > 0 && <strong class="fresh"> · {t("offerFresh", { n: offer.fresh })}</strong>}
            {offer.issues > 0 && <strong class="fresh"> · {t("offerIssues", { n: offer.issues })}</strong>}
          </span>
        </span>
        <IconNext />
      </a>
    </li>
  );
}

/** 预约和开台 (T80): the way to a shop's board, first of all on a shop that takes bookings: how many are coming, how many wait for its word. */
function BookingDoor({ shop }: { shop: MyShop }) {
  const { booking } = shop;
  if (!booking || !can(shop.rights, "handle")) return null;
  return (
    <a class="book-door" data-fresh={booking.fresh > 0 ? "" : undefined} href={`${BASE}/my/s/${shop.slug}/bookings`}>
      <span class="book-door-n" aria-hidden="true">
        {booking.fresh || booking.today}
      </span>
      <span class="book-door-what">
        <strong>{t("doorTitle")}</strong>
        <span class="hint">{!booking.on ? t("doorOff") : booking.fresh > 0 ? t("doorFresh", { n: booking.fresh }) : booking.today > 0 ? t("doorToday", { n: booking.today }) : t("doorNone")}</span>
      </span>
      <IconNext size={18} />
    </a>
  );
}

/**
 * 店员账号 (src/engine/helpers.ts): a shop as its helper sees it. What waits to be done, and its group
 * buys, each the way in to its orders; none of what running the shop takes.
 */
function HelperPanel({ shop, now, came }: { shop: MyShop; now: number; came: ReadonlySet<string> }) {
  const waiting = ([["pulseConfirm", shop.pulse.todo.confirm], ["pulsePay", shop.pulse.todo.pay], ["pulseHand", shop.pulse.todo.hand]] as const).filter(([, n]) => n > 0);
  // (the ones with orders to work on: not drafts)
  const offers = shop.offers.filter((offer) => offer.status !== "draft");
  return (
    <section class="panel">
      <div class="row-between">
        <h2 class="panel-title">{shop.name}</h2>
        <span class="chip">{t("helperChip")}</span>
      </div>
      {can(shop.rights, "handle") && <p class="hint">{t("helperHome")}</p>}
      <BookingDoor shop={shop} />
      {waiting.length > 0 && (
        <p class="pulse-todo">
          {waiting.map(([key, n]) => (
            <span key={key} class="chip">
              {t(key, { n })}
            </span>
          ))}
        </p>
      )}
      {can(shop.rights, "handle") && <a class="how-chip pay-chip" href={`${BASE}/my/s/${shop.slug}/pay`}>
        <IconCoins />
        <span>{shop.pulse.todo.pay ? t("reconTileWaiting", { n: shop.pulse.todo.pay }) : t("reconTile")}</span>
        <IconNext size={16} />
      </a>}
      {offers.length === 0 ? (
        <p class="hint">{t("noOffers")}</p>
      ) : (
        <ul class="mine">
          {offers.map((offer) => (
            <OfferRow key={offer.id} offer={offer} now={now} came={came} />
          ))}
        </ul>
      )}
    </section>
  );
}

// Keep the 新店 window in step with Home.tsx.
const NEW_SHOP_DAYS = 30;
const DAY = 24 * 60 * 60 * 1000;

function Boost({ shop, now, onShare }: { shop: MyShop; now: number; onShare: () => void }) {
  const left = shop.since + NEW_SHOP_DAYS * DAY - now;
  if (left <= 0) return null;
  return (
    <div class="boost">
      <span class="boost-tag">{t("boostTag")}</span>
      <span class="boost-line">{shop.listed ? t("boostListed", { n: Math.ceil(left / DAY) }) : t("boostUnlisted")}</span>
      {shop.listed ? (
        <button type="button" class="btn btn-quiet btn-sm" onClick={onShare}>
          {t("boostShare")}
        </button>
      ) : (
        <a class="btn btn-quiet btn-sm" href={`${BASE}/my/s/${shop.slug}`}>
          {t("boostOpen")}
        </a>
      )}
    </div>
  );
}

function ShopPanel({ shop, asked, email, owner, now, came, onChange, onCheer }: { shop: MyShop; asked: Application | undefined; email: string; owner: boolean; now: number; came: ReadonlySet<string>; onChange: () => void; onCheer: () => void }) {
  const [poster, setPoster] = useState(false);
  const [xhs, setXhs] = useState(false);
  // 卖出第一单: cheered once, on this phone, while it's new (Cheer.tsx); it says what the new
  // order's toast would, which would sit over its buttons
  const [cheer, setCheer] = useState(false);
  useEffect(() => {
    if (owner || !cheerDue(shop, Date.now())) return;
    setCheer(true);
    onCheer();
  }, [shop.firstAt, shop.status, shop.rights, shop.slug, owner]);
  const [desk, setDesk] = useState(false);
  // 商品问答: what buyers ask about its goods
  const [asking, setAsking] = useState(false);
  // 商家发券: a coupon for some of its buyers
  const [gifting, setGifting] = useState(false);
  const chip = chipOf(shop, asked);
  const declined = asked?.state === "declined";
  const listed = shop.offers.some(offer => offer.orderable && offerState(offer, now) === "open");
  const setup = shop.status === "live" && can(shop.rights, "page") && can(shop.rights, "goods");
  // (在线预约, T80: a hall or a salon that takes bookings and sells nothing has started already)
  const booksOnly = shop.booking?.on === true && !shop.offers.length;
  // (…and one that hasn't yet starts with what it takes bookings for, not with goods to list)
  const toBook = setup && !shop.booking && !shop.offers.length && (shop.kind === "play" || shop.kind === "salon");
  const starting = setup && !booksOnly && !toBook && !listed && !shop.offers.some(offer => offer.orders > 0);
  const waiting = shop.status === "pending" && !declined && can(shop.rights, "goods");
  return (
    <section class="panel">
      <div class="row-between">
        <h2 class="panel-title">{shop.name}</h2>
        {chip && <span class="chip chip-bad">{t(chip)}</span>}
      </div>
      {asked && <Asked application={asked} email={email} />}
      {waiting && (
        <div class="stack">
          <p class="hint">{t("firstFree")}</p>
          <GroupStart shop={shop} pending />
        </div>
      )}
      <BookingDoor shop={shop} />
      {toBook && (
        <div class="setup">
          <h3 class="setup-title">{t("doorStart")}</h3>
          <p class="hint">{t("doorStartLine")}</p>
          <a class="btn btn-primary btn-block" href={`${BASE}/my/s/${shop.slug}/booking`}>
            <IconCalendar />
            {t("doorStartGo")}
          </a>
        </div>
      )}
      {setup && !booksOnly && !toBook && <FirstSteps shop={shop} listed={listed} starting={starting} />}
      {listed && shop.status === "live" && can(shop.rights, "page") && !owner && <Boost shop={shop} now={now} onShare={() => setPoster(true)} />}
      {shop.status !== "pending" && can(shop.rights, "numbers") && <PulseCard pulse={shop.pulse} />}
      {/* 店铺勋章 (T75): its badges, the way to them all; a new one cheered once (not while the first order is) */}
      {shop.status !== "pending" && <ShopBadges shop={shop} owner={owner} quiet={cheer} />}
      {declined || booksOnly || toBook || (waiting && !shop.offers.length) ? null : shop.offers.length === 0 ? (
        <p class="hint">{t("noOffers")}</p>
      ) : (
        <ul class="mine">
          {shop.offers.map((offer) => (
            <OfferRow key={offer.id} offer={offer} now={now} came={came} />
          ))}
        </ul>
      )}
      {!declined && can(shop.rights, "goods") && !asked && shop.status !== "pending" && !starting && !shop.offers.some((offer) => offer.kind === "store") && <StoreStart slug={shop.slug} first={booksOnly || toBook} />}
      {!declined && !starting && !waiting && can(shop.rights, "goods") && (
        <a class="btn btn-add btn-block" href={`${BASE}/my/new/${shop.slug}`}>
          <IconPlus size={18} />
          {t("editNew")}
        </a>
      )}
      <ShopTools folded={starting && !owner}>
        {/* (a shop still asking has no page yet, and what it says is changed in the asking itself) */}
        {!asked && can(shop.rights, "page") && (
          // dressing it, and sending it on: its page, its link, a poster with a code to scan
          <div class="acts">
            <a class="act" href={`${BASE}/my/s/${shop.slug}`}>
              <IconPalette />
              <span>{t("shopEditTitle")}</span>
            </a>
            {shop.status !== "pending" && (
              <a class="act" href={`${BASE}/s/${shop.slug}`}>
                <IconEye />
                <span>{t("shopViewPublic")}</span>
              </a>
            )}
            {shop.status !== "pending" && <CopyButton text={shopLink(shop.slug)} label={t("copyLink")} icon={<IconLink />} />}
            {shop.status !== "pending" && (
              <button type="button" class="act" onClick={() => setPoster(true)}>
                <IconPoster />
                <span>{t("shopPoster")}</span>
              </button>
            )}
            {shop.status !== "pending" && <XhsButton onClick={() => setXhs(true)} />}
          </div>
        )}
        {!asked && can(shop.rights, "people") && !can(shop.rights, "page") && (
          <a class="how-chip" href={`${BASE}/my/s/${shop.slug}?helpers=1`}>
            <IconPeople />
            <span>{t("helpersTitle")}</span>
            <IconNext size={16} />
          </a>
        )}
        {/* what buyers say: its stars, how many wait for an answer; the way to answer them */}
        {!asked && can(shop.rights, "talk") && shop.status !== "pending" && (
          <button type="button" class="how-chip desk-chip" onClick={() => setDesk(true)}>
            <IconStar filled={false} />
            <span>{shop.reviews.waiting ? t("deskTileWaiting", { n: shop.reviews.waiting }) : t("deskTile")}</span>
            <Rating stars={shop.reviews.stars} count={shop.reviews.count} />
            <IconNext size={16} />
          </button>
        )}
        {/* 商品问答: what's asked about its goods, how many wait for its answer; the way to answer them */}
        {!asked && can(shop.rights, "talk") && shop.status !== "pending" && (
          <button type="button" class="how-chip ask-chip" onClick={() => setAsking(true)}>
            <IconChat />
            <span>{shop.questions.waiting ? t("askTileWaiting", { n: shop.questions.waiting }) : t("askTile")}</span>
            <IconNext size={16} />
          </button>
        )}
        {/* 商家发券: a coupon for its buyers, to their 我的券 */}
        {!asked && can(shop.rights, "customers") && shop.status === "live" && (
          <button type="button" class="how-chip gift-chip" onClick={() => setGifting(true)}>
            <IconTicket />
            <span>{t("giftTile")}</span>
            <IconNext size={16} />
          </button>
        )}
        {/* 在线预约 (T80): what can be booked at it, for a shop that hasn't said yet */}
        {!asked && !shop.booking && can(shop.rights, "page") && shop.status !== "pending" && (
          <a class="how-chip" href={`${BASE}/my/s/${shop.slug}/booking`}>
            <IconCalendar />
            <span>{t("doorTile")}</span>
            <IconNext size={16} />
          </a>
        )}
        {/* 收款对账: the bank's notices pasted, matched to its orders, marked paid together */}
        {!asked && can(shop.rights, "handle") && shop.status !== "pending" && (
          <a class="how-chip pay-chip" href={`${BASE}/my/s/${shop.slug}/pay`}>
            <IconCoins />
            <span>{shop.pulse.todo.pay ? t("reconTileWaiting", { n: shop.pulse.todo.pay }) : t("reconTile")}</span>
            <IconNext size={16} />
          </a>
        )}
        {/* 销售报表: a day, a week or a month at a time, and what sold */}
        {!asked && can(shop.rights, "numbers") && shop.status !== "pending" && (
          <a class="how-chip report-chip" href={`${BASE}/my/s/${shop.slug}/report`}>
            <IconChart />
            <span>{t("reportTile")}</span>
            <IconNext size={16} />
          </a>
        )}
        {/* 顾客名单: each customer once, to find, call, and send some a coupon */}
        {!asked && can(shop.rights, "customers") && shop.status !== "pending" && (
          <a class="how-chip cust-chip" href={`${BASE}/my/s/${shop.slug}/customers`}>
            <IconPeople />
            <span>{t("custTile")}</span>
            <IconNext size={16} />
          </a>
        )}
      </ShopTools>
      {xhs && <XhsSheet slug={shop.slug} onClose={() => setXhs(false)} />}
      {poster && <ShopPoster slug={shop.slug} name={shop.name} onClose={() => setPoster(false)} />}
      {cheer && (
        <Cheer
          shop={shop}
          onShare={() => {
            setCheer(false);
            setPoster(true);
          }}
          onClose={() => setCheer(false)}
        />
      )}
      {gifting && <GiftSheet slug={shop.slug} name={shop.name} onClose={() => setGifting(false)} />}
      {asking && <QuestionsDesk slug={shop.slug} name={shop.name} onClose={() => setAsking(false)} onChange={onChange} />}
      {desk && <ReviewsDesk slug={shop.slug} name={shop.name} owner={owner} onClose={() => setDesk(false)} onChange={onChange} />}
    </section>
  );
}

/** Listing a shop's own goods, to order any day: made empty on the server, then filled in the editor. */
function StoreStart({ slug, first }: { slug: string; first?: boolean }) {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  async function start() {
    setBusy(true);
    setProblem(null);
    try {
      const made = await startStore(slug);
      location.assign(`${BASE}/my/t/${made.id}/edit`);
    } catch (e) {
      setProblem(t(e instanceof ApiFail && e.code === "network" ? "netDown" : "editErrFailed"));
      setBusy(false);
    }
  }
  return (
    <>
      <button type="button" class={first ? "btn btn-quiet" : "btn btn-primary btn-block"} disabled={busy} onClick={() => void start()}>
        {!first && <IconPlus size={18} />}
        {t(first ? "firstShelf" : "storeStart")}
      </button>
      {problem && (
        <p class="problem" role="alert">
          {problem}
        </p>
      )}
    </>
  );
}

export function My() {
  useLang();
  useTitle(t("myTitle"));
  const [toast, setToast] = useState<string | null>(null);
  // new orders at a shop not shown: the toast that says so takes you to it
  const [see, setSee] = useState<{ slug: string; text: string } | null>(null);
  // group buys whose orders went up while the page was open (ringed while some wait to be confirmed)
  const [came, setCame] = useState<ReadonlySet<string>>(() => new Set());
  // an account that runs several shops sees one at a time, as a takeaway app's store picker does:
  // the one asked for (?shop=), else the one shown last on this phone, else the newest
  const [chosen, setChosen] = useState(() => new URLSearchParams(location.search).get("shop") ?? myShopHere());
  useEffect(() => {
    const asked = new URLSearchParams(location.search).get("shop");
    if (asked === null) return;
    keepMyShop(asked);
    replaceAddress(location.pathname);
  }, []);
  const focusNext = useRef(false);
  /** each group buy's orders at the last look (null before the first) */
  const counts = useRef<Map<string, number> | null>(null);
  useSoundReady();

  const { page: home, trouble, load, loading } = useMerchant("/my", getMy);
  useEffect(() => {
    if (!home || loading) return;
    const offers = home.shops.flatMap((shop) => shop.offers);
    const was = counts.current;
    const more = offers.filter((offer) => was?.has(offer.id) && offer.orders > (was.get(offer.id) ?? 0));
    const n = more.reduce((sum, offer) => sum + offer.orders - (was?.get(offer.id) ?? 0), 0);
    counts.current = new Map(offers.map((offer) => [offer.id, offer.orders]));
    if (n > 0) {
      setCame((had) => new Set([...had, ...more.map((offer) => offer.id)]));
      const text = t(n === 1 ? "dingOne" : "dingMany", { n });
      const at = home.shops.find((shop) => shop.offers.some((offer) => offer.id === more[0].id));
      setSee(at ? { slug: at.slug, text } : null);
      setToast(text);
      ding(n);
    }
  }, [home, loading]);
  useLayoutEffect(() => {
    const stop = onReturn(() => void load());
    // new orders come up by themselves while it's looked at (and in a tab out of sight, with the sound on)
    const timer = setInterval(() => (document.visibilityState === "visible" || dingOn()) && !document.querySelector(".sheet") && void load(), HOME_LOOK_MS);
    return () => {
      stop();
      clearInterval(timer);
    };
  }, [load]);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(timer);
  }, [toast]);
  const taking = !!home?.shops.some((shop) => shop.offers.some((offer) => offerState(offer, home.now) === "open"));
  const looking = !!lookingAt();
  const shops = home?.shops ?? [];
  const current = shops.find((shop) => shop.slug === chosen) ?? shops[0];
  const shown = shops.length > 1 && current ? [current] : shops;

  return (
    <div class="page page-grouped">
      <TopBar />
      <section class="hero">
        <h1>{t("myTitle")}</h1>
        {/* (示例店的商家后台: nobody is signed in, and this phone isn't told of the shop's orders) */}
        {home && !looking && <p class="hint">{t("signedInAs", { name: home.me.name, email: home.me.email })}</p>}
        {home?.me.locked && <OwnerLocked />}
        {home?.me.owner && <FirstThings home={home} loading={loading} focusNext={focusNext} />}
        {taking && !looking && <DingRow say={setToast} />}
      </section>

      {trouble ? <TroublePanel trouble={trouble} onRetry={() => void load()} home /> : !home && <Skeleton />}

      {home?.me.owner && !!home.applications?.length && (
        <Review applications={home.applications} loading={loading} onChange={decided => {
          focusNext.current = !!decided;
          void load();
        }} />
      )}
      {home?.me.owner && !shops.length && <p class="hint">{t("noShops", { email: home.me.email })}</p>}
      {home && !looking && mayApply(home) && <ApplyIntro />}
      {/* several shops: one at a time, each with what waits to be confirmed in it (and ringed when new orders came to it) */}
      {shops.length > 1 && (
        <div class="tabs shop-tabs" role="group" aria-label={t("myShops")}>
          {shops.map((shop) => {
            const fresh = shop.offers.reduce((n, offer) => n + offer.fresh, 0);
            return (
              <button
                type="button"
                key={shop.slug}
                class="tab"
                aria-pressed={shop === current}
                data-came={shop !== current && shop.offers.some((offer) => came.has(offer.id) && offer.fresh > 0) ? "" : undefined}
                onClick={() => {
                  setChosen(shop.slug);
                  keepMyShop(shop.slug);
                }}
              >
                {shop.name}
                {fresh > 0 && <span class="tab-count">{fresh}</span>}
              </button>
            );
          })}
        </div>
      )}
      {home &&
        shown.map((shop) => (
          // (the asking, as the merchant who sent it sees it: the owner answers it in the list above)
          shop.rights.every((right) => right === "handle" || right === "cancel") ? (
            <HelperPanel key={shop.slug} shop={shop} now={home.now} came={came} />
          ) : (
            <ShopPanel key={shop.slug} shop={shop} asked={home.me.owner ? undefined : shop.application} email={home.me.email} owner={home.me.owner} now={home.now} came={came} onChange={() => void load()} onCheer={() => setToast(null)} />
          )
        ))}

      {home?.me.owner && <OwnerPanel home={home} onChange={() => void load()} />}
      <p class="foot">{t("footMoney")}</p>
      <Toast
        text={toast}
        action={see && see.text === toast && shops.length > 1 && see.slug !== current?.slug ? t("dingSee") : undefined}
        onAction={() => {
          if (see) {
            setChosen(see.slug);
            keepMyShop(see.slug);
          }
          setToast(null);
        }}
      />
    </div>
  );
}

/** How often the merchant's home looks for new orders. */
const HOME_LOOK_MS = 60_000;

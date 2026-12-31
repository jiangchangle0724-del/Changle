import type { ComponentChildren, Ref } from "preact";
import { came } from "../came";
import { track as trackEvent } from "../track";
// An order's own page: where it is and what's next, its ticket (Ticket.tsx, T78: when, where, and the
// code to show there), how to pay (with the order code to put in the payment note), what was ordered,
// and, while the group buy is open, changing or cancelling it. It opens with the last four digits of
// the phone number it was placed with: this phone remembers them for its own orders, anyone else is
// asked. It keeps itself up to date while it can still move (asked again every 20 seconds it's in
// sight, and as it comes back in sight): what changed is said, and its step fills in. One placed from
// an account says whose it is, and is changed, written on and reviewed, on a phone signed in to that
// account (T174, `hidden`); any other with its code and four digits sees where it stands.
import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import { signedIn, signInAt } from "../../../../../site/src/lib/door";
import type { OrderPage, TalkPage } from "../../api";
import { BASE } from "../../base";
import { TAIL_RE } from "../../engine/phone";
import { weighed } from "../../engine/types";
import { pushCan, PushChip, PushToggle, usePush } from "./push";
import { lookHref } from "../look";
import { ANSWER_MAX } from "../../engine/questions";
import { whereTo } from "../../engine/place";
import { cardIn } from "../../engine/present";
import { dueOf } from "../../engine/summary";
import { readThrough } from "../../engine/talk";
import { go, replaceAddress } from "../nav";
import { ApiFail, getOffer, getOrderHere, getShop, photoUrl, pickupIcsUrl, rememberOrder, restoreSession, previewCart, tailOf } from "../api";
import { answerQuestion, cancelOrder, getTalk, gotOrder, keepMyRef, reviewOrder, sendTalk, uploadReviewPhoto } from "../api-order";
import { useHalfway } from "../halfway";
import { amountOf, getLang, inviteRewardText, inviteValidity, paymentHint, pickupStage, said, saidAt, slotWords, t, whenText, type Key } from "../i18n";
import { waitText } from "./pace";
import { confetti } from "./confetti";
import { DealLines } from "./Deals";
import { IconPresent } from "./Stamps";
import { IssuePanel } from "./Issue";
import { JustBefore, NextCart, useLeft } from "./NextCart";
import { HerePanel, mayHere } from "./Here";
import { ReviewForm } from "./ReviewForm";
import { ReviewItem } from "./Reviews";
import { ShareDoor } from "./ShareDoor";
import { useSoon } from "./soon";
import { TalkStrip } from "./TalkStrip";
import { Road, Ticket, ThereAndThen } from "./Ticket";
import { CopyButton, Ghosts, IconCheck, IconDown, IconNext, IconPeople, IconPhoto, IconShare, IconTalk, initial, Lines, MealNote, money, PayHow, qtyText, Reach, Rests, Sheet, TaxLines, Toast, TopBar, Translated, useLang, useTitle } from "./common";

/** Keep the success announcement separate from the label that returns after two seconds. */
/**
 * 拼单: this group buy, sent to friends as a picture or the order's own link (ShareSheet.tsx); who
 * ordered from it, their names kept short; whose link it came from. Once the group buy no longer takes
 * orders, only who came.
 */
function InvitePanel({ page }: { page: OrderPage }) {
  const { order, offer, shop } = page;
  const open = offer.state === "open";
  // (a shop's own goods: the shop is what's sent, and nobody 拼 anything, T143)
  const store = offer.kind === "store";
  const invited = page.invited ?? { count: 0, names: [] };
  const rewarded = invited.rewarded ?? 0;
  const previous = useRef(rewarded);
  const [earned, setEarned] = useState(0);
  useEffect(() => {
    if (rewarded > previous.current) setEarned(rewarded);
    previous.current = rewarded;
  }, [rewarded]);
  const validity = inviteValidity(shop.invite?.days);
  if (!order.ref || (!open && !invited.count)) return null;
  const link = `${location.origin}${BASE}${store ? `/s/${shop.slug}` : `/t/${offer.id}`}?from=${order.ref}`;
  const named = invited.names.slice(0, 3).join(t("homeAnd"));
  return (
    <section class="panel invite">
      <h2 class="panel-title">{t(store ? "inviteShop" : "inviteTitle")}</h2>
      <div class="invite-row">
        <span class="invite-faces" aria-hidden="true">
          <span class="invite-face invite-me">{t("inviteMe")}</span>
          {invited.names.slice(0, 4).map((name, at) => (
            <span key={at} class="invite-face">
              {[...name][0]}
            </span>
          ))}
          {open && <span class="invite-face invite-more">+</span>}
        </span>
        <p class="invite-line">{!invited.count ? t(store ? "inviteShopNone" : "inviteNone") : invited.count > 3 ? t(store ? "invitedMoreShop" : "invitedMore", { names: named, n: invited.count }) : t(store ? "invitedSomeShop" : "invitedSome", { names: named })}</p>
      </div>
      {/* 邀请有礼: what the shop gives for a new friend, and the coupons friends brought */}
      {open && shop.invite && (
        <p class="invite-reward">
          <span key={earned} class={earned > 0 ? "invite-earned" : undefined}><IconPresent size={16} /></span>
          <span>{inviteRewardText(shop.invite)}</span>
        </p>
      )}
      {open && validity && <p class="hint">{validity}</p>}
      {invited.rewarded ? <p class="hint">{t("inviteRewarded", { n: invited.rewarded })}</p> : null}
      {page.joined && <p class="hint">{t(store ? "joinedFromShop" : "joinedFrom", { name: page.joined })}</p>}
      {open && (
        <ShareDoor
          name={said(store ? shop.name : offer.title)}
          by={store ? "" : said(shop.name)}
          link={link}
          words={t("inviteText", { shop: shop.name })}
          page="order"
          parts={async ({ offerFlyer, shopFlyer }) => (store ? shopFlyer(await getShop(shop.slug), link) : offerFlyer(await getOffer(offer.id), link))}
          class="btn btn-primary btn-block"
        >
          <IconShare />
          {t("inviteSend")}
        </ShareDoor>
      )}
    </section>
  );
}

/** 有一样没货了 (T198): what its shop took off it or put in, what it comes to now, what's to come back to them, and the way out. */
function ShortPanel({ page, due, onCancel }: { page: OrderPage; due: number; onCancel: () => void }) {
  const { short, final } = page.order;
  if (!short || page.order.status === "cancelled") return null;
  return (
    <section class="panel" aria-labelledby="short-title">
      <h2 class="panel-title" id="short-title">
        {t("shortTitle")}
      </h2>
      <ul class="short-lines">
        {short.lines.map((line, at) => (
          <li key={at}>
            <span>
              <strong>{line.name}</strong> {line.now ? t("shortFewer", { q: amountOf(line.unit, line.now), was: amountOf(line.unit, line.was) }) : t("shortNone")}
            </span>
            {line.put && <span>{t("shortPut", { name: line.put.name, q: amountOf(line.put.unit, line.put.qty) })}</span>}
          </li>
        ))}
      </ul>
      {short.words && <Lines class="short-words" text={short.words} />}
      {short.now !== short.was && <p>{t("shortNow", { m: `${final === null ? "≈ " : ""}${money(due)}`, was: money(short.was) })}</p>}
      {short.back && <p>{t(short.backAt ? "shortGave" : "shortGive", { m: money(short.back) })}</p>}
      {page.mayCancel && (
        <button type="button" class="link-btn" onClick={onCancel}>
          {t("shortNot")}
        </button>
      )}
    </section>
  );
}

/** 商品问答: once in their hands, questions others asked about its goods, each to answer once. */
function AnswerPanel({ page, code, tail, onPage }: { page: OrderPage; code: string; tail: string; onPage: (page: OrderPage) => void }) {
  const asked = page.asked ?? [];
  if (!asked.length) return null;
  return (
    <section class="panel">
      <h2 class="panel-title">{t("answerTitle")}</h2>
      <p class="hint">{t("answerLead")}</p>
      <ul class="questions">
        {asked.map((one) => (
          <AnswerItem key={one.id} question={one} code={code} tail={tail} onPage={onPage} />
        ))}
      </ul>
    </section>
  );
}

function AnswerItem({ question: one, code, tail, onPage }: { question: NonNullable<OrderPage["asked"]>[number]; code: string; tail: string; onPage: (page: OrderPage) => void }) {
  const [words, setWords, sent] = useHalfway(`answer.${one.id}`, "");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  async function send() {
    if (!words.trim() || busy) return;
    setBusy(true);
    setProblem(null);
    try {
      const got = await answerQuestion(code, tail, one.id, words);
      sent();
      onPage(got);
    } catch (e) {
      setProblem(t(e instanceof ApiFail && e.code === "network" ? "netDown" : "failed"));
      setBusy(false);
    }
  }
  return (
    <li class="question">
      <p class="hint">{one.good}</p>
      <p class="question-words">
        <span class="qa-mark qa-ask" aria-hidden="true">
          {t("askMarkQ")}
        </span>
        <span>{one.words}</span>
      </p>
      <label class="field">
        <span class="hidden-words">{t("answerField", { q: one.words })}</span>
        <textarea name="answer" rows={2} maxLength={ANSWER_MAX} placeholder={t("answerPlaceholder")} value={words} onInput={(event) => setWords(event.currentTarget.value)} />
      </label>
      <div class="row">
        <button type="button" class="btn btn-quiet btn-sm" disabled={busy || !words.trim()} onClick={() => void send()}>
          {t("answerSend")}
        </button>
        {one.count > 0 && <span class="hint">{t("answerCount", { n: one.count })}</span>}
      </div>
      {problem && (
        <p class="problem" role="alert">
          {problem}
        </p>
      )}
    </li>
  );
}

/** A part of the order with its amount beside its title; once it's done with, folded to that line. */
function ReceiptPanel({ title, end, folded = false, at, children }: { title: string; end?: string; folded?: boolean; /** where to go to for it */ at?: Ref<HTMLElement>; children: ComponentChildren }) {
  const head = (
    <>
      <h2 class="panel-title">{title}</h2>
      {end && <strong class="receipt-end">{end}</strong>}
    </>
  );
  if (!folded)
    return (
      <section class="panel receipt-panel" ref={at}>
        <div class="row-between">{head}</div>
        {children}
      </section>
    );
  return (
    <details class="panel receipt-record">
      <summary>
        {head}
        <IconDown size={18} />
      </summary>
      <div class="stack">{children}</div>
    </details>
  );
}

/** Their last message has been there this long and nobody at the shop has read it: another way to reach it is said. */
const UNREAD_MS = 10 * 60_000;
const unreadLong = ({ notes, seen, now }: TalkPage): boolean => {
  const last = notes[notes.length - 1];
  return !!last && !last.byShop && !seen && now - last.at > UNREAD_MS;
};
/** Under what they wrote: the phone told as the shop answers, where it isn't yet and can be. */
function TalkTell({ code, tail, say }: { code: string; tail: string; say: (text: string) => void }) {
  const push = usePush({ kind: "order", code, tail }, say);
  if (push.on || push.can === "no") return null;
  return (
    <p class="talk-tell">
      <span class="hint">{t("talkTell")}</span>
      <PushChip push={push} label={t("pushMe")} />
    </p>
  );
}

export function OrderView({ code, fresh, asked = false, talking = false }: { code: string; fresh: boolean; asked?: boolean; /** opened from a notice that the shop wrote */ talking?: boolean }) {
  useLang();
  const [tail, setTail] = useState(tailOf(code) ?? "");
  const [typed, setTyped] = useState("");
  // (just placed or changed: the group buy's page handed it over, so it shows at once)
  const [last] = useState(() => tail ? getOrderHere.kept(code, tail) : null);
  const [page, setPage] = useState<OrderPage | null>(last?.page ?? null);
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [asking, setAsking] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const pay = useRef<HTMLElement>(null);
  // 订单留言 (T144): its sheet, a script of its own
  const [talk, setTalk] = useState<typeof import("./OrderTalk") | null>(null);
  const { coming: talkComing, get: getTalkSheet } = useSoon(() => import("./OrderTalk"), !!page?.talk?.open);
  const openTalk = () => getTalkSheet((part) => setTalk(part), () => setToast(t("netDown")));
  // (T162: a screenshot of what they sent, picked on this page, is in the sheet as it opens)
  const [shots, setShots] = useState<File[]>([]);
  // 收据 (T149): the same way
  const [bill, setBill] = useState<typeof import("./BillSheet") | null>(null);
  const { coming: billComing, get: getBill } = useSoon(() => import("./BillSheet"), false);
  const toTalk = useRef(talking);
  const reading = useRef(false);
  reading.current = talk !== null;
  useEffect(() => {
    if (!toTalk.current || !page?.talk || !tail) return;
    toTalk.current = false;
    openTalk();
  }, [!!page?.talk, tail]);
  // no network: the copy this phone kept of it (src/client/sw.js), said to be as it was
  const [kept, setKept] = useState(last?.kept ?? false);
  useTitle(t("orderTitle", { code }));
  // (T131: other shops' goods still in the cart, right after this one is placed)
  const left = useLeft(fresh);
  // just placed: once its tick is drawn, a burst of paper from it
  const tick = useRef<SVGSVGElement>(null);
  const cheered = useRef(false);
  useEffect(() => {
    if (!fresh || cheered.current || !tick.current) return;
    cheered.current = true;
    // (an example shop's order is only a demo: not counted)
    if (page && !page.shop.demo) trackEvent({ kind: "order", page: "order", shop: page.shop.slug, offer: page.offer.id, n: page.order.goods });
    confetti(tick.current);
  });

  async function open(withTail: string) {
    setBusy(true);
    setProblem(null);
    try {
      const { page: got, kept: here } = await getOrderHere(code, withTail);
      setPage(got);
      setKept(here);
      setTail(withTail);
      rememberOrder(got, withTail);
      // (Safari forgets a sign-in after a week away; the site's own cookie may still have it)
      if (got.hidden === "out" && !signedIn()) void restoreSession().then(() => void (signedIn() && open(withTail)));
    } catch (e) {
      const why = e instanceof ApiFail ? e.code : "failed";
      setProblem(t(why === "notfound" ? "tailWrong" : why === "locked" ? "tailLocked" : why === "limit" ? "limit" : why === "network" ? "netDown" : "failed"));
      if (why === "notfound") setTail("");
    }
    setBusy(false);
  }

  useLayoutEffect(() => {
    // ("just placed" is said once: the address loses its ?new=1, so a reload or a shared link doesn't say it again; 评价提醒's ?review=1 the same)
    if (fresh || asked || talking) replaceAddress(location.pathname + location.hash);
    if (tail) void open(tail);
  }, []);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(timer);
  }, [toast]);
  // (拼单: this phone's own link invites no one here)
  const ref = page?.order.ref;
  useEffect(() => {
    if (ref) keepMyRef(ref);
  }, [ref]);

  // ---- live: while it can still move, asked again every 20 seconds it's in sight, and as it comes back in sight ----
  const shown = useRef(page);
  shown.current = page;
  // (订单有问题: and while a problem raised about it waits for its shop)
  const live = !!page && !!tail && ((page.order.status !== "cancelled" && (!page.order.picked || (page.rule?.kind === "post" && !page.order.receivedAt))) || (!!page.issue && !page.issue.closed));
  useEffect(() => {
    if (!live) return;
    let stopped = false;
    const again = async () => {
      if (document.hidden || stopped) return;
      try {
        const { page: got, kept: here } = await getOrderHere(code, tail);
        // (open as its account's, it stays so while whose sign-in this is can't be told)
        if (stopped || (got.hidden && shown.current && !shown.current.hidden)) return;
        setKept(here);
        const said = shown.current && changeOf(shown.current, got);
        setPage(got);
        // (订单留言: with its sheet open, it's there already)
        if (said && !(said === "talkNew" && reading.current)) setToast(t(said));
      } catch {
        // (quietly: the next time, or the next look)
      }
    };
    const timer = setInterval(() => void again(), LIVE_MS);
    const back = () => void (document.hidden || again());
    document.addEventListener("visibilitychange", back);
    addEventListener("online", back);
    return () => {
      stopped = true;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", back);
      removeEventListener("online", back);
    };
  }, [live, tail]);
  // which steps were filled in when last drawn: one filled in since pops in
  const filled = useRef<boolean[]>([]);
  useLayoutEffect(() => {
    if (!page) return;
    const { order, offer, rule } = page;
    filled.current = track(order.status === "confirmed", order.paid, Boolean(offer.arrived), order.picked, order.how === "pickup" ? "trackPicked" : rule?.kind === "post" ? "trackSent" : "trackDelivered").map(([, done]) => done);
  });

  if (!page) {
    return (
      <div class="page page-grouped page-room page-mid">
        <TopBar />
        {tail && !problem ? (
          <Ghosts kind="list" />
        ) : (
          <form
            class="panel"
            onSubmit={(event) => {
              event.preventDefault();
              if (TAIL_RE.test(typed)) void open(typed);
              else setProblem(t("tailWrong"));
            }}
          >
            <h1 class="panel-title">{t("tailTitle", { code })}</h1>
            <label class="field">
              <span class="field-label">{t("tailLabel")}</span>
              <input type="text" name="tail" inputMode="numeric" pattern="[0-9]*" maxLength={4} autocomplete="off" class="code-input" value={typed} aria-invalid={problem ? "true" : undefined} onInput={(event) => setTyped(event.currentTarget.value.replace(/\D/g, "").slice(0, 4))} />
            </label>
            {problem && (
              <p class="problem" role="alert">
                {problem}
              </p>
            )}
            <button type="submit" class="btn btn-primary" disabled={busy || typed.length !== 4}>
              {t("open")}
            </button>
          </form>
        )}
      </div>
    );
  }

  const { order, offer, shop, point, rule } = page;
  const gone = order.status === "cancelled";
  const stage = stageOf(page);
  // (while it waits for the shop's word: until about when to expect it, T188, from when it was placed or last changed)
  const stageLine = stage.line === t("stageWaitConfirmLine") ? waitText(shop, Math.max(order.createdAt, order.updatedAt), Date.now(), stage.line) : stage.line;
  const pickup = !gone && !order.picked && order.how === "pickup";
  const received = !gone && order.picked && (rule?.kind !== "post" || !!order.receivedAt);
  // (still to be had, at a place or a time)
  const toUse = !gone && !order.picked && !page.run && !(order.how === "delivery" && rule?.kind === "post");
  const writable = !!page.talk?.open && !kept;
  const said = page.talk?.state;
  function showPickup() {
    const title = document.getElementById("pickup-heading");
    title?.focus({ preventScroll: true });
    title?.scrollIntoView({ block: "start" });
  }
  async function gotParcel() {
    setBusy(true);
    try {
      setPage(await gotOrder(code, tail));
    } catch {
      setToast(t("failed"));
    } finally {
      setBusy(false);
    }
  }
  // 我付好了 (T150): said by a tap, as a ready line of what they write to the shop (订单留言)
  const claimed = !order.paid && !gone ? (said?.saidPaid ?? null) : null;
  const sentAway = !shop.pays?.ways.length ? !!shop.pay : shop.pays.ways.some((way) => way !== "cash" && way !== "card");
  const maySayPaid = writable && !order.paid && !gone && order.final !== null && sentAway;
  async function sayPaid() {
    setBusy(true);
    try {
      const got = await sendTalk(code, tail, { ready: "paid" });
      setPage((had) => had && { ...had, talk: { open: got.open, state: readThrough(got.notes) } });
    } catch (e) {
      setToast(t(e instanceof ApiFail && e.code === "network" ? "netDown" : "failed"));
    } finally {
      setBusy(false);
    }
  }
  const strip = said?.last && !(claimed && said.last.ready === "paid") && <TalkStrip who={said.fresh ? t("talkNew") : said.last.byShop ? shop.name : t("talkYou")} last={said.last} fresh={said.fresh} busy={talkComing} onOpen={openTalk} />;
  const steps = track(order.status === "confirmed", order.paid, Boolean(offer.arrived), order.picked, order.how === "pickup" ? "trackPicked" : rule?.kind === "post" ? "trackSent" : "trackDelivered");
  const waits = order.final === null;
  // (as its shop counts it, src/engine/summary.ts: less what its deals took off, with its taxes and tip,
  // less what the shop gave back for a problem with it)
  const due = dueOf({ goods: order.goods, fee: order.fee, final: order.final, off: order.off, gst: order.gst, pst: order.pst, tip: order.tip, refunded: order.refunded });

  // (再来一单: from its own group buy while that's on, else from the one of its series that is, T154)
  const again = offer.state === "open" ? offer.id : page.next;
  const orderAgain = again && (
    <button
      type="button"
      class={gone || received ? "btn btn-primary btn-block" : "btn btn-quiet btn-block"}
      onClick={() => {
        try {
          previewCart(again, order.lines);
          go(`${BASE}/t/${again}?go=again`);
        } catch {
          setToast(t("failed"));
        }
      }}
    >
      {t("orderAgain")}
    </button>
  );
  const totalLabel = t(waits ? "totalEstimate" : order.lines.some(line => weighed(line.unit)) ? "finalAmount" : "total");
  // (税, T73: the shop's GST and PST numbers, where it charged either and gave its number)
  const tax = shop.pays?.tax;
  const asksNext = !gone && left.length > 0;
  const taxNumbers = [order.gst && tax?.gstNo ? `GST ${tax.gstNo}` : "", order.pst && tax?.pstNo ? `PST ${tax.pstNo}` : ""].filter(Boolean).join(" · ");
  return (
    <>
    {/* 示例店 (T72): only a demo; and the way to see it as the shop does */}
    {shop.demo && (
      <div class="demo-banner" role="note">
        <p>{t("demoOrder")}</p>
        <a class="demo-link" href={lookHref(shop.slug, `/t/${offer.id}`)}>
          {t("demoOrderLook")}
        </a>
      </div>
    )}
    <div class={asksNext ? "page page-grouped page-room page-order page-with-dock" : "page page-grouped page-room page-order"}>
      <TopBar />

      {/* (on a computer its ticket stays in sight at the left, the rest at the right: T99) */}
      <div class="room-side">
      {/* where it is and what's next, in a line (said aloud as it changes), then its steps at a glance */}
      <section class="hero receipt-head">
        {fresh && !gone && (
          <p class="placed">
            {/* (a ring that pops, then the tick drawn in it) */}
            <svg class="placed-tick" ref={tick} viewBox="0 0 48 48" aria-hidden="true">
              <circle class="placed-ring" cx="24" cy="24" r="22" />
              <path class="placed-mark" d="M14 24.5l7 7 13-14" pathLength={1} />
            </svg>
            {t("placed")}
          </p>
        )}
        {(live || kept) && (
          <p class="live" data-kept={kept ? "" : undefined}>
            <span class="live-dot" aria-hidden="true" />
            {t(kept ? "liveKept" : "liveOn")}
          </p>
        )}
        <div class="stage" data-state={gone ? "gone" : received ? "done" : undefined} aria-live="polite">
          <h1 class="stage-title" key={stage.title}>{t(stage.title)}</h1>
          {stageLine && <Lines key={stageLine} class="stage-line" text={stageLine} />}
          {!gone && !page.hidden && rule?.kind === "post" && order.picked && !order.receivedAt && (
            <button type="button" class="btn btn-primary" disabled={busy || kept} onClick={() => void gotParcel()}>{t("gotParcel")}</button>
          )}
          {/* (what's next is to pay, and how is a screen below on a phone: T150) */}
          {maySayPaid && !claimed && !page.amountChanged && order.status === "confirmed" && (
            <button type="button" class="btn btn-primary btn-sm stage-pay" onClick={() => pay.current?.scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" })}>
              {t("payHowMuch", { m: money(due) })}
              <IconDown size={16} />
            </button>
          )}
        </div>
        {page.run && !order.picked && <Road {...page.run} />}
        {!gone && !received && !page.run && (
          <ol class="track" aria-hidden="true">
            {steps.map(([word, done], at, all) => (
              <li key={word} class={done ? "track-step track-done" : all.findIndex(([, d]) => !d) === at ? "track-step track-next" : "track-step"} data-new={done && filled.current[at] === false ? "" : undefined}>
                <span class="track-dot">{done && <IconCheck />}</span>
                {t(word === "trackPaid" && page.amountChanged ? "trackChecking" : word)}
              </li>
            ))}
          </ol>
        )}
        {/* (a short screen, where the code is below it) */}
        {pickup && <button type="button" class="btn btn-quiet btn-sm ticket-jump" onClick={showPickup}>{t("showPickup")}</button>}
      </section>

      {/* (a word from the shop nobody here has read comes before anything else) */}
      {said?.fresh && strip}
      <ShortPanel page={page} due={due} onCancel={() => setAsking(true)} />
      {/* (休息几天, T112: nobody's there on those days, and this has no time of its own) */}
      <Rests away={shop.away} now={page.now} />
      <Ticket page={page} fresh={fresh}>
        {pickup && !order.to && mayHere(page, page.now) && <HerePanel page={page} code={code} tail={tail} onPage={setPage} say={setToast} />}
      </Ticket>
      {/* 你的单，只认你的账号 (T174): what this phone isn't shown, and how to be */}
      {page.hidden && (
        <section class="panel stack" aria-labelledby="hidden-title">
          <h2 class="panel-title" id="hidden-title">{t("hiddenTitle")}</h2>
          <p class="hint">{t(page.hidden === "out" ? "hiddenWhy" : page.hidden === "other" ? "hiddenOther" : "hiddenBusy")}</p>
          {page.hidden === "out" && (
            <a class="btn btn-quiet btn-block" href={signInAt(`${BASE}/o/${code}`)}>
              {t("hiddenGo")}
            </a>
          )}
        </section>
      )}
      {/* 送礼物 (T158): who it's for, and what the card says */}
      {order.to && (
        <section class="panel gift-for">
          <span class="gift-ask-mark" aria-hidden="true">
            <IconPresent size={20} />
          </span>
          <div class="fact">
            <h2>{t("presentFor", { name: order.to.name })}</h2>
            {order.to.took && <p class="hint">{t("presentTook", { name: order.to.name })}</p>}
            {order.to.took && order.how === "delivery" && <p class="hint">{t("presentHome")}</p>}
            {order.to.words && <Lines text={t("presentCard", { words: cardIn(order.to.words, getLang()) })} />}
          </div>
        </section>
      )}
      {/* 一起点 (T169): what each one's share of it comes to, on its own page */}
      {page.party && (
        <a class="together together-order" href={`${BASE}/p/${page.party.token}`}>
          <span class="together-mark" aria-hidden="true">
            <IconPeople />
          </span>
          <span class="together-words">
            <strong>{page.party.people > 1 ? t("togOrder", { n: page.party.people }) : t("togMine")}</strong>
            <span class="hint">{t("togOrderLine")}</span>
          </span>
          <IconNext size={16} />
        </a>
      )}
      {/* (T110: still to be picked up, or brought at a time: where, and when; on its way, that's now) */}
      {/* (订单留言, T144: what's been written; before that, the way to write, with these) */}
      {!said?.fresh && strip}
      <ThereAndThen
        place={toUse && pickup && !page.door ? whereTo(point?.address) : ""}
        ics={toUse && order.slot ? pickupIcsUrl(shop.slug, order.slot, order.how, pickup ? (point?.id ?? "") : "", getLang()) : null}
        bell={live && !kept && !shop.demo && pushCan() !== "no" && <PushToggle where={{ kind: "order", code: order.code, tail }} label={t("pushMe")} say={setToast} />}
      >
        {writable && !said && !received && !gone && (
          <button type="button" class="btn btn-quiet" aria-busy={talkComing ? "true" : undefined} onClick={openTalk}>
            <IconTalk />
            {t("talkShop")}
          </button>
        )}
      </ThereAndThen>
      </div>

      <div class="room-main">

      {/* in their hands: what they think of it (src/engine/review.ts) */}
      {!shop.demo && (
        <ReviewForm
          of={code}
          mine={page.review ?? null}
          may={page.mayReview === true}
          ask="reviewAsk"
          asked={asked}
          send={async (review) => setPage(await reviewOrder(code, tail, review))}
          photo={(large, small, medium) => uploadReviewPhoto(code, tail, large, small, medium)}
        >
          {page.review && (
            <ul class="reviews">
              <ReviewItem review={{ ...page.review, name: order.name, goods: "", ref: page.review.ref ?? "", helpful: page.review.helpful ?? 0 }} helpful="count" />
            </ul>
          )}
        </ReviewForm>
      )}

      {/* 订单有问题: what went wrong with it, said to its shop (src/engine/issue.ts) */}
      {!shop.demo && <IssuePanel
        page={page}
        code={code}
        tail={tail}
        onPage={(got) => {
          setPage(got);
          setToast(t("issueSent"));
        }}
      />}

      {/* done with, one way or the other: again, in one tap */}
      {(gone || received) && orderAgain}

      {!gone && (
        <ReceiptPanel at={pay} folded={received || order.paid} title={t(page.amountChanged ? "orderAmount" : order.paid ? "stagePaid" : "payTitle")} end={waits ? `${t("estimate")} ${money(due)}` : money(due)}>
          {page.amountChanged ? (
            // (what they had paid, and what it comes to since it was weighed: T204)
            order.had !== undefined && order.had !== due ? (
              <p class="hint">{t(order.had > due ? "hadMore" : "hadLess", { had: money(order.had), due: money(due), d: money(Math.abs(order.had - due)) })}</p>
            ) : (
              received && <p class="hint">{t("checkWeightPayment")}</p>
            )
          ) : (
            <>
              {waits && <p class="hint">{t("payWait")}</p>}
              <PayHow shop={shop} heading={null} />
              <div class="pay-memo">
                <p class="hint">{t("payMemo")}</p>
                <div class="copyable">
                  <strong class="code-inline">{order.code}</strong>
                  <CopyButton text={order.code} label={t("copyCode")} short />
                </div>
              </div>
              {/* 我付好了 (T150): sent away (cash is handed over as it's picked up), the shop is told to look for it */}
              {claimed ? (
                <>
                  <div class="i-paid" role="status">
                    <strong>
                      <IconCheck size={18} />
                      {t("iPaidSaid", { when: saidAt(claimed) })}
                    </strong>
                    <span class="hint">{t("iPaidLine")}</span>
                  </div>
                  {writable && said?.last?.ready === "paid" && (
                    <label class="btn btn-quiet btn-block photo-pick" aria-busy={talkComing ? "true" : undefined}>
                      <input
                        type="file"
                        accept="image/*"
                        aria-label={t("iPaidShot")}
                        onChange={(event) => {
                          const files = [...(event.currentTarget.files ?? [])];
                          event.currentTarget.value = "";
                          if (!files.length) return;
                          setShots(files);
                          openTalk();
                        }}
                      />
                      <IconPhoto size={20} />
                      {t("iPaidShot")}
                    </label>
                  )}
                </>
              ) : (
                maySayPaid && (
                  <button type="button" class={order.status === "confirmed" ? "btn btn-primary btn-block" : "btn btn-quiet btn-block"} disabled={busy} aria-busy={busy} onClick={() => void sayPaid()}>
                    {t("iPaid")}
                  </button>
                )
              )}
            </>
          )}
        </ReceiptPanel>
      )}
      {/* (T131: goods of several shops, an order each: the ones placed just before it are to be paid too) */}
      {fresh && !gone && <JustBefore code={order.code} now={page.now} />}

      <ReceiptPanel title={t("itemsTitle")}>
        <ul class="sum-lines sum-lines-pics">
          {order.lines.map((line) => (
            <li key={line.itemId}>
              <span class="sum-what">
                {/* (a copy this phone kept from before has no pictures) */}
                {line.photo !== undefined && (line.photo ? (
                  <img class="sum-pic" src={photoUrl(line.photo, true)} alt="" width={44} height={44} decoding="async" />
                ) : (
                  <span class="sum-pic sum-pic-none" aria-hidden="true">{initial(line.name)}</span>
                ))}
                <span>
                  {line.name}{" "}
                  <span class="hint">
                    × {amountOf(line.unit, line.qty)}
                    {line.actual !== null && ` · ${t("weighed", { w: qtyText(line.unit, line.actual) })}`}
                  </span>
                  <MealNote meal={line.meal} />
                </span>
              </span>
              <span>{money(line.amount)}</span>
            </li>
          ))}
        </ul>
        <Translated of={[shop.name, ...order.lines.map((line) => line.name), point?.name, point?.address, rule?.label]} />
        <dl class="sums">
          {/* (nothing taken off or put on: the total says it) */}
          {(order.how === "delivery" || order.deals.length > 0 || !!(order.gst || order.pst || order.tip || order.refunded)) && (
            <div>
              <dt>{t(waits ? "goodsEstimate" : "goods")}</dt>
              <dd>{money(order.final === null ? order.goods : order.final - order.fee)}</dd>
            </div>
          )}
          {order.how === "delivery" && (
            <div>
              <dt>{t("fee")}</dt>
              <dd>{order.fee ? money(order.fee) : t("free")}</dd>
            </div>
          )}
          <DealLines deals={order.deals} />
          {/* 税和小费 (T73): with the shop's numbers, where it gave them */}
          <TaxLines gst={order.gst} pst={order.pst} tip={order.tip} rates={order.rates} />
          {/* 退款入账: what the shop gave back for a problem with it */}
          {order.refunded > 0 && (
            <div class="sums-saved">
              <dt>{t("refundedLine")}</dt>
              <dd>−{money(order.refunded)}</dd>
            </div>
          )}
          <div class="sums-total">
            <dt>{totalLabel}</dt>
            <dd>{money(due)}</dd>
          </div>
        </dl>
        <p class="hint">{t("orderedAt", { when: whenText(order.createdAt) })}</p>
        {taxNumbers && <p class="hint">{taxNumbers}</p>}
        {/* 收据 (T149): once it's paid, as a picture to keep */}
        {order.paid && !gone && !waits && !page.amountChanged && (
          <button type="button" class="btn btn-quiet btn-sm order-receipt" aria-busy={billComing ? "true" : undefined} onClick={() => getBill((part) => setBill(part), () => setToast(t("netDown")))}>
            {t("orderReceipt")}
          </button>
        )}
      </ReceiptPanel>

      {(shop.look || shop.contact) && (
        <section class="panel">
          <Reach look={shop.look} contact={shop.contact} />
        </section>
      )}
      {/* (over with: the way to write waits down here, by how else to reach them) */}
      {writable && !said && (received || gone) && (
        <button type="button" class="btn btn-quiet btn-block" aria-busy={talkComing ? "true" : undefined} onClick={openTalk}>
          <IconTalk />
          {t("talkShop")}
        </button>
      )}

      {!gone && !received && !page.mayChange && orderAgain}
      {/* 拼单: the group buy, sent to friends from this order's own link */}
      {!gone && <InvitePanel page={page} />}

      {/* 商品问答: questions about its goods, for the one who got them to answer */}
      <AnswerPanel
        page={page}
        code={code}
        tail={tail}
        onPage={(got) => {
          setPage(got);
          setToast(t("answerThanks"));
        }}
      />

      {!gone && !received && !page.hidden &&
        (page.mayChange ? (
          <div class="row">
            {/* (a gift somebody took by its link is theirs to say when and where) */}
            {!order.to?.took && (
              <a class="btn btn-quiet grow" href={`${BASE}/t/${offer.id}?change=${order.code}`}>
                {t("change")}
              </a>
            )}
            <button type="button" class="btn btn-quiet" onClick={() => setAsking(true)}>
              {t("cancel")}
            </button>
          </div>
        ) : (
          <p class="hint">{t("noChange")}</p>
        ))}
      <a class="link-btn center" href={`${BASE}${offer.kind === "store" ? `/s/${shop.slug}` : `/t/${offer.id}`}`}>
        {t(offer.kind === "store" ? "toShop" : "toOffer")}
      </a>
      <p class="foot">{t("footMoney")}</p>
      </div>

      {asking && (
        <Sheet
          title={t("cancelAsk")}
          onClose={() => setAsking(false)}
          footer={
            <div class="row">
              <button type="button" class="btn btn-quiet grow" onClick={() => setAsking(false)}>
                {t("cancelNo")}
              </button>
              <button
                type="button"
                class="btn btn-danger"
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  try {
                    setPage(await cancelOrder(code, tail));
                    setToast(t("cancelled"));
                  } catch (e) {
                    const why = e instanceof ApiFail ? e.code : "failed";
                    setToast(t(why === "paid" ? "errPaid" : why === "closed" ? "noChange" : why === "network" ? "netDown" : "failed"));
                  }
                  setBusy(false);
                  setAsking(false);
                }}
              >
                {t("cancelYes")}
              </button>
            </div>
          }
        >
          <p>{t("cancelBody")}</p>
        </Sheet>
      )}
      {bill && <bill.BuyerBill page={page} due={due} onClose={() => setBill(null)} />}
      {talk && page.talk && (
        <talk.OrderTalk
          side="buyer"
          name={shop.name}
          order={{ code: order.code, status: order.status, how: order.how, pickedAt: order.picked ? page.now : null, paidAt: order.paid ? page.now : null }}
          open={page.talk.open}
          was={said?.last ?? null}
          get={() => getTalk(code, tail)}
          put={(note) => sendTalk(code, tail, note)}
          onPage={(got) => setPage((had) => had && { ...had, talk: { open: got.open, state: readThrough(got.notes) } })}
          pictures={{ tail, first: shots }}
          onClose={() => {
            setTalk(null);
            setShots([]);
          }}
          foot={(got) =>
            shop.demo ? null : unreadLong(got) && (shop.look?.phone || shop.look?.wechat) ? (
              <p class="talk-tell">
                <span class="hint">{t("talkUnread")}</span>
                {shop.look.phone ? (
                  <a class="btn btn-quiet btn-sm" href={`tel:${shop.look.phone}`}>
                    {t("shopCall")}
                  </a>
                ) : (
                  <CopyButton text={shop.look.wechat} label={t("shopWechat")} />
                )}
              </p>
            ) : (
              live && got.notes.some((note) => !note.byShop) && <TalkTell code={order.code} tail={tail} say={setToast} />
            )
          }
        />
      )}
      <Toast text={toast} />
      {/* (T131: another shop's goods still in the cart: straight to its checkout) */}
      {asksNext && <NextCart left={left} />}
    </div>
    </>
  );
}

/** How often an open order page asks again. */
const LIVE_MS = 20_000;

/** Where an order is, in a line, and what's next: what to write, or where to go and when (the merchant's own words on it, once the goods are in). */
function stageOf({ order, offer, rule, amountChanged, run, talk }: OrderPage): { title: Key; line: string } {
  // (说付过了, T150: it's the shop's turn)
  const claimed = !order.paid && !!talk?.state?.saidPaid;
  // (paid for already, T198: what's to come back to them)
  if (order.status === "cancelled") return { title: "stageCancelled", line: order.short?.back ? t(order.short.backAt ? "goneGave" : "goneGive", { m: money(order.short.back) }) : "" };
  const post = order.how === "delivery" && rule?.kind === "post";
  if (order.picked && post) return order.receivedAt ? { title: "parcelDelivered", line: t("stageThanks") } : { title: "stageSent", line: "" };
  if (order.picked) return { title: order.how === "pickup" ? "stagePicked" : "stageDelivered", line: t("stageThanks") };
  if (order.how === "pickup") return { title: pickupStage(order.status, !!offer.arrived), line: paymentHint(order, amountChanged, claimed) };
  // (送货路线, T115: the driver is on the way, and how many doors are before this one)
  if (run) return { title: run.ahead ? "stageOut" : "stageNext", line: [run.ahead ? t("wayAhead", { n: run.ahead }) : t("stageNextLine"), paymentHint(order, amountChanged, claimed)].filter(Boolean).join(" · ") };
  if (offer.arrived) {
    const said = offer.arrived.note.trim();
    // (预约时间: the time booked, before the merchant's words; it says more than the hours)
    const booked = order.slot ? t("orderSlot", { when: slotWords(order.slot) }) : "";
    return { title: post ? "stageArrivedPost" : "stageArrivedDelivery", line: [post ? "" : booked, said, paymentHint(order, amountChanged, claimed)].filter(Boolean).join(" · ") };
  }
  if (amountChanged) return { title: "checkWeightPayment", line: "" };
  if (order.paid) return { title: "stageWaitGoods", line: t("stageWaitGoodsLine") };
  if (order.status === "confirmed" && order.final === null) return { title: "stageWaitWeight", line: "" };
  if (order.status === "confirmed" && order.lines.some(line => weighed(line.unit))) return { title: "stageWeightReady", line: "" };
  if (order.status === "confirmed") return { title: claimed ? "stageClaimed" : "stagePay", line: "" };
  return { title: "stageWaitConfirm", line: t("stageWaitConfirmLine") };
}

/** What changed between two looks at an order, the most to know first; null when nothing did. */
function changeOf(was: OrderPage, now: OrderPage): Key | null {
  if (now.order.status === "cancelled" && was.order.status !== "cancelled") return "liveCancelled";
  if (now.order.receivedAt && !was.order.receivedAt) return "parcelDelivered";
  if (now.order.picked && !was.order.picked) return now.rule?.kind === "post" ? "stageSent" : "liveDone";
  if (now.run && !was.run) return now.run.ahead ? "liveOut" : "stageNext";
  if (now.run && !now.run.ahead && was.run?.ahead) return "stageNext";
  if (now.offer.arrived && !was.offer.arrived) return "liveArrived";
  // (有一样没货了, T198: more to know than that it's confirmed, which it is by that)
  if (now.order.short && now.order.short.at !== was.order.short?.at) return "liveShort";
  if (now.order.short?.backAt && !was.order.short?.backAt) return "liveBack";
  if (now.order.paid && !was.order.paid) return "livePaid";
  if (now.order.status === "confirmed" && was.order.status !== "confirmed") return "liveConfirmed";
  // 订单有问题: its shop answered (or answered again)
  if (now.issue && was.issue && now.issue.repliedAt !== was.issue.repliedAt) return "liveIssue";
  // 订单留言 (T144): it wrote
  if (now.talk?.state?.fresh && now.talk.state.n !== was.talk?.state?.n) return "talkNew";
  return null;
}

/** An order's way, step by step, and which steps are behind it: placed, confirmed, paid, the goods in, handed over. */
function track(confirmed: boolean, paid: boolean, arrived: boolean, picked: boolean, last: Key): [Key, boolean][] {
  return [
    ["trackPlaced", true],
    ["trackConfirmed", confirmed],
    ["trackPaid", paid],
    ["trackArrived", arrived || picked],
    [last, picked],
  ];
}

came("order", { OrderView });

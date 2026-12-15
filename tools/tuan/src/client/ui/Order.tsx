import { track as trackEvent, watchLink } from "../track";
// An order's own page: what was ordered, where it goes, how to pay (with the order code to put in
// the payment note), and, while the group buy is open, changing or cancelling it. It opens with
// the last four digits of the phone number it was placed with: this phone remembers them for its
// own orders, anyone else is asked. At its top it says in a line where the order is and what's next,
// the way a delivery app does, and keeps itself up to date while it can still move (asked again
// every 20 seconds it's in sight, and as it comes back in sight): what changed is said, and its step
// fills in.
import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import { TAIL_HEADER, type OrderPage } from "../../api";
import { BASE } from "../../base";
import { TAIL_RE } from "../../engine/phone";
import { weighed } from "../../engine/types";
import { PushToggle } from "./push";
import { ANSWER_MAX } from "../../engine/questions";
import { go, replaceAddress } from "../nav";
import { answerQuestion, ApiFail, cancelOrder, getOrderHere, keepMyRef, rememberOrder, previewCart, tailOf } from "../api";
import { slotWords, t, unitName, whenText, type Key } from "../i18n";
import { confetti } from "./confetti";
import { QR_OPTIONS, qrPath } from "./qr";
import { DealLines } from "./Deals";
import { IconPresent } from "./Stamps";
import { IssuePanel } from "./Issue";
import { HerePanel, hereState, mayHere } from "./Here";
import { PhotoRow, ReviewPanel } from "./Reviews";
import { Copyable, CopyButton, Ghosts, IconCheck, IconClock, IconShare, Lines, money, PayHow, qtyText, Reach, Sheet, Toast, TopBar, useLang, useTitle } from "./common";

/**
 * 拼单: this group buy, sent to friends from the order's own link (the phone's share sheet, else the
 * link copied, as WeChat wants); who ordered from it, their names kept short; whose link it came from.
 * Once the group buy no longer takes orders, only who came.
 */
function InvitePanel({ page }: { page: OrderPage }) {
  const { order, offer, shop } = page;
  const open = offer.state === "open";
  const invited = page.invited ?? { count: 0, names: [] };
  if (!order.ref || (!open && !invited.count)) return null;
  const link = `${location.origin}${BASE}/t/${offer.id}?from=${order.ref}`;
  const named = invited.names.slice(0, 3).join(t("homeAnd"));
  const share = async () => {
    try {
      await navigator.share({ title: `${shop.name} · ${offer.title}`, text: t("inviteText", { shop: shop.name }), url: link });
      trackEvent({ kind: "share", page: "order", what: "link" });
    } catch {
      // (put away without sending: nothing to do)
    }
  };
  return (
    <section class="panel invite" onClickCapture={e => { if (e.target instanceof Element && e.target.closest(".copy button")) watchLink(e.currentTarget, "order"); }}>
      <h2 class="panel-title">{t("inviteTitle")}</h2>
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
        <p class="invite-line">{!invited.count ? t("inviteNone") : invited.count > 3 ? t("invitedMore", { names: named, n: invited.count }) : t("invitedSome", { names: named })}</p>
      </div>
      {/* 邀请有礼: what the shop gives for a new friend, and the coupons friends brought */}
      {open && shop.invite && (
        <p class="invite-reward">
          <IconPresent size={16} />
          {t(shop.invite.min ? "inviteRewardMin" : "inviteReward", { off: money(shop.invite.off), min: money(shop.invite.min) })}
        </p>
      )}
      {invited.rewarded ? <p class="hint">{t("inviteRewarded", { n: invited.rewarded })}</p> : null}
      {page.joined && <p class="hint">{t("joinedFrom", { name: page.joined })}</p>}
      {open &&
        (typeof navigator.share === "function" ? (
          <button type="button" class="btn btn-primary btn-block" onClick={() => void share()}>
            <IconShare />
            {t("inviteSend")}
          </button>
        ) : (
          <CopyButton text={link} label={t("inviteCopy")} />
        ))}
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
  const [words, setWords] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  async function send() {
    if (!words.trim() || busy) return;
    setBusy(true);
    setProblem(null);
    try {
      onPage(await answerQuestion(code, tail, one.id, words));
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

/** 预约时间: the time the buyer booked, where the hours would say when. */
function SlotLine({ slot }: { slot: { at: number; end: number } }) {
  return (
    <p class="order-slot">
      <IconClock size={14} />
      {t("orderSlot", { when: slotWords(slot) })}
    </p>
  );
}

/** Authenticated order photos stay in memory. Retry just the failed size of this photo. */
function OrderPhoto({ code, tail, id, small, alt }: { code: string; tail: string; id: string; small: boolean; alt: string }) {
  const [attempt, setAttempt] = useState(0);
  const [src, setSrc] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    const fail = () => { if (!signal.aborted) setFailed(true); };
    async function load() {
      const response = await fetch(`${BASE}/api/orders/${code}/issue/photos/${id}${small ? "/s" : ""}`, {
        headers: { [TAIL_HEADER]: tail }, cache: "no-store", signal,
      });
      if (!response.ok) return fail();
      const reader = new FileReader();
      reader.onerror = fail;
      reader.onload = () => { if (!signal.aborted) setSrc(String(reader.result)); };
      reader.readAsDataURL(await response.blob());
    }
    void load().catch(fail);
    return () => controller.abort();
  }, [code, tail, id, small, attempt]);

  const retry = () => {
    setSrc(null);
    setFailed(false);
    setAttempt(n => n + 1);
  };
  // PhotoRow owns the thumbnail button. While failed, the same button retries for touch and keyboard.
  const fallback = useRef<HTMLSpanElement>(null);
  const label = t("issuePhotoRetry");
  useLayoutEffect(() => {
    if (!failed || !small) return;
    const button = fallback.current?.closest("button");
    if (!button) return;
    const original = button.getAttribute("aria-label")!;
    const onRetry = (event: MouseEvent) => {
      event.stopImmediatePropagation();
      retry();
    };
    button.setAttribute("aria-label", label);
    button.addEventListener("click", onRetry, true);
    return () => {
      button.setAttribute("aria-label", original);
      button.removeEventListener("click", onRetry, true);
    };
  }, [failed, label, small]);
  if (failed) return small ? (
    <span ref={fallback} class="photo-retry">{label}</span>
  ) : (
    <button type="button" class="btn btn-quiet photo-retry" onClick={retry}>{label}</button>
  );
  if (!src) return <span class="hint" role="status">{t("loading")}</span>;
  return <img class={small ? undefined : "look-photo"} src={src} alt={alt} onError={() => setFailed(true)} />;
}

export function OrderView({ code, fresh, asked = false }: { code: string; fresh: boolean; asked?: boolean }) {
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
  // no network: the copy this phone kept of it (src/client/sw.js), said to be as it was
  const [kept, setKept] = useState(last?.kept ?? false);
  useTitle(t("orderTitle", { code }));
  // just placed: once its tick is drawn, a burst of paper from it
  const tick = useRef<SVGSVGElement>(null);
  const cheered = useRef(false);
  useEffect(() => {
    if (!fresh || cheered.current || !tick.current) return;
    cheered.current = true;
    if (page) trackEvent({ kind: "order", page: "order", shop: page.shop.slug, offer: page.offer.id, n: page.order.goods });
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
      rememberOrder({ code, tail: withTail, offerId: got.offer.id, title: got.offer.title, shop: got.shop.name, at: got.order.createdAt });
    } catch (e) {
      const why = e instanceof ApiFail ? e.code : "failed";
      setProblem(t(why === "notfound" ? "tailWrong" : why === "locked" ? "tailLocked" : why === "limit" ? "limit" : why === "network" ? "netDown" : "failed"));
      if (why === "notfound") setTail("");
    }
    setBusy(false);
  }

  useLayoutEffect(() => {
    // ("just placed" is said once: the address loses its ?new=1, so a reload or a shared link doesn't say it again; 评价提醒's ?review=1 the same)
    if (fresh || asked) replaceAddress(location.pathname + location.hash);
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
        if (stopped) return;
        setKept(here);
        const said = shown.current && changeOf(shown.current, got);
        setPage(got);
        if (said) setToast(t(said));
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
      <div class="page page-grouped">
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
  async function gotParcel() {
    setBusy(true);
    try {
      const response = await fetch(`${BASE}/api/orders/${code}/received`, {
        method: "POST", headers: { "content-type": "application/json", [TAIL_HEADER]: tail }, body: "{}",
      });
      if (!response.ok) throw new Error();
      setPage(await response.json() as OrderPage);
    } catch {
      setToast(t("failed"));
    } finally {
      setBusy(false);
    }
  }
  const steps = track(order.status === "confirmed", order.paid, Boolean(offer.arrived), order.picked, order.how === "pickup" ? "trackPicked" : rule?.kind === "post" ? "trackSent" : "trackDelivered");
  const waits = order.final === null;
  // (less what its deals took off: src/engine/deals.ts)
  // (退款入账: less what the shop gave back for a problem with it)
  const due = Math.max(0, (order.final ?? order.goods + order.fee) - order.off - order.refunded);

  return (
    <div class="page page-grouped">
      <TopBar />

      <section class={`hero${gone ? " receipt-gone" : ""}`}>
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
        {/* just placed: the code comes up with the tick (said once, see above) */}
        <h1 class={fresh && !gone ? "code-new" : undefined}>
          <span class="code">{order.code}</span>
        </h1>
        <p class="hint">
          {shop.name} · {offer.title}
          {!gone && ` · ${t("seq", { n: order.seq })}`}
        </p>
        {/* where it is and what's next, in a line (said aloud as it changes), then its steps at a glance */}
        <div class="stage" data-state={gone ? "gone" : order.picked && (rule?.kind !== "post" || order.receivedAt) ? "done" : undefined} aria-live="polite">
          <p class="stage-title">{t(stage.title)}</p>
          {!gone && rule?.kind === "post" && order.picked && !order.receivedAt && (
            <button type="button" class="btn btn-primary" disabled={busy || kept} onClick={() => void gotParcel()}>{t("gotParcel")}</button>
          )}
          {stage.line && <Lines class="stage-line" text={stage.line} />}
        </div>
        {!gone && (
          <ol class="track" aria-hidden="true">
            {steps.map(([word, done], at, all) => (
              <li key={word} class={done ? "track-step track-done" : all.findIndex(([, d]) => !d) === at ? "track-step track-next" : "track-step"} data-new={done && filled.current[at] === false ? "" : undefined}>
                <span class="track-dot">{done && <IconCheck />}</span>
                {t(word === "trackPaid" && page.amountChanged ? "trackChecking" : word)}
              </li>
            ))}
          </ol>
        )}
        {(live || kept) && (
          <div class="live-row">
            <p class="live" data-kept={kept ? "" : undefined}>
              <span class="live-dot" aria-hidden="true" />
              {t(kept ? "liveKept" : "liveOn")}
            </p>
            {/* (told on the phone, locked or not, as it moves: push.tsx) */}
            {live && !kept && <PushToggle where={{ kind: "order", code: order.code, tail }} label={t("pushMe")} say={setToast} />}
          </div>
        )}
      </section>

      {!gone && (
        <section class="panel">
          <h2 class="panel-title">{t(page.amountChanged ? "orderAmount" : "payTitle")}</h2>
          <dl class="sums">
            <div class="sums-total">
              <dt>{t(waits ? "totalEstimate" : order.lines.some((line) => weighed(line.unit)) ? "finalAmount" : "total")}</dt>
              <dd>{money(due)}</dd>
            </div>
          </dl>
          {page.amountChanged ? (
            stage.title !== "checkWeightPayment" && <p class="hint">{t("checkWeightPayment")}</p>
          ) : (
            <>
              {waits && <p class="hint">{t("payWait")}</p>}
              <PayHow shop={shop} heading={null} />
              <div class="fact">
                <h3>{t("payMemo")}</h3>
                <div class="row-between">
                  <strong class="code-inline">{order.code}</strong>
                  <CopyButton text={order.code} label={t("copyCode")} />
                </div>
              </div>
            </>
          )}
          <Reach look={shop.look} contact={shop.contact} />
        </section>
      )}

      {/* 我到了: at the pickup point, one tap rings the shop's phones */}
      {mayHere(page, page.now) && <HerePanel page={page} code={code} tail={tail} onPage={setPage} say={setToast} />}

      {/* picking it up: a code the merchant scans with their phone's camera, which opens this order on their page */}
      {!gone && !order.picked && order.how === "pickup" && (
        <section class="panel pickup-code">
          <h2 class="panel-title">{t("pickupCodeTitle")}</h2>
          <QrCode text={`${location.origin}${BASE}/my/t/${offer.id}?pick=${order.code}`} label={t("pickupCodeTitle")} />
          <p class="hint">{t("pickupCodeLine")}</p>
        </section>
      )}

      <section class="panel">
        <h2 class="panel-title">{t(rule?.kind === "post" ? "postTitle" : "whereTitle")}</h2>
        {order.how === "pickup" ? (
          <div class="fact">
            <h3>
              {t("pickup")} · {point?.name ?? ""}
            </h3>
            {point?.address && <Lines text={point.address} />}
            {order.slot ? <SlotLine slot={order.slot} /> : point?.hours && <p class="hint">{point.hours}</p>}
          </div>
        ) : (
          <div class="fact">
            <h3>
              {t(rule?.kind === "post" ? "post" : "delivery")} · {rule?.label ?? ""}
            </h3>
            <Lines text={order.address} />
            {order.slot ? <SlotLine slot={order.slot} /> : rule?.hours && <p class="hint">{rule.hours}</p>}
            {order.track && (
              <div class="fact">
                <h3>{t("trackLabel")}</h3>
                <Copyable text={order.track} label={t("trackCopy")} />
              </div>
            )}
          </div>
        )}
        <p class="hint">
          {order.name} · ···· {order.tail}
          {order.wechat ? ` · ${order.wechat}` : ""}
        </p>
        {order.note && <Lines text={order.note} class="hint" />}
      </section>

      {/* 拼单: the group buy, sent to friends from this order's own link */}
      {!gone && <InvitePanel page={page} />}

      <section class="panel">
        <h2 class="panel-title">{t("itemsTitle")}</h2>
        <ul class="sum-lines">
          {order.lines.map((line) => (
            <li key={line.itemId}>
              <span>
                {line.name}{" "}
                <span class="hint">
                  × {qtyText(line.unit, line.qty)}
                  {weighed(line.unit) ? "" : ` ${unitName(line.unit)}`}
                  {line.actual !== null && ` · ${t("weighed", { w: qtyText(line.unit, line.actual) })}`}
                </span>
              </span>
              <span>{money(line.amount)}</span>
            </li>
          ))}
        </ul>
        <dl class="sums">
          <div>
            <dt>{t(waits ? "goodsEstimate" : "goods")}</dt>
            <dd>{money(order.final === null ? order.goods : order.final - order.fee)}</dd>
          </div>
          {order.how === "delivery" && (
            <div>
              <dt>{t("fee")}</dt>
              <dd>{order.fee ? money(order.fee) : t("free")}</dd>
            </div>
          )}
          <DealLines deals={order.deals} />
          {/* 退款入账: what the shop gave back for a problem with it */}
          {order.refunded > 0 && (
            <div class="sums-saved">
              <dt>{t("refundedLine")}</dt>
              <dd>−{money(order.refunded)}</dd>
            </div>
          )}
        </dl>
        <p class="hint">{t("orderedAt", { when: whenText(order.createdAt) })}</p>
      </section>

      {/* in their hands: what they think of it (src/engine/review.ts) */}
      <ReviewPanel
        page={page}
        code={code}
        tail={tail}
        asked={asked}
        onPage={(got) => {
          setPage(got);
          setToast(t("reviewThanks"));
        }}
      />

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

      {/* 订单有问题: what went wrong with it, said to its shop (src/engine/issue.ts) */}
      <IssuePanel
        page={page.issue?.photos.length ? { ...page, issue: { ...page.issue, photos: [] } } : page}
        code={code}
        tail={tail}
        onPage={(got) => {
          setPage(got);
          setToast(t("issueSent"));
        }}
      />

      {page.issue && page.issue.photos.length > 0 && (
        <section class="panel">
          <h2 class="panel-title">{t("issuePhotos")}</h2>
          <PhotoRow photos={page.issue.photos} name={order.name}
            image={(id, small, alt) => <OrderPhoto key={id} code={code} tail={tail} id={id} small={small} alt={alt} />} />
        </section>
      )}

      {!gone &&
        (page.mayChange ? (
          <div class="row">
            <a class="btn btn-quiet grow" href={`${BASE}/t/${offer.id}?change=${order.code}`}>
              {t("change")}
            </a>
            <button type="button" class="btn btn-quiet" onClick={() => setAsking(true)}>
              {t("cancel")}
            </button>
          </div>
        ) : (
          <p class="hint">{t("noChange")}</p>
        ))}
      {offer.state === "open" && (gone || !page.mayChange) && (
        <button
          type="button"
          class="btn btn-primary btn-block"
          onClick={() => {
            try {
              previewCart(offer.id, order.lines);
              go(`${BASE}/t/${offer.id}?go=again`);
            } catch {
              setToast(t("failed"));
            }
          }}
        >
          {t("orderAgain")}
        </button>
      )}
      <a class="link-btn center" href={`${BASE}/t/${offer.id}`}>
        {t("toOffer")}
      </a>
      <p class="foot">{t("footMoney")}</p>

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
      <Toast text={toast} />
    </div>
  );
}

/** A QR code of `text`, drawn once the code that makes it has come: it's fetched only for this (uqr, as the poster's). */
function QrCode({ text, label }: { text: string; label: string }) {
  const [drawn, setDrawn] = useState<{ size: number; path: string } | null>(null);
  useEffect(() => {
    let live = true;
    void import("uqr").then(({ encode }) => {
      if (!live) return;
      const qr = encode(text, QR_OPTIONS);
      setDrawn({ size: qr.size, path: qrPath(qr.data) });
    });
    return () => {
      live = false;
    };
  }, [text]);
  return (
    <div class="qr" role="img" aria-label={label}>
      {drawn && (
        <svg viewBox={`0 0 ${drawn.size} ${drawn.size}`} shape-rendering="crispEdges" aria-hidden="true">
          <path d={drawn.path} />
        </svg>
      )}
    </div>
  );
}

/** How often an open order page asks again. */
const LIVE_MS = 20_000;

/** Where an order is, in a line, and what's next: what to write, or where to go and when (the merchant's own words on it, once the goods are in). */
function stageOf({ order, offer, point, rule, amountChanged }: OrderPage): { title: Key; line: string } {
  if (order.status === "cancelled") return { title: "stageCancelled", line: "" };
  const post = order.how === "delivery" && rule?.kind === "post";
  if (order.picked && order.here && order.how === "pickup") return { title: hereState(order), line: t("stageThanks") };
  if (order.picked && post) return order.receivedAt ? { title: "parcelDelivered", line: t("stageThanks") } : { title: "stageSent", line: "" };
  if (order.picked) return { title: order.how === "pickup" ? "stagePicked" : "stageDelivered", line: t("stageThanks") };
  if (offer.arrived) {
    const said = offer.arrived.note.trim();
    // (预约时间: the time booked, before the merchant's words; it says more than the hours)
    const booked = order.slot ? t("orderSlot", { when: slotWords(order.slot) }) : "";
    if (order.how === "pickup") return { title: "stageArrivedPickup", line: [point?.name, booked, said || (booked ? "" : point?.hours)].filter(Boolean).join(" · ") };
    return { title: post ? "stageArrivedPost" : "stageArrivedDelivery", line: post ? said : [booked, said].filter(Boolean).join(" · ") };
  }
  if (amountChanged) return { title: "checkWeightPayment", line: "" };
  if (order.paid) return { title: "stageWaitGoods", line: t("stageWaitGoodsLine") };
  if (order.status === "confirmed" && order.final === null) return { title: "stageWaitWeight", line: "" };
  if (order.status === "confirmed" && order.lines.some(line => weighed(line.unit))) return { title: "stageWeightReady", line: t("stagePayLine", { code: order.code }) };
  if (order.status === "confirmed") return { title: "stagePay", line: t("stagePayLine", { code: order.code }) };
  return { title: "stageWaitConfirm", line: t("stageWaitConfirmLine") };
}

/** What changed between two looks at an order, the most to know first; null when nothing did. */
function changeOf(was: OrderPage, now: OrderPage): Key | null {
  if (now.order.status === "cancelled" && was.order.status !== "cancelled") return "liveCancelled";
  if (now.order.receivedAt && !was.order.receivedAt) return "parcelDelivered";
  if (now.order.picked && !was.order.picked) return now.rule?.kind === "post" ? "stageSent" : "liveDone";
  if (now.offer.arrived && !was.offer.arrived) return "liveArrived";
  if (now.order.paid && !was.order.paid) return "livePaid";
  if (now.order.status === "confirmed" && was.order.status !== "confirmed") return "liveConfirmed";
  // 订单有问题: its shop answered (or answered again)
  if (now.issue && was.issue && now.issue.repliedAt !== was.issue.repliedAt) return "liveIssue";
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

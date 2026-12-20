// A month gone by, told (src/app/review.ts): on a card like the wallet's, what was spent, against the month before, and
// what came in and was left; then where it went, what was unlike the usual, its days, how its budgets ended and what is
// paid on a schedule. Read-only, like the overview and the year report it sits beside: reading it changes nothing.
// Vault lifetime follows the year report.
import { useEffect, useId, useMemo, useRef, useState } from "preact/hooks";
import { bookOf } from "../../../src/app/ledger";
import type { SharePick } from "../../../src/app/transactions";
import { reviewable, reviewOf, type Change, type MonthReview } from "../../../src/app/review";
import { addMonths, monthOf } from "../../../src/core/dates";
import type { OpenVault } from "../../../src/vault/crypto";
import type { Store, Synced } from "../../../src/vault/sync";
import { getLang, t } from "../i18n";
import { Spend, monthName, monthText } from "./charts";
import { amountText, moneyText, Note, PeriodPick, Shell, SyncLine, todayHere, useLang, type Sync } from "./common";
import { Pair } from "./Insights";
import { Figure } from "./figure";
import { Swatch } from "./glyphs";
import { dayName } from "./ledger-shared";
import { BudgetMeter } from "./meters";
import { Rhythm } from "./pace";
import { isDemo, openRoom, roomRemote, type Room } from "./room";
import { percent } from "./shares";
import { Light } from "./Wallet";
import { Info } from "./Info";

/** The most categories named where the money went; the rest are said together. */
const NAMED = 5;

/** `month`: the month to tell first (otherwise the latest gone by); another can be chosen from the list. */
export function Review({ vault, month, picked, spent, back, locked, gone, signedOut }: { vault: OpenVault; month?: string; picked?: (month: string) => void; spent?: (share: SharePick) => void; back: () => void; locked: () => void; gone: () => void; signedOut: () => void }) {
  useLang();
  const [room, setRoom] = useState<Room | "taken" | "broken" | null>(null);
  const [version, setVersion] = useState(0);
  const [chosen, setChosen] = useState<string | undefined>(month);
  const [sync, setSync] = useState<Sync>("working");
  const alive = useRef(true);
  const ends = useRef({ locked, gone, signedOut });
  ends.current = { locked, gone, signedOut };

  /** In step with the server, once, as the screen comes up (another device may have imported meanwhile). */
  const keep = (store: Store): void => {
    setSync("working");
    void (async () => {
      const remote = roomRemote();
      let synced: Synced | null;
      try {
        await store.flush();
        synced = await store.sync(remote);
      } catch {
        synced = null;
      }
      if (!alive.current) return;
      if (remote.signedOut !== null) return ends.current.signedOut();
      if (remote.locked) return ends.current.locked();
      if (synced && !synced.ok && synced.why === "wrong-vault") return ends.current.gone();
      setVersion((v) => v + 1);
      const pending = store.status().pending;
      setSync(synced === null ? { why: "device" } : pending === 0 ? "done" : synced.ok ? { pending } : synced.why === "offline" ? "offline" : { why: synced.why });
    })();
  };
  useEffect(() => {
    alive.current = true;
    let held: Room | null = null;
    void (async () => {
      try {
        const opened = await openRoom(vault);
        if (!alive.current) return void (opened !== "taken" && opened.release());
        if (opened === "taken") return setRoom("taken");
        held = opened;
        setRoom(opened);
        keep(opened.store);
      } catch {
        if (alive.current) setRoom("broken");
      }
    })();
    return () => {
      alive.current = false;
      held?.release();
    };
  }, [vault]);

  const today = todayHere();
  const months = useMemo(() => (room && typeof room === "object" ? reviewable(room.store, today) : []), [room, version, today]);
  const shown = chosen && months.includes(chosen) ? chosen : months[0];
  const reviews = useMemo(() => (room && typeof room === "object" && shown ? reviewOf(room.store, shown) : []), [room, version, shown]);

  if (room === "taken" || room === "broken")
    return (
      <Shell back={back} heading="reviewTitle">
        <Note tone={room === "taken" ? "warn" : "error"}>{t(room === "taken" ? "cacheTaken" : "roomBroken")}</Note>
      </Shell>
    );
  if (room === null)
    return (
      <Shell back={back} heading="reviewTitle">
        <p class="hint" role="status">
          {t("working")}
        </p>
      </Shell>
    );
  const categories = bookOf(room.store).categories;
  const categoryText = (id: string | null): string => {
    const c = categories.find((c) => c.id === id);
    return c ? (getLang() === "zh" ? c.zh : c.en) : t("overviewUnsorted");
  };

  return (
    <Shell back={back} heading="reviewTitle">
      {!isDemo() && <SyncLine sync={sync} />}
      {!isDemo() && room.cache === "none" && <Note>{t("cacheNone")}</Note>}
      {shown === undefined ? (
        <p class="lead">{t("reviewNone")}</p>
      ) : (
        <>
          <PeriodPick id="review-month" label="overviewMonth" value={shown} periods={months} text={monthText} choose={(m) => (setChosen(m), picked?.(m))} before="overviewMonthBefore" after="overviewMonthAfter" />
          {reviews.map((r) => (
            <MonthTold key={`${shown}-${r.currency}`} r={r} month={shown} many={reviews.length > 1} categoryText={categoryText} spent={spent} />
          ))}
          <button type="button" class="btn btn-primary review-done" onClick={back}>
            {t("sortBack")}
          </button>
        </>
      )}
    </Shell>
  );
}

/** One currency's month, told: the cover, then each of its parts that has something to say. */
function MonthTold({ r, month, many, categoryText, spent }: { r: MonthReview; month: string; many: boolean; categoryText: (id: string | null) => string; spent?: (share: SharePick) => void }) {
  const amount = (n: number): string => amountText(n, r.currency);
  const before = monthName(monthOf(addMonths(`${month}-01`, -1)));
  const named = r.shares.slice(0, NAMED);
  const top = r.shares.slice(0, 3);
  const id = (part: string): string => `review-${part}-${r.currency}`;
  return (
    <div class="review" aria-label={many ? r.currency : undefined} role={many ? "group" : undefined}>
      {/* the cover: the month, what was spent, against the month before; what came in and was left */}
      <article class="review-cover" aria-labelledby={id("cover")}>
        <Light shares={r.shares} />
        <p class="review-month" id={id("cover")}>
          {monthText(month)}
          {many ? ` · ${r.currency}` : ""}
        </p>
        <p class="wallet-label">{t("reviewSpentIn", { month: monthName(month) })}</p>
        <p class="wallet-amount">
          <Figure text={amount(r.spending)} value={r.spending} minor />
        </p>
        {r.before !== null && r.before !== r.spending && (
          <p class={`wallet-ahead ${r.spending > r.before ? "is-up" : "is-down"}`}>{t(r.spending > r.before ? "reviewMore" : "reviewLess", { month: before, amount: amount(Math.abs(r.spending - r.before)) })}</p>
        )}
        <dl class="review-flow">
          <div>
            <dt>{t("overviewIn")}</dt>
            <dd>{amount(r.income)}</dd>
          </div>
          <div>
            <dt>{t("overviewNet")}</dt>
            <dd>{moneyText(r.net, r.currency)}</dd>
          </div>
        </dl>
      </article>

      {named.length > 0 && (
        <section class="panel review-part" aria-labelledby={id("where")}>
          <h2 class="sub" id={id("where")}>
            {t("reviewWhere")}
          </h2>
          <Spend rows={named} total={r.spending} currency={r.currency} categoryText={categoryText} most={NAMED} open={spent ? (category) => spent({ month, currency: r.currency, category }) : undefined} />
          {r.shares.length > 3 && <p class="hint">{t("reviewTop", { share: percent(top.reduce((sum, s) => sum + s.amount, 0), r.spending) })}</p>}
        </section>
      )}

      <section class="panel review-part" aria-labelledby={id("unlike")}>
        <h2 class="sub" id={id("unlike")}>
          {t("reviewUnlike")}
        </h2>
        {r.changes.length === 0 ? (
          <p class="hint">{t("reviewUsual")}</p>
        ) : (
          <ul class="review-changes">
            {r.changes.map((c) => (
              <ChangeTold key={c.category} c={c} month={monthName(month)} categoryText={categoryText} open={spent ? () => spent({ month, currency: c.currency, category: c.category }) : undefined} />
            ))}
          </ul>
        )}
      </section>

      <section class="panel review-part" aria-labelledby={id("days")}>
        <h2 class="sub" id={id("days")}>
          {t("reviewDays")}
        </h2>
        <Rhythm current={r.pace} previous={r.previous} month={month} currency={r.currency} ended />
        <ul class="review-facts">
          {r.busiest && <li>{t("reviewBusiest", { day: dayName(r.busiest.day), amount: amount(r.busiest.amount) })}</li>}
          <li>{r.run ? t("reviewStillRun", { n: r.still, days: r.run.days, from: dayName(r.run.from) }) : t("reviewStill", { n: r.still })}</li>
        </ul>
      </section>

      {r.budgets.length > 0 && (
        <section class="panel review-part" aria-labelledby={id("budgets")}>
          <div class="info-head">
            <h2 class="sub" id={id("budgets")}>{t("budgetsTitle")}</h2>
            <Info topic={"review-budgets-" + r.currency} title={t("budgetsTitle")}>{t("reviewBudgetsNow")}</Info>
          </div>
          <p>{t("reviewBudgets", { kept: r.budgets.filter((p) => p.state !== "over").length, n: r.budgets.length })}</p>
          <ul class="list budget-progress">
            {r.budgets.map((p) => (
              <li class={`budget-progress-row budget-${p.state}`} key={p.category}>
                <Swatch category={p.category} />
                <div class="overview-share-words">
                  <span class="chart-category">{categoryText(p.category)}</span>
                </div>
                <p class="budget-spent">{t("budgetsSpent", { spent: amount(p.spent), amount: amount(p.amount) })}</p>
                <BudgetMeter p={p} />
              </li>
            ))}
          </ul>
        </section>
      )}

      {r.recurring && (
        <section class="panel review-part" aria-labelledby={id("paid")}>
          <h2 class="sub" id={id("paid")}>
            {t("reviewPaid")}
          </h2>
          <p>{t("reviewPaidSaid", { n: r.recurring.count, yearly: amount(r.recurring.yearly), monthly: amount(Math.round(r.recurring.yearly / 12)) })}</p>
        </section>
      )}
    </div>
  );
}

/** What was unlike the usual in one category: its swatch and how far off, the two amounts as bars, and in words. */
function ChangeTold({ c, month, categoryText, open }: { c: Change; month: string; categoryText: (id: string | null) => string; open?: () => void }) {
  const hint = useId();
  const n = c.usual === 0 ? 0 : Math.round((Math.abs(c.now - c.usual) / c.usual) * 100);
  const amount = (v: number): string => amountText(v, c.currency);
  const words = <>
      <div class="insight-top">
        <Swatch category={c.category} />
        <strong class={`insight-figure ${c.kind === "rise" ? "is-up" : "is-down"}`} aria-hidden="true">
          {c.kind === "rise" ? "+" : "−"}
          {t("overviewPercent", { n })}
        </strong>
      </div>
      <Pair a={c.now} b={c.usual} aName={month} bName={t("insightUsual")} tone={`is-${c.kind}`} />
      <p>{t(c.kind === "rise" ? "reviewRise" : "reviewFall", { category: categoryText(c.category), now: amount(c.now), usual: amount(c.usual), n })}</p>
  </>;
  return <li class={`insight insight-${c.kind}`}>
    {open ? <>
      <span id={hint} class="sr-only">{t("spendOpenHint")}</span>
      <button type="button" class="share-pick insight-pick" onClick={open} aria-describedby={hint}>
        {words}<span class="share-go" aria-hidden="true"><svg viewBox="0 0 24 24" focusable="false"><path d="M9.5 6 15.5 12l-6 6" /></svg></span>
      </button>
    </> : words}
  </li>;
}

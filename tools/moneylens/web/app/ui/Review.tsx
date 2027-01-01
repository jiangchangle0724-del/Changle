// A month gone by, told (src/app/review.ts): on the home's own card, what was spent, against the month before, and what
// came in and was left; then where it went, what was unlike the usual, its days, how its budgets ended and what is paid
// on a schedule. Read-only, like the overview and the year report it sits beside: reading it changes nothing.
// Vault lifetime follows the year report.
import { useContext, useEffect, useId, useMemo, useRef, useState } from "preact/hooks";
import { bookOf } from "../../../src/app/ledger";
import type { SharePick } from "../../../src/app/transactions";
import { reviewable, reviewOf, type Change, type MonthReview } from "../../../src/app/review";
import { tripsOf, type Trip } from "../../../src/app/trips";
import type { OpenVault } from "../../../src/vault/crypto";
import type { Store, Synced } from "../../../src/vault/sync";
import { getLang, t } from "../i18n";
import { categoryClass, Spend, monthName, monthText } from "./charts";
import { DayTile } from "./Ahead";
import { amountText, Note, Shell, SyncLine, todayHere, useLang, WaysTo, type Sync } from "./common";
import { PeriodPick } from "./pickers";
import { Figure } from "./figure";
import { Chevron, Swatch } from "./glyphs";
import { dayName } from "./ledger-shared";
import { BudgetMeter } from "./rings";
import { Rhythm } from "./pace";
import { isDemo, openRoom, roomRemote, type Room } from "./room";
import type { Stage } from "./bloomstage";
import { Blooms, CameIn, Light, MonthKeep, spentWords, Story } from "./MonthCard";
import { Info } from "./Info";
import { spanText } from "./span";
import { placeOf } from "./tripname";

/** The most categories named where the money went; the rest are one row, which shows them. */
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
  const trips = useMemo(() => (room && typeof room === "object" && shown ? tripsOf(room.store).filter((x) => x.from.slice(0, 7) <= shown && x.to.slice(0, 7) >= shown).reverse() : []), [room, version, shown]);
  const reviews = useMemo(() => (room && typeof room === "object" && shown ? reviewOf(room.store, shown, todayHere()) : []), [room, version, shown]);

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
            <MonthTold key={`${shown}-${r.currency}`} vault={vault.id} r={r} month={shown} many={reviews.length > 1} trips={trips.filter((x) => x.sums[0]!.currency === r.currency)} categoryText={categoryText} spent={spent} />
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
function MonthTold({ vault, r, month, many, trips, categoryText, spent }: { vault: string; r: MonthReview; month: string; many: boolean; trips: readonly Trip[]; categoryText: (id: string | null) => string; spent?: (share: SharePick) => void }) {
  const [every, setEvery] = useState(false), to = useContext(WaysTo);
  // (its flower, once it stands there: it can be taken along as a picture)
  const [flower, setFlower] = useState<Stage | null>(null), [keeping, keep] = useState(false), told = useMemo(() => [{ ...r, month, lines: 1 }], [r]);
  const amount = (n: number): string => amountText(n, r.currency);
  const id = (part: string): string => `review-${part}-${r.currency}`;
  return (
    <div class="review" aria-label={many ? r.currency : undefined} role={many ? "group" : undefined}>
      {/* the cover: what was spent, against the month before; what came in and was left */}
      <article class="wallet-front review-cover" aria-label={many ? `${monthText(month)} · ${r.currency}` : monthText(month)}>
        <Light shares={r.shares} />
        <div class="month-top">
          <p class="month-name">
            {r.spending < 0 ? spentWords(month, r.spending) : t("reviewSpentIn", { month: monthName(month) })}
            {many ? ` · ${r.currency}` : ""}
          </p>
          {flower && <button type="button" class="more-link" aria-haspopup="dialog" onPointerDown={() => void MonthKeep.preload().catch(() => {})} onClick={() => keep(true)}>
            <span>{t("keepOpen")}</span><Chevron />
          </button>}
        </div>
        <p class="wallet-amount">
          <Figure text={amount(Math.abs(r.spending))} value={r.spending} minor />
        </p>
        {r.standing && <Story standing={r.standing} month={month} currency={r.currency} categoryText={categoryText} />}
        {r.shares.some((s) => s.amount > 0) && <Blooms of={vault} months={told} month={month} currency={r.currency} categoryText={categoryText} open={spent ? (category) => spent({ month, currency: r.currency, category }) : undefined} alone={setFlower} />}
        <CameIn sum={r} currency={r.currency} />
        {keeping && <MonthKeep stage={flower} month={month} of={r} currency={r.currency} back={() => keep(false)} />}
      </article>

      {trips.length > 0 && (
        <section class="panel review-part" aria-labelledby={id("trips")}>
          <h2 class="sub" id={id("trips")}>{t("reviewTrips")}</h2>
          <ul class="ahead-list">{trips.map((x) => { const { main, english } = placeOf(x); return <li key={x.id}>
            <button type="button" class="ahead-row income-pick" onClick={() => to({ trip: x.id })}>
              <DayTile day={x.from} today={`${month}-01`} />
              <span class="ahead-name">{main}{english && <> <span class="name-english" lang="en">{english}</span></>}<span class="list-sub">{spanText(x)}{x.days > 1 && ` · ${t("tripsDays", { n: x.days })}`}</span></span>
              <span class="ahead-amount">{amount(x.sums[0]!.spent)}</span>
            </button>
          </li>; })}</ul>
        </section>
      )}

      {r.shares.length > 0 && (
        <section class="panel review-part" aria-labelledby={id("where")}>
          <h2 class="sub" id={id("where")}>
            {t("reviewWhere")}
          </h2>
          <Spend rows={r.shares} total={r.spending} currency={r.currency} categoryText={categoryText} most={every ? Infinity : NAMED} rest={() => setEvery(true)} open={spent ? (category) => spent({ month, currency: r.currency, category }) : undefined} />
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
        <dl class="review-facts">
          {r.busiest && (
            <div>
              <dt>{t("reviewBusiest")}</dt>
              <dd>{amount(r.busiest.amount)}</dd>
              <dd>{dayName(r.busiest.day)}</dd>
            </div>
          )}
          <div>
            <dt>{t("reviewStill")}</dt>
            <dd>{t("reviewStillDays", { n: r.still })}</dd>
            {r.run && <dd>{t("reviewStillRun", { n: r.run.days })}</dd>}
          </div>
        </dl>
        <Rhythm current={r.pace} previous={r.previous} month={month} currency={r.currency} ended />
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
                <span class="chart-category">{categoryText(p.category)}</span>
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

/** What was unlike the usual in one category: how far off, and the two amounts as bars, each with its figure. */
function ChangeTold({ c, month, categoryText, open }: { c: Change; month: string; categoryText: (id: string | null) => string; open?: () => void }) {
  const hint = useId(), rise = c.kind === "rise";
  const amount = (v: number): string => amountText(v, c.currency);
  const top = Math.max(c.now, c.usual, 1);
  const words = <>
    <Swatch category={c.category} />
    <span class="change-name">{categoryText(c.category)}</span>
    <strong class={rise ? "is-up" : "is-down"}>{rise ? "+" : "−"}{amount(Math.abs(c.now - c.usual))}</strong>
    <span class="change-pair">
      {[{ name: month, value: c.now, ink: categoryClass(c.category) }, { name: t("insightUsual"), value: c.usual, ink: "change-usual" }].map((x) => <span key={x.ink}>
        <span>{x.name}</span>
        <svg viewBox="0 0 100 6" preserveAspectRatio="none" aria-hidden="true" focusable="false"><rect class={x.ink} width={Math.max(1.5, x.value / top * 100)} height={6} /></svg>
        <span>{amount(x.value)}</span>
      </span>)}
    </span>
  </>;
  return <li>
    {open ? <>
      <span id={hint} class="sr-only">{t("spendOpenHint")}</span>
      <button type="button" class="share-pick change" onClick={open} aria-describedby={hint}>{words}<Chevron /></button>
    </> : <div class="change">{words}</div>}
  </li>;
}

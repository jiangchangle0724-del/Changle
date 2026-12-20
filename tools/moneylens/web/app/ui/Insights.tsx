// The findings, their wording and actions load together once the home has painted.
import type { VNode } from "preact";
import { useId, useMemo, useRef, useState } from "preact/hooks";
import { dismissInsight, insightsOf, restoreKind, visibleInsights, type Insight } from "../../../src/app/insights";
import { shownName } from "../../../src/app/names";
import type { Day } from "../../../src/core/dates";
import type { Store } from "../../../src/vault/sync";
import { getLang, t } from "../i18n";
import { amountText, moneyText, SyncLine, type Sync } from "./common";
import { MARK, Sign, SIGN, Swatch } from "./glyphs";
import { dayText } from "./meters";
import { roomRemote } from "./room";

export function insightText(i: Insight, categoryText: (id: string | null) => string, today: Day, own: Set<string>): string {
  const amount = (n: number): string => amountText(n, i.currency);
  const merchant = "merchant" in i ? shownName(i.merchant, getLang(), own) : "";
  switch (i.kind) {
    case "over": case "under": return t(i.kind === "over" ? "dashOver" : "dashUnder", { amount: amount(i.by) });
    case "rise": case "fall": return t(i.kind === "rise" ? "dashRise" : "dashFall", {
      category: categoryText(i.category), now: amount(i.now), usual: amount(i.usual), n: i.usual === 0 ? 0 : Math.round(Math.abs(i.now - i.usual) / i.usual * 100),
    });
    case "kept": return t("dashKept", { n: Math.round(i.share), months: i.months });
    case "recurring": return t("dashRecurring", { amount: amount(i.yearly), n: i.count });
    case "price": return t("insightPrice", { merchant, amount: amount(i.amount), usual: amount(i.usual) });
    case "new": return t("insightNew", { merchant, amount: amount(i.amount) });
    case "stopped": return t("insightStopped", { merchant, amount: amount(i.amount), day: dayText(i.due, today) });
    case "bill": return t(i.balance === i.available ? "insightBill" : "insightBillAfter", {
      merchant, day: dayText(i.due, today), amount: amount(i.amount), account: i.account,
      balance: amount(i.balance), asOf: dayText(i.asOf, today), available: amount(i.available),
    });
    case "forecast": return t("insightForecast", {
      amount: amount(i.amount), last: i.last === null ? "" : t("insightLast", { amount: amount(i.last) }),
      budget: i.budget === null ? "" : t("insightBudget", { amount: amount(i.budget) }),
    });
    case "unusual": return t("insightUnusual", { merchant, category: categoryText(i.category), amount: amount(i.amount), usual: amount(i.usual) });
    case "copies": return t(!i.twice ? "insightNear" : i.nearTwice ? "insightBoth" : "insightCopies", { n: i.twice || i.nearTwice, near: i.nearTwice });
    case "weekly": return t("insightWeek", {
      amount: amount(i.amount), category: categoryText(i.category), average: amount(i.average),
      change: i.change === 0 ? t("insightSame") : t(i.change > 0 ? "insightMore" : "insightLess", { amount: amount(Math.abs(i.change)) }),
    });
  }
}

/** Two amounts side by side as bars, each named: what an insight sets against what. */
export function Pair({ a, b, aName, bName, tone }: { a: number; b: number; aName: string; bName: string; tone: string }) {
  const top = Math.max(a, b, 1);
  return (
    <div class="insight-pair" aria-hidden="true">
      {[[aName, a, "is-a"], [bName, b, "is-b"]].map(([name, amount, which]) => (
        <span key={which as string} class={`insight-pair-row ${which} ${tone}`}>
          <span>{name}</span>
          <svg viewBox="0 0 100 6" preserveAspectRatio="none" focusable="false">
            <rect class="insight-pair-track" x={0} y={0} width={100} height={6} />
            <rect class="insight-pair-fill" x={0} y={0} width={Math.max(2, ((amount as number) / top) * 100)} height={6} />
          </svg>
        </span>
      ))}
    </div>
  );
}

/** The number follows the sentence, even for a net loss or a drop in price. */
function InsightLook({ i }: { i: Insight }) {
  const figure = "by" in i ? moneyText(i.kind === "over" ? -i.by : i.by, i.currency)
    : "now" in i ? (i.kind === "rise" ? "+" : "−") + t("overviewPercent", { n: Math.round(Math.abs(i.now - i.usual) / i.usual * 100) })
    : i.kind === "kept" ? t("overviewPercent", { n: Math.round(i.share) })
    : i.kind === "copies" ? i.twice + i.nearTwice
    : amountText(i.kind === "recurring" ? i.yearly : i.amount, i.currency);
  const sign = i.kind === "copies" ? SIGN.maybe : i.kind === "kept" ? SIGN.kept : i.kind === "forecast" || i.kind === "bill" ? MARK.month
    : "by" in i ? SIGN.balance : SIGN.recurring;
  return <>
    <div class="insight-top">
      {"category" in i ? <Swatch category={i.category} /> : <Sign d={sign} />}
      <span class="insight-kind">{t(`insightKind_${i.kind}`)}</span>
      <span class="share-go" aria-hidden="true"><svg viewBox="0 0 24 24" focusable="false"><path d="M9.5 6 15.5 12l-6 6" /></svg></span>
    </div>
    <strong class="insight-figure" aria-hidden="true">{figure}</strong>
    {"usual" in i && <Pair a={"now" in i ? i.now : i.amount} b={i.usual} aName={t("chartCurrent")} bName={t("insightUsual")} tone="is-compare" />}
    {i.kind === "forecast" && i.last !== null && i.last >= 0 &&
      <Pair a={i.amount} b={i.last} aName={t("insightEstimate")} bName={t("chartPrevious")} tone="is-compare" />}
  </>;
}

export function Noticed({ store, today, own, categoryText, many, open }: {
  store: Store; today: Day; own: Set<string>; categoryText: (id: string | null) => string;
  many: boolean; open: (item: Insight) => void;
}) {
  const [all, expand] = useState(false);
  const [sync, setSync] = useState<Sync>("done");
  const [refused, setRefused] = useState(false);
  const revision = useRef(0);
  const [, redraw] = useState(0);
  const section = useRef<HTMLElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const hint = useId(), monthHint = useId();
  const found = useMemo(() => insightsOf(store, today), [store, today, store.changes]);
  const { visible, muted } = visibleInsights(store, found);
  if (!found.length && !muted.length && sync === "done") return null;

  // A choice updates the cards immediately. Follow the same flush/sync path as a
  // home edit, using only the memory room in the demo. Ignore stale completions.
  const save = async (ok: boolean, index: number) => {
    setRefused(!ok);
    if (!ok) return;
    const version = ++revision.current;
    redraw(version);
    setSync("working");
    requestAnimationFrame(() => {
      const next = section.current?.querySelectorAll<HTMLButtonElement>(".insight-pick");
      (next?.[index] ?? toggle.current)?.focus({ preventScroll: true });
    });
    try {
      await store.flush();
      const remote = roomRemote();
      const result = await store.sync(remote);
      // Re-enter through the normal door if this session ended on another device.
      if (section.current && (remote.signedOut !== null || remote.locked)) return location.reload();
      if (revision.current !== version) return;
      const { pending } = store.status();
      setSync(result.ok ? pending ? { pending } : "done" : result.why === "offline" ? "offline" : { why: result.why });
    } catch {
      if (revision.current === version) setSync({ why: "device" });
    }
  };
  function card(i: Insight, index: number) {
    const id = hint + index;
    return <li class={`insight insight-${i.kind}`} key={i.id}>
      <button type="button" class="share-pick insight-pick" aria-describedby={hint} onClick={() => open(i)}>
        <InsightLook i={i} />
        <p id={id}>{insightText(i, categoryText, today, own)}{many && ` · ${i.currency}`}</p>
      </button>
      <div class="insight-actions">
        <button type="button" class="insight-dismiss" aria-describedby={monthHint + " " + id}
          onClick={() => void save(dismissInsight(store, i, "month"), index)}>{t("insightDismiss")}</button>
        <button type="button" class="insight-mute" aria-describedby={id}
          onClick={() => void save(dismissInsight(store, i, "kind"), index)}>{t("insightMute")}</button>
      </div>
    </li>;
  }
  return <section class="dashboard-insights" ref={section} aria-labelledby="dashboard-insights">
    <div class="insight-top">
      <h2 class="sub" id="dashboard-insights">{t("dashInsights")}</h2>
      {(visible.length > 0 || muted.length > 0) && <button type="button" ref={toggle} class="insight-all" aria-expanded={all} onClick={() => expand(!all)}>
        {t(all ? "insightFewer" : visible.length ? "insightAll" : "insightMuted", { n: visible.length })}
      </button>}
    </div>
    <span id={hint} class="sr-only">{t("insightOpen")}</span>
    <span id={monthHint} class="sr-only">{t("insightDismissHint")}</span>
    {refused && <p role="alert">{t("notSavedTitle")}</p>}
    {sync !== "working" && sync !== "done" && <SyncLine sync={sync} />}
    {!visible.length && <p class="hint" role="status">{t("insightDone")}</p>}
    {all ? <AllInsights items={visible} card={card} muted={muted} restore={(kind) => void save(restoreKind(store, kind), -1)} />
      : visible.length > 0 && <ul class="insight-list insight-cards" tabIndex={0} aria-labelledby="dashboard-insights">
        {visible.slice(0, 3).map(card)}
      </ul>}
  </section>;
}

// Expanded in place on the home. The same cards, in reading order, with
// controls to restore a kind even when there are no findings left to show.
function AllInsights({ items, card, muted, restore }: {
  items: Insight[];
  card: (item: Insight, index: number) => VNode;
  muted: Insight["kind"][];
  restore: (kind: Insight["kind"]) => void;
}) {
  return <div class="insight-full">
    {items.length > 0 && <ul class="insight-list" aria-labelledby="dashboard-insights">{items.map(card)}</ul>}
    {muted.length > 0 && <section class="panel" aria-labelledby="insight-muted">
      <h3 class="sub" id="insight-muted">{t("insightMuted")}</h3>
      <ul class="list">{muted.map((kind) => <li class="insight-top" key={kind}>
        <span id={`muted-${kind}`}>{t(`insightKind_${kind}`)}</span>
        <button class="insight-restore" type="button" aria-describedby={`muted-${kind}`} onClick={() => restore(kind)}>
          {t("insightRestore")}
        </button>
      </li>)}</ul>
    </section>}
  </div>;
}

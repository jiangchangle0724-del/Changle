// The findings, their wording and actions load together once the home has painted: a sentence each, the most telling
// three first. A tick puts one away for the month, and the next takes its place; "all" shows the rest, and how to stop
// a kind of them or have it back.
import { useId, useMemo, useRef, useState } from "preact/hooks";
import { dismissInsight, insightsOf, restoreKind, visibleInsights, type Insight } from "../../../src/app/insights";
import { shownName } from "../../../src/app/names";
import type { Day } from "../../../src/core/dates";
import type { Store } from "../../../src/vault/sync";
import { getLang, t } from "../i18n";
import { amountText, IconCheck, SyncLine, type Sync } from "./common";
import { useFlip } from "./flip";
import { MARK, Sign, SIGN, Swatch } from "./glyphs";
import { dayText } from "./meters";
import { roomRemote } from "./room";

export function insightText(i: Insight, categoryText: (id: string | null) => string, today: Day, own: Set<string>): string {
  const amount = (n: number): string => amountText(n, i.currency);
  const merchant = "merchant" in i ? shownName(i.merchant, getLang(), own) : "";
  switch (i.kind) {
    case "over": case "under": return t(i.kind === "over" ? "dashOver" : "dashUnder", { amount: amount(i.by) });
    case "rise": case "fall": return t(i.kind === "rise" ? "dashRise" : "dashFall", { category: categoryText(i.category), now: amount(i.now), by: amount(Math.abs(i.now - i.usual)) });
    case "kept": return t("dashKept", { n: Math.round(i.share), months: i.months });
    case "recurring": return t("dashRecurring", { amount: amount(i.yearly), n: i.count });
    case "price": return t("insightPrice", { merchant, amount: amount(i.amount), usual: amount(i.usual) });
    case "new": return t("insightNew", { merchant, amount: amount(i.amount) });
    case "stopped": return t("insightStopped", { merchant, amount: amount(i.amount), day: dayText(i.due, today) });
    case "bill": return t(i.balance === i.available ? "insightBill" : "insightBillAfter", {
      merchant, day: dayText(i.due, today), amount: amount(i.amount), account: i.account,
      balance: amount(i.balance), asOf: dayText(i.asOf, today), available: amount(i.available),
    });
    case "forecast": return t("insightForecast", { amount: amount(i.amount), last: i.last === null ? "" : t("insightLast", { amount: amount(i.last) }) });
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

/** The amounts in a sentence, set apart from its words. */
const amounts = (text: string) => text.split(/(-?(?:US|CA)?[$€£¥][\d,]+(?:\.\d+)?)/).map((part, i) => i % 2 ? <strong key={i}>{part}</strong> : part);

const signFor = (i: Insight): string => i.kind === "copies" ? SIGN.maybe : i.kind === "kept" ? SIGN.kept : i.kind === "forecast" || i.kind === "bill" ? MARK.month
  : "by" in i ? SIGN.balance : SIGN.recurring;

/** The first ones; the rest wait behind "all". */
const FIRST = 3;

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
  const list = useRef<HTMLUListElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const hint = useId(), monthHint = useId();
  const found = useMemo(() => insightsOf(store, today), [store, today, store.changes]);
  const { visible, muted } = visibleInsights(store, found);
  const shown = all ? visible : visible.slice(0, FIRST);
  useFlip(list, shown.map((i) => i.id).join());
  if (!found.length && !muted.length && sync === "done") return null;

  // A choice updates the rows immediately. Follow the same flush/sync path as a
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
  const row = (i: Insight, index: number) => {
    const id = hint + index;
    return <li class={`insight insight-${i.kind}`} key={i.id} data-key={i.id}>
      <button type="button" class="insight-pick" aria-describedby={hint} onClick={() => open(i)}>
        {"category" in i ? <Swatch category={i.category} /> : <Sign d={signFor(i)} />}
        <span class="insight-words" id={id}>{amounts(insightText(i, categoryText, today, own))}{many && ` · ${i.currency}`}</span>
      </button>
      <button type="button" class="insight-dismiss" aria-label={t("insightDismiss")} aria-describedby={monthHint + " " + id}
        onClick={() => void save(dismissInsight(store, i, "month"), index)}><IconCheck /></button>
      {all && <button type="button" class="insight-mute" aria-describedby={id} onClick={() => void save(dismissInsight(store, i, "kind"), index)}>{t("insightMute")}</button>}
    </li>;
  };
  return <section class="panel dashboard-insights" ref={section} aria-labelledby="dashboard-insights">
    <div class="panel-head">
      <h2 class="sub" id="dashboard-insights">{t("dashInsights")}</h2>
      {(visible.length > FIRST || muted.length > 0 || all) && <button type="button" ref={toggle} class="more-link insight-all" aria-expanded={all} onClick={() => expand(!all)}>
        {t(all ? "insightFewer" : visible.length ? "insightAll" : "insightMuted", { n: visible.length })}
      </button>}
    </div>
    <span id={hint} class="sr-only">{t("insightOpen")}</span>
    <span id={monthHint} class="sr-only">{t("insightDismissHint")}</span>
    {refused && <p role="alert">{t("notSavedTitle")}</p>}
    {sync !== "working" && sync !== "done" && <SyncLine sync={sync} />}
    {!visible.length && <p class="hint" role="status">{t("insightDone")}</p>}
    {shown.length > 0 && <ul class={all ? "insight-lines insight-full" : "insight-lines"} ref={list} aria-labelledby="dashboard-insights">{shown.map(row)}</ul>}
    {all && muted.length > 0 && <section class="insight-muted" aria-labelledby="insight-muted">
      <h3 class="sub" id="insight-muted">{t("insightMuted")}</h3>
      <ul class="list">{muted.map((kind) => <li class="insight-top" key={kind}>
        <span id={`muted-${kind}`}>{t(`insightKind_${kind}`)}</span>
        <button class="insight-restore" type="button" aria-describedby={`muted-${kind}`} onClick={() => void save(restoreKind(store, kind), -1)}>
          {t("insightRestore")}
        </button>
      </li>)}</ul>
    </section>}
  </section>;
}

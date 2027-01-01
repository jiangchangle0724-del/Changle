// The findings, their wording and actions load together once the home has painted: a sentence each, the most telling
// three first. A tick puts one away for the month: a line says so in its place, with a way to have it back or to stop
// that kind of finding, and the next one moves up. "All" shows the rest, and the kinds that were stopped.
import { useContext, useId, useMemo, useRef, useState } from "preact/hooks";
import { dismissInsight, insightsOf, restoreInsight, restoreKind, visibleInsights, type Insight } from "../../../src/app/insights";
import { stillOut } from "../../../src/app/paidback";
import { counted } from "../../../src/app/transactions";
import type { Day } from "../../../src/core/dates";
import type { OpenVault } from "../../../src/vault/crypto";
import type { Store } from "../../../src/vault/sync";
import { getLang, t } from "../i18n";
import { amountText, IconCheck, joined, SyncLine, WaysTo, type Sync } from "./common";
import { useFlip } from "./flip";
import { Sign, SIGN, signOf, Swatch } from "./glyphs";
import { MARK } from "./marks";
import { answerLines, type LedgerPick } from "./ledger-shared";
import { heldName, merchantText } from "./MerchantName";
import { dayText } from "./meters";
import { roomRemote } from "./room";
import { amounts } from "./sentence";
import { tripName } from "./tripname";

export function insightText(i: Insight, categoryText: (id: string | null) => string, today: Day, own: ReadonlySet<string>): string {
  const amount = (n: number): string => amountText(n, i.currency);
  const merchant = "merchant" in i ? merchantText(i.merchant, own) : "";
  switch (i.kind) {
    case "over": case "under": return t(i.kind === "over" ? "dashOver" : "dashUnder", { amount: amount(i.by) });
    case "rise": case "fall": return t(i.kind === "rise" ? "dashRise" : "dashFall", { category: categoryText(i.category), now: amount(i.now), by: amount(Math.abs(i.now - i.usual)) })
      + (i.kind === "rise" && i.away ? t("dashRiseAway", { amount: amount(i.away.amount), place: tripName(i.away.trip) }) : "");
    case "trip": return t("insightTrip", { place: tripName(i.trip), n: i.trip.days, amount: amount(i.amount) });
    case "kept": return t("dashKept", { n: Math.round(i.share), months: i.months });
    case "recurring": return t("dashRecurring", { amount: amount(i.yearly), n: i.count });
    case "price": return t("insightPrice", { merchant, amount: amount(i.amount), usual: amount(i.usual) });
    case "new": return t("insightNew", { merchant, amount: amount(i.amount) });
    case "stopped": return t("insightStopped", { merchant, amount: amount(i.amount), day: dayText(i.due, today) });
    case "bill": return joined(t(i.balance === i.available ? "insightBill" : "insightBillAfter", {
      merchant, day: dayText(i.due, today), amount: amount(i.amount), account: heldName(i.account),
      balance: amount(i.balance), asOf: dayText(i.asOf, today), available: amount(i.available),
    }));
    case "forecast": return t("insightForecast", { amount: amount(i.amount), last: i.last === null ? "" : t("insightLast", { amount: amount(i.last) }) });
    case "unusual": return t("insightUnusual", { merchant, category: categoryText(i.category), amount: amount(i.amount), usual: amount(i.usual) });
    case "again": return t("insightAgain", { merchant, day: dayText(i.day, today), amount: amount(i.amount) });
    case "waiting": return t(i.n > 1 ? "insightWaits" : "insightWait", { merchant, day: dayText(i.day, today), amount: amount(i.amount), n: i.n });
    case "copies": return t(!i.twice ? "insightNear" : i.nearTwice ? "insightBoth" : "insightCopies", { n: i.twice || i.nearTwice, near: i.nearTwice });
    case "weekly": return t("insightWeek", {
      amount: amount(i.amount), category: categoryText(i.category), average: amount(i.average),
      change: i.change === 0 ? t("insightSame") : t(i.change > 0 ? "insightMore" : "insightLess", { amount: amount(Math.abs(i.change)) }),
    });
  }
}

export const signFor = (i: Insight): string => i.kind === "trip" ? signOf("travel") : i.kind === "waiting" ? MARK.back : i.kind === "copies" ? SIGN.maybe : i.kind === "kept" ? SIGN.kept : i.kind === "forecast" || i.kind === "bill" ? MARK.month
  : "by" in i ? SIGN.balance : SIGN.recurring;

/** The list of what is waited for, among the lists that are kept while the vault is open. */
const WAITED = "waited";
/** The first ones; the rest wait behind "all". */
const FIRST = 3;

export function Noticed({ vault, store, today, own, categoryText, many, open: pick }: {
  vault: OpenVault; store: Store; today: Day; own: Set<string>; categoryText: (id: string | null) => string;
  many: boolean; open: (item: { kind: string; pick: LedgerPick }) => void;
}) {
  const to = useContext(WaysTo);
  /** What is waited for opens as a list of its own, each line with what is left of it; a trip, on its own screen. */
  const open = (i: Insight): void => {
    if (i.kind === "trip") return to({ trip: i.trip.id });
    if (i.kind !== "waiting") return pick(i);
    const lists = answerLines.get(vault) ?? new Map(), out = stillOut(store).filter((w) => counted(w.row).currency === i.currency);
    answerLines.set(vault, lists.set(WAITED, { title: t("waitList"), question: t("waitListOf", { n: out.length, left: amountText(i.amount, i.currency) }), ids: new Set(out.map((w) => w.row.txn.id)) }));
    pick({ kind: i.kind, pick: { ask: WAITED } });
  };
  const [all, expand] = useState(false);
  // the one just put away, and where it stood
  const [gone, setGone] = useState<{ item: Insight; at: number } | null>(null);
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
  useFlip(list, shown.map((i) => i.id).join() + (gone?.item.id ?? ""));
  if (!found.length && !muted.length && sync === "done") return null;

  // A choice updates the rows immediately. Follow the same flush/sync path as a
  // home edit, using only the memory room in the demo. Ignore stale completions.
  const save = async (ok: boolean, index: number, away: typeof gone = null) => {
    setRefused(!ok);
    if (!ok) return;
    setGone(away);
    const version = ++revision.current;
    redraw(version);
    setSync("working");
    requestAnimationFrame(() => {
      const next = section.current?.querySelectorAll<HTMLButtonElement>(away ? ".insight-back" : ".insight-pick");
      (next?.[away ? 0 : index] ?? toggle.current)?.focus({ preventScroll: true });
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
        onClick={() => void save(dismissInsight(store, i, "month"), index, { item: i, at: index })}><IconCheck /></button>
    </li>;
  };
  const rows = shown.map(row);
  if (gone) rows.splice(Math.min(gone.at, rows.length), 0, <li class="insight-gone" key="gone" data-key="gone">
    <span role="status">{t("insightGone")}</span>
    <button type="button" class="insight-back" onClick={() => void save(restoreInsight(store, gone.item), gone.at)}>{t("insightBack")}</button>
    <button type="button" class="insight-mute" onClick={() => void save(restoreInsight(store, gone.item) && dismissInsight(store, gone.item, "kind"), gone.at)}>{t("insightMute")}</button>
  </li>);
  return <section class="panel dashboard-insights" ref={section} aria-labelledby="dashboard-insights">
    <div class="panel-head">
      <h2 class="sub" id="dashboard-insights">{t("dashInsights")}</h2>
      {(visible.length > FIRST || muted.length > 0 || all) && <button type="button" ref={toggle} class="more-link insight-all" aria-expanded={all} onClick={() => (expand(!all), setGone(null))}>
        {t(all ? "insightFewer" : visible.length ? "insightAll" : "insightMuted", { n: visible.length })}
      </button>}
    </div>
    <span id={hint} class="sr-only">{t("insightOpen")}</span>
    <span id={monthHint} class="sr-only">{t("insightDismissHint")}</span>
    {refused && <p role="alert">{t("notSavedTitle")}</p>}
    {sync !== "working" && sync !== "done" && <SyncLine sync={sync} />}
    {rows.length > 0 && <ul class="insight-lines" ref={list} aria-labelledby="dashboard-insights">{rows}</ul>}
    {!visible.length && <p class="hint" role="status">{t("insightDone")}</p>}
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

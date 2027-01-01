// What the person has: the whole of it with its last twelve months as a line to run a finger along, then every account
// with what it holds. An account opens its transactions; what counts and a balance typed by hand are behind its own
// button, so that the list reads as a list.
import { useEffect, useId, useRef, useState } from "preact/hooks";
import type { Holding, Net } from "../../../src/app/balances";
import { setBalance, setExcluded } from "../../../src/app/ledger";
import { parseAmount, toDecimalString } from "../../../src/core/amounts";
import { add } from "../../../src/core/money";
import type { Store } from "../../../src/vault/sync";
import { t } from "../i18n";
import { accountColour } from "./Accounts";
import { monthName, monthText } from "./charts";
import { amountText, moneyText, Note, todayHere, useLang } from "./common";
import { Figure } from "./figure";
import { columnAt, round, smoothPath, useSize } from "./line";
import { heldName } from "./MerchantName";
import { dayText } from "./meters";
import { useRun } from "./run";
import type { WorthData } from "./Worth";

/** Room round the line: for its dot at the sides and above, and for the words under it. */
const PAD = 14, TOP = 12, BOTTOM = 22;

/**
 * The month ends known and today's point, from the first one known, as a line that a finger, the pointer or the keys run
 * along (the figure over it follows, `onAt`). Each hole ends a path, even between equal values, over a thin dotted
 * baseline (C74), and a dotted line leads over it to where the next begins: statements end on days of their own, so that
 * the last month's end is seldom known. Only today's point and a lone known month get a dot. With two or fewer known
 * points there is no line: the figure and its change say it all.
 */
function Trend({ net, at, onAt }: { net: Net; at: number | null; onAt: (index: number | null) => void }) {
  const id = useId();
  const ref = useRef<HTMLDivElement>(null);
  const [width, height] = useSize(ref, [320, 120]);
  const values = [...net.months.map((m) => m.amount), net.today];
  const known = values.flatMap((v, i) => v === null ? [] : [i]);
  const first = known[0]!, last = values.length - 1, shown = at ?? last;
  const amounts = known.map((i) => values[i]!), low = Math.min(...amounts), high = Math.max(...amounts);
  const x = (i: number): number => PAD + (i - first) / (last - first) * (width - 2 * PAD);
  const y = (v: number): number => high === low ? height / 2 : TOP + (high - v) / (high - low) * (height - TOP - BOTTOM - 8);
  const runs: [number, number][][] = [];
  for (let i = first; i <= last; i++) {
    const v = values[i]!;
    if (v === null) continue;
    if (i === first || values[i - 1] === null) runs.push([]);
    runs.at(-1)!.push([x(i), y(v)]);
  }
  const base = height - BOTTOM;
  const nearest = (i: number): number => known.reduce((best, k) => Math.abs(k - i) < Math.abs(best - i) ? k : best, known[0]!);
  const pick = (clientX: number): void => {
    const box = ref.current!.getBoundingClientRect(), n = last - first;
    // (a point's own column reaches half a step to each side of it)
    onAt(nearest(first + columnAt(clientX - box.left - PAD + (box.width - 2 * PAD) / n / 2, (box.width - 2 * PAD) * (n + 1) / n, n + 1)));
  };
  const run = useRun(pick, () => onAt(null));
  const key = (event: KeyboardEvent): void => {
    const place = known.indexOf(nearest(shown)), step: Record<string, number> = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 };
    if (event.key === "Home" || event.key === "End") onAt(event.key === "Home" ? first : known.at(-1)!);
    else if (event.key === "Escape") onAt(null);
    else if (event.key in step) onAt(known[Math.max(0, Math.min(known.length - 1, place + step[event.key]!))]!);
    else return;
    event.preventDefault();
  };
  const said = (i: number): string => i === last ? t("worthToday") : t("worthMonthEnd", { month: monthText(net.months[i]!.on.slice(0, 7)) });
  const point = values[shown] ?? null;
  return <div class="month-line worth-trend" ref={ref} role="slider" tabIndex={0} aria-label={t("worthTrend", { currency: net.currency })}
    aria-valuemin={first} aria-valuemax={last} aria-valuenow={shown} aria-valuetext={`${said(shown)}: ${point === null ? t("worthUnknown") : amountText(point, net.currency)}`}
    onKeyDown={key} onBlur={() => onAt(null)} {...run}>
    <svg class="month-line-svg" viewBox={`0 0 ${width} ${height}`} aria-hidden="true" focusable="false">
      <defs><linearGradient id={`${id}-fill`} x1="0" x2="0" y1="0" y2="1"><stop class="month-line-stop-top" offset="0" /><stop class="month-line-stop-end" offset="1" /></linearGradient></defs>
      {known.length < last - first + 1 && <path class="worth-base" d={`M${x(first)} ${base}H${x(last)}`} />}
      {runs.slice(1).map((run, i) => <path key={i} class="worth-bridge" d={`M${runs[i]!.at(-1)!.map(round).join(",")}L${run[0]!.map(round).join(",")}`} />)}
      {runs.map((run, i) => <g key={i}>
        {run.length > 1 && <path d={`${smoothPath(run)}L${round(run.at(-1)![0])},${base}L${round(run[0]![0])},${base}Z`} fill={`url(#${id}-fill)`} />}
        {run.length > 1 ? <path class="month-line-now" d={smoothPath(run)} pathLength={1} /> : <circle class="month-line-dot" cx={run[0]![0]} cy={run[0]![1]} r={3} />}
      </g>)}
      {at !== null && <line class="month-line-rule" x1={x(at)} x2={x(at)} y1={TOP / 2} y2={base} />}
      {point !== null && <><circle class="month-line-halo" cx={x(shown)} cy={y(point)} r={11} /><circle class="month-line-dot" cx={x(shown)} cy={y(point)} r={4.5} /></>}
      <text class="month-line-day" x={PAD} y={height - 4} text-anchor="start">{t("worthMonthEnd", { month: monthName(net.months[first]!.on.slice(0, 7)) })}</text>
      <text class="month-line-day" x={width - PAD} y={height - 4} text-anchor="end">{net.asOf ? dayText(net.asOf, todayHere()) : t("worthToday")}</text>
    </svg>
  </div>;
}

const turned = (n: number | null): number | null => (n === null ? null : -n);

/** What one currency comes to, how far it has moved, and its last months. Of cards alone, it is what is owed on them. */
function Total({ net: held, data }: { net: Net; data: WorthData }) {
  const [at, setAt] = useState<number | null>(null);
  const rows = data.holdings.filter(({ account, counted }) => counted === held.currency && !account.excluded), known = rows.filter((h) => h.worth !== null);
  const owed = rows.length > 0 && rows.every(({ account }) => account.kind === "credit");
  const net: Net = owed ? { ...held, today: turned(held.today), change: turned(held.change), months: held.months.map((m) => ({ ...m, amount: turned(m.amount) })) } : held;
  const then = at === null || at >= net.months.length ? null : net.months[at]!;
  const amount = then ? then.amount : net.today;
  const points = [...net.months.map((m) => m.amount), net.today].filter((v) => v !== null).length;
  return <section class={at === null ? "wallet-front worth-total" : "wallet-front worth-total is-running"} aria-label={`${t("worthTitle")} · ${net.currency}`}>
    <span class="wallet-light" aria-hidden="true" />
    <p class="month-name">{then ? t("worthMonthEnd", { month: monthText(then.on.slice(0, 7)) }) : t(owed ? "worthCards" : "worthNow")}{data.totals.length > 1 && ` · ${net.currency}`}</p>
    {net.today === null
      // (never a part of it as the whole: what is known is said to be a part, and what is missing is next)
      ? <p class="worth-partial">{known.length ? t("worthPartial", { n: known.length, amount: amountText(known.reduce((sum, h) => add(sum, owed ? -h.worth! : h.worth!), 0), net.currency), missing: rows.length - known.length }) : t("worthInvite")}</p>
      : <p class="wallet-amount"><Figure text={amount === null ? "" : amountText(amount, net.currency)} value={amount ?? 0} read="worth-amount" minor /></p>}
    {net.today !== null && <p class="month-story">{then ? moneyText(add(net.today, -(then.amount ?? 0)), net.currency) + t("worthSince")
      : net.asOf ? t("worthAsOfAll", { day: dayText(net.asOf, todayHere()) }) : net.change === null ? t("worthNoChange") : t("worthChange", { change: moneyText(net.change, net.currency) })}</p>}
    {points > 2 && <Trend net={net} at={at} onAt={setAt} />}
    {owed && <p class="hint">{t("worthOnlyCards")}</p>}
    <details class="worth-history">
      <summary>{t("worthHistory")}</summary>
      <dl>{net.months.map(({ on, amount }) => <div key={on}>
        <dt>{t("worthMonthEnd", { month: monthText(on.slice(0, 7)) })}</dt><dd>{amount === null ? t("worthUnknown") : amountText(amount, net.currency)}</dd>
      </div>)}</dl>
    </details>
  </section>;
}

type Actions = { store: Store; ledger: (id: string) => void; changed: () => void };

function AccountBalance({ holding, index, store, changed, ledger }: Actions & { holding: Holding; index: number }) {
  const { account, today, latest } = holding;
  const { currency, id } = account, name = heldName(account.name);
  const [draft, setDraft] = useState<string | null>(null);
  const [wrong, setWrong] = useState(false);
  const [failed, setFailed] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const enter = useRef<HTMLButtonElement>(null);
  const editing = draft !== null;
  useEffect(() => { if (editing) input.current?.focus(); }, [editing]);
  const close = () => { setDraft(null); setWrong(false); setFailed(false); enter.current?.focus(); };
  const anchor = today?.anchor ?? latest;
  const source = anchor && t(anchor.source === "statement" ? "worthStatement" : "worthTyped", { day: dayText(anchor.on, todayHere()) });
  const field = useId();
  const amount = draft === null ? null : parseAmount(draft, currency);
  return <li class="worth-account">
    <div class="worth-row">
      <button class="worth-ledger" type="button" onClick={() => ledger(id)}>
        <span class={`worth-chip ${accountColour(index)}`} aria-hidden="true" />
        <strong>{name}</strong>
        {today && <span class="worth-holds">{amountText(today.amount, currency)}</span>}
        <span class="hint worth-from">
          {today ? today.asOf && today.asOf !== today.anchor.on ? t("worthAsOf", { day: dayText(today.asOf, todayHere()) }) : source : anchor && source ? t("worthPrevious", { amount: amountText(anchor.amount, currency), source }) : t("worthUnknown")}
          {holding.worth !== null && holding.counted !== currency && ` · ${t("fxAbout", { amount: amountText(holding.worth, holding.counted) })}`}
          {account.excluded && ` · ${t("worthOut")}`}
        </span>
        <span class="sr-only">{t("worthLines")}</span>
      </button>
      <button type="button" ref={enter} class={today ? "worth-edit" : "worth-edit is-wanted"} aria-expanded={editing} aria-label={`${t("worthEnter")} · ${name}`} onClick={() => {
        if (editing) return close();
        setDraft(today ? toDecimalString(today.amount, currency) : "");
      }}>{today ? <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M5 19l1-4L16.5 4.5l3 3L9 18ZM14 7l3 3" /></svg> : t("worthEnter")}</button>
    </div>
    {editing && <form class="worth-form" noValidate onSubmit={(e) => {
      e.preventDefault();
      if (amount === null) { setWrong(true); input.current?.focus(); return; }
      if (!setBalance(store, id, amount, todayHere()).ok) return setFailed(true);
      close();
      changed();
    }}>
      <div class="field">
        <label class="field-label" for={field}>{t("worthAmount", { currency })}</label>
        <input id={field} ref={input} inputMode="decimal" autoComplete="off" maxLength={40} value={draft} aria-invalid={wrong}
          aria-describedby={wrong ? field + "-error" : undefined} onInput={(e) => { setDraft(e.currentTarget.value); setWrong(false); }} />
        {wrong && <p id={field + "-error"} class="field-error" role="alert">{t("worthInvalid", { currency })}</p>}
      </div>
      {/* Decimal keyboards often have no minus key. Show the sign in the field too. */}
      <label class="check">
        <input type="checkbox" checked={amount === null ? draft.startsWith("-") : amount < 0} onChange={(e) => {
          const digits = amount === null ? draft.replace(/^[-+]/, "") : toDecimalString(Math.abs(amount), currency);
          setDraft((e.currentTarget.checked ? "-" : "") + digits);
        }} />
        <span>{t("worthOwed")}</span>
      </label>
      <div class="row">
        <button type="submit" class="btn btn-primary">{t("goalsSave")}</button>
        <button type="button" class="btn btn-quiet" onClick={close}>{t("goalsCancel")}</button>
      </div>
      <label class="check worth-include">
        <input type="checkbox" checked={!account.excluded} onChange={(e) => {
          const saved = setExcluded(store, id, !e.currentTarget.checked);
          setFailed(!saved.ok);
          if (saved.ok) changed();
          else e.currentTarget.checked = !account.excluded;
        }} />
        <span>{t("worthInclude")}</span>
      </label>
    </form>}
    {failed && <Note tone="error">{t("worthFailed")}</Note>}
  </li>;
}

export function Worth({ importing, data, ...actions }: Actions & { importing: () => void; data: WorthData }) {
  useLang();
  return <>
    <div class="worth-summary">
      {data.holdings.length > 0 && !data.totals.length && <p class="hint">{t("worthNone")}</p>}
      {data.totals.map((net) => <Total key={net.currency} net={net} data={data} />)}
    </div>
    {[false, true].map((credit) => {
      const rows = data.holdings.map((holding, index) => ({ holding, index })).filter(({ holding: { account } }) => (account.kind === "credit") === credit);
      const key = credit ? "worthCredit" : "worthCash";
      // (what the group comes to, where every one of it is known, one currency at a time)
      const sums = data.totals.flatMap(({ currency }) => {
        const mine = rows.filter(({ holding: { account, counted } }) => counted === currency && !account.excluded);
        return mine.length > 1 && mine.every(({ holding }) => holding.worth !== null) ? [amountText(mine.reduce((sum, { holding }) => add(sum, holding.worth!), 0), currency)] : [];
      });
      return rows.length > 0 && <section class="panel" key={key} aria-labelledby={key}>
        <h2 class="sub worth-group" id={key}><span>{t(key)}</span>{sums.length > 0 && <span class="worth-holds">{sums.join(" · ")}</span>}</h2>
        <ul class="worth-accounts">{rows.map(({ holding, index }) => <AccountBalance key={holding.account.id} holding={holding} index={index} {...actions} />)}</ul>
      </section>;
    })}
    <button type="button" class="btn btn-quiet" onClick={importing}>{t("importTitle")}</button>
  </>;
}

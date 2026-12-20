// The home card and the list behind it share the same signed, per-currency totals.
import { useEffect, useId, useRef, useState } from "preact/hooks";
import { netWorth, type Holding, type Net } from "../../../src/app/balances";
import { setBalance, setExcluded } from "../../../src/app/ledger";
import { parseAmount, toDecimalString } from "../../../src/core/money";
import type { Store } from "../../../src/vault/sync";
import { t } from "../i18n";
import { amountText, moneyText, Note, todayHere, useLang } from "./common";
import { smoothPath } from "./pace";

const arrow = <span class="share-go" aria-hidden="true"><svg viewBox="0 0 24 24" focusable="false"><path d="M9.5 6 15.5 12l-6 6" /></svg></span>;

/** Twelve month ends and today's point. Each hole ends a path, even between equal values. */
function Trend({ net }: { net: Net }) {
  const values = [...net.months.map((m) => m.amount), net.today];
  const known = values.filter((v) => v !== null);
  if (!known.length) return null;
  const low = Math.min(...known), high = Math.max(...known);
  const runs: [number, number][][] = [];
  const points = values.map((value, i) => {
    const x = 6 + i * 24;
    if (value === null) return <circle key={i} class="worth-gap" cx={x} cy={54} r={2.5} />;
    const y = high === low ? 30 : 54 - (value - low) * 48 / (high - low);
    if (!i || values[i - 1] === null) runs.push([]);
    runs.at(-1)!.push([x, y]);
    return <circle key={i} cx={x} cy={y} r={i === values.length - 1 ? 4.5 : 3} />;
  });
  return <span class="worth-trend" aria-hidden="true">
    <svg viewBox="0 0 300 60" focusable="false">
      {runs.map((run, i) => <path key={i} d={smoothPath(run)} />)}
      {points}
    </svg>
    <span class="worth-between hint"><span>{net.months[0]!.on.slice(0, 7)}</span><span>{net.asOf ? t("worthAsOf", { day: net.asOf }) : t("worthToday")}</span></span>
  </span>;
}

type WorthData = ReturnType<typeof netWorth>;

function Figures({ data }: { data: WorthData }) {
  const { totals, holdings } = data;
  if (holdings.length && !totals.length) return <span class="hint">{t("worthNone")}</span>;
  const empty = !totals.some((net) => net.today !== null);
  return <>
    {empty && <span class="hint">{t("worthInvite")}</span>}
    {totals.map((net) => <span key={net.currency} class="worth-total">
      <span class="worth-between">
        <strong class="worth-amount">{net.today !== null ? amountText(net.today, net.currency) : t("worthIncomplete")}</strong>
        <span class="hint">{net.currency}</span>
      </span>
      {net.today !== null && <span class="hint">{net.asOf ? t("worthAsOfAll", { day: net.asOf }) : net.change === null ? t("worthNoChange") : t("worthChange", { change: moneyText(net.change, net.currency) })}</span>}
      <Trend net={net} />
    </span>)}
    {totals.some((net) => net.months.some((m) => m.amount === null) && (net.today !== null || net.months.some((m) => m.amount !== null))) &&
      <span class="hint">{t("worthGaps")}</span>}
  </>;
}

export function WorthCard({ store, today, open, inert }: { store: Store; today: string; open: () => void; inert: boolean }) {
  return <button type="button" class="panel worth-card" onClick={open} inert={inert}>
    <span class="worth-between sub"><span>{t("worthTitle")}</span>{arrow}</span>
    <span class="worth-summary"><Figures data={netWorth(store, today)} /></span>
  </button>;
}

type Actions = { store: Store; ledger: (id: string) => void; changed: () => void };

function AccountBalance({ holding, store, changed, ledger }: Actions & { holding: Holding }) {
  const { account, today, latest } = holding;
  const { currency, name, id } = account;
  const [draft, setDraft] = useState<string | null>(null);
  const [wrong, setWrong] = useState(false);
  const [failed, setFailed] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const enter = useRef<HTMLButtonElement>(null);
  const editing = draft !== null;
  useEffect(() => { if (editing) input.current?.focus(); }, [editing]);
  const close = () => { setDraft(null); setWrong(false); setFailed(false); enter.current?.focus(); };
  const anchor = today?.anchor ?? latest;
  const source = anchor && t(anchor.source === "statement" ? "worthStatement" : "worthTyped", { day: anchor.on });
  const field = useId();
  const amount = draft === null ? null : parseAmount(draft, currency);
  return <li class="worth-account">
    <button class="worth-ledger" type="button" onClick={() => ledger(id)}>
      <span class="worth-between"><strong>{name}</strong>{arrow}</span>
      <span>{today ? amountText(today.amount, currency) : t("worthUnknown")} · {currency}</span>
      {anchor && source && <span class="hint">{today ? (today.asOf ? `${t("worthAsOf", { day: today.asOf })} · ${source}` : source) : t("worthPrevious", { amount: amountText(anchor.amount, currency), source })}</span>}
      <span class="sr-only">{t("worthLines")}</span>
    </button>
    <div class="worth-between">
      <label class="check">
        <input type="checkbox" checked={!account.excluded} onChange={(e) => {
          const saved = setExcluded(store, id, !e.currentTarget.checked);
          setFailed(!saved.ok);
          if (saved.ok) changed();
          else e.currentTarget.checked = !account.excluded;
        }} />
        <span>{t("worthInclude")}<span class="sr-only"> · {name}</span></span>
      </label>
      <button type="button" ref={enter} class="link-btn" aria-expanded={editing} onClick={() => {
        if (editing) return close();
        setDraft(today ? toDecimalString(today.amount, currency) : "");
      }}>{t("worthEnter")}<span class="sr-only"> · {name}</span></button>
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
    </form>}
    {failed && <Note tone="error">{t("worthFailed")}</Note>}
  </li>;
}

export function Worth({ importing, ...actions }: Actions & { importing: () => void }) {
  useLang();
  const data = netWorth(actions.store, todayHere());
  return <>
    <section class="panel worth-summary" aria-label={t("worthTitle")}>
      <p class="hint">{t("worthExplain")}</p>
      <Figures data={data} />
      {data.totals.map((net) => <details key={net.currency} class="worth-history">
        <summary>{t("worthHistory")} · {net.currency}</summary>
        <dl>{net.months.map(({ on, amount }) => <div class="worth-between" key={on}>
          <dt>{on}</dt><dd>{amount === null ? t("worthUnknown") : amountText(amount, net.currency)}</dd>
        </div>)}</dl>
      </details>)}
    </section>
    {[false, true].map((credit) => {
      const rows = data.holdings.filter(({ account }) => (account.kind === "credit") === credit);
      const key = credit ? "worthCredit" : "worthCash";
      return rows.length > 0 && <section class="panel" key={key} aria-labelledby={key}>
        <h2 class="sub" id={key}>{t(key)}</h2>
        <ul class="list">{rows.map((holding) => <AccountBalance key={holding.account.id} holding={holding} {...actions} />)}</ul>
      </section>;
    })}
    <button type="button" class="btn btn-quiet" onClick={importing}>{t("importTitle")}</button>
  </>;
}

// The accounts and editing controls open from the home card.
import { useEffect, useId, useRef, useState } from "preact/hooks";
import { netWorth, type Holding } from "../../../src/app/balances";
import { setBalance, setExcluded } from "../../../src/app/ledger";
import { parseAmount, toDecimalString } from "../../../src/core/money";
import type { Store } from "../../../src/vault/sync";
import { t } from "../i18n";
import { amountText, Note, todayHere, useLang } from "./common";
import { arrow, Figures } from "./Worth";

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

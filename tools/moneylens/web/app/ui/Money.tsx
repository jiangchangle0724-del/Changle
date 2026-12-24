// What of the home's month was in other currencies, under its figure, and behind the ⓘ how they are told in one: the
// rates and where they come from, which currency, and whether at all (src/app/onemoney.ts). Loaded only for a book in
// more than one currency.
import { useMemo, useState } from "preact/hooks";
import { accounts } from "../../../src/app/ledger";
import { mixOf } from "../../../src/app/mix";
import { inOne, moneyOf, oneOf, rateOf, ratesTo, setMoney } from "../../../src/app/onemoney";
import { RATED } from "../../../src/core/rates";
import type { Day } from "../../../src/core/dates";
import type { Store } from "../../../src/vault/sync";
import { getLang, t } from "../i18n";
import { amountText, Note, useLang } from "./common";
import { Info } from "./Info";
import { dayText } from "./meters";
import { priced, roomRemote } from "./room";
import { parted } from "./sentence";

/** A currency's own name ("人民币", "Chinese yuan"), or its code where the browser knows none. */
export function currencyName(code: string): string {
  try { return new Intl.DisplayNames([getLang() === "zh" ? "zh-CN" : "en-CA"], { type: "currency" }).of(code) ?? code; } catch { return code; }
}
/** So many of a currency that what they are worth in another is a figure to go by: 1, 100 or 1,000 of them. */
const lotOf = (rate: number): number => (rate >= 0.5 ? 1 : rate >= 0.02 ? 100 : 1000);

export function MoneyNote({ store, month, today, changed }: { store: Store; month: string; today: Day; changed: () => void }) {
  useLang();
  const [failed, setFailed] = useState(false);
  const { main, apart } = moneyOf(store), one = oneOf(inOne(store));
  const mixed = useMemo(() => mixOf(store, month, today), [store, store.changes, one, month, today]);
  const held = [...new Set(accounts(store).filter((a) => !a.closed).map((a) => a.currency))];
  const others = held.filter((code) => code !== main).sort(), day = ratesTo();
  const listed = (parts: string[]): string => parts.join(getLang() === "zh" ? "、" : ", ");
  const choose = async (next: { main: string; apart: boolean }): Promise<void> => {
    const saved = setMoney(store, next);
    setFailed(!saved.ok);
    if (!saved.ok) return;
    await priced(store);
    changed();
    // (kept on this device, and sent on, as any change made on the home is)
    try { await store.flush(); await store.sync(roomRemote()); } catch { /* (it stays on this device, and goes with the next sync) */ }
  };
  const said = apart ? t("fxApart") : !one ? t("fxMissing") : mixed.length
    ? t("fxMixed", { parts: listed(mixed.map((m) => amountText(m.spent, m.currency))), told: amountText(mixed.reduce((sum, m) => sum + m.told, 0), main) }) : t("fxNone", { main: currencyName(main) });
  return <div class="info-head month-mix">
    <p class="hint">{parted(said)}</p>
    <Info topic="money" title={t("fxTitle")}>
      <p>{parted(t("fxHow", { main: currencyName(main) }))}</p>
      {day && others.some((code) => rateOf(code, main, today)) && <ul class="fx-rates" aria-label={t("fxDay", { day: dayText(day, today) })}>
        {others.map((code) => {
          const rate = rateOf(code, main, today), lot = rate === null ? 0 : lotOf(rate);
          return rate !== null && <li key={code}><strong>{t("fxRate", { from: `${lot} ${currencyName(code)}`, to: `${(rate * lot).toFixed(2)} ${currencyName(main)}` })}</strong></li>;
        })}
        <li class="hint">{t("fxDay", { day: dayText(day, today) })}</li>
      </ul>}
      <p class="hint">{parted(t("fxSource"))}</p>
      <div class="field">
        <label class="field-label" for="fx-main">{t("fxMain")}</label>
        <select id="fx-main" value={main} disabled={apart} onChange={(e) => void choose({ main: e.currentTarget.value, apart })}>
          {[...new Set(["CAD", ...held, ...RATED])].map((code) => <option key={code} value={code}>{currencyName(code)} {code}</option>)}
        </select>
      </div>
      <label class="check">
        <input type="checkbox" checked={!apart} onChange={(e) => void choose({ main, apart: !e.currentTarget.checked })} />
        <span>{t("fxTogether")}</span>
      </label>
      {failed && <Note tone="error">{t("fxFailed")}</Note>}
    </Info>
  </div>;
}

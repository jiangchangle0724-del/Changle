// The home card and the list behind it share the same signed, per-currency totals.
import { netWorth, type Net } from "../../../src/app/balances";
import type { Store } from "../../../src/vault/sync";
import { t } from "../first-words";
import { amountText, moneyText, sentences } from "./common";
import { Info } from "./Info";
import { smoothPath } from "./pace";

export const arrow = <span class="share-go" aria-hidden="true"><svg viewBox="0 0 24 24" focusable="false"><path d="M9.5 6 15.5 12l-6 6" /></svg></span>;

/** Twelve month ends and today's point. Each hole ends a path, even between equal values. Missing months leave a
 * gap over a thin dotted baseline (C74), and only today's point and a lone known month get a dot. With two or fewer
 * known points there is no line: the figure and its change say it all. */
function Trend({ net }: { net: Net }) {
  const values = [...net.months.map((m) => m.amount), net.today];
  const known = values.filter((v) => v !== null);
  if (known.length <= 2) return null;
  const low = Math.min(...known), high = Math.max(...known);
  const runs: [number, number][][] = [];
  const points = values.map((value, i) => {
    if (value === null) return null;
    const x = 6 + i * 24;
    const y = high === low ? 30 : 54 - (value - low) * 48 / (high - low);
    if (!i || values[i - 1] === null) runs.push([]);
    runs.at(-1)!.push([x, y]);
    const last = i === values.length - 1;
    const lone = (!i || values[i - 1] === null) && (last || values[i + 1] === null);
    return last || lone ? <circle key={i} cx={x} cy={y} r={last ? 4.5 : 3} /> : null;
  });
  const gaps = values.some((v) => v === null);
  return <span class="worth-trend" aria-hidden="true">
    <svg viewBox="0 0 300 60" focusable="false">
      {gaps && <path class="worth-base" d={`M6 54H${6 + (values.length - 1) * 24}`} />}
      {runs.map((run, i) => <path key={i} d={smoothPath(run)} />)}
      {points}
    </svg>
    <span class="worth-between hint"><span>{net.months[0]!.on.slice(0, 7)}</span><span>{net.asOf ? t("worthAsOf", { day: net.asOf }) : t("worthToday")}</span></span>
  </span>;
}

export type WorthData = ReturnType<typeof netWorth>;

export function WorthInfo({ data }: { data: WorthData }) {
  const gaps = data.totals.some((net) => net.months.some((m) => m.amount === null) && (net.today !== null || net.months.some((m) => m.amount !== null)));
  return <Info topic="worth" title={t("worthTitle")}>
    {gaps ? sentences(t("worthExplain"), t("worthGaps")) : t("worthExplain")}
  </Info>;
}

export function Figures({ data }: { data: WorthData }) {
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
  </>;
}

export function WorthCard({ store, today, open, inert }: { store: Store; today: string; open: () => void; inert: boolean }) {
  const data = netWorth(store, today);
  return <div class="worth-card" inert={inert}>
    <button type="button" class="panel" onClick={open}>
      <span class="worth-between sub"><span>{t("worthTitle")}</span>{arrow}</span>
      <span class="worth-summary"><Figures data={data} /></span>
    </button>
    <WorthInfo data={data} />
  </div>;
}

// What the net worth is and how it is worked out, behind the ⓘ beside its heading. The page itself loads later
// (WorthDetails.tsx).
import { netWorth } from "../../../src/app/balances";
import { t } from "../first-words";
import { sentences } from "./common";
import { Info } from "./Info";

export type WorthData = ReturnType<typeof netWorth>;

export function WorthInfo({ data }: { data: WorthData }) {
  const gaps = data.totals.some((net) => net.months.some((m) => m.amount === null) && (net.today !== null || net.months.some((m) => m.amount !== null)));
  const told = data.holdings.some((h) => h.counted !== h.account.currency), said = [t("worthExplain"), ...(told ? [t("worthTold")] : []), ...(data.totals.length > 1 ? [t("worthApart")] : []), ...(gaps ? [t("worthGaps")] : [])];
  return <Info topic="worth" title={t("worthTitle")}>
    {sentences(...said)}
  </Info>;
}

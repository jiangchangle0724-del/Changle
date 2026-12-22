// What the net worth is and how it is worked out, behind the ⓘ beside its heading. The page itself loads later
// (WorthDetails.tsx).
import { netWorth } from "../../../src/app/balances";
import { t } from "../first-words";
import { sentences } from "./common";
import { Info } from "./Info";

export type WorthData = ReturnType<typeof netWorth>;

export function WorthInfo({ data }: { data: WorthData }) {
  const gaps = data.totals.some((net) => net.months.some((m) => m.amount === null) && (net.today !== null || net.months.some((m) => m.amount !== null)));
  return <Info topic="worth" title={t("worthTitle")}>
    {gaps ? sentences(t("worthExplain"), t("worthGaps")) : t("worthExplain")}
  </Info>;
}

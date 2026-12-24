// The way to 送货 (送货路线, T115, Run.tsx) from 今天 and from 订单: how many there are to bring to people's doors; and once
// somebody's on the road, how far they are.
import { BASE } from "../../base";
import type { RoundSaid } from "../../api";
import { SAMPLE_STOPS } from "../../engine/run";
import { t } from "../i18n";
import { IconNext } from "./common";
import { IconVan } from "./Slip";

/** `n`: what's agreed to and to be brought. `looking`: at an example shop, whose deliveries are made up by the page that plays them. */
export function ToBring({ slug, n, runs = [], looking }: { slug: string; n: number; runs?: readonly RoundSaid[]; looking: boolean }) {
  const bring = looking ? SAMPLE_STOPS : n;
  const mine = runs.find((run) => run.mine);
  const other = runs.find((run) => !run.mine);
  if (!bring && !runs.length) return null;
  const theirs = other && t("wbRunOther", { who: other.who, n: other.gone, of: other.of });
  return (
    <a class="wb-owed wb-run" href={`${BASE}/my/s/${slug}/run`}>
      <IconVan size={26} />
      <span>
        <strong>{mine ? t("wbRunMine", { n: mine.gone, of: mine.of }) : bring ? t("wbRun", { n: bring }) : theirs}</strong>
        {(mine || bring > 0) && <span class="hint">{mine ? t("wbRunMineLine") : (theirs ?? t("wbRunLine"))}</span>}
      </span>
      <IconNext />
    </a>
  );
}

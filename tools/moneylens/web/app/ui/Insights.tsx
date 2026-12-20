// Expanded in place on the home. The same cards, in reading order, with
// controls to restore a kind even when there are no findings left to show.
import type { VNode } from "preact";
import type { Insight } from "../../../src/app/insights";
import { t } from "../i18n";

export function Insights({ items, card, muted, restore }: {
  items: Insight[];
  card: (item: Insight, index: number) => VNode;
  muted: Insight["kind"][];
  restore: (kind: Insight["kind"]) => void;
}) {
  return <div class="insight-full">
    {items.length > 0 && <ul class="insight-list" aria-labelledby="dashboard-insights">{items.map(card)}</ul>}
    {muted.length > 0 && <section class="panel" aria-labelledby="insight-muted">
      <h3 class="sub" id="insight-muted">{t("insightMuted")}</h3>
      <ul class="list">{muted.map((kind) => <li class="insight-top" key={kind}>
        <span id={`muted-${kind}`}>{t(`insightKind_${kind}`)}</span>
        <button class="insight-restore" type="button" aria-describedby={`muted-${kind}`} onClick={() => restore(kind)}>
          {t("insightRestore")}
        </button>
      </li>)}</ul>
    </section>}
  </div>;
}

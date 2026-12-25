// 赚了多少 (T151, src/engine/cost.ts): what stays of a group buy (its 备货单, MyOffer.tsx) or of a stretch of a shop's sales
// (Report.tsx), once the merchant has said what the goods cost them; and the way to say it. The sheet itself (CostSheet.tsx)
// comes when it's asked for, or a little before.
import { useState } from "preact/hooks";
import type { CostPage } from "../../api";
import { earnedOf, marginOf, type Earned } from "../../engine/cost";
import { t } from "../i18n";
import { IconNext, money } from "./common";
import { useSoon } from "./soon";

/** `likely`: the way to it is on the page. */
export function useCosts({ likely, say, onSaved }: { likely: boolean; say: (text: string) => void; onSaved: (page: CostPage) => void }) {
  const [open, setOpen] = useState<{ mod: typeof import("./CostSheet"); offerId: string } | null>(null);
  const { coming, get } = useSoon(() => import("./CostSheet"), likely);
  return {
    coming,
    show: (offerId: string) => get((mod) => setOpen({ mod, offerId }), () => say(t("netDown"))),
    sheet: open && (
      <open.mod.CostSheet
        offerId={open.offerId}
        onClose={() => setOpen(null)}
        onSaved={(page) => {
          setOpen(null);
          say(t("earnSaved"));
          onSaved(page);
        }}
      />
    ),
  };
}

/** What stayed, or how much it fell short, in a few words. */
export const stayed = (cents: number): string => t(cents < 0 ? "earnLost" : "earnGot", { m: money(Math.abs(cents)) });

/** The sum and what it's made of; before any cost has been said, the way to it. `onFill`: opens the sheet (none where nothing's left to say). */
export function EarnedCard({ earned, coming, onFill }: { earned: Earned | undefined; coming: boolean; onFill?: () => void }) {
  if (!earned?.sold)
    return onFill ? (
      <button type="button" class="wb-owed earn-ask" aria-busy={coming ? "true" : undefined} onClick={onFill}>
        <span>
          <strong>{t("earnTitle")}</strong>
          <span class="hint">{t("earnAsk")}</span>
        </span>
        <IconNext />
      </button>
    ) : null;
  const stays = earnedOf(earned);
  const margin = marginOf(earned);
  return (
    <section class="panel">
      <div class="row-between">
        <h2 class="panel-title">{t("earnTitle")}</h2>
        {onFill && (
          <button type="button" class="link-btn" aria-busy={coming ? "true" : undefined} onClick={onFill}>
            {t(earned.lacks ? "earnFill" : "earnEdit")}
          </button>
        )}
      </div>
      <p class="earn-sum" data-lost={stays < 0 ? "" : undefined}>
        <strong>{money(stays)}</strong>
        {margin !== null && margin > 0 && <span class="chip chip-good">{t("earnMargin", { p: margin })}</span>}
      </p>
      <span class="earn-bar" style={{ "--w": Math.max(0, Math.min(1, stays / Math.max(1, earned.sold - earned.less))) }} aria-hidden="true" />
      <p class="hint">{earned.less > 0 ? t("earnSumLess", { sold: money(earned.sold), less: money(earned.less), cost: money(earned.cost) }) : t("earnSum", { sold: money(earned.sold), cost: money(earned.cost) })}</p>
      {earned.lacks > 0 && <p class="hint">{t("earnLacks", { n: earned.lacks, m: money(earned.lackSold) })}</p>}
    </section>
  );
}

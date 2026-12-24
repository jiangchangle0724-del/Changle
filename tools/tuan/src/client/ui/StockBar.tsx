// 库存 from 今天 and 商品 (T126): what's running low, a row each, a tap from putting more; and the way to all of a list's.
// The sheet itself (StockSheet.tsx) comes when it's asked for, or a little before.
import { useState } from "preact/hooks";
import type { MyShop, StockPage } from "../../api";
import { can } from "../../engine/helpers";
import type { Pulse } from "../../engine/pulse";
import { amountOf, t } from "../i18n";
import { IconNext } from "./common";
import { IconBox } from "./icons-my";
import { useSoon } from "./soon";

/** What was changed, and who hears of it. */
const saidOf = (page: StockPage, changed: number): string => [t("stockSaved", { n: changed }), page.told && t(page.told.now ? "stockTold" : "stockTell", { n: page.told.phones })].filter(Boolean).join(" ");

export function useStock({ shop, looking, say, load }: { shop: MyShop; /** a visitor to an example shop's back office only looks */ looking: boolean; say: (text: string) => void; load: () => unknown }) {
  const may = !looking && can(shop.rights, "goods");
  const [open, setOpen] = useState<{ mod: typeof import("./StockSheet"); offerId: string; focus?: string } | null>(null);
  const { coming, get } = useSoon(() => import("./StockSheet"), may && shop.pulse.low.length > 0);
  return {
    may,
    coming,
    show: (offerId: string, focus?: string) => get((mod) => setOpen({ mod, offerId, focus }), () => say(t("netDown"))),
    sheet: open && (
      <open.mod.StockSheet
        offerId={open.offerId}
        focus={open.focus}
        onClose={() => setOpen(null)}
        onSaved={(page, changed) => {
          setOpen(null);
          say(saidOf(page, changed));
          void load();
        }}
      />
    ),
  };
}

/** What's running low, a row each: sold out and waited for first (src/engine/pulse.ts lowOf). A tap opens the sheet at it; where it can't be changed, the row only says so. */
export function LowRows({ low, stock: { may, show } }: { low: Pulse["low"]; stock: ReturnType<typeof useStock> }) {
  return (
    <>
      {low.map((good) => {
        const words = (
          <>
            <IconBox />
            <span>
              {good.name}
              {good.out && good.waiting > 0 && <span class="wb-row-wait">{t("stockWaiting", { n: good.waiting })}</span>}
            </span>
            <strong class={good.out ? "wb-row-out" : "wb-row-low"}>{good.out ? t("soldOut") : t("left", { n: amountOf(good.unit, good.left) })}</strong>
          </>
        );
        return may ? (
          <button type="button" key={good.id} class="wb-row" onClick={() => show(good.offerId, good.id)}>
            {words}
            <IconNext size={16} />
          </button>
        ) : (
          <div key={good.id} class="wb-row">
            {words}
          </div>
        );
      })}
    </>
  );
}

// 每天自动补 (T126, src/engine/stock.ts): what's made every morning is there again every morning, without anyone writing it
// down. A tick and how much, in a good's sheet in the editor (Editor.tsx) and on the stock sheet (StockSheet.tsx).
import { MILLI } from "../../engine/money";
import type { Unit } from "../../engine/types";
import { amountOf, t } from "../i18n";
import { IconCheck } from "./common";

/** A unit as it's said of several: "bags", "袋", nothing for "each". */
const several = (unit: Unit): string => amountOf(unit, 2 * MILLI).replace(/^\S+\s?/, "");

export function DailyTick({ unit, on, typed, problem, onTick, onType }: { unit: Unit; on: boolean; typed: string; problem?: string | null; onTick: (on: boolean) => void; onType: (text: string) => void }) {
  return (
    <div class="daily">
      <label class="choice choice-tick">
        <input type="checkbox" name="item-daily" checked={on} onChange={(event) => onTick(event.currentTarget.checked)} />
        <span class="tick" aria-hidden="true">
          <IconCheck size={14} />
        </span>
        <span class="choice-what">
          {t("dailyTick")}
          <span class="hint">{t("dailyHint")}</span>
        </span>
      </label>
      {on && (
        <label class="field daily-to">
          {t("dailyTo")}
          <input type="text" name="item-daily-amount" inputMode="decimal" maxLength={9} autocomplete="off" value={typed} aria-invalid={problem ? "true" : undefined} onFocus={(event) => event.currentTarget.select()} onInput={(event) => onType(event.currentTarget.value)} />
          {several(unit)}
        </label>
      )}
      {on && problem && <p class="problem">{problem}</p>}
    </div>
  );
}

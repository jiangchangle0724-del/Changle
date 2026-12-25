// A good's options as chips: on a group buy's page and the good's own (Offer.tsx), and in 在原地选's sheet (ChooseSheet.tsx).
import { plainDollars } from "../../engine/money";
import type { Unit } from "../../engine/types";
import { t } from "../i18n";
import { qtyText } from "./common";

interface Option {
  id: string;
  name: string;
  variant: string;
  unit: Unit;
  price: number;
}
/** The one on show in ink, each with what's in the cart of it, and what it costs where they differ and `priced`; one that's `gone` is struck through. */
export function Options<T extends Option>({ item, options, priced = false, gone, qtyOf, onChoose }: { item: T; options: readonly T[]; priced?: boolean; gone: (option: T) => boolean; qtyOf: (option: T) => number; onChoose: (option: T) => void }) {
  const differ = priced && options.some((one) => one.price !== options[0].price);
  return (
    <div class="opts" role="radiogroup" aria-label={t("optsLabel", { name: item.name })}>
      {options.map((one) => {
        const n = qtyOf(one);
        return (
          <button type="button" key={one.id} role="radio" aria-checked={one.id === item.id ? "true" : "false"} class={gone(one) ? "opt opt-gone" : "opt"} onClick={() => onChoose(one)}>
            {one.variant}
            {differ && <span class="opt-price">{plainDollars(one.price)}</span>}
            {n > 0 && <span class="opt-n">{qtyText(one.unit, n)}</span>}
          </button>
        );
      })}
    </div>
  );
}

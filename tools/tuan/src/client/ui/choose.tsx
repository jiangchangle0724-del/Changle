// A tile with its cart, whose + asks in place where there's something to choose first (T133): the sheet (ChooseSheet.tsx) is
// a script of its own, fetched while the phone is idle where a tile will want it. Where it can't be fetched, the good's own
// page asks, as it always did.
import { useRef, useState } from "preact/hooks";
import type { ShopGood } from "../../api";
import { BASE } from "../../base";
import { weighed } from "../../engine/types";
import { go } from "../nav";
import { onBody } from "./onbody";
import { useSoon } from "./soon";
import { TimedGood } from "./Ways";

/** `qtyOf`: how much of one is in the cart; `onSet`: so much of it, and the button it was asked from, where it's more than there was. */
export function CartGood({ qtyOf, onSet, ...tile }: Omit<Parameters<typeof TimedGood>[0], "qty" | "onChoose" | "choosing"> & { qtyOf: (good: ShopGood) => number; onSet: (good: ShopGood, qty: number, from: Element | null) => void }) {
  const { good, options = null, offerId } = tile;
  const [sheet, setSheet] = useState<typeof import("./ChooseSheet") | null>(null);
  const from = useRef<Element | null>(null);
  const { coming, get } = useSoon(() => import("./ChooseSheet"), Boolean(tile.onMore) && (options !== null || weighed(good.unit)));
  const pageOf = (one: ShopGood) => `${BASE}/t/${offerId}/${one.id}`;
  return (
    <>
      <TimedGood
        {...tile}
        qty={(options ?? [good]).reduce((sum, one) => sum + qtyOf(one), 0)}
        choosing={coming}
        onChoose={(button) => {
          from.current = button;
          get(setSheet, () => go(pageOf(good)));
        }}
      />
      {sheet &&
        onBody(
          <sheet.ChooseSheet good={good} options={options} shop={tile.shop} color={tile.color} pageOf={pageOf} qtyOf={qtyOf} onSet={(one, qty) => onSet(one, qty, qty > qtyOf(one) ? from.current : null)} onClose={() => setSheet(null)} />,
        )}
    </>
  );
}

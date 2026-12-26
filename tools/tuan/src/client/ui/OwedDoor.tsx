// The way to 催付款 (T148) from a shop's lists of orders (MyOrders.tsx, MyOffer.tsx): its sheet is a script of its own
// (OwedSheet.tsx), fetched while the phone has nothing else to do.
import { useState } from "preact/hooks";
import type { ShopCard } from "../../api";
import { t } from "../i18n";
import type { DeskAt } from "./Desk";
import { onBody } from "./onbody";
import type { OwedList } from "./OwedSheet";
import { useSoon } from "./soon";

/** `likely`: there's somebody to ask. `open`: with the lists as they are now. */
export function useOwed({ likely, say }: { likely: boolean; say: DeskAt["say"] }) {
  const [at, setAt] = useState<{ part: typeof import("./OwedSheet"); shop: Pick<ShopCard, "slug" | "name" | "pay" | "pays">; lists: OwedList[] } | null>(null);
  const { coming, get } = useSoon(() => import("./OwedSheet"), likely);
  return {
    coming,
    open: (shop: Pick<ShopCard, "slug" | "name" | "pay" | "pays">, lists: OwedList[]) =>
      get(
        (part) => setAt({ part, shop, lists }),
        () => say(t("netDown")),
      ),
    sheet: at && onBody(<at.part.OwedSheet shop={at.shop} lists={at.lists} onClose={() => setAt(null)} />),
  };
}

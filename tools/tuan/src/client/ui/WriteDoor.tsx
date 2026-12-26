// The way to 记一单 (T146) on a shop's lists of orders (MyOrders.tsx, MyOffer.tsx): its sheet is a script of its own
// (WriteOrder.tsx), fetched while the phone has nothing else to do. Written down, whoever it's for can be sent the way to it.
import { useState } from "preact/hooks";
import { BASE } from "../../base";
import type { DeskOrder } from "../../engine/desk";
import { copyText } from "../api";
import { t } from "../i18n";
import { lookingAt } from "../look";
import { go } from "../nav";
import { money } from "./common";
import type { DeskAt } from "./Desk";
import { onBody } from "./onbody";
import { useSoon } from "./soon";

/** `offerId`: the list it's opened from; `onWrote`: they're on the shop's list now, one or a whole roster of them (at an example shop, on this phone's alone); `shown`: with the sheet gone, the list is in sight. */
export function useWrite({ shop, offerId, say, onWrote }: { shop: { slug: string; name: string }; offerId?: string; say: DeskAt["say"]; onWrote: (orders: DeskOrder[], shown: boolean) => void }) {
  const [part, setPart] = useState<typeof import("./WriteOrder") | null>(null);
  const { coming, get } = useSoon(() => import("./WriteOrder"), true);
  const looking = !!lookingAt();
  const open = () =>
    get(
      (got) => setPart(got),
      () => say(t("netDown")),
    );
  const sheet =
    part &&
    onBody(
      <part.WriteOrder
        slug={shop.slug}
        offerId={offerId}
        example={looking}
        onClose={() => setPart(null)}
        onMany={(orders) => onWrote(orders, false)}
        onWrote={(order, { taken }) => {
          setPart(null);
          onWrote([order], true);
          const done = t("writeDone", { name: taken.name, m: money(order.due) });
          if (looking || (!taken.phone && order.weigh)) return say(done, { word: t("writeAgain"), go: () => (say(null), open()) });
          // (with no number they can't open it: they're sent a picture of it, 单子图, T149)
          if (!taken.phone) return say(done, { word: t("writeBill"), go: () => go(`${BASE}/my/t/${order.offerId}?order=${order.code}&bill=1`) });
          // (they open it with the last four digits of their own number, as anyone's order is opened. Which those are isn't
          // said: many a shop will paste this in its group chat)
          const words = t("writeTell", { shop: shop.name, m: money(order.due), link: `${location.origin}${BASE}/o/${order.code}` });
          say(done, { word: t("writeCopy"), go: () => void copyText(words).then((ok) => say(t(ok ? "copied" : "failed"))) });
        }}
      />,
    );
  return { coming, open, sheet };
}

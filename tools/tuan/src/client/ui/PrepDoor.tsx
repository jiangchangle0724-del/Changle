// The way to 要备的货 (T152) on 订单's 待交货: how many orders there are to get ready for today and the days after. The sheet
// (PrepSheet.tsx) comes when it's asked for, or a little before; from 今天 it opens at once (?prep=1).
import { useEffect, useState } from "preact/hooks";
import type { MyShop } from "../../api";
import type { DeskOrder } from "../../engine/desk";
import { prepBatches } from "../../engine/prep";
import { vancouverDay } from "../../engine/time";
import { slotDayWords, t } from "../i18n";
import { replaceAddress } from "../nav";
import { IconNext } from "./common";
import { useSoon } from "./soon";

/** A day as it's said on its own: "今天", "12月30日 周三". */
export function dayWords(day: string, now: number): string {
  const { top, date } = slotDayWords(day, vancouverDay(now));
  return top === t("slotToday") || top === t("slotTomorrow") ? top : `${date} ${top}`;
}

export function PrepRow({ shop, orders, lists, most, now, say }: { shop: Pick<MyShop, "slug" | "name">; orders: readonly DeskOrder[]; /** what the shop's lists are called ("" for its own goods) */ lists: Readonly<Record<string, string>>; /** there are more orders than these */ most: boolean; now: number; say: (text: string) => void }) {
  const [on, setOn] = useState<typeof import("./PrepSheet") | null>(null);
  const batches = prepBatches(orders, now);
  const { coming, get } = useSoon(() => import("./PrepSheet"), batches.length > 0);
  const open = () => get((part) => setOn(part), () => say(t("netDown")));
  useEffect(() => {
    const url = new URL(location.href);
    if (!url.searchParams.has("prep")) return;
    url.searchParams.delete("prep");
    replaceAddress(url.pathname + url.search);
    if (batches.length) open();
  }, []);
  if (!batches.length) return null;
  const [first, second] = batches.filter((one) => one.day);
  const line = [first, second].flatMap((one) => (one ? [`${dayWords(one.day!, now)} ${t("pulseOrders", { n: one.orders.length })}`] : [])).join(" · ");
  return (
    <>
      <button type="button" class="wb-owed wb-prep" aria-busy={coming ? "true" : undefined} onClick={open}>
        <span>
          <strong>{t("prepRow")}</strong>
          <span class="hint">{line || t("prepRowLine")}</span>
        </span>
        <IconNext />
      </button>
      {on && <on.PrepSheet shop={shop} batches={batches} lists={lists} counted={most ? orders.length : null} now={now} onClose={() => setOn(null)} />}
    </>
  );
}

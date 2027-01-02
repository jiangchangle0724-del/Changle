// An order as a picture, in a sheet (T149, bill.ts): its receipt on its buyer's page (Order.tsx) once it's paid, and on the
// shop's (MyOffer.tsx) its bill or its receipt, to send to whoever ordered in a chat. Drawn on this phone when it's opened,
// and kept by saving it, sending it on or a long press. A script of its own, with its words (i18n-bill.ts).
import "../i18n-bill";
import type { MyOfferPage, OrderPage } from "../../api";
import { BASE } from "../../base";
import { lineAmount } from "../../engine/money";
import { phoneText } from "../../engine/phone";
import { dueOf } from "../../engine/summary";
import type { ShopLook } from "../../engine/look";
import type { Order } from "../../engine/types";
import { inWeChat, said, slotWords, t } from "../i18n";
import { drawBill, type Bill, type BillOrder } from "./bill";
import { BRAND_TOKENS, Sheet, useLang } from "./common";
import { dealWords } from "./Deals";
import { useDrawing } from "./drawing";
import { KeepPicture } from "./Keep";
import { Grows } from "./Grows";

const accentOf = (color: keyof typeof BRAND_TOKENS | undefined): string => getComputedStyle(document.documentElement).getPropertyValue(BRAND_TOKENS[color ?? "amber"] ?? BRAND_TOKENS.amber).trim();
/** How to reach a shop, on a line. */
const reachOf = (look: Partial<Pick<ShopLook, "wechat" | "phone" | "email">> | undefined, contact: string): string =>
  [look?.wechat && t("rctWechat", { id: look.wechat }), look?.phone && phoneText(look.phone), look?.email].filter(Boolean).join(" · ") || contact.trim().split("\n")[0];
const whereOf = (name: string | undefined, slot: { at: number; end: number } | null | undefined): string => [name ? said(name) : "", slot ? slotWords(slot) : ""].filter(Boolean).join(" · ");

/** What the lines come to, as the scale has them. */
const goodsIn = (lines: BillOrder["lines"]): number => lines.reduce((sum, line) => sum + lineAmount(line.price, line.actual ?? line.qty), 0);

/** Its buyer's: a receipt. */
export function BuyerBill({ page, due, onClose }: { page: OrderPage; due: number; onClose: () => void }) {
  const { order, shop, point, rule, offer } = page;
  return (
    <BillSheet
      bill={{
        shop: { name: shop.name, pay: shop.pay, pays: shop.pays, accent: accentOf(shop.color), logo: shop.logo ?? null, reach: reachOf(shop.look, shop.contact), demo: shop.demo === true },
        order: {
          code: order.code, seq: order.seq, name: order.name, createdAt: order.createdAt, paidAt: order.paid ? (order.paidAt ?? true) : null, how: order.how, where: whereOf(order.how === "pickup" ? point?.name : rule?.label, order.slot),
          lines: order.lines, goods: goodsIn(order.lines), fee: order.fee, deals: order.deals.map((deal) => ({ words: dealWords(deal), cents: deal.cents })),
          gst: order.gst ?? 0, pst: order.pst ?? 0, tip: order.tip ?? 0, rates: order.rates, refunded: order.refunded, due,
        },
        scan: order.how === "pickup" && !order.picked ? `${location.origin}${BASE}/my/t/${offer.id}?pick=${order.code}` : "",
      }}
      onClose={onClose}
    />
  );
}

/** Its shop's: a bill until it's paid. */
export function ShopBill({ page, order, place, onClose }: { page: Pick<MyOfferPage, "shop" | "offer">; order: Order; place: string; onClose: () => void }) {
  const { shop, offer } = page;
  const slot = order.slotAt != null && order.slotEnd != null ? { at: order.slotAt, end: order.slotEnd } : null;
  return (
    <BillSheet
      bill={{
        shop: { name: shop.name, pay: shop.pay, pays: shop.pays, accent: accentOf(shop.look.color), logo: shop.look.logo, reach: reachOf(shop.look, shop.contact), demo: shop.demo === true },
        order: {
          code: order.code, seq: order.seq, name: order.name, createdAt: order.createdAt, paidAt: order.paidAt, how: order.how, where: whereOf(place, slot),
          lines: order.lines, goods: goodsIn(order.lines), fee: order.fee, deals: order.deals.map((deal) => ({ words: dealWords(deal), cents: deal.cents })),
          gst: order.gst ?? 0, pst: order.pst ?? 0, tip: order.tip ?? 0, rates: order.rates, refunded: order.refunded, due: dueOf(order),
        },
        scan: order.how === "pickup" && order.pickedAt === null ? `${location.origin}${BASE}/my/t/${offer.id}?pick=${order.code}` : "",
      }}
      onClose={onClose}
    />
  );
}

function BillSheet({ bill, onClose }: { bill: Bill; onClose: () => void }) {
  useLang();
  const title = t(bill.order.paidAt !== null ? "rctReceipt" : "rctBill");
  const { made, failed, share } = useDrawing(`${bill.shop.name} ${bill.order.code}`, () => drawBill(bill));
  const kept = !inWeChat();
  return (
    <Sheet
      title={title}
      onClose={onClose}
      footer={
        made && kept ? (
          <div class="row">
            {share && (
              <button type="button" class="btn btn-quiet grow" onClick={() => void share()}>
                {t("rctShare")}
              </button>
            )}
            <KeepPicture made={made} class="btn btn-primary grow">
              {t("rctSave")}
            </KeepPicture>
          </div>
        ) : undefined
      }
    >
      <Grows />
      {failed ? (
        <p class="problem" role="alert">
          {t("rctFailed")}
        </p>
      ) : made ? (
        <div class="stack">
          {/* (it takes the focus: a long one is scrolled with the arrows too) */}
          <img class="poster-img" tabIndex={0} src={made.url} alt={`${title} ${bill.order.code}`} width={made.width} height={made.height} />
          <p class="hint center">{t(kept ? "rctHoldToo" : "rctHold")}</p>
        </div>
      ) : (
        <p class="loading">{t("rctBusy")}</p>
      )}
    </Sheet>
  );
}

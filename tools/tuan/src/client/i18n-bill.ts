// The words of an order as a picture (T149, src/client/ui/bill.ts and BillSheet.tsx): a receipt once it's paid, a bill until
// then, in Chinese and in English. They come with that sheet; the ways to it are in i18n.ts and i18n-my.ts. On the picture
// most of them stand in both languages, since whoever keeps the books may read only one.
import { addStrings } from "./i18n";

export const BILL_STRINGS = {
  // ---------- the sheet ----------
  rctBusy: { zh: "正在画…", en: "Drawing it…" },
  rctFailed: { zh: "没画出来，关掉再试一次。", en: "It didn't come out. Close this and try again." },
  rctSave: { zh: "存图", en: "Save the picture" },
  rctShare: { zh: "发出去", en: "Send it" },
  rctHold: { zh: "长按图片，存下来或发给朋友。", en: "Press and hold the picture to save or send it." },
  rctHoldToo: { zh: "也可以长按图片存下来。", en: "Or press and hold the picture to save it." },

  // ---------- the picture ----------
  rctWechat: { zh: "微信 {id}", en: "WeChat {id}" },
  rctReceipt: { zh: "收据", en: "Receipt" },
  rctBill: { zh: "账单", en: "Bill" },
  rctNo: { zh: "单号", en: "Order no." },
  rctDate: { zh: "日期", en: "Date" },
  rctFor: { zh: "客人", en: "For" },
  rctPickup: { zh: "自提", en: "Pickup" },
  rctDelivery: { zh: "送货", en: "Delivery" },
  rctGoods: { zh: "商品", en: "Goods" },
  rctFee: { zh: "送货费", en: "Delivery fee" },
  rctTip: { zh: "小费", en: "Tip" },
  rctRefunded: { zh: "退款", en: "Refunded" },
  rctTotal: { zh: "合计", en: "Total" },
  rctPaid: { zh: "已付", en: "Paid" },
  rctUnpaid: { zh: "未付", en: "Not paid" },
  rctPay: { zh: "怎么付", en: "How to pay" },
  rctShowIt: { zh: "取货时出示这张图", en: "Show this at pickup" },
  rctBy: { zh: "由 {shop} 开出", en: "Issued by {shop}" },
  rctSample: { zh: "示例店的单子，不是真的", en: "From an example shop, not real" },
} as const;

addStrings(BILL_STRINGS);

// The words of who owes what, sent to a group chat (T148): asking those who haven't paid (src/client/ui/OwedSheet.tsx), and
// what everybody in a pasted roster comes to (src/client/ui/ChainSheet.tsx), in Chinese and in English. They come with those
// sheets; the way to the first is in i18n-my.ts.
import { addStrings } from "./i18n";

export const OWE_STRINGS = {
  owTitle: { zh: "发到群里催一下", en: "Ask the group to pay" },
  owWhich: { zh: "哪一个单子", en: "Which list" },
  owWho: { zh: "写哪些人", en: "Who's in it" },
  owUnpaid: { zh: "没付的 {n} 位", en: "{n} unpaid" },
  owAll: { zh: "每个人", en: "Everyone" },
  owNames: { zh: "名字", en: "Names" },
  owNamesFull: { zh: "写全", en: "In full" },
  owNamesFirst: { zh: "只写头一个字", en: "First letter only" },
  owNamesWhy: { zh: "这个单子的名单不给大家看，所以先只写头一个字。前面的号码是下单时的第几位。", en: "This list keeps names to itself, so only first letters go in. The number is their place in the list." },
  owText: { zh: "要发的话", en: "The message" },
  owCopy: { zh: "复制，去群里粘贴", en: "Copy for the group" },
  owCopied: { zh: "复制好了，去群里粘贴", en: "Copied. Paste it in the group." },
  owByHand: { zh: "没复制上，长按上面的字，全选再复制。", en: "It didn't copy. Press and hold the message, select all, then copy." },
  owLast: { zh: "上次是 {when} 复制的", en: "Last copied {when}" },
  owNoPay: { zh: "还没写怎么付款。写上了，会一起发出去。", en: "You haven't said how to pay. Once you do, it goes in too." },
  owNoPayGo: { zh: "去写", en: "Add it" },

  // ---------- the text itself ----------
  owHead: { zh: "【{shop}】{title}，还没付的 {n} 位", en: "{shop}: {title}. {n} still to pay" },
  owHeadShop: { zh: "【{shop}】还没付的 {n} 位", en: "{shop}: {n} still to pay" },
  owHeadAll: { zh: "【{shop}】{title}，每人多少钱", en: "{shop}: {title}. Who owes what" },
  owHeadShopAll: { zh: "【{shop}】每人多少钱", en: "{shop}: who owes what" },
  owLine: { zh: "{n}. {name} {m}", en: "{n}. {name} {m}" },
  owLineGoods: { zh: "{n}. {name} {m}：{goods}", en: "{n}. {name} {m}: {goods}" },
  owLinePaid: { zh: "{n}. {name} {m}（已付）：{goods}", en: "{n}. {name} {m} (paid): {goods}" },
  owWeigh: { zh: "称好再告诉你", en: "to be weighed" },
  owClaims: { zh: "说付过的，我在核对：{who}", en: "Said they've paid, being checked: {who}" },
  owPay: { zh: "付款：{pay}", en: "To pay: {pay}" },
  owNote: { zh: "转账请备注名字。刚付的不用管，我还没对上账。", en: "Please put your name in the payment note. Just paid? Ignore this, it isn't matched yet." },
} as const;

addStrings(OWE_STRINGS);

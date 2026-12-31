// The words of 有一样没货了 (T198): what a shop takes off an order, or puts in its place (src/client/ui/ShortSheet.tsx), in
// Chinese and in English. They come with that sheet; the way to it, and what an order's card says after, are in i18n-my.ts.
import { addStrings } from "./i18n";

export const SHORT_STRINGS = {
  soTitle: { zh: "哪样没货了？", en: "What ran out?" },
  soLead: { zh: "点一下没货的，其余照做。钱会重新算好，顾客马上看得到。", en: "Tap what ran out and the rest goes ahead. The total is worked out again, and the buyer sees it right away." },
  soOut: { zh: "没货了", en: "Ran out" },
  soOutOf: { zh: "{name} 没货了", en: "{name} ran out" },
  soStill: { zh: "还有多少", en: "How much is left" },
  soStillNone: { zh: "没有了", en: "None" },
  soInstead: { zh: "这一样怎么办", en: "What to do about it" },
  soDrop: { zh: "去掉", en: "Leave it out" },
  soSwap: { zh: "换成别的", en: "Swap it" },
  soSwapFor: { zh: "换成哪样", en: "Swap it for" },
  soSwapPick: { zh: "选一样", en: "Pick one" },
  soSwapNone: { zh: "没有能换的：别的都没货，或者价钱对不上。", en: "Nothing to swap it for: the rest is out too, or costs more." },
  soSwapLine: { zh: "只会便宜，不会贵：比原来贵的，也按原来的价钱收。", en: "They never pay more: anything dearer goes in at the old price." },
  soSaidDrop: { zh: "顾客下单时说：万一没货，去掉就行。", en: "They said when ordering: leave out what's gone." },
  soSaidSwap: { zh: "顾客下单时说：万一没货，换差不多的。", en: "They said when ordering: swap it for something similar." },
  soSaidCancel: { zh: "顾客下单时说：万一没货，整单都不要了。", en: "They said when ordering: if anything's gone, cancel it all." },
  soWords: { zh: "跟顾客说一句（选填）", en: "A word to the buyer (optional)" },
  soWordsHint: { zh: "例：今天的韭菜用完了，不好意思！", en: "E.g. We ran out of chives today, sorry!" },
  soSoldOut: { zh: "店里也标成卖完", en: "Mark it sold out in the shop too" },
  soSoldOutHint: { zh: "不勾，去掉的放回货架上。", en: "Unticked, what's taken off goes back on the shelf." },
  soSum: { zh: "现在一共", en: "Now it comes to" },
  soBack: { zh: "顾客已经付过 {was}，要退 {m}。", en: "They've paid {was} already: {m} to give back." },
  soSave: { zh: "改好，告诉顾客", en: "Change it and tell them" },
  soSaveNew: { zh: "改好并确认，告诉顾客", en: "Change, confirm and tell them" },
  soPick: { zh: "先点没货的", en: "Tap what ran out first" },
  soPickPut: { zh: "先选换成哪样", en: "Pick what to swap in first" },
  soAll: { zh: "一样都不剩了，那就取消这一单。", en: "Nothing's left of it, so cancel the order instead." },
  soGone: { zh: "要换的那样刚刚也没了，换一样吧。", en: "What you're swapping in just ran out too. Pick another." },
} as const;

addStrings(SHORT_STRINGS);

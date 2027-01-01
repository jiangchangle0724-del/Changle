// The words of 贴名单 (T147): a group chat's roster pasted whole and written down as orders (src/client/ui/ChainSheet.tsx), in
// Chinese and in English. They come with that sheet; the way to it is in i18n-write.ts, and who owes what in i18n-owe.ts.
import { addStrings } from "./i18n";

export const CHAIN_STRINGS = {
  // ---------- the roster, as it is ----------
  crTitle: { zh: "贴接龙", en: "Paste a roster" },
  crLead: { zh: "群里的接龙整段贴进来，谁要什么自动分好，你看一眼就能记下来。", en: "Paste the whole group-chat roster. Who wants what is sorted out for you to look over." },
  crOnPhone: { zh: "只在你的手机上读，记下来之前什么都不会传出去。", en: "It's read on your phone. Nothing is sent until you add the orders." },
  crText: { zh: "接龙", en: "The roster" },
  crHint: { zh: "1. 王小美 大米2 鸡蛋1\n2. 李雷 大米x1，本拿比自提\n3. 张姐 鸡蛋两盒 已付", en: "1. Amy rice 2, eggs 1\n2. Ben rice x1, pickup Burnaby\n3. Cathy eggs 2, paid" },
  crPaste: { zh: "粘贴", en: "Paste" },
  crNoPaste: { zh: "长按上面的框，选「粘贴」", en: "Press and hold the box above, then choose Paste." },
  crShow: { zh: "看个例子", en: "Show me an example" },
  crFirst: { zh: "先把接龙贴进来", en: "Paste the roster first" },
  crRead: { zh: "看看谁要什么", en: "See who wants what" },
  crNone: { zh: "没看出是谁要什么。每个人一行，比如「1. 王小美 大米2」。", en: "Nobody's order was found. One line each, like: 1. Amy rice 2." },
  crMoved: { zh: "看着是「{name}」的接龙，记到那里。", en: "This looks like the roster of {name}, so it goes there." },

  // ---------- who wants what ----------
  crLook: { zh: "看一眼，不对的点开改", en: "Look them over. Tap one to change it." },
  crEditText: { zh: "改文字", en: "Edit the text" },
  crHow: { zh: "没写怎么拿的 {n} 个人，都按", en: "For the {n} who didn't say how" },
  crAsk: { zh: "要问一下", en: "A quick question" },
  crReady: { zh: "可以记的", en: "Ready to add" },
  crSkip: { zh: "先没勾的", en: "Left out for now" },
  crRestLines: { zh: "没读进去的 {n} 行", en: "{n} line(s) not read" },
  crRestWhy: { zh: "这几行像是有人要东西，没算进来。要算的话点「改文字」，在前面写上名字。", en: "These look like somebody's order and weren't read. To add one, tap Edit the text and put a name in front." },
  crWhich: { zh: "「{word}」是哪一样？", en: "Which one is {word}?" },
  crWhat: { zh: "「{word}」不在这个单子里", en: "{word} isn't on this list" },
  crPick: { zh: "选商品", en: "Pick the goods" },
  crDrop: { zh: "不管它", en: "Skip it" },
  crNobody: { zh: "没写是谁", en: "No name" },
  crNothing: { zh: "没看到要什么", en: "Doesn't say what they want" },
  crNoAddress: { zh: "要送，没写地址", en: "Delivery, with no address" },
  crBadPhone: { zh: "电话不对", en: "The number isn't right" },
  crBadQty: { zh: "数量不对", en: "The amount isn't right" },
  crOnlyName: { zh: "只写了名字，算 1 份", en: "Only a name, so one of it" },
  crHad: { zh: "已经有这一单了，#{n}", en: "Already in, #{n}" },
  crHadOther: { zh: "已经有一单，#{n}，东西不一样", en: "Already has an order, #{n}, with other goods" },
  crOff: { zh: "取消了", en: "Took it back" },
  crTwice: { zh: "和前面的 {name} 是同一个人？", en: "The same {name} as above?" },
  crJoin: { zh: "合成一单", en: "Make it one order" },
  crTake: { zh: "记 {name} 的单", en: "Add {name}'s order" },
  crFix: { zh: "改这一单", en: "Change this one" },
  crFixed: { zh: "改好了 · {m}", en: "Done · {m}" },
  crSave: { zh: "记下这 {n} 单 · {m}", en: "Add {n} order(s) · {m}" },
  crNoneOn: { zh: "没有要记的", en: "Nothing to add" },
  crLeft: { zh: "记好了 {n} 单，还有 {m} 个要问一下", en: "{n} added. {m} still need an answer." },
  crRest: { zh: "好了，剩下的不记", en: "Done, leave out the rest" },
  crSaving: { zh: "正在记，第 {n} 单，共 {of} 单", en: "Adding {n} of {of}" },
  crBefore: { zh: "以前记过了", en: "It was in already" },
  crGone: { zh: "记过，后来取消了", en: "It was in, and was called off" },
  crStopped: { zh: "网断了，记好了 {n} 单。再点一次接着记，不会重复。", en: "The connection dropped after {n}. Tap again to go on. Nothing is added twice." },

  // ---------- done ----------
  crDone: { zh: "{n} 单都记好了", en: "{n} order(s) added" },
  crDoneSum: { zh: "一共 {m}", en: "{m} in all" },
  crOld: { zh: "另外 {n} 单以前记过，没有重复记。", en: "{n} more were in already, and weren't added again." },
  crMake: { zh: "要备的货", en: "What to get ready" },
  crTell: { zh: "复制每人多少钱，发回群里", en: "Copy who owes what for the group" },
  crTold: { zh: "复制好了，去群里粘贴", en: "Copied. Paste it in the group." },
  crBack: { zh: "好了", en: "Done" },
  crExample: { zh: "1. 王小美 {a}2 {b}1\n2. Linda {b}x1 已付\n3. 张姐 {a}一份 604-555-0123\n4. 小陈 {a} {b} 各1", en: "1. Amy {a} 2, {b} 1\n2. Linda {b} x1 paid\n3. Mrs. Zhang {a} 1 604-555-0123\n4. Ben {a} 1, {b} 1" },
} as const;

addStrings(CHAIN_STRINGS);

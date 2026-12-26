// The words of a group buy that comes round every week (每周都开, T154, src/client/ui/EveryWeek.tsx), in Chinese and in English: in
// the editor, and on its merchant's page. What buyers read of it is in i18n.ts.
import { addStrings } from "./i18n";

export const WEEK_STRINGS = {
  wkTick: { zh: "每周都开", en: "Open one every week" },
  wkTickLine: { zh: "截单以后，下一团自动开好：商品、价钱、地点都照这一团，日期往后挪一周。", en: "Once this one closes, the next opens by itself: the same goods, prices and places, a week later." },
  wkWhen: { zh: "下一团哪天开", en: "Next one opens" },
  wkAtOnce: { zh: "这一团截单就开", en: "As soon as this one closes" },
  wkHour: { zh: "几点", en: "At" },
  wkNext: { zh: "下一团", en: "The next one" },
  wkTimes: { zh: "{open} 开 · {close} 截单", en: "Opens {open} · closes {close}" },
  wkTimesOnce: { zh: "这一团截单就开 · {close} 截单", en: "Opens as this one closes · closes {close}" },
  wkSkip: { zh: "下周歇一次", en: "Leave out a week" },
  wkSkipUndo: { zh: "下周照开", en: "Don't leave it out" },
  wkStop: { zh: "不再每周开", en: "Stop opening every week" },
  wkOnToast: { zh: "以后每周都开。下一团 {close} 截单", en: "One opens every week from now on. The next closes {close}" },
  wkMovedToast: { zh: "好了，下一团 {close} 截单", en: "Done. The next one closes {close}" },
  wkOffToast: { zh: "不再每周开了", en: "It no longer opens every week" },
  wkUp: { zh: "下一团开好了", en: "The next one is up" },
  wkAfter: { zh: "接着的那一团", en: "The one after it" },
  wkHeld: { zh: "下一团在等你", en: "The next one waits for you" },
  wkUnseen: { zh: "这一团的单子还没有人处理。确认、收款或者交货，处理了第一单，下一团就自动开。", en: "Nobody has looked at this one's orders yet. Confirm one, mark it paid or hand it over, and the next opens by itself." },
  wkQuiet: { zh: "连着三周没有人下单，先不自动开了。想接着开，点一下照这一团再开。", en: "No orders three weeks running, so it has stopped opening by itself. Tap to start another like this one." },
} as const;

addStrings(WEEK_STRINGS);

// The words of 店里的大屏 (T87, src/client/ui/Screen.tsx), in Chinese and in English. They come with that
// page, in a script of its own. A wall is read by everyone who comes in, so most of these are said twice
// there: in the language it's set to, and smaller in the other (`also`).
import { addStrings, getLang } from "./i18n";

export const SCREEN_STRINGS = {
  scTitle: { zh: "店里的大屏", en: "Screen for the wall" },
  scCall: { zh: "请到前台", en: "Please come to the desk" },
  scCallMore: { zh: "也叫了", en: "Also called" },
  scKept: { zh: "位置留到 {time}", en: "Kept until {time}" },
  scNo: { zh: "{n} 号", en: "No. {n}" },
  scFree: { zh: "现在空 {n}", en: "{n} free now" },
  scFull: { zh: "现在满了", en: "Full right now" },
  scShut: { zh: "休息中", en: "Closed now" },
  scTileFree: { zh: "空", en: "Free" },
  scTileBusy: { zh: "用着", en: "In use" },
  scWaiting: { zh: "在等的号", en: "Waiting" },
  scNobody: { zh: "没人在等", en: "Nobody's waiting" },
  scWalkIn: { zh: "有没有位置，问一下前台", en: "Ask the desk what's free" },
  scScanLine: { zh: "扫码取号", en: "Scan for a number" },
  scScanLineHint: { zh: "不用站着等，到你了手机会响", en: "No need to stand and wait: your phone rings" },
  scScanBook: { zh: "扫码预约", en: "Scan to book" },
  scScanBookHint: { zh: "看空位，约个时间再来", en: "See what's free, and pick a time" },
  scCode: { zh: "{name}的二维码", en: "A code for {name}" },
  // (read out loud by the screen itself: said, not shown)
  scSaid: { zh: "请{n}号到前台", en: "Number {n}, please come to the front desk" },
  scTap: { zh: "点一下屏幕，叫号会念出来", en: "Tap the screen, and calls are read out loud" },
  scLost: { zh: "网断了，正在重连", en: "No connection. Trying again" },
  scOff: { zh: "这家店没开在线预约，大屏上没有东西可以显示。", en: "This shop doesn't take bookings online, so there's nothing to show here." },
  scFullScreen: { zh: "全屏", en: "Full screen" },
  scLeave: { zh: "返回", en: "Back" },
  // the first time, from the shop's settings
  scIntro: { zh: "放在店里的电视或者旧平板上。客人一进门，就知道哪张空着、等到几号了。你在「预约和开台」里叫号，它会响一声，把号码念出来。", en: "Put it on a TV or an old tablet in your place. Whoever comes in sees what's free and whose turn it is. When you call a number on your board, it chimes and reads the number out." },
  scAddress: { zh: "在电视上打开这个网址", en: "Open this address on the TV" },
  scCopy: { zh: "复制网址", en: "Copy the address" },
  scGo: { zh: "在这台上全屏显示", en: "Show it full screen here" },
} as const;

/** One of these in the other language, for the smaller line under it. */
export const also = (key: keyof typeof SCREEN_STRINGS, n: number | string = ""): string => SCREEN_STRINGS[key][getLang() === "zh" ? "en" : "zh"].replace(/\{\w+\}/, String(n));

addStrings(SCREEN_STRINGS);

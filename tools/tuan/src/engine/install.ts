// 放到手机桌面 (T116): the taps that put the app on a phone's home screen, by the browser the page is open in, and
// what that phone calls each button. An iPhone's Safari has moved them twice: iOS 26 put Share behind "…", iOS 27
// behind the page menu, at the left end of the address. All of it as Apple's own simulator showed it (scripts/ios).
// A phone's buttons speak the phone's language, not the page's: a page read in Chinese on an English phone says
// 点「Share」, which is what's there to be found.

/**
 * Where the page is open. An iPhone's Safari by where its Share is: `menu` (iOS 27 on), `more` (iOS 26), `bar`
 * (before); `tablet`: an iPad's; `other`: another browser on an iPhone or iPad; `inside`: a page shown inside another
 * app, `wechat` one of them, on any phone. (Android's own browsers and a computer's are told things as they are, and
 * make an offer of their own: ui/install.tsx.)
 */
export type Browser = "menu" | "more" | "bar" | "tablet" | "other" | "inside" | "wechat";

/** `ipad`: an iPad calls itself a Mac, one with a touch screen. */
export function browserOf(ua: string, ipad = false): Browser {
  if (/MicroMessenger/i.test(ua)) return "wechat";
  if (/CriOS|FxiOS|EdgiOS|OPiOS|OPT\/|DuckDuckGo/.test(ua)) return "other";
  const version = Number(/Version\/(\d+)/.exec(ua)?.[1] ?? 0);
  // (a page inside an app says no Safari of its own, or the app's name after it)
  if (!version || !/Safari\//.test(ua) || /FBA[NV]|Instagram|Line\/|GSA\//.test(ua)) return "inside";
  if (ipad || /iPad/.test(ua)) return "tablet";
  return version >= 27 ? "menu" : version >= 26 ? "more" : "bar";
}

/** An iPhone's app on the home screen can be told of things from iOS 16.4 on. (Safari's own number is the true one; the phone's stops at 18 there, whatever it has.) */
export function toldFrom(ua: string): boolean {
  const [, major, minor] = /Version\/(\d+)\.(\d+)/.exec(ua) ?? /OS (\d+)_(\d+)/.exec(ua) ?? [];
  return !major || Number(major) > 16 || (Number(major) === 16 && Number(minor) >= 4);
}

/** A tap, by the button it's on. */
export type Tap = "menu" | "more" | "bar" | "top" | "any" | "share" | "fold" | "home" | "add" | "copy" | "paste" | "corner" | "out";
export const TAPS: Record<Browser, readonly Tap[]> = {
  menu: ["menu", "share", "fold", "home", "add"],
  more: ["more", "share", "fold", "home", "add"],
  bar: ["bar", "home", "add"],
  tablet: ["top", "home", "add"],
  other: ["any", "home", "add"],
  inside: ["copy", "paste"],
  wechat: ["corner", "out"],
};

/** What an iPhone calls them. */
export interface PhoneWords {
  share: string;
  fold: string;
  home: string;
  add: string;
  /** at the foot of the list, to put back what isn't in it */
  edit: string;
}
const ZH: PhoneWords = { share: "共享", fold: "查看更多", home: "添加到主屏幕", add: "添加", edit: "编辑操作" };
const TW: PhoneWords = { share: "分享", fold: "檢視較多", home: "加入主畫面", add: "加入", edit: "編輯動作" };
const HK: PhoneWords = { share: "共享", fold: "檢視更多", home: "加至主畫面", add: "加入", edit: "編輯動作" };
const EN: PhoneWords = { share: "Share", fold: "View More", home: "Add to Home Screen", add: "Add", edit: "Edit Actions" };
/** `language`: the phone's (navigator.language). One we don't know gets the English names, and the pictures beside them. */
export function phoneWords(language: string): PhoneWords {
  if (!/^zh\b/i.test(language)) return EN;
  return /-(HK|MO)\b/i.test(language) ? HK : /-(TW|Hant)\b/i.test(language) ? TW : ZH;
}

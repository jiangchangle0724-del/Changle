import type { T } from "../i18n";

/**
 * The site on the phone's own home screen: one tap opens it, without an address bar, and a game that has been played
 * opens without a signal too (scripts/sw.template.js). What the browser this is can do about it, in its own words.
 * (Apple's iPhone User Guide for iOS 27: "Turn a website into an app in Safari"; checked 2026-12-22.)
 */

/** Chrome's own offer to do it. It comes once, soon after the page opens: main.tsx keeps it on window. */
type Offer = Event & { prompt: () => Promise<{ outcome: "accepted" | "dismissed" }> };
declare global {
  interface Window {
    installOffer?: Offer | null;
  }
}

/** ask: this browser does it at a tap. wechat, app: another app's browser can't, so out to a real one first. menu: from the browser's menu. */
export type Way = "ask" | "safari27" | "safari26" | "safari" | "chrome-ios" | "wechat" | "app" | "menu";

export const onHomeScreen = () => window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;

/** `touch`: an iPad says it is a Mac, and gives itself away by its fingers. Null where there is nothing to do: a computer's browser without an offer. */
export function wayFor(ua: string, offer: boolean, touch: boolean): Way | null {
  const ios = /iPhone|iPod|iPad/.test(ua) || (/Macintosh/.test(ua) && touch);
  if (/MicroMessenger/i.test(ua)) return "wechat";
  if (offer) return "ask";
  if (ios) {
    if (/CriOS|EdgiOS/.test(ua)) return "chrome-ios";
    // (小红书, Instagram and the like open links in a browser of their own, which leaves out Safari's name)
    if (!/Safari\//.test(ua) || /FxiOS|OPiOS|XHS|XiaoHongShu|Instagram|FBA[NV]/i.test(ua)) return "app";
    const version = Number(/Version\/(\d+)/.exec(ua)?.[1] ?? 0);
    return version >= 27 ? "safari27" : version >= 26 ? "safari26" : "safari";
  }
  if (/Android/.test(ua)) return /; wv\)|XHS|XiaoHongShu|Instagram|FBA[NV]/i.test(ua) ? "app" : "menu";
  return null;
}
export const way = () => wayFor(navigator.userAgent, !!window.installOffer, navigator.maxTouchPoints > 1);

/** {glyph} in the words is the button's own sign, so that it can be found by its looks: share, page (Safari's page menu), dots, plus */
export function stepsFor(which: Exclude<Way, "ask">, android: boolean): T[] {
  const add: T = { zh: "往下滑，点 {plus}「添加到主屏幕」", en: "Scroll down and tap {plus}\u00a0Add to Home Screen" };
  const asApp: T = { zh: "打开「作为网页 App 打开」，点「添加」", en: "Turn on Open as Web App, then tap Add" };
  const here: T = { zh: "在那边再点一次「放到桌面」", en: "There, open this again" };
  switch (which) {
    case "safari27":
      return [{ zh: "点地址栏左边的 {page}，再点 {share}「共享」", en: "Tap {page}, left of the address, then {share}\u00a0Share" }, add, asApp];
    case "safari26":
      return [{ zh: "点地址栏右边的 {dots}，再点 {share}「共享」", en: "Tap {dots}, right of the address, then {share}\u00a0Share" }, add, asApp];
    case "safari":
      return [{ zh: "点浏览器的 {share} 分享按钮", en: "Tap Safari's {share}\u00a0Share button" }, add, { zh: "点右上角的「添加」", en: "Tap Add, at the top right" }];
    case "chrome-ios":
      return [{ zh: "点地址栏右边的 {share} 分享按钮", en: "Tap {share}\u00a0Share, right of the address" }, add, { zh: "点「添加」", en: "Tap Add" }];
    case "wechat":
      return [{ zh: "点右上角的 {dots}", en: "Tap {dots} at the top right" }, android ? { zh: "选「在浏览器打开」", en: "Choose Open in Browser" } : { zh: "选「在 Safari 中打开」", en: "Choose Open in Safari" }, here];
    case "app":
      return [{ zh: "复制网址", en: "Copy the address" }, android ? { zh: "用手机的浏览器打开", en: "Open it in the phone's own browser" } : { zh: "用 Safari 打开", en: "Open it in Safari" }, here];
    case "menu":
      return [{ zh: "打开浏览器的菜单 {more}", en: "Open the browser's menu {more}" }, { zh: "点「添加到主屏幕」或「安装应用」", en: "Tap Add to Home screen, or Install app" }];
  }
}

/** The day this phone first came, or "never": whoever has put it there, or doesn't want to, isn't asked again (home/back.ts reads it too). */
const SINCE = "changle.since";
export function stopAsking() {
  try {
    localStorage.setItem(SINCE, "never");
  } catch {
    /* a private window forgets it all anyway */
  }
}
export function asks() {
  try {
    return localStorage.getItem(SINCE) !== "never";
  } catch {
    return false;
  }
}

import type { T } from "../i18n";
import type { ToolbarDemoKind } from "../ui/types";
import { onHomeScreen } from "./install";

/**
 * A bigger picture for a game: the browser's own bars out of the way. What the browser this is can do about it, in its
 * own words for its menus. (Hide Toolbar was in aA till iOS 17, behind the page menu's ⋯ in 18 and 26, and is in the page
 * menu itself in 27, whose button changed with it: Apple's iPhone User Guide, and the simulators, 2026-12-24.) The other way, the site on the home screen, is lib/install.ts.
 */
export type Hide = {
  /** Safari does it from its menu; full: at a tap; out: not in here, in a real browser */
  how: "menu" | "full" | "out";
  /** the picture that shows it (ui/ToolbarDemo), or null: there is nothing to show */
  kind: ToolbarDemoKind | null;
  /** {glyph} is the button's own sign, as in lib/install.ts */
  steps: T[];
};

const PAGE_MENU: T = { zh: "点地址栏左边的 {page}", en: "Tap {page}, left of the address" };
const PAGE_BOX: T = { zh: "点地址栏左边的 {box}", en: "Tap {box}, left of the address" };
const BACK: T = { zh: "要叫回来，点那条小网址", en: "To bring it back, tap the small address" };
/** (the name of the line in our own menu that opens BiggerSheet) */
const AGAIN: T = { zh: "到那边再点一次「画面更大」", en: "There, open this again" };

/** `full`: this browser lets a page have the whole screen at a tap. Null where nothing helps (another app's browser on an Android). */
export function hideFor(ua: string, full: boolean): Hide | null {
  const iphone = /iPhone|iPod/.test(ua);
  if (/MicroMessenger/i.test(ua))
    return {
      how: "out",
      kind: iphone ? "wechat" : "wechat-android",
      steps: [{ zh: "点右上角的 {dots}", en: "Tap {dots} at the top right" }, iphone ? { zh: "选「在 Safari 中打开」", en: "Choose Open in Safari" } : { zh: "选「在浏览器打开」", en: "Choose Open in Browser" }, AGAIN],
    };
  if (!iphone) return full ? { how: "full", kind: "android", steps: [{ zh: "点「全屏」，地址栏就不见了", en: "Tap Full screen and the address bar goes away" }, { zh: "要退出，从屏幕边上往里划", en: "To leave, swipe in from the edge" }] } : null;
  // (Chrome, Firefox and Edge on an iPhone can't hide their bars, nor can the browsers inside other apps)
  if (!/Safari\//.test(ua) || /CriOS|FxiOS|EdgiOS|OPiOS/i.test(ua))
    return { how: "out", kind: null, steps: [{ zh: "复制网址", en: "Copy the address" }, { zh: "用 Safari 打开", en: "Open it in Safari" }, AGAIN] };
  // (from iOS 26 on Safari keeps the system's number in the user agent at 18: its own says which it is)
  const version = Number(/Version\/(\d+)/.exec(ua)?.[1] ?? 27);
  if (version >= 27) return { how: "menu", kind: "safari27", steps: [PAGE_MENU, { zh: "在菜单里点「隐藏工具栏」", en: "Tap Hide Toolbar in the menu" }, BACK] };
  if (version >= 18) return { how: "menu", kind: version >= 26 ? "safari26" : "safari18", steps: [PAGE_BOX, { zh: "点 {dots}，再点「隐藏工具栏」", en: "Tap {dots}, then Hide Toolbar" }, BACK] };
  return { how: "menu", kind: "safari17", steps: [{ zh: "点地址栏左边的「aA」", en: "Tap aA, left of the address" }, { zh: "点「隐藏工具栏」", en: "Tap Hide Toolbar" }, BACK] };
}
export const hideHere = () => hideFor(navigator.userAgent, !/iPhone|iPod/.test(navigator.userAgent) && !!document.fullscreenEnabled);

/** A phone, in a browser that still has its bars: there is something to gain. */
export const canGrow = () =>
  window.matchMedia("(pointer: coarse)").matches && Math.min(screen.width, screen.height) <= 520 && !onHomeScreen() && !document.fullscreenElement;

/** The whole screen, where a page may have it. In the tap itself, or the browser says no. */
export const goFull = () => void document.documentElement.requestFullscreen({ navigationUI: "hide" }).catch(() => {});

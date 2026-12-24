// The words of 放到手机桌面 (T116, ui/InstallSheet.tsx): they come with it, when it's opened. What the phone calls its
// own buttons is in the phone's language: src/engine/install.ts.
import { addStrings } from "./i18n";

export const INSTALL_STRINGS = {
  putTitle: { zh: "放到手机桌面", en: "Put it on your home screen" },
  putTitleOut: { zh: "在浏览器里打开", en: "Open it in your browser" },
  putWhyShop: { zh: "iPhone 要先放到桌面，才能通知你。放好以后，一来新订单手机就响。", en: "An iPhone can only notify you from its home screen. Once it's there, every new order rings." },
  putWhyPush: { zh: "iPhone 要先放到桌面，才能通知你。放好以后，一有动静手机就响。", en: "An iPhone can only notify you from its home screen. Once it's there, you hear the moment something happens." },
  putWhyApp: { zh: "放好以后，从桌面点一下就打开，也能收到通知。", en: "It then opens with one tap, and can send you notifications." },
  putWhyOut: { zh: "这里收不到通知，手机自己的浏览器可以。", en: "Notifications don't work in here. They do in your phone's own browser." },
  putAwake: { zh: "先点最下面的网址", en: "First, tap the address below" },
  putMenu: { zh: "点网址左边的按钮", en: "Tap this, left of the address" },
  putMore: { zh: "点网址右边的三个点", en: "Tap the dots, right of the address" },
  putBar: { zh: "点最下面中间的按钮", en: "Tap this, at the bottom" },
  putTop: { zh: "点最上面、网址右边的按钮", en: "Tap this, at the top right" },
  putAny: { zh: "点分享按钮，在网址旁边或菜单里", en: "Tap Share, by the address or in the menu" },
  putTap: { zh: "点「{name}」", en: "Tap {name}" },
  putAdd: { zh: "点右上角的「{name}」", en: "Tap {name} at the top right" },
  putOpen: { zh: "从桌面打开它，登录一次，打开通知", en: "Open it from there, sign in once, turn notifications on" },
  putOpenApp: { zh: "以后从桌面打开它", en: "From now on, open it from there" },
  putHere: { zh: "从这里开始", en: "Start here" },
  putHereFirst: { zh: "先点这里", en: "Tap here first" },
  putElse: { zh: "和手机上看到的不一样？", en: "Not what you see on your phone?" },
  putSees: { zh: "屏幕上看得到 {icon} ？直接点它，再从「{name}」往下做。", en: "Can you see {icon} on your screen? Tap it, and go on from {name}." },
  putNone: { zh: "没有「{name}」？往上拉，到最下面点「{edit}」加上。", en: "No {name}? Scroll to the end, tap {edit} and add it." },
  putCopy: { zh: "复制这个网址", en: "Copy this page's address" },
  putPaste: { zh: "打开 Safari，贴到网址栏里", en: "Open Safari and paste it into the address bar" },
  putCorner: { zh: "点右上角的三个点", en: "Tap the three dots at the top right" },
  putOut: { zh: "选「在浏览器打开」", en: "Choose Open in Browser" },
  putAgain: { zh: "在那边登录，再点一次「通知」，那里接着教你", en: "Sign in there and tap the bell again: it shows you the rest" },
} as const;

addStrings(INSTALL_STRINGS);

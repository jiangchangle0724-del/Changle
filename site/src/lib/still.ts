import { startUnstick } from "./unstick";

/** (as ui/screenAnchor.ts tells one: an iPad says it is a Mac) */
const IOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (/Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);

/**
 * For the pages that live beside this site and are built by themselves (跟一单, 约时间, 随便, 玩什么, 到此一游, 藏在人群里, 抓紧了, 一起跳): what this
 * site's own pages do on an iPhone (lib/unstick.ts, lib/ownScroll.ts), so that whatever is pinned to the screen stays where it is there too.
 * Each calls it once from its own first file.
 */
export function keepStill() {
  if (!IOS) return;
  if (document.body) startUnstick();
  else document.addEventListener("DOMContentLoaded", () => startUnstick(), { once: true });
}

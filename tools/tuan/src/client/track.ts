import { BASE } from "../base";
import { readEvents, type NewEvent } from "../engine/events";
import { staffPhone } from "./api";
import { getLang, t } from "./i18n";

const queue: NewEvent[] = [];
let timer: number | undefined;

/** A test's browser, or one that asks not to be counted. */
export const uncounted = (): boolean =>
  navigator.webdriver || navigator.doNotTrack === "1" || (navigator as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl === true;
// (a shop's own phones aren't counted either: their visits would crowd out the buyers')
const disabled = () => uncounted() || staffPhone();

function id(prefix: string) {
  return prefix + Array.from(crypto.getRandomValues(new Uint8Array(16)), b => String.fromCharCode(97 + b % 26)).join("");
}

function flush() {
  clearTimeout(timer);
  const events = queue.splice(0);
  if (!events.length || disabled()) return;
  try {
    const now = Date.now();
    let device = localStorage.getItem("tuan.device");
    if (!device || !(Number(localStorage.getItem("tuan.device.until")) > now)) {
      device = id("d_");
      localStorage.setItem("tuan.device", device);
      localStorage.setItem("tuan.device.until", String(now + 180 * 86_400_000));
    }
    const session = sessionStorage.getItem("tuan.session") || id("s_");
    sessionStorage.setItem("tuan.session", session);
    // noteEntry stores sourceNow's answer on entry, including across buyer pages.
    const source = sessionStorage.getItem("tuan.entry") || "other";
    const body = JSON.stringify({ device, session, lang: getLang(), source, events });
    navigator.sendBeacon(`${BASE}/api/e`, new Blob([body], { type: "application/json" }));
  } catch {
    // No storage or beacon support: discard this batch.
  }
}

export function track(event: NewEvent) {
  if (disabled()) return;
  queue.push(...(readEvents([event]) ?? []));
  clearTimeout(timer);
  if (queue.length >= 10) flush();
  else timer = window.setTimeout(flush, 5000);
}
addEventListener("pagehide", flush);

// CopyButton announces success only after the clipboard write succeeds.
export function watchLink(button: Element, page: "good" | "buy" | "shop" | "order" | "sell") {
  const status = button.querySelector("[aria-live]");
  if (!status || disabled()) return;
  const observer = new MutationObserver(() => {
    if (status.textContent === t("copied")) track({ kind: "share", page, what: "link" });
    observer.disconnect();
  });
  observer.observe(status, { childList: true, characterData: true, subtree: true });
  setTimeout(() => observer.disconnect(), 5000);
}

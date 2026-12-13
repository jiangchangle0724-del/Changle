import { BASE } from "../base";
import { readEvents, type NewEvent } from "../engine/events";
import { SOURCES } from "../engine/types";
import { getLang } from "./i18n";

let queue: NewEvent[] = [];
let timer: number | undefined;
const allowed = () => !(navigator as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl && navigator.doNotTrack !== "1" && !navigator.webdriver;

function letters() {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), byte => String.fromCharCode(97 + byte % 26)).join("");
}

function flush() {
  clearTimeout(timer);
  const events = queue;
  queue = [];
  if (!events.length || !allowed()) return;
  try {
    let device = localStorage.getItem("tuan.device");
    const age = Date.now() - Number(localStorage.getItem("tuan.device.at"));
    if (!device || !/^d_[a-z]{16}$/.test(device) || !(age >= 0 && age < 180 * 86_400_000)) {
      device = "d_" + letters();
      localStorage.setItem("tuan.device", device);
      localStorage.setItem("tuan.device.at", String(Date.now()));
    }
    let session = sessionStorage.getItem("tuan.session");
    if (!session || !/^s_[a-z]{16}$/.test(session)) {
      session = "s_" + letters();
      sessionStorage.setItem("tuan.session", session);
    }
    // noteEntry has already kept sourceNow's answer for this visit.
    const entry = sessionStorage.getItem("tuan.entry");
    const source = SOURCES.find(one => one === entry) ?? "other";
    const body = JSON.stringify({ device, session, lang: getLang(), source, events });
    navigator.sendBeacon(BASE + "/api/e", new Blob([body], { type: "application/json" }));
  } catch {
    // Private storage or beacons unavailable. Never retry a buyer's actions.
  }
}

export function track(event: NewEvent) {
  if (!allowed()) return;
  const clean = readEvents([event])?.[0];
  if (!clean) return;
  window.addEventListener("pagehide", flush);
  queue.push(clean);
  clearTimeout(timer);
  if (queue.length >= 10) flush();
  else timer = window.setTimeout(flush, 5000);
}

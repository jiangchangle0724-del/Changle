// 手机推送 on this phone: a merchant's phone told of new orders, a buyer's of where their order
// stands, with the phone locked (src/server/push.ts sends them; the service worker shows them,
// src/client/sw.js). Turned on from a tap (a phone asks for its permission only then): the phone's
// permission, its subscription with the Worker's public key, and the Worker told of it. What this
// phone asked for is kept on it (`tuan.push`), and it counts as on only while the browser still has
// the subscription and the permission. An iPhone can be told only once the app is on its home
// screen (iOS 16.4 and later): there, a tap says so instead. WeChat can't.
import { useEffect, useState } from "preact/hooks";
import type { PushInput } from "../../api";
import { BASE } from "../../base";
import { getPushKey, notePushed, pushedHere, setMyPush, setOrderPush } from "../api";
import { getLang, inWeChat, t } from "../i18n";
import { IconBell } from "./common";
import { onHomeScreen, onIPhone } from "./install";

export type PushWhere = { kind: "merchant" } | { kind: "order"; code: string; tail: string };

/** This phone: can be told; can once the app is on its home screen; can't (WeChat, a browser without push). */
export function pushCan(): "yes" | "install" | "no" {
  if (inWeChat()) return "no";
  if (onIPhone() && !onHomeScreen()) return "install";
  return "serviceWorker" in navigator && "PushManager" in window && "Notification" in window ? "yes" : "no";
}

const asked = (where: PushWhere): boolean => {
  const kept = pushedHere();
  return where.kind === "merchant" ? kept.merchant : kept.orders.includes(where.code);
};
function note(where: PushWhere, on: boolean): void {
  const kept = pushedHere();
  if (where.kind === "merchant") kept.merchant = on;
  else kept.orders = [...(on ? [where.code] : []), ...kept.orders.filter((code) => code !== where.code)];
  notePushed(kept);
}

const subscription = async (): Promise<PushSubscription | null> => (await navigator.serviceWorker.getRegistration(`${BASE}/`))?.pushManager.getSubscription() ?? null;

/** Told of it now, as far as this phone knows. */
async function onHere(where: PushWhere): Promise<boolean> {
  if (!asked(where) || pushCan() !== "yes" || Notification.permission !== "granted") return false;
  return (await subscription().catch(() => null)) !== null;
}

const unb64u = (text: string): Uint8Array<ArrayBuffer> => Uint8Array.from(atob(text.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((text.length + 3) % 4)), (c) => c.charCodeAt(0));
const same = (a: ArrayBuffer | null, b: Uint8Array): boolean => !!a && a.byteLength === b.length && new Uint8Array(a).every((byte, at) => byte === b[at]);
const within = <T,>(promise: Promise<T>, ms: number): Promise<T> => Promise.race([promise, new Promise<T>((_, no) => setTimeout(() => no(new Error("slow")), ms))]);

/** What the Worker is sent: the subscription as the browser gives it, and the language it's told in. */
function inputOf(sub: PushSubscription, on: boolean): PushInput {
  const { endpoint, keys } = sub.toJSON() as { endpoint: string; keys: { p256dh: string; auth: string } };
  return { do: on ? "on" : "off", sub: { endpoint, keys: { p256dh: keys.p256dh, auth: keys.auth } }, lang: getLang() };
}
const tell = (where: PushWhere, input: PushInput) => (where.kind === "merchant" ? setMyPush(input) : setOrderPush(where.code, where.tail, input));

/** On, from a tap: the phone's permission (asked first, straight from the tap), its subscription, the Worker told. */
async function turnOn(where: PushWhere): Promise<"on" | "denied" | "failed"> {
  if ((await Notification.requestPermission()) !== "granted") return "denied";
  try {
    const worker = await within(navigator.serviceWorker.ready, 8000);
    const { key } = await getPushKey();
    const wanted = unb64u(key);
    let sub = await worker.pushManager.getSubscription();
    // (one made with another key, before the Worker had this one: made again)
    if (sub && !same(sub.options.applicationServerKey, wanted)) {
      await sub.unsubscribe();
      sub = null;
    }
    sub ??= await worker.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: wanted });
    await tell(where, inputOf(sub, true));
    note(where, true);
    return "on";
  } catch {
    return "failed";
  }
}

/** Off: the Worker told (the subscription stays: this phone may be told of other things). */
async function turnOff(where: PushWhere): Promise<void> {
  note(where, false);
  const sub = await subscription().catch(() => null);
  if (sub) await tell(where, inputOf(sub, false)).catch(() => undefined);
}

/** The bell to turn it on or off, as a chip (pressed: on). `say`: the page's toast. */
export function PushToggle({ where, label, say }: { where: PushWhere; label: string; say: (text: string) => void }) {
  const [on, setOn] = useState(false);
  const [busy, setBusy] = useState(false);
  const key = where.kind === "merchant" ? "merchant" : where.code;
  useEffect(() => {
    let gone = false;
    void onHere(where).then((yes) => gone || setOn(yes));
    return () => void (gone = true);
  }, [key]);
  const can = pushCan();
  if (can === "no") return null;
  return (
    <button
      type="button"
      class="tab ding"
      aria-pressed={on}
      disabled={busy}
      onClick={async () => {
        if (can === "install") return say(t("pushInstall"));
        setBusy(true);
        if (on) {
          await turnOff(where);
          setOn(false);
          say(t("pushOffSaid"));
        } else {
          const got = await turnOn(where);
          setOn(got === "on");
          say(t(got === "on" ? (where.kind === "merchant" ? "pushOnMerchant" : "pushOnOrder") : got === "denied" ? "pushDenied" : "pushFailed"));
        }
        setBusy(false);
      }}
    >
      <IconBell />
      {label}
    </button>
  );
}

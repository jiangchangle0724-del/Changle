// 手机推送 on this phone: a merchant's phone told of new orders, a buyer's of where their order
// stands (one order, from its page; or all of them, from 我的, and each new one as its page opens,
// unless that one was turned off by itself), of the goods it keeps (收藏提醒, from 我的: each good
// kept or let go after joins or leaves by itself), and of what's new at the shops it keeps (上新提醒,
// the same way), and of a group buy put up ahead opening (开团提醒我, from its page: once, at its time),
// with the phone locked (src/server/push.ts sends them; the service worker shows them,
// src/client/sw.js). Turned on from a tap (a phone asks for its permission only then): the phone's
// permission, its subscription with the Worker's public key, and the Worker told of it. What this
// phone asked for is kept on it (`tuan.push`), and it counts as on only while the browser still has
// the subscription and the permission. An iPhone can be told only once the app is on its home
// screen (iOS 16.4 and later), and WeChat's pages can't be: there, a tap teaches how instead
// (T116: InstallSheet.tsx).
import { useEffect, useState } from "preact/hooks";
import { TAIL_HEADER, type PushInput, type PushState } from "../../api";
import { BASE } from "../../base";
import { toldFrom } from "../../engine/install";
import { getPushKey, notePushed, pushedHere, setGoodsPush, setMinePush, setBookingPush, setCustomPush, setLinePush, setMyPush, setPresentPush, setOpensPush, setOrderPush, setShopsPush } from "../api";
import { getLang, inWeChat, t } from "../i18n";
import { IconBell } from "./common";
import { onHomeScreen, onIPhone, useGuide } from "./install";

type Kept = { offerId: string; itemId: string };
type Promo = { kind: "promo"; code: string; tail: string };

async function promo(where: Promo, input: PushInput, action: PushInput["do"] | "check" = input.do): Promise<PushState> {
  const res = await fetch(`${BASE}/api/orders/${where.code}/promo`, {
    method: "POST",
    headers: { "content-type": "application/json", [TAIL_HEADER]: where.tail },
    body: JSON.stringify({ ...input, do: action }),
  });
  if (!res.ok) throw new Error("promo");
  const state: PushState = await res.json();
  if (typeof state.on !== "boolean" || (action !== "check" && state.on !== (action === "on"))) throw new Error("promo");
  return state;
}

export type PushWhere = Promo | { kind: "merchant" } | { kind: "order"; code: string; tail: string } | { kind: "booking"; code: string; tail: string } | { kind: "custom"; code: string; tail: string } | { kind: "line"; code: string; tail: string } | /** (送礼物, T158: its link's end, and its giver's key) */ { kind: "present"; code: string; tail: string } | { kind: "mine"; orders: { code: string; tail: string }[] } | { kind: "goods"; goods: Kept[] } | ({ kind: "good" } & Kept) | { kind: "shops"; shops: string[] } | { kind: "shop"; slug: string } | { kind: "opens"; offerId: string };

/** This phone: can be told; can once the app is on its home screen, or out of WeChat; can't (a browser without push, an iPhone too old for it). */
export function pushCan(): "yes" | "install" | "no" {
  if (inWeChat()) return "install";
  if (onIPhone() && !onHomeScreen()) return toldFrom(navigator.userAgent) ? "install" : "no";
  return "serviceWorker" in navigator && "PushManager" in window && "Notification" in window ? "yes" : "no";
}

const asked = (where: Exclude<PushWhere, Promo>): boolean => {
  const kept = pushedHere();
  if (where.kind === "shops" || where.kind === "shop") return kept.shops;
  if (where.kind === "opens") return kept.opens.includes(where.offerId);
  return where.kind === "merchant" ? kept.merchant : where.kind === "mine" ? kept.all : where.kind === "goods" || where.kind === "good" ? kept.goods : kept.orders.includes(refOf(where));
};
/** A booking (T80), something made to order (T83) and a number in a line (T85) are noted beside the orders, under names no order's code can be. */
type Coded = Extract<PushWhere, { kind: "order" | "booking" | "custom" | "line" | "present" }>;
const REFS = { order: "", booking: "b:", custom: "c:", line: "q:", present: "g:" } as const;
const refOf = (where: Coded): string => REFS[where.kind] + where.code;
const coded = (where: PushWhere): where is Coded => where.kind in REFS;
function note(where: PushWhere, on: boolean): void {
  const kept = pushedHere();
  const codes = coded(where) ? [refOf(where)] : where.kind === "mine" ? where.orders.map((one) => one.code) : [];
  if (where.kind === "merchant") kept.merchant = on;
  if (where.kind === "mine") kept.all = on;
  if (where.kind === "goods") kept.goods = on;
  if (where.kind === "shops") kept.shops = on;
  if (where.kind === "opens") kept.opens = [...(on ? [where.offerId] : []), ...kept.opens.filter((id) => id !== where.offerId)];
  kept.orders = [...(on ? codes : []), ...kept.orders.filter((code) => !codes.includes(code))];
  // (one order turned off by itself stays off when all are on; all turned on asks for every one again)
  kept.off = where.kind === "order" && !on ? [where.code, ...kept.off.filter((code) => code !== where.code)] : where.kind === "mine" && on ? [] : kept.off.filter((code) => !codes.includes(code));
  notePushed(kept);
}

const subscription = async (): Promise<PushSubscription | null> => (await navigator.serviceWorker.getRegistration(`${BASE}/`))?.pushManager.getSubscription() ?? null;

/** Told of it now, as far as this phone knows. */
async function onHere(where: PushWhere): Promise<boolean> {
  if (where.kind === "promo") {
    if (pushCan() !== "yes" || Notification.permission !== "granted") return false;
    const sub = await subscription();
    return sub ? (await promo(where, inputOf(sub, false), "check")).on : false;
  }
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
function tell(where: PushWhere, input: PushInput) {
  if (where.kind === "promo") return promo(where, input);
  if (where.kind === "merchant") return setMyPush({ ...input, morning: pushedHere().morning });
  if (where.kind === "mine") return setMinePush({ ...input, orders: where.orders });
  if (where.kind === "goods") return setGoodsPush({ ...input, goods: where.goods });
  if (where.kind === "good") return setGoodsPush({ ...input, goods: [{ offerId: where.offerId, itemId: where.itemId }] });
  if (where.kind === "shops") return setShopsPush({ ...input, shops: where.shops });
  if (where.kind === "shop") return setShopsPush({ ...input, shops: [where.slug] });
  if (where.kind === "opens") return setOpensPush(where.offerId, input);
  if (where.kind === "booking") return setBookingPush(where.code, where.tail, input);
  if (where.kind === "custom") return setCustomPush(where.code, where.tail, input);
  if (where.kind === "line") return setLinePush(where.code, where.tail, input);
  if (where.kind === "present") return setPresentPush(where.code, where.tail, input);
  return setOrderPush(where.code, where.tail, input);
}

/** 早上一条 (T119): this phone, which hears of its shops' new orders, hears each morning what's due too, or no more; false where that couldn't be told. */
export async function setMorning(on: boolean): Promise<boolean> {
  const sub = await subscription().catch(() => null);
  if (!sub) return false;
  try {
    await setMyPush({ ...inputOf(sub, true), morning: on });
  } catch {
    return false;
  }
  notePushed({ ...pushedHere(), morning: on });
  return true;
}

/** A good kept or let go (its page's heart): with 收藏提醒 on, the Worker told, quietly (the phone said yes before); else nothing. */
export async function keptToo(good: Kept, keep: boolean): Promise<void> {
  if (!pushedHere().goods || pushCan() !== "yes" || Notification.permission !== "granted") return;
  const where: PushWhere = { kind: "good", ...good };
  if (keep) await subscribe(where).catch(() => undefined);
  else await turnOff(where);
}

/** A shop kept or let go (its heart, on its page or home's card): with 上新提醒 on, the Worker told, quietly; else nothing. */
export async function keptShopToo(slug: string, keep: boolean): Promise<void> {
  if (!pushedHere().shops || pushCan() !== "yes" || Notification.permission !== "granted") return;
  const where: PushWhere = { kind: "shop", slug };
  if (keep) await subscribe(where).catch(() => undefined);
  else await turnOff(where);
}

/** On, from a tap: the phone's permission (asked first, straight from the tap), then subscribed. */
async function turnOn(where: PushWhere): Promise<"on" | "denied" | "failed"> {
  if ((await Notification.requestPermission()) !== "granted") return "denied";
  return subscribe(where).then(
    () => "on" as const,
    () => "failed" as const,
  );
}

/** The browser's subscription, made with the Worker's key; it throws if it can't be made. */
async function phone(): Promise<PushSubscription> {
  const worker = await within(navigator.serviceWorker.ready, 8000);
  const { key } = await getPushKey();
  const wanted = unb64u(key);
  let sub = await worker.pushManager.getSubscription();
  // (one made with another key, before the Worker had this one: made again)
  if (sub && !same(sub.options.applicationServerKey, wanted)) {
    await sub.unsubscribe();
    sub = null;
  }
  return sub ?? (await worker.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: wanted }));
}
/** Where this phone can be told, asked for from a tap (到货告诉我, Wait.tsx): its permission first, then its subscription; null where it can't be, or won't. */
export async function phoneFrom(): Promise<PushInput["sub"] | null> {
  if (pushCan() !== "yes" || (await Notification.requestPermission()) !== "granted") return null;
  return phone().then((sub) => inputOf(sub, true).sub, () => null);
}
/** …and the Worker told; it throws if any of that can't be done. */
async function subscribe(where: PushWhere): Promise<void> {
  const told = await tell(where, inputOf(await phone(), true));
  // (开团提醒: a group buy that opened meanwhile kept nothing, and says so)
  const kept = where.kind !== "opens" || told.on;
  if (where.kind !== "promo") note(where, kept);
  if (!kept) throw new Error("opened");
}

/** Off: the Worker told (the subscription stays: this phone may be told of other things). */
async function turnOff(where: PushWhere): Promise<void> {
  if (where.kind === "promo") {
    const sub = await subscription();
    if (!sub) throw new Error("subscription");
    await tell(where, inputOf(sub, false));
    return;
  }
  note(where, false);
  const sub = await subscription().catch(() => null);
  if (sub) await tell(where, inputOf(sub, false)).catch(() => undefined);
}

/** The bell: whether this phone is told of it, and what a tap on it does (on, off, or taught how where it can't be yet). `say`: the page's toast. */
export function usePush(where: PushWhere, say: (text: string) => void) {
  const [on, setOn] = useState(false);
  const [busy, setBusy] = useState(where.kind === "promo");
  const [unknown, setUnknown] = useState(false);
  const key = where.kind === "promo" ? `promo:${where.code}` : coded(where) ? refOf(where) : where.kind === "mine" ? `mine:${where.orders.length}` : where.kind === "goods" ? `goods:${where.goods.length}` : where.kind === "good" ? `good:${where.itemId}` : where.kind === "shops" ? `shops:${where.shops.length}` : where.kind === "shop" ? `shop:${where.slug}` : where.kind === "opens" ? `opens:${where.offerId}` : where.kind;
  useEffect(() => {
    let gone = false;
    void (async () => {
      let yes = await onHere(where);
      // all of this phone's orders asked for (我的): one that isn't yet is now, without asking (the phone said yes before), unless it was turned off by itself
      const kept = pushedHere();
      if (!yes && where.kind === "order" && kept.all && !kept.off.includes(where.code) && pushCan() === "yes" && Notification.permission === "granted") yes = await subscribe(where).then(() => true, () => false);
      if (!gone) {
        setOn(yes);
        setBusy(false);
      }
    })().catch(() => {
      if (!gone) {
        setUnknown(true);
        setBusy(false);
      }
    });
    return () => void (gone = true);
  }, [key]);
  const can = pushCan();
  const { guide, teach, coming } = useGuide(where.kind === "merchant" ? "shop" : "push", say, can === "install");
  async function press() {
    if (can === "install") return teach();
    setBusy(true);
    if (unknown) {
      try {
        setOn(await onHere(where));
        setUnknown(false);
      } catch {
        say(t("netDown"));
      }
    } else if (on) {
      try {
        await turnOff(where);
      } catch {
        setBusy(false);
        return say(t("pushOffFailed"));
      }
      setOn(false);
      say(t("pushOffSaid"));
    } else {
      const got = await turnOn(where);
      setOn(got === "on");
      say(t(got === "on" ? (where.kind === "promo" ? "pushOnPromo" : where.kind === "merchant" ? "pushOnMerchant" : where.kind === "mine" ? "pushOnMine" : where.kind === "goods" ? "pushOnGoods" : where.kind === "shops" ? "pushOnShops" : where.kind === "opens" ? "pushOnOpens" : where.kind === "booking" ? "pushOnBooking" : where.kind === "line" ? "pushOnLine" : where.kind === "custom" ? "pushOnCustom" : "pushOnOrder") : got === "denied" ? "pushDenied" : "pushFailed"));
    }
    setBusy(false);
  }
  return { can, on, busy, coming, unknown, press, guide };
}

/** It, as a chip (pressed: on). */
export const PushToggle = ({ where, label, say }: { where: PushWhere; label: string; say: (text: string) => void }) => <PushChip push={usePush(where, say)} label={label} />;
export function PushChip({ push: { can, on, busy, coming, unknown, press, guide }, label }: { push: ReturnType<typeof usePush>; label: string }) {
  if (can === "no") return null;
  return (
    <>
      <button type="button" class="tab ding" aria-pressed={on} aria-busy={coming ? "true" : undefined} disabled={busy} onClick={() => void press()}>
        <IconBell />
        {label}
        {unknown && t("promoRetry")}
      </button>
      {guide}
    </>
  );
}

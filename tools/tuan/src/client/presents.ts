// 送礼物 (T158) as a phone keeps and asks after it: the gifts it gave and took, and what's sent of them. Apart from api.ts, which
// every page brings: only a gift's own page, 我的 and the part of checkout that wraps one have these.
import type { PresentInput, PresentPage, PresentTake, PushInput, PushState } from "../api";
import { ask, buyerRead, keepAccountOrders, notePushed, pushedHere, readJson, sentOnce, tidied, write } from "./api";

/** A gift this phone gave (`key`: what shows it did) or took (`tail`: the last four of the number it gave), as it was then. */
export interface HeldPresent {
  token: string;
  key?: string;
  tail?: string;
  /** who it's for, the shop it's from, and when */
  to: string;
  shop: string;
  at: number;
}
export const myPresents = (): HeldPresent[] => readJson<HeldPresent[]>("tuan.presents", []).filter((one) => one && typeof one.token === "string" && typeof one.at === "number");
const presentHeld = (token: string): HeldPresent | undefined => myPresents().find((one) => one.token === token);
function holdPresent(one: HeldPresent): void {
  write("tuan.presents", JSON.stringify([one, ...myPresents().filter((other) => other.token !== one.token)].slice(0, 30)));
}
export const dropPresent = (token: string): void => write("tuan.presents", JSON.stringify(myPresents().filter((one) => one.token !== token)));
const proofFor = (token: string): { key?: string; tail?: string } => {
  const held = presentHeld(token);
  return held?.key ? { key: held.key } : held?.tail ? { tail: held.tail } : {};
};
export const getPresent = buyerRead((token: string): Promise<PresentPage> => ask(`/presents/${token}`, proofFor(token)));
export async function wrapPresent(offerId: string, present: PresentInput): Promise<PresentPage> {
  let key = "";
  const page = await sentOnce(`tuan.wrapping.${offerId}`, tidied(present), present.key, (body) => {
    key = (body as { key: string }).key;
    return ask<PresentPage>(`/offers/${offerId}/presents`, { method: "POST", body, account: true });
  });
  holdPresent({ token: page.token, key, to: page.to, shop: page.shop.name, at: page.now });
  wrappedNow = page.token;
  return getPresent.seed(page, page.token);
}
/** Wrapped a moment ago, in this document: true once, for its page to show it being wrapped. */
let wrappedNow = "";
export function justWrapped(token: string): boolean {
  const now = wrappedNow === token;
  if (now) wrappedNow = "";
  return now;
}
/** Unwrapped here: said to its giver, once. Nothing waits for it. */
export const openPresent = (token: string): Promise<unknown> => ask(`/presents/${token}/open`, { method: "POST", body: {}, ...proofFor(token) }).catch(() => undefined);
export async function takePresent(token: string, take: PresentTake): Promise<PresentPage> {
  const page = await ask<PresentPage>(`/presents/${token}`, { method: "POST", body: take });
  holdPresent({ token, tail: take.phone.replace(/\D/g, "").slice(-4), to: page.to, shop: page.shop.name, at: page.now });
  return getPresent.seed(page, token);
}
/** Theirs, said with the last four of the number they gave as they took it. */
export async function seeMyPresent(token: string, tail: string): Promise<PresentPage> {
  const page = await ask<PresentPage>(`/presents/${token}`, { tail });
  holdPresent({ token, tail, to: page.to, shop: page.shop.name, at: page.now });
  return page;
}
/** One this phone gave has been taken: it's an order now, kept with this phone's own from here on (and told of as it was asked to be). True when it wasn't there yet. */
export function presentOrdered({ token, offer, shop, mine, now }: PresentPage): boolean {
  if (!mine?.order) return false;
  const { code, tail } = mine.order;
  const kept = pushedHere();
  const ref = `g:${token}`;
  if (kept.orders.includes(ref)) notePushed({ ...kept, orders: [code, ...kept.orders.filter((one) => one !== ref && one !== code)] });
  return keepAccountOrders([{ code, tail, offerId: offer.id, title: "", shop: shop.name, at: mine.takenAt ?? now }]);
}
export const takeBackPresent = (token: string): Promise<PresentPage> => ask(`/presents/${token}/back`, { method: "POST", body: {}, ...proofFor(token) });
export const setPresentPush = (token: string, key: string, input: PushInput): Promise<PushState> => ask(`/presents/${token}/push`, { method: "POST", body: input, key });
/** Unwrapped on this phone before: it isn't wrapped again. */
export const unwrapped = (token: string): boolean => readJson<string[]>("tuan.unwrapped", []).includes(token);
export const noteUnwrapped = (token: string): void => write("tuan.unwrapped", JSON.stringify([token, ...readJson<string[]>("tuan.unwrapped", []).filter((one) => one !== token)].slice(0, 30)));

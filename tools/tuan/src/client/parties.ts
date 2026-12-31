// 一起点 (T169) as a phone keeps and asks after it: the ones it started or put something in, each with the key it made for it.
// Apart from api.ts, which every page brings.
import type { PartInput, PartyMove, PartyPage, Same } from "../api";
import { ask, buyerRead, type Cart, forget, newKey, readJson, savedMe, write } from "./api";
import { type HeldParty, myParties } from "./going";

const HELD = 12;
const held = (token: string): HeldParty | undefined => myParties().find((one) => one.token === token);
const keep = (one: HeldParty): void => write("tuan.parties", JSON.stringify([one, ...myParties().filter((other) => other.token !== one.token)].slice(0, HELD)));
export const dropParty = (token: string): void => write("tuan.parties", JSON.stringify(myParties().filter((one) => one.token !== token)));

/** What it's called where it's in one (not the name it orders with: a WeChat name does). */
export const calledHere = (): string => readJson<string>("tuan.called", "") || savedMe().name;
const call = (name: string): void => write("tuan.called", JSON.stringify(name));

export const inParty = (token: string): boolean => !!held(token);
/** Noted as it stands, if this phone is in it. */
function noted(page: PartyPage, key: string): PartyPage {
  const { me, parts, shop, order } = page;
  const mine = parts.find((part) => part.id === me?.id);
  if (me)
    keep({
      token: page.token, key, offerId: page.offer.id, host: me.host, by: parts[0].name, shop: shop.name, color: shop.color, state: page.state, until: page.until,
      owe: me.host || mine?.paid || order?.status === "cancelled" ? 0 : (mine?.share?.total ?? 0), at: held(page.token)?.at ?? page.now,
    });
  return page;
}
export const getParty = buyerRead(async (token: string): Promise<PartyPage> => {
  const key = held(token)?.key;
  return noted(await ask<PartyPage>(`/parties/${token}`, { key }), key ?? "");
});
/** …again, if it has changed since (`null`: it hasn't). */
export async function lookParty({ token, rev }: Pick<PartyPage, "token" | "rev">): Promise<PartyPage | null> {
  const key = held(token)?.key;
  const page = await ask<PartyPage | Same>(`/parties/${token}`, { key, since: rev });
  return "same" in page ? null : getParty.seed(noted(page, key ?? ""), token);
}

const linesOf = (cart: Cart): PartInput["lines"] => Object.entries(cart).map(([itemId, qty]) => ({ itemId, qty }));
export async function startParty(offerId: string, name: string, cart: Cart): Promise<PartyPage> {
  // (tapped again after the network dropped, it's the same one: the server knows it by its key)
  const waiting = readJson<{ offerId?: string; key?: string }>("tuan.party", {});
  const key = waiting.offerId === offerId && waiting.key ? waiting.key : newKey();
  write("tuan.party", JSON.stringify({ offerId, key }));
  const page = await ask<PartyPage>(`/offers/${offerId}/parties`, { method: "POST", body: { name, lines: linesOf(cart) } satisfies PartInput, key });
  forget("tuan.party");
  call(name);
  return getParty.seed(noted(page, key), page.token);
}
/** One's own part, as it is from now on (nothing in it: taken out). */
export async function putPart(token: string, name: string, cart: Cart): Promise<PartyPage> {
  const key = held(token)?.key ?? newKey();
  const page = await ask<PartyPage>(`/parties/${token}`, { method: "POST", body: { name, lines: linesOf(cart) } satisfies PartInput, key });
  if (name) call(name);
  if (page.me) noted(page, key);
  else dropParty(token);
  picked.forget();
  return getParty.seed(page, token);
}
/** What whoever started it does. */
export async function moveParty(token: string, move: PartyMove, body: { id?: string; on?: boolean } = {}): Promise<PartyPage> {
  const key = held(token)?.key ?? "";
  return getParty.seed(noted(await ask<PartyPage>(`/parties/${token}/${move}`, { method: "POST", body, key }), key), token);
}
/** What its host orders it with. */
export const partyKey = (token: string): string => held(token)?.key ?? "";
/** …and has: the phone's own note of it, so nothing here says it's still open (its page says the rest). */
export function partyOrdered(token: string): void {
  const one = held(token);
  if (one) keep({ ...one, state: "ordered" });
}

/** What's picked and not put in yet, so a page reloaded has it still: of the one picked for last. */
export const picked = {
  of: (token: string): Cart | null => {
    const { token: whose, cart } = readJson<{ token?: string; cart?: Cart }>("tuan.part", {});
    return whose === token && cart ? cart : null;
  },
  keep: (token: string, cart: Cart): void => write("tuan.part", JSON.stringify({ token, cart })),
  forget: (): void => forget("tuan.part"),
};

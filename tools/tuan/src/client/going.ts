// 进行中的 (T113, Steve 2026-12-22: "进行中的订单搬到购物车里面"): which of what this phone ordered, booked or asked to have
// made isn't over, as it last saw each of them. The cart's page (ui/Me.tsx) has them, and its tab says there are some.
import type { BookingCard, CustomCard, MineCard } from "../api";
import type { CustomStatus } from "../engine/custom";
import type { Color } from "../engine/look";
import type { PartyState } from "../engine/party";
import { myBookings, myCustoms, myOrders, readJson } from "./api";
import { nowish } from "./now";

const MONTH = 30 * 86_400_000;
const MAKING: readonly CustomStatus[] = ["new", "quoted", "agreed", "making", "ready"];

export const orderGoing = (card: MineCard): boolean => card.status !== "cancelled" && !card.picked;
export const bookingAhead = (card: BookingCard, now: number): boolean => (card.status === "new" || card.status === "confirmed" || card.status === "here") && card.end > now;
export const customGoing = (card: CustomCard): boolean => MAKING.includes(card.status);

/** 一起点 (T169, client/parties.ts): an order this phone fills with others, as it last stood. `key`: what shows its part is its own. */
export interface HeldParty {
  token: string;
  key: string;
  offerId: string;
  host: boolean;
  /** who started it, where, and that shop's color */
  by: string;
  shop: string;
  color: Color;
  state: PartyState;
  until: number;
  /** ordered: what this phone's part comes to, in cents, for whoever paid (0: nothing, or they have it) */
  owe: number;
  at: number;
}
export const myParties = (): HeldParty[] => readJson<HeldParty[]>("tuan.parties", []).filter((one) => one && typeof one.token === "string" && typeof one.key === "string" && typeof one.at === "number");
/** …still being filled, or ordered and still to be paid for to whoever did (for a week: by then it's between them). */
export const partyGoing = (one: HeldParty, now = nowish()): boolean => (one.state === "open" ? now < one.until : one.state === "ordered" && one.owe > 0 && now < one.at + 7 * 86_400_000);

/** How many there are. (An order nobody marked as handed over stops counting after a month: the shop forgot, and its buyer has it.) */
export const underWay = (now = nowish()): number =>
  myOrders().filter(({ card }) => card && orderGoing(card) && now < Math.max(card.createdAt, card.slot?.end ?? 0) + MONTH).length +
  myBookings().filter(({ card }) => bookingAhead(card, now)).length +
  myCustoms().filter(({ card }) => customGoing(card)).length +
  myParties().filter((one) => partyGoing(one, now)).length;

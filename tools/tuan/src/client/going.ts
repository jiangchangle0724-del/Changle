// 进行中的 (T113, Steve 2026-12-22: "进行中的订单搬到购物车里面"): which of what this phone ordered, booked or asked to have
// made isn't over, as it last saw each of them. The cart's page (ui/Me.tsx) has them, and its tab says there are some.
import type { BookingCard, CustomCard, MineCard } from "../api";
import type { CustomStatus } from "../engine/custom";
import { myBookings, myCustoms, myOrders } from "./api";

const MONTH = 30 * 86_400_000;
const MAKING: readonly CustomStatus[] = ["new", "quoted", "agreed", "making", "ready"];

export const orderGoing = (card: MineCard): boolean => card.status !== "cancelled" && !card.picked;
export const bookingAhead = (card: BookingCard, now: number): boolean => (card.status === "new" || card.status === "confirmed" || card.status === "here") && card.end > now;
export const customGoing = (card: CustomCard): boolean => MAKING.includes(card.status);

/** How many there are. (An order nobody marked as handed over stops counting after a month: the shop forgot, and its buyer has it.) */
export const underWay = (now = Date.now()): number =>
  myOrders().filter(({ card }) => card && orderGoing(card) && now < Math.max(card.createdAt, card.slot?.end ?? 0) + MONTH).length +
  myBookings().filter(({ card }) => bookingAhead(card, now)).length +
  myCustoms().filter(({ card }) => customGoing(card)).length;

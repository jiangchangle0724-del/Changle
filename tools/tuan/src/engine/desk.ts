// 商家后台 · 订单 (T81): a shop's orders from all its group buys on one list, each with the one thing it
// needs next, as a takeaway app's order screen does. Pure rules: the server reads the orders
// (src/server/desk.ts), the page draws them (src/client/ui/MyOrders.tsx). The list goes as far back as
// the counts on 今天 do (src/engine/pulse.ts), so a tile's number is the number of cards behind it.
import { waitingHere } from "./here";
import type { MealLine } from "./meal";
import type { BookedOrder } from "./order";
import type { Said } from "./talk";
import { tailOf } from "./phone";
import { askedOf, type PresentTo } from "./present";
import type { PartyOf } from "./party";
import { dueOf, owesBack, stillToCome } from "./summary";
import { asCompared } from "./text";
import { vancouverDay } from "./time";
import type { How, OrderStatus, Unit } from "./types";

/** Orders on the list, at most: the newest. */
export const DESK_MAX = 400;

export interface DeskOrder {
  code: string;
  offerId: string;
  /** its place in its group buy's list */
  seq: number;
  rev: number;
  /** "" for someone who may not see it (店员账号) */
  name: string;
  /** its number's last four */
  tail: string;
  how: How;
  /** sent by post: handed over is sent */
  post: boolean;
  /** the pickup point, or the area it's delivered to, and its hours in the shop's words */
  place: string;
  hours: string;
  /** 预约时间: the time booked, or none */
  slotAt: number | null;
  slotEnd: number | null;
  status: OrderStatus;
  createdAt: number;
  /** cents due; `weigh`: something in it is still to be weighed, so it's an estimate */
  due: number;
  weigh: boolean;
  /** it was weighed again after it was marked paid: the amount is to be looked at first */
  recheck: boolean;
  /** …and by how much, where what they had paid is known (T204): cents still to come, or (less than nothing) to go back */
  still?: number;
  paidAt: number | null;
  pickedAt: number | null;
  /** 我到了: since when its buyer is at the pickup point, or none */
  hereAt: number | null;
  /** 订单有问题: raised, and not settled yet */
  issue: boolean;
  /** 订单留言 (T144): the last its buyer wrote, while nobody at the shop has looked at it */
  said?: Said;
  /** 我付好了 (T150): when its buyer said they've paid, while the shop hasn't marked it */
  claimed?: number;
  /** what its buyer asked for with it (T152), as its reader may see it */
  note?: string;
  /** 有一样没货了 (T198): cents its shop still has to give back, for what was paid for and isn't there */
  owes?: number;
  /** 送礼物 (T158): who it's for ("" for someone who may not see it) with the end of their number, and the card */
  to?: { name: string; tail: string; words: string };
  /** 一起点 (T169): the names of those who filled it, its buyer's first ("" for someone who may not see them) */
  party?: string[];
  lines: { name: string; unit: Unit; qty: number; /** 套餐: what's in one */ meal?: MealLine[] }[];
}

/** An order as the list has it: `seen`, its name and what was asked for as its reader may see them (and its `tail`, where that isn't its number's: 示例店的商家后台); `place`: where it goes, for one from before that was kept with it. */
export function deskOrder(order: BookedOrder & { post?: boolean; amountChanged?: boolean }, { name, note: asked, to, party, tail = tailOf(order.phone) }: { name: string; note: string; to?: PresentTo; party?: PartyOf; tail?: string }, issue: boolean, place: { name: string; hours: string } | null = null, said?: Said, claimed?: number): DeskOrder {
  const at = order.point ? { name: order.point.name, hours: order.point.hours } : order.rule ? { name: order.rule.label, hours: order.rule.hours } : place;
  const note = askedOf({ note: asked, to });
  return {
    code: order.code, offerId: order.offerId, seq: order.seq, name, tail, how: order.how, post: order.post === true,
    place: at?.name ?? "", hours: at?.hours ?? "", slotAt: order.slotAt ?? null, slotEnd: order.slotEnd ?? null, createdAt: order.createdAt,
    ...deskMoved(order), hereAt: order.hereAt ?? null, issue, lines: order.lines.map(({ name, unit, qty, meal }) => ({ name, unit, qty, ...(meal?.length && { meal }) })),
    ...(note && { note }),
    ...(to && { to: { name: to.name, tail: tailOf(to.phone), words: to.words } }),
    ...(party && { party: party.parts.filter((part) => part.lines.length).map((part) => part.name) }),
    ...(said && { said }), ...(claimed && { claimed }),
  };
}
/** What a move changes in it. */
export const deskMoved = (order: Pick<BookedOrder, "rev" | "status" | "goods" | "fee" | "off" | "final" | "refunded" | "gst" | "pst" | "tip" | "paidAt" | "pickedAt" | "short" | "had"> & { amountChanged?: boolean }): Pick<DeskOrder, "rev" | "status" | "due" | "weigh" | "recheck" | "still" | "paidAt" | "pickedAt" | "owes"> => ({
  rev: order.rev, status: order.status, due: dueOf(order), weigh: order.final === null, recheck: order.amountChanged === true, still: stillToCome(order) ?? undefined, paidAt: order.paidAt, pickedAt: order.pickedAt, owes: owesBack(order) || undefined,
});

/** What an order needs next, in the order it's done: confirmed, weighed, paid, handed over. */
export type DeskStep = "confirm" | "weigh" | "paid" | "hand";
export function stepOf(order: Pick<DeskOrder, "status" | "weigh" | "paidAt" | "pickedAt">): DeskStep | null {
  if (order.status === "cancelled") return null;
  if (order.status === "new") return "confirm";
  if (order.weigh) return "weigh";
  if (order.paidAt === null) return "paid";
  return order.pickedAt === null ? "hand" : null;
}

/**
 * The part of the to-do list an order stands in, the most pressing first: its buyer is waiting at the
 * pickup point; they wrote something (订单留言, T144); something went wrong with it; there's money to give back (T198); they say they've paid (T150); it's to be
 * confirmed; weighed; handed over today (or should have been); paid; handed over later. null: nothing to do.
 */
export const DESK_PARTS = ["here", "said", "issue", "owes", "claimed", "confirm", "weigh", "today", "paid", "later"] as const;
export type DeskPart = (typeof DESK_PARTS)[number];
/** Its buyer says it's paid, and the shop still has to find it in the bank. */
export const saysPaid = (order: Pick<DeskOrder, "claimed" | "status" | "paidAt" | "weigh">): boolean => !!order.claimed && order.paidAt === null && order.status !== "cancelled" && !order.weigh;
/** What they wrote that waits to be read: not that they've paid, which is looked for instead, or was. */
export const toRead = (order: Pick<DeskOrder, "said" | "claimed" | "status" | "paidAt" | "weigh">): Said | undefined =>
  order.said?.ready === "paid" && order.status !== "cancelled" && (order.paidAt !== null || saysPaid(order)) ? undefined : order.said;
export function partOf(order: DeskOrder, now: number): DeskPart | null {
  if (waitingHere(order, now)) return "here";
  if (toRead(order)) return "said";
  if (order.issue) return "issue";
  if (order.owes) return "owes";
  if (saysPaid(order)) return "claimed";
  const step = stepOf(order);
  if (step === null || step === "confirm" || step === "weigh") return step;
  if (order.pickedAt === null && order.slotAt !== null && vancouverDay(order.slotAt) <= vancouverDay(now)) return "today";
  return step === "paid" ? "paid" : "later";
}

/** 要处理, 待确认, 待收款, 待交货, 全部 */
export const DESK_VIEWS = ["do", "confirm", "pay", "hand", "all"] as const;
export type DeskView = (typeof DESK_VIEWS)[number];
export const isView = (text: unknown): text is DeskView => (DESK_VIEWS as readonly unknown[]).includes(text);
export function inView(order: DeskOrder, view: DeskView, now: number): boolean {
  if (view === "all") return true;
  if (view === "do") return partOf(order, now) !== null;
  if (order.status === "cancelled") return false;
  return view === "confirm" ? order.status === "new" : view === "pay" ? order.paidAt === null : order.pickedAt === null;
}
export const deskCounts = (orders: readonly DeskOrder[], now: number): Record<DeskView, number> =>
  Object.fromEntries(DESK_VIEWS.map((view) => [view, orders.filter((order) => inView(order, view, now)).length])) as Record<DeskView, number>;

/** Orders under one heading: a part of the to-do list, a place and time to hand over at, or the day they came. */
export interface DeskGroup {
  key: string;
  part?: DeskPart;
  place?: { how: How; post: boolean; name: string; hours: string; slot: { at: number; end: number } | null };
  day?: string;
  orders: DeskOrder[];
}

const oldest = (a: DeskOrder, b: DeskOrder) => a.createdAt - b.createdAt;
/** The time booked, the soonest first; those with none after them, as they came. */
const soonest = (a: DeskOrder, b: DeskOrder) => (a.slotAt ?? Infinity) - (b.slotAt ?? Infinity) || oldest(a, b);
const IN_PART: Record<DeskPart, (a: DeskOrder, b: DeskOrder) => number> = {
  here: (a, b) => (a.hereAt ?? 0) - (b.hereAt ?? 0),
  said: (a, b) => (a.said?.at ?? 0) - (b.said?.at ?? 0),
  issue: oldest,
  owes: oldest,
  claimed: (a, b) => (a.claimed ?? 0) - (b.claimed ?? 0),
  confirm: oldest,
  weigh: soonest,
  today: soonest,
  paid: oldest,
  later: soonest,
};

function grouped(orders: readonly DeskOrder[], headOf: (order: DeskOrder) => Omit<DeskGroup, "orders">): DeskGroup[] {
  const groups = new Map<string, DeskGroup>();
  for (const order of orders) {
    const head = headOf(order);
    const group = groups.get(head.key);
    if (group) group.orders.push(order);
    else groups.set(head.key, { ...head, orders: [order] });
  }
  return [...groups.values()];
}

/** A view of the list, under its headings. */
export function deskGroups(orders: readonly DeskOrder[], view: DeskView, now: number): DeskGroup[] {
  const shown = orders.filter((order) => inView(order, view, now));
  if (view === "do")
    return DESK_PARTS.flatMap((part) => {
      const its = shown.filter((order) => partOf(order, now) === part).sort(IN_PART[part]);
      return its.length ? [{ key: part, part, orders: its }] : [];
    });
  // (to hand over: by where and when, as the bags are lined up)
  if (view === "hand")
    return grouped([...shown].sort(soonest), (order) => {
      const slot = order.slotAt !== null && order.slotEnd !== null ? { at: order.slotAt, end: order.slotEnd } : null;
      const { how, post, place: name, hours } = order;
      return { key: JSON.stringify([how, post, name, slot ? slot.at : hours]), place: { how, post, name, hours, slot } };
    });
  if (view === "all")
    return grouped([...shown].sort((a, b) => b.createdAt - a.createdAt), (order) => {
      const day = vancouverDay(order.createdAt);
      return { key: day, day };
    });
  // (to be paid: those who say they have first, by when they said so)
  const claims = view === "pay" ? shown.filter(saysPaid).sort(IN_PART.claimed) : [];
  const rest = shown.filter((order) => !claims.includes(order)).sort(oldest);
  return [...(claims.length ? [{ key: "claimed", part: "claimed" as const, orders: claims }] : []), ...(rest.length ? [{ key: view, orders: rest }] : [])];
}

/** Does an order answer what's typed: a name, the last four of a number, the order's code or its place in the list ("#12"), or something in it? `plain`: how texts are compared (陈 finds 陳: src/client/alike.ts). */
export function deskFinds(order: DeskOrder, typed: string, plain: (text: string) => string = asCompared): boolean {
  const wanted = plain(typed).trim();
  if (!wanted) return true;
  const seq = /^#(\d+)$/.exec(wanted);
  if (seq) return order.seq === Number(seq[1]);
  const digits = wanted.replace(/[\s()+.\p{Pd}]/gu, "");
  if (/^\d{4,}$/.test(digits) && [order.tail, order.to?.tail].includes(digits.slice(-4))) return true;
  if (/^\d{1,3}$/.test(wanted)) return order.seq === Number(wanted) || order.tail.includes(wanted);
  return [order.name, order.to?.name ?? "", ...(order.party ?? []), order.code, order.place, ...order.lines.map((line) => line.name)].some((text) => plain(text).includes(wanted));
}

/** The next hand-overs with a time booked, the soonest first: how many wait at each. */
export interface NextHand {
  at: number;
  end: number;
  how: How;
  place: string;
  orders: number;
}
export const NEXT_HANDS = 3;

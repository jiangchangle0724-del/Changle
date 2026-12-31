import type { OrderPage } from "../api";
import { tailOf } from "./phone";
import type { PartyOf } from "./party";
import type { PresentTo } from "./present";
import type { Order, RuleKind } from "./types";

/** An account's part in a shop: everything, or a helper's. */
export type MemberRole = "full" | "helper";

/** Helpers a shop may have. */
export const HELPERS_MAX = 10;

export const RIGHTS = ["handle", "cancel", "goods", "page", "customers", "talk", "numbers", "people"] as const;
export type Right = (typeof RIGHTS)[number];
export const CLERK: readonly Right[] = ["handle"];
export const MANAGER: readonly Right[] = RIGHTS;

export const can = (rights: readonly Right[], right: Right): boolean => rights.includes(right);

type Details = Pick<Order, "name" | "phone" | "wechat" | "address">;
type VisibleDetails =
  | Details
  | { name?: never; wechat?: never; phone: string; address: string }
  | { name?: never; wechat?: never; phone?: never; address?: never; tail: string };
export type MerchantOrder = Omit<Order, keyof Details> & VisibleDetails;

/** Mail also uses how=delivery. Only a known local area needs a driver. */
export function orderDetails({ name, phone, wechat, address, how }: Details & Pick<Order, "how">, role: MemberRole, rights: readonly Right[], kind?: RuleKind): VisibleDetails {
  if (role === "full" || can(rights, "customers")) return { name, phone, wechat, address };
  return how === "delivery" && kind === "area" ? { phone, address } : { tail: tailOf(phone) };
}

/** 送礼物 (T158): who it's for, as whoever reads it sees its buyer: their name where they see that one, their number where that one's. */
const toSeen = (to: PresentTo, seen: VisibleDetails): PresentTo => ({ ...to, name: seen.name === undefined ? "" : to.name, phone: seen.phone === undefined ? "" : to.phone });

/** 一起点 (T169): who had what, by name for whoever sees its buyer's; its link is between those who filled it. */
const partySeen = ({ parts }: PartyOf, name: (name: string) => string): PartyOf => ({ token: "", parts: parts.map((part) => ({ ...part, name: name(part.name) })) });

export function merchantOrder(order: Order, role: MemberRole, rights: readonly Right[], kind?: RuleKind): MerchantOrder {
  const { name, phone, wechat, address, to, party, ...rest } = order;
  const seen = orderDetails(order, role, rights, kind);
  return { ...rest, ...seen, ...(to ? { to: toSeen(to, seen) } : {}), ...(party ? { party: partySeen(party, (theirs) => (seen.name === undefined ? "" : theirs)) } : {}) };
}

/** 示例店的商家后台 (T72): a name as a visitor sees it there, its first letter only. */
export const maskName = (name: string): string => (name.trim() ? `${Array.from(name.trim())[0]}**` : "");
/** …and a number: not a digit of it, its last four neither, which are for whoever's it is. (Ten marks, as a number's ten digits: shown as •••-•••-••••) */
export const maskPhone = (phone: string): string => (phone ? "••••••••••" : "");

/**
 * 示例店的商家后台 (T72): an order as a visitor sees it. The shop's samples are shown in full; an
 * order a visitor placed keeps its name's first letter, nothing else of theirs.
 */
export function lookOrder(order: Order, kind?: RuleKind): MerchantOrder {
  if (order.sample) return merchantOrder(order, "full", RIGHTS, kind);
  const { name, phone, address, to, hereNote, party, ...rest } = order;
  return {
    ...rest,
    name: maskName(name),
    phone: maskPhone(phone),
    wechat: "",
    address: address ? "•••" : "",
    note: "",
    ...(hereNote === undefined ? {} : { hereNote: "" }),
    ...(to ? { to: { name: maskName(to.name), phone: "", words: "", took: to.took, note: "" } } : {}),
    ...(party ? { party: partySeen(party, maskName) } : {}),
  };
}

/**
 * 你的单，只认你的账号 (T174): an order's own page for whoever has its code and the last four digits, and isn't signed in to the
 * account it was placed from (a friend picking it up; one of the shop's people who isn't shown its customers): where it is and
 * what's in it, how it's paid and where it's picked up. Not whose it is, nor what they and the shop wrote; nothing to change.
 */
export function strangersPage(page: OrderPage, hidden: NonNullable<OrderPage["hidden"]>): OrderPage {
  const { order: { ref: _ref, short, ...order }, party: _party, talk: _talk, invited: _invited, joined: _joined, mayCancel: _mayCancel, ...rest } = page;
  const { to } = order;
  return {
    ...rest,
    hidden,
    order: { ...order, name: maskName(order.name), wechat: "", address: "", note: "", ...(to ? { to: { name: maskName(to.name), words: "", phone: "", took: to.took } } : {}), ...(short ? { short: { ...short, words: "" } } : {}) },
    mayChange: false, review: null, mayReview: false, asked: [], issue: null, mayIssue: false,
  };
}

/** Fill the string columns expected by the sheets and CSV with visible values only. */
export function sheetOrder(order: MerchantOrder): Order {
  if (order.name !== undefined) return order;
  return { ...order, name: "", wechat: "", phone: order.phone ?? order.tail, address: order.address ?? "" };
}

/** Keep known rights once, in display order. An empty list gives read-only access to orders. */
export function readRights(input: unknown): Right[] | null {
  if (!Array.isArray(input) || !input.every((value) => typeof value === "string")) return null;
  return RIGHTS.filter((right) => input.includes(right));
}

/**
 * 只能给自己有的 (T173): what a helper may do, as somebody whose own rights are `mine` would have it (`asked`). The ones they
 * have are as asked; the others stay as they were, neither given nor taken. (Whoever runs the shop has them all.)
 */
export const given = (mine: readonly Right[], asked: readonly Right[], was: readonly Right[] = []): Right[] =>
  RIGHTS.filter((right) => can(can(mine, right) ? asked : was, right));

export function rightForMove(move: string): Right | null {
  // (有一样没货了, T198: some of an order called off, and what was too much given back)
  if (move === "cancel" || move === "short" || move === "gaveback") return "cancel";
  return ["confirm", "paid", "picked", "weigh", "track"].includes(move) ? "handle" : null;
}

/**
 * 店认人，不认邮箱 (T170, src/server/whose.ts): how the row of an account that has moved to another email is named while somebody
 * else has the one it had, till it's back. No email has a space in it.
 */
export const ASIDE = "was ";
/** The email such a row had; null for any other. */
export const wasEmail = (email: string): string | null => (email.startsWith(ASIDE) ? email.slice(ASIDE.length).split(" ")[0] : null);

export interface Helper {
  /** (or a row put aside: wasEmail) */
  email: string;
  addedAt: number;
  rights: readonly Right[];
}

export type HelperError =
  | "email" // not an email address
  | "helper" // the account already runs this shop
  | "helpers"; // the shop has as many helpers as it may

/** May this account be added? Not one that runs the shop already, and not past the limit (one that's a helper already is fine: nothing changes). */
export function helperShut(email: string, full: readonly string[], helpers: readonly string[]): HelperError | null {
  if (full.includes(email)) return "helper";
  if (!helpers.includes(email) && helpers.length >= HELPERS_MAX) return "helpers";
  return null;
}

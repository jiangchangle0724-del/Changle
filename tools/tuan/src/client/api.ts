// Talking to the server, and what this phone remembers: what's in the cart of each group buy, the
// name and phone number last ordered with, and the orders placed from here (each with the last
// four digits that open it). An order placed signed in to changle.ca is its account's too (下单先登录,
// Steve 2026-12-22), and found again from another phone signed in to it.
import type { PickupFilter } from "../engine/areas";
import type { Color, ShopLook } from "../engine/look";
import type { CustomerNote } from "../engine/customers";
import type { Announcement } from "../engine/announce";
import type { Away } from "../engine/away";
import type { InviteTerms } from "../engine/invite";
import type { Issue, IssueAnswer, NewIssue } from "../engine/issue";
import type { ReadyLine } from "../engine/talk";
import type { WriteInput } from "../engine/write";
import type { StampTerms } from "../engine/stamps";
import type { Right } from "../engine/helpers";
import type { GiftTerms } from "../engine/gifts";
import type { PayWays } from "../engine/pay";
import type { XhsInput } from "../engine/xhs";
import type { SeatWanted } from "../engine/seats";
import type { StockChange } from "../engine/stock";
import type { CostChange } from "../engine/cost";
import { vancouverDay } from "../engine/time";
import { lookingAt, lookToken } from "./look";
import { KEY_HEADER, SINCE_HEADER, TAIL_HEADER, type PresentInput, type PresentPage, type PresentTake, type AiItem, type AwayPage, type PublicItem, type SeatAsk, type SeatsPage, type TalkPage, type StockPage, type CostPage, type WaitInput, type WaitState, type Same, type LinePage, type ApiError, type CodeCheck, type CouponsPage, type HelpersPage, type ForYouPage, type GoodsPage, type GoodTalk, type HomePage, type LookPage, type NewsPage, type SearchPage, type AlsoPage, type Made, type MineCard, type MinePage, type BulkMove, type BulkMoved, type CheckedPayment, type StepsPage, type CustomersPage, type ReportPage, type GrowthPage, type DeskPage, type WhoIsIn, type WritePage, type Wrote, type PaymentsPage, type GiftsPage, type HelpfulState, type InviteCard, type Moved, type PublicQuestion, type QuestionsPage, type MyHome, type MyOfferDoc, type MyOfferPage, type MyReview, type MyShopPage, type OfferMove, type OfferPage, type OrderInput, type OrderMove, type OrderPage, type PushInput, type PushKey, type PushState, type ReviewsPage, type ShopCard, type ShopGoods, type ShopPage, type AiXhs, type OwnerTasks, type FaultsPage, type PermitCheck, type BookingCard, type BookingPage, type BookPage, type MyBookingsPage, type CustomCard, type CustomOffer, type CustomPage, type MyCustomsPage, type Worded, type WordsPage, ACCOUNT_HEADER, type AccountOrders, type TopPage, type TopPut } from "../api";
import { keep, kept as keptAnswer, forget as forgetAnswers } from "./kept";
import { BASE } from "../base";
import { CODE_RE } from "../engine/deals";
import { LINES_MAX } from "../engine/order";
import { piecesOf, QTY_MAX } from "../engine/money";
import type { LineStatus } from "../engine/line";
import { dueOf } from "../engine/summary";
import { OFFER_RE } from "../engine/ids";
import { fullName, SOURCES, type How, type ShopKind, type Source, type Unit } from "../engine/types";

const memory = new Map<string, string>();
const read = (name: string): string | null => {
  try {
    return localStorage.getItem(name) ?? memory.get(name) ?? null;
  } catch {
    return memory.get(name) ?? null;
  }
};
export const write = (name: string, value: string): void => {
  memory.set(name, value);
  try {
    localStorage.setItem(name, value);
  } catch {
    // private mode: it lasts as long as the page
  }
};
export function readJson<T>(name: string, fallback: T): T {
  try {
    const value: unknown = JSON.parse(read(name) ?? "null");
    return value === null || typeof value !== typeof fallback || Array.isArray(value) !== Array.isArray(fallback) ? fallback : (value as T);
  } catch {
    return fallback;
  }
}

// ---------- what this phone remembers ----------

/** A merchant's pages chime for a new order on this phone (ui/ding.tsx): on unless turned off here. */
export const dingOn = (): boolean => read("tuan.ding") !== "0";
export const setDingOn = (on: boolean): void => write("tuan.ding", on ? "1" : "0");
/** 我的 stops offering to put the app on the home screen (ui/install.tsx) once it's turned down here. */
export const installDeclined = (): boolean => read("tuan.install") === "no";
export const declineInstall = (): void => write("tuan.install", "no");
/** A new order ringing this phone (ui/BellCard.tsx), turned down here. */
export const bellDeclined = (): boolean => read("tuan.bell") === "no";
export const declineBell = (): void => write("tuan.bell", "no");
/** What this phone asked to be told of (ui/push.tsx): its merchant's new orders; which of its orders; all of them (我的), new ones too; the ones turned off one by one since; the goods it keeps (收藏提醒); and the shops it keeps (上新提醒). */
export interface Pushed {
  merchant: boolean;
  /** 早上一条 (T119): …and each morning what's due at its shops, unless that was turned off here */
  morning: boolean;
  orders: string[];
  all: boolean;
  off: string[];
  goods: boolean;
  shops: boolean;
  /** 开团提醒: the group buys put up ahead this phone asked to be told the opening of (their ids) */
  opens: string[];
}
export function pushedHere(): Pushed {
  const kept = readJson<Partial<Pushed>>("tuan.push", {});
  const codes = (list: unknown) => (Array.isArray(list) ? list.filter((code): code is string => typeof code === "string").slice(0, 30) : []);
  return { merchant: kept.merchant === true, morning: kept.morning !== false, orders: codes(kept.orders), all: kept.all === true, off: codes(kept.off), goods: kept.goods === true, shops: kept.shops === true, opens: codes(kept.opens) };
}
export const notePushed = (pushed: Pushed): void => write("tuan.push", JSON.stringify(pushed));
/** The shop a merchant's home showed last, of the several an account runs (Desk.tsx): its address. */
export const myShopHere = (): string => read("tuan.myshop") ?? "";
export const keepMyShop = (slug: string): void => write("tuan.myshop", slug);
/** 商家后台's places along the bottom as they were last (Desk.tsx): drawn while the home is still on its way. */
export const savedPlaces = (): string[] => (read("tuan.places") ?? "").split(",").filter(Boolean);
export const savePlaces = (places: readonly string[]): void => write("tuan.places", places.join());
/** The shop 商家后台 shows, of the ones an account runs: the one asked for, else the one shown last on this phone, else the newest. */
export const shopShown = <T extends { slug: string }>(shops: readonly T[], asked = ""): T | undefined => shops.find((shop) => shop.slug === (asked || myShopHere())) ?? shops[0];

/** The shops kept on this phone (收藏), the last kept first: their addresses. */
export const keptShops = (): string[] => keptCards().map((card) => card.slug);
/** A kept shop as its card on the 我的 page shows it: what was known of it when it was kept (only its address, for the first ones kept). */
export interface KeptShop {
  slug: string;
  name?: string;
  kind?: ShopKind;
  logo?: string | null;
  color?: Color;
}
export const keptCards = (): KeptShop[] =>
  readJson<unknown[]>("tuan.kept", [])
    .map((one): KeptShop | null => (typeof one === "string" ? { slug: one } : one && typeof one === "object" && typeof (one as KeptShop).slug === "string" ? (one as KeptShop) : null))
    .filter((one): one is KeptShop => one !== null)
    .slice(0, 30);
/** Keep a shop (with what its card shows), or let it go: what's kept now. */
/** The coupons this phone claimed, by group buy (a coupon is used up here once an order has it). */
const claimedAll = (): Record<string, string[]> => {
  const all = readJson<Record<string, unknown>>("tuan.coupons", {});
  return Object.fromEntries(Object.entries(all && typeof all === "object" ? all : {}).map(([offerId, codes]) => [offerId, Array.isArray(codes) ? codes.filter((code): code is string => typeof code === "string") : []]));
};
export const claimedCoupons = (offerId: string): string[] => claimedAll()[offerId] ?? [];
export function claimCoupon(offerId: string, code: string, claim = true): string[] {
  const all = claimedAll();
  const now = [...new Set([...(all[offerId] ?? []).filter((one) => one !== code), ...(claim ? [code] : [])])].slice(-10);
  write("tuan.coupons", JSON.stringify({ ...all, [offerId]: now }));
  return now;
}
/** Every coupon this phone claimed (我的券), by group buy: the last 40 group buys with any. */
export const claimedEvery = (): { offerId: string; codes: string[] }[] =>
  Object.entries(claimedAll())
    .map(([offerId, codes]) => ({ offerId, codes: codes.filter((code) => CODE_RE.test(code)) }))
    .filter((one) => OFFER_RE.test(one.offerId) && one.codes.length)
    .slice(-40);
/**
 * A buyer's last answer lives only in this document. Key by the complete input (including
 * order tails). A pointer-down may finish before the page mounts: let that mount take the
 * fresh answer once. A cancelled tap mustn't suppress a refresh much later.
 */
function buyerRead<Args extends unknown[], T>(load: (...args: Args) => Promise<T>) {
  type Entry = { answer?: T; pending?: Promise<T>; freshUntil?: number };
  const cache = new Map<string, Entry>();
  function read(...args: Args) {
    const key = JSON.stringify(args);
    const entry = cache.get(key) ?? {};
    cache.set(key, entry);
    const fresh = (entry.freshUntil ?? 0) > Date.now();
    entry.freshUntil = undefined;
    if (entry.pending) return entry.pending;
    if (fresh && entry.answer !== undefined) return Promise.resolve(entry.answer);
    entry.pending = load(...args).then(answer => {
      entry.answer = answer;
      return answer;
    }, error => {
      entry.freshUntil = undefined;
      if (cache.get(key) === entry && (entry.answer === undefined || (error instanceof ApiFail && error.code === "notfound"))) cache.delete(key);
      throw error;
    }).finally(() => { entry.pending = undefined; });
    return entry.pending;
  }
  read.warm = (...args: Args) => {
    const request = read(...args);
    cache.get(JSON.stringify(args))!.freshUntil = Date.now() + 3000;
    return request;
  };
  read.kept = (...args: Args) => cache.get(JSON.stringify(args))?.answer ?? null;
  // An embedded response or the result of checkout also supplies the first read.
  read.seed = (answer: T, ...args: Args) => {
    cache.set(JSON.stringify(args), { answer, freshUntil: Date.now() + 3000 });
    return answer;
  };
  return read;
}

/** 为你推荐: goods this phone may like, from what it remembers (its orders with their last four, the shops and goods it kept). */
export const getForYou = buyerRead((input: { orders: { code: string; tail: string }[]; shops: string[]; goods: { offerId: string; itemId: string }[] }): Promise<ForYouPage> => ask("/foryou", { method: "POST", body: input }));
/** The coupons this phone claimed, as they stand now. */
export const lookCoupons = buyerRead((offers: { offerId: string; codes: string[] }[]): Promise<CouponsPage> => ask("/coupons/look", { method: "POST", body: { offers } }));
/** Let claimed coupons go (they can't be used any more): what's claimed then. */
export function dropClaimed(gone: { offerId: string; code: string }[]): { offerId: string; codes: string[] }[] {
  const all = claimedAll();
  for (const { offerId, code } of gone) {
    all[offerId] = (all[offerId] ?? []).filter((one) => one !== code);
    if (!all[offerId].length) delete all[offerId];
  }
  write("tuan.coupons", JSON.stringify(all));
  return claimedEvery();
}

/** A good this phone kept: where it is, and what it was called and cost then (to say when it gets cheaper). */
export interface KeptGood {
  offerId: string;
  itemId: string;
  name: string;
  photo: string | null;
  price: number;
  unit: Unit;
  at: number;
  /** sold out (or closed) when it was last looked at: its coming back is news */
  out?: boolean;
  /** when it was seen to be back, for 到货了 (BACK_MS) */
  back?: number;
}
const GOODS_KEPT_MAX = 60;
export const keptGoods = (): KeptGood[] =>
  readJson<unknown[]>("tuan.goods", [])
    .filter((one): one is KeptGood => !!one && typeof one === "object" && typeof (one as KeptGood).offerId === "string" && typeof (one as KeptGood).itemId === "string" && typeof (one as KeptGood).price === "number" && typeof (one as KeptGood).name === "string")
    .slice(0, GOODS_KEPT_MAX);
/** Keep a good on this phone, newest first, or let it go. */
export function keepGood(good: Omit<KeptGood, "at">, keep: boolean): KeptGood[] {
  const others = keptGoods().filter((one) => !(one.offerId === good.offerId && one.itemId === good.itemId));
  const kept = [...(keep ? [{ ...good, at: Date.now() }] : []), ...others].slice(0, GOODS_KEPT_MAX);
  write("tuan.goods", JSON.stringify(kept));
  return kept;
}
/** 到货告诉我 (T126): the goods this phone waits for, each with what it was given to take it back with. */
const waits = (): Record<string, string> => {
  const kept = readJson<Record<string, unknown>>("tuan.waits", {});
  return Object.fromEntries(Object.entries(kept).filter((one): one is [string, string] => typeof one[1] === "string").slice(-GOODS_KEPT_MAX));
};
export const waitHere = (offerId: string, itemId: string): string | undefined => waits()[`${offerId}:${itemId}`];
export function noteWait(offerId: string, itemId: string, token: string | null): void {
  const { [`${offerId}:${itemId}`]: _was, ...others } = waits();
  write("tuan.waits", JSON.stringify(token ? { ...others, [`${offerId}:${itemId}`]: token } : others));
}
export const askWait = (offerId: string, itemId: string, input: WaitInput): Promise<WaitState> => ask(`/offers/${offerId}/goods/${itemId}/wait`, { method: "POST", body: input });

/** 有位告诉我 (T128): a time this phone waits for at a shop that takes bookings, with what it was given to take it back with, and what 我的 says of it. */
export interface SeatHere extends SeatWanted {
  token: string;
  slug: string;
  shop: string;
  color: ShopLook["color"];
  what: string;
}
const SEATS_KEPT = 12;
/** …all of them, the soonest first; what's past isn't among them. */
export function seatsHere(now = Date.now()): SeatHere[] {
  const today = vancouverDay(now - 6 * 3_600_000);
  return readJson<unknown[]>("tuan.seats", [])
    .filter((one): one is SeatHere => !!one && typeof one === "object" && typeof (one as SeatHere).token === "string" && typeof (one as SeatHere).slug === "string" && typeof (one as SeatHere).day === "string" && typeof (one as SeatHere).minutes === "number")
    .filter(({ at, day }) => (at === null ? day >= today : at > now))
    .sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : (a.at ?? 0) - (b.at ?? 0)));
}
const writeSeats = (seats: SeatHere[]) => write("tuan.seats", JSON.stringify(seats.slice(-SEATS_KEPT)));
export const noteSeat = (one: SeatHere): void => writeSeats([...seatsHere(), one]);
/** Waits for these no more: forgotten here, and the shop's board hears of it. */
export function leaveSeats(which: (one: SeatHere) => boolean): void {
  const left = seatsHere().filter(which);
  if (!left.length) return;
  writeSeats(seatsHere().filter((one) => !which(one)));
  void askSeat(left[0].slug, { do: "off", tokens: left.map((one) => one.token) }).catch(() => undefined);
}
export const askSeat = (slug: string, input: SeatAsk): Promise<WaitState> => ask(`/shops/${slug}/booking/wait`, { method: "POST", body: input });
export const lookSeats = (tokens: string[]): Promise<SeatsPage> => ask("/seats", { method: "POST", body: { tokens } });

/** The goods this phone kept, as they stand now. */
export const lookGoods = buyerRead((goods: { offerId: string; itemId: string }[]): Promise<LookPage> => ask("/goods/look", { method: "POST", body: { goods } }));
/** How long a good back in stock says 到货了: three days from when it was seen back. */
export const BACK_MS = 3 * 86_400_000;
/**
 * The kept goods once looked at (`looked`: as lookGoods gave them, in the same order): one that was
 * out and can be had now came back (noted when, for 到货了); one that can't be had now is out.
 */
export function markLooked(looked: LookPage["goods"], now = Date.now()): KeptGood[] {
  const goods = keptGoods();
  const marked = goods.map((good, at) => {
    const seen = looked[at];
    if (!seen) return good;
    if (!seen.left) return { ...good, out: true, back: undefined };
    return good.out ? { ...good, out: false, back: now } : good.back && now - good.back > BACK_MS ? { ...good, back: undefined } : good;
  });
  write("tuan.goods", JSON.stringify(marked));
  return marked;
}
/** What's new at the shops this phone kept. */
export const shopNews = buyerRead((slugs: string[]): Promise<NewsPage> => ask("/shops/news", { method: "POST", body: { slugs } }));

export function keepShop(slug: string, keep: boolean, card: Omit<KeptShop, "slug"> = {}): string[] {
  const kept = [...(keep ? [{ ...card, slug }] : []), ...keptCards().filter((one) => one.slug !== slug)].slice(0, 30);
  write("tuan.kept", JSON.stringify(kept));
  return kept.map((one) => one.slug);
}

/** A cart: how much of each item, in thousandths of its unit. */
export type Cart = Record<string, number>;
type CartItem = Pick<OfferPage["items"][number], "id" | "left" | "perBuyer" | "least" | "step" | "daily">;

/** The most of an item this buyer can take: what's left (plus what their own order already holds), or all there is of it for a day (每天最多做几份, T156), the limit per buyer, 99. */
export function most(item: CartItem, held: number): number {
  let max = QTY_MAX;
  if (item.left !== null) max = Math.min(max, item.left + held);
  else if (item.daily) max = Math.min(max, item.daily);
  if (item.perBuyer !== null) max = Math.min(max, item.perBuyer);
  return Math.floor(max / item.step) * item.step;
}
/** An amount as it can be ordered: whole steps, no more than `most`, and nothing at all under the item's least. */
export function settle(item: CartItem, qty: number, held: number): number {
  const fit = Math.min(most(item, held), Math.round(qty / item.step) * item.step);
  return fit < item.least ? 0 : fit;
}

export function mergeCart(cart: Cart, added: Cart, items: CartItem[], held = new Map<string, number>()): Cart {
  const fit: Cart = {};
  for (const item of items) {
    const qty = settle(item, (cart[item.id] ?? 0) + (added[item.id] ?? 0), held.get(item.id) ?? 0);
    if (qty > 0) fit[item.id] = qty;
  }
  return fit;
}

// A one-time handoff to the goods page in this tab. Never put an unconfirmed order in the saved cart.
export type AgainLines = Pick<OrderPage["order"]["lines"][number], "itemId" | "name" | "price" | "qty" | "unit" | "meal">[];
export function previewCart(offerId: string, lines: AgainLines): void {
  sessionStorage.setItem("tuan.again", JSON.stringify({ offerId, lines }));
}
export function takePreview(offerId: string): AgainLines | null {
  try {
    const raw = sessionStorage.getItem("tuan.again");
    sessionStorage.removeItem("tuan.again");
    const saved = raw && JSON.parse(raw);
    return saved?.offerId === offerId && Array.isArray(saved.lines) ? saved.lines : null;
  } catch {
    return null;
  }
}

/** …its goods where they are on this list: an order of the group buy before this one (每周都开, T154) is known by their names. */
export const linesHere = (lines: AgainLines, items: readonly PublicItem[]): AgainLines =>
  lines.map((line) => (items.some((item) => item.id === line.itemId) ? line : { ...line, itemId: items.find((item) => fullName(item) === line.name && item.unit === line.unit)?.id ?? line.itemId }));

export const savedCart = (offerId: string): Cart => readJson<Cart>(`tuan.cart.${offerId}`, {});
/** Every cart on this phone with something in it (a group buy's, a shop's own goods'): its group buy's id, and the cart. */
export function allCarts(): { offerId: string; cart: Cart }[] {
  const names = new Set(memory.keys());
  try {
    for (let at = 0; at < localStorage.length; at++) names.add(localStorage.key(at) ?? "");
  } catch {
    // (a phone that keeps nothing: this visit's carts alone)
  }
  return [...names]
    .filter((name) => name.startsWith("tuan.cart."))
    .map((name) => ({ offerId: name.slice("tuan.cart.".length), cart: readJson<Cart>(name, {}) }))
    .filter(({ offerId, cart }) => OFFER_RE.test(offerId) && Object.values(cart).some((qty) => typeof qty === "number" && qty > 0));
}
export function saveCart(offerId: string, cart: Cart): void {
  if (Object.keys(cart).length > LINES_MAX) return;
  write(`tuan.cart.${offerId}`, JSON.stringify(cart));
  for (const hear of heedful) hear(offerId);
}
/** How many different goods are in this phone's carts, all together. */
export const goodsInCarts = (): number => allCarts().reduce((sum, { cart }) => sum + Object.values(cart).filter((qty) => qty > 0).length, 0);
/** Whoever shows a cart hears of each change to one on this phone, whose it is, or null: any of them (changed in another tab, or while this page was away). Returns how to stop. */
const heedful = new Set<(offerId: string | null) => void>();
const elsewhere = ({ key }: StorageEvent) => (key === null || key.startsWith("tuan.cart.")) && heedful.forEach((hear) => hear(null));
const cameBack = ({ persisted }: PageTransitionEvent) => persisted && heedful.forEach((hear) => hear(null));
export function hearCarts(hear: (offerId: string | null) => void): () => void {
  addEventListener("storage", elsewhere);
  addEventListener("pageshow", cameBack);
  heedful.add(hear);
  return () => void heedful.delete(hear);
}

/** The buyer may have gone back and added more while the order was on its way. */
export function removeOrdered(offerId: string, lines: readonly { itemId: string; qty: number }[]): void {
  const cart = savedCart(offerId);
  for (const { itemId, qty } of lines) {
    if (cart[itemId] > qty) cart[itemId] -= qty;
    else delete cart[itemId];
  }
  saveCart(offerId, cart);
}

/** What was last typed at checkout, to save typing it again. */
export interface Me {
  name: string;
  phone: string;
  wechat: string;
  /** the way last chosen: pickup, delivery, or by post */
  how: How | "post" | "";
  address: string;
  /** the pickup point last chosen, by its name (a merchant's group buys name the same places alike) */
  pickup: string;
}
export const savedMe = (): Me => ({ name: "", phone: "", wechat: "", how: "", address: "", pickup: "", ...readJson<Partial<Me>>("tuan.me", {}) });
export const saveMe = (me: Me): void => write("tuan.me", JSON.stringify(me));

/** A group buy a merchant is still writing for a shop, kept on this phone until it's sent: a form this long shouldn't be lost to a phone call. */
export function savedDraft<T extends object>(slug: string): T | null {
  const kept = readJson<Record<string, unknown>>(`tuan.new.${slug}`, {});
  return Object.keys(kept).length ? (kept as T) : null;
}
export const saveDraft = (slug: string, draft: object): void => write(`tuan.new.${slug}`, JSON.stringify(draft));
export function dropDraft(slug: string): void {
  forget(`tuan.new.${slug}`);
}
// Bind to the account and this sign-in without putting an email or bearer token in a key.
const APPLY = "tuan.apply.";
export async function applyKey(email: string): Promise<string> {
  const token = session();
  if (!token) return "";
  try {
    const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(JSON.stringify([email, token])));
    return token === session() ? APPLY + Array.from(new Uint8Array(digest)).join(".") : "";
  } catch {
    return ""; // The form still works without local drafts.
  }
}
export function savedApply<T extends object>(key: string): T | null {
  return key ? readJson<T>(key, {} as T) : null;
}
export const saveApply = (key: string, draft: object): void => {
  if (key && session()) write(key, JSON.stringify(draft));
};
export const dropApply = (key: string): void => {
  if (key) forget(key);
};

export function clearApplyDrafts(): void {
  for (const key of memory.keys()) if (key.startsWith(APPLY)) forget(key);
  try {
    for (const key of Object.keys(localStorage)) if (key.startsWith(APPLY)) forget(key);
  } catch {
    // Storage is unavailable.
  }
}
function forget(name: string): void {
  memory.delete(name);
  try {
    localStorage.removeItem(name);
  } catch {
    // private mode: there was nothing kept
  }
}

/** An order placed from this phone. */
export interface Mine {
  code: string;
  /** the last four digits of the phone number it was placed with: they open it */
  tail: string;
  offerId: string;
  title: string;
  shop: string;
  at: number;
  /** where it stood when last looked at (T78): its ticket is drawn at once, with no network too */
  card?: MineCard;
}
export function myOrders(): Mine[] {
  return readJson<Mine[]>("tuan.orders", []).filter((o) => o && typeof o.code === "string" && typeof o.tail === "string");
}
/** An order just placed, or opened: newest first, thirty at most. */
export function rememberOrder(page: OrderPage, tail: string): void {
  const { order, offer, shop, point, rule } = page;
  const post = rule?.kind === "post";
  const card: MineCard = {
    code: order.code,
    offerId: offer.id,
    title: offer.kind === "store" ? "" : offer.title,
    store: offer.kind === "store",
    shop: { slug: shop.slug, name: shop.name, color: shop.color ?? "amber", logo: shop.logo ?? null },
    status: order.status,
    picked: order.picked,
    how: order.how === "pickup" ? "pickup" : post ? "post" : "delivery",
    place: (order.how === "pickup" ? point?.name : rule?.label) ?? "",
    arrived: offer.arrived !== null,
    due: dueOf(order),
    pieces: piecesOf(order.lines),
    createdAt: order.createdAt,
    stars: page.review?.stars ?? null,
    mayReview: page.mayReview ?? false,
    open: offer.state === "open",
    slot: order.slot,
  };
  const mine: Mine = { code: order.code, tail, offerId: offer.id, title: offer.title, shop: shop.name, at: order.createdAt, card };
  write("tuan.orders", JSON.stringify([mine, ...myOrders().filter((o) => o.code !== mine.code)].slice(0, 30)));
}
/** The orders of the account signed in here that this phone hasn't got (placed from another one): kept with its own, newest first. True when there were any. */
export function keepAccountOrders(orders: AccountOrders["orders"]): boolean {
  const mine = myOrders();
  const fresh = orders.filter((order) => !mine.some((one) => one.code === order.code));
  if (!fresh.length) return false;
  const all = [...mine, ...fresh].sort((a, b) => b.at - a.at).slice(0, 30);
  write("tuan.orders", JSON.stringify(all));
  return fresh.some((order) => all.includes(order));
}
/** Where this phone's orders stand, as just asked, kept with each. */
export function keepStands(cards: readonly MineCard[]): void {
  const now = new Map(cards.map((card) => [card.code, card]));
  write("tuan.orders", JSON.stringify(myOrders().map((order) => ({ ...order, card: now.get(order.code) ?? order.card }))));
}
export const tailOf = (code: string): string | null => myOrders().find((o) => o.code === code)?.tail ?? null;

/** A key for one order, made once: sending the order twice makes one order. */
export function newKey(): string {
  let text = "";
  for (const byte of crypto.getRandomValues(new Uint8Array(18))) text += String.fromCharCode(byte);
  return btoa(text).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

// ---------- the server ----------

/** 商家的话 (T82): what a merchant wrote, in the other language, comes with the answers; a buyer's page hears of it here (src/client/saying.ts). */
let heard: (saying: Record<string, string> | undefined) => void = () => {};
export const hearSaying = (hear: typeof heard): void => {
  heard = hear;
};

/** An answer that wasn't the thing asked for; `network` when the server couldn't be reached at all. */
export class ApiFail extends Error {
  constructor(
    public readonly code: ApiError["error"] | "network",
    public readonly detail: Omit<ApiError, "error"> = {},
  ) {
    super(code);
  }
}

/**
 * The sign-in the site keeps on this phone once someone has signed in at changle.ca
 * (site/src/lib/api.ts). These pages are at the same address, so they share its storage: a
 * merchant signed in on the site is signed in here. Empty when nobody is.
 */
export function session(): string {
  // (示例店的商家后台: a tab looking at an example shop's back office sends its look instead, src/client/look.ts)
  const looking = lookingAt();
  if (looking) return lookToken(looking);
  try {
    return localStorage.getItem("changle.session") ?? "";
  } catch {
    return "";
  }
}

/** The buyer's own sign-in (下单先登录), or "": as `session`, without an example shop's look. */
function accountToken(): string {
  try {
    return localStorage.getItem("changle.session") ?? "";
  } catch {
    return "";
  }
}

/**
 * Where the site's own sign-in answers (the rooms server, site/worker: a code by email, then the
 * code checked; and a sign-in kept in its cookie). The site asks it at rooms.changle.ca; changle.ca's
 * own /api is the site's pages, which say no to a POST. On a test server (127.0.0.1) a page asks its
 * own address, where the tests answer for the site.
 */
export const accountServer = (): string => (/(^|\.)changle\.ca$/.test(location.hostname) ? "https://rooms.changle.ca" : "");

/**
 * No sign-in on this phone: Safari wipes a site's storage after a week away. The rooms server keeps
 * the sign-in in a cookie of its own too (site/worker/index.ts, `cs`), and gives it back, as the
 * site's pages ask it to (site/src/account/AccountContext.tsx), so a merchant signed in at changle.ca
 * needn't ask for a code again. Asked once as a merchant's page opens, for three seconds at most.
 */
export async function restoreSession(): Promise<void> {
  const server = accountServer();
  if (session() || !server) return;
  try {
    const got = await Promise.race([
      fetch(`${server}/api/auth/restore`, { method: "POST", credentials: "include", cache: "no-store" }).then((res) => (res.status === 200 ? (res.json() as Promise<{ token?: unknown }>) : null)),
      new Promise<null>((done) => setTimeout(() => done(null), 3000)),
    ]);
    if (got && typeof got.token === "string" && /^[A-Za-z0-9_-]{20,80}$/.test(got.token) && !session()) localStorage.setItem("changle.session", got.token);
  } catch {
    // (offline, or no storage: signed out, as it was)
  }
}

// Bind tab answers to this sign-in without copying a bearer token into session storage.
const pending = new Map<string, Promise<unknown>>();
/** 没变就不重读 (T104): each path's last whole answer, with the count of changes at its shops it's as of (`lookAgain`). */
const wholes = new Map<string, { rev: string; at: number; answer: object }>();
/** …and how long it's good for while nothing changes, for what the server works out from the clock (which tables are free now: the screen on the wall says little else); a group buy's orders have none of that. */
const wholeMs = (path: string): number => (path.startsWith("/my/offers/") ? 30 : path.endsWith("/screen") ? 1 : 2) * 60_000;

function clearAnswers(prefix = "") {
  for (const path of wholes.keys()) if (path.startsWith(prefix)) wholes.delete(path);
  for (const path of pending.keys()) if (path.startsWith(prefix)) pending.delete(path);
  forgetAnswers(prefix);
}

/** A short number worked out from a session at once: which one it is of, and not a way back to it. */
function markOf(token: string): string {
  let [a, b] = [0xdeadbeef, 0x41c6ce57];
  for (const letter of token) {
    const code = letter.charCodeAt(0);
    a = Math.imul(a ^ code, 2654435761);
    b = Math.imul(b ^ code, 1597334677);
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (4_294_967_296 * (2_097_151 & b) + (a >>> 0)).toString(36);
}
/**
 * Whether a merchant's page may be drawn before `prepareMerchant` is through (T107: with the first frame): "same", what
 * this tab keeps is this sign-in's; "new", it keeps nothing yet. Null: somebody else's, or nobody's; that waits.
 */
export function signedAsBefore(): "same" | "new" | null {
  const token = session();
  if (!token) return null;
  try {
    // (nothing at all: an older version may have left an answer that it didn't write down)
    if (sessionStorage.getItem("tuan.sign-in") === null) return Object.keys(sessionStorage).some((key) => key.startsWith("tuan.kept")) ? null : "new";
    return sessionStorage.getItem("tuan.signed") === markOf(token) ? "same" : null;
  } catch {
    return null;
  }
}

export async function prepareMerchant() {
  const token = session();
  const before = signedAsBefore();
  forget("tuan.apply"); // Never adopt an unowned draft from an older version.
  if (!token) clearApplyDrafts();
  try {
    const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
    const tag = Array.from(new Uint8Array(digest)).join(".");
    // (a tab that kept nothing has nothing to throw away, and what its page is asking for by now is this sign-in's)
    if (!token || (before !== "new" && sessionStorage.getItem("tuan.sign-in") !== tag)) clearAnswers();
    sessionStorage.setItem("tuan.sign-in", tag);
    sessionStorage.setItem("tuan.signed", markOf(token));
  } catch {
    clearAnswers();
  }
  addEventListener("storage", (event) => {
    if (event.key === "changle.session" || event.key === null) {
      clearApplyDrafts();
      clearAnswers();
      location.reload();
    }
  });
}

/**
 * 没变就不重读 (T104): a page that looks again and again sends the count of changes its last answer came with, and is told
 * only that nothing has changed since; whoever asked gets the whole answer either way, with the time it is now.
 * `whole`: told of an answer that did come whole.
 */
export async function lookAgain<T>(path: string, signedIn = false, whole: (answer: T) => void = () => {}): Promise<T> {
  const token = session();
  const had = wholes.get(path);
  const said = await ask<T | Same>(path, { signedIn, since: had && Date.now() - had.at < wholeMs(path) ? had.rev : undefined });
  if (had && typeof said === "object" && said !== null && "same" in said) return { ...had.answer, now: said.now } as T;
  const answer = said as T & { rev?: unknown };
  if (typeof answer?.rev === "string" && token === session()) wholes.set(path, { rev: answer.rev, at: Date.now(), answer });
  whole(answer);
  return answer;
}

/**
 * What a press on a link asked for (nav-my.ts), for three seconds: the page it opens takes it once, as a buyer's does
 * (`buyerRead`), rather than read the same again a moment later (T136: every page of 商家后台 was read twice).
 */
const pressed = new Map<string, number>();
let pressing = false;
export function asPressed<T>(read: () => T): T {
  pressing = true;
  try {
    return read();
  } finally {
    pressing = false;
  }
}

/** Pointer down and mount share one request. A write detaches older reads before they can refill the cache. */
export function merchant<T>(path: string, fresh = false): Promise<T> {
  const justRead = !fresh && (pressed.get(path) ?? 0) > Date.now();
  if (pressing) pressed.set(path, Date.now() + 3000);
  else pressed.delete(path);
  const underway = pending.get(path);
  if (!fresh && underway) return underway as Promise<T>;
  const answer = justRead ? keptAnswer<T>(path) : null;
  if (answer !== null) return Promise.resolve(answer);
  const token = session();
  // (one that's the same is kept already)
  const request = lookAgain<T>(path, true, (answer) => {
    if (pending.get(path) === request && token && token === session()) keep(path, answer);
  }).finally(() => {
    if (pending.get(path) === request) pending.delete(path);
  });
  pending.set(path, request);
  return request;
}

export async function ask<T>(path: string, init: { method?: "GET" | "POST"; body?: unknown; tail?: string; /** 送礼物: the key a gift's giver's phone made for it */ key?: string; signedIn?: boolean; /** with the buyer's own sign-in, if there is one */ account?: boolean; signal?: AbortSignal; kept?: () => void; /** the count of changes the page has already (`merchant`) */ since?: string } = {}): Promise<T> {
  // 示例店的商家后台 only looks: a change isn't even sent (the server would refuse it too)
  if (init.method === "POST" && init.signedIn && lookingAt()) throw new ApiFail("demo");
  let res: Response;
  try {
    res = await fetch(`${BASE}/api${path}`, {
      method: init.method ?? "GET",
      signal: init.signal,
      headers: {
        ...(init.body === undefined ? {} : { "content-type": "application/json" }),
        ...(init.tail ? { [TAIL_HEADER]: init.tail } : {}),
        ...(init.key ? { [KEY_HEADER]: init.key } : {}),
        // (a merchant's own pages only: a buyer's sign-in goes in a header of its own)
        ...(init.signedIn ? { authorization: `Bearer ${session()}` } : {}),
        ...(init.account && accountToken() ? { [ACCOUNT_HEADER]: accountToken() } : {}),
        ...(init.since ? { [SINCE_HEADER]: init.since } : {}),
      },
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
    });
  } catch {
    throw new ApiFail("network");
  }
  if (res.headers.get("x-tuan-kept")) init.kept?.();
  let data: unknown;
  try {
    data = await res.json();
  } catch {
    throw new ApiFail(res.ok ? "failed" : res.status === 429 ? "limit" : "failed");
  }
  if (init.signedIn && (res.status === 401 || res.status === 403 || res.status === 404)) clearAnswers();
  if (!res.ok) {
    const { error, ...detail } = data as ApiError;
    throw new ApiFail(error ?? "failed", detail);
  }
  heard((data as Worded | null)?.saying);
  // A single order can change home, the offer, customers, reports, payments and growth.
  // The write URL need not identify its shop. Drop all related merchant answers together.
  if (init.signedIn && init.method === "POST") {
    if (/^\/my\/shops\/[^/]+\/(gifts|customers\/)/.test(path)) {
      clearAnswers(path.split("/").slice(0, 4).join("/"));
      clearAnswers("/my/offers/");
    } else {
      clearAnswers();
    }
  }
  return data as T;
}

/** Where a picture of the goods is: the one to look at, or the small square one for the list. */
/** A picture's address: the large copy (false), the small square (true), or the medium one for cards and tiles ("m", T61). */
export const photoUrl = (id: string, small: boolean | "m"): string => `${BASE}/img/${id}${small === true ? "/s" : small === "m" ? "/m" : ""}`;

export const getOffer = buyerRead((offerId: string): Promise<OfferPage> => ask(`/offers/${offerId}`));
/**
 * What the server sent inside the page itself (src/server/worker.ts `boot`), if it's what `path`
 * would answer: read once, so the page is drawn whole the moment it opens; null to ask as before.
 */
export function booted<T>(path: string): T | null {
  const el = document.getElementById("boot");
  if (!el) return null;
  el.remove();
  try {
    const sent = JSON.parse(el.textContent ?? "") as { path?: unknown; data?: unknown };
    if (sent.path !== path || !sent.data || typeof sent.data !== "object") return null;
    heard((sent.data as Worded).saying);
    return sent.data as T;
  } catch {
    return null;
  }
}
/** What a good's own page shows besides its group buy: what buyers who had it say, and its shop's stars. */
/** A good's own page's talk; with this phone's word for itself, its own questions waiting (商品问答). */
export const getGood = buyerRead((offerId: string, itemId: string): Promise<GoodTalk> => ask(`/offers/${offerId}/goods/${itemId}?asker=${voterId()}`));
/** 商品问答: a question about a good, from this phone. */
export const askQuestion = (offerId: string, itemId: string, words: string): Promise<PublicQuestion> => ask(`/offers/${offerId}/goods/${itemId}/questions`, { method: "POST", body: { words, asker: voterId() } });
/** 商品问答: the buyer answers, from their order (its last four), a question about one of its goods: their order's page again. */
export const answerQuestion = (code: string, tail: string, question: string, words: string): Promise<OrderPage> => ask(`/orders/${code}/answers`, { method: "POST", body: { question, words }, tail });
/** 订单有问题: say what went wrong with an order in their hands (its pictures sent first, as a review's); the order's page again. */
export const raiseIssue = (code: string, tail: string, issue: NewIssue): Promise<OrderPage> => ask(`/orders/${code}/issue`, { method: "POST", body: issue, tail });
/** 订单留言 (T144): what's written on an order, which its shop's part of is seen by that; and a message to the shop (a ready line, or words). */
export const getTalk = (code: string, tail: string): Promise<TalkPage> => ask(`/orders/${code}/talk`, { tail });
export const sendTalk = (code: string, tail: string, note: { ready: ReadyLine } | { words: string }): Promise<TalkPage> => ask(`/orders/${code}/talk`, { method: "POST", body: note, tail });
/** 我到了: its buyer is at the pickup point, with a line on how to find them ("" for none). */
export const sayHere = (code: string, tail: string, note: string): Promise<OrderPage> => ask(`/orders/${code}/here`, { method: "POST", body: { note }, tail });
/** A shop's own page. */
export const getShopGoods = buyerRead((slug: string, params: Record<string, string>): Promise<ShopGoods> =>
  ask(`/shops/${slug}/goods?${new URLSearchParams(params)}`));
/** (`given`: what 帮人开店's link says after its address, where it's one got ready for somebody: "take=<key>") */
export const getShop = buyerRead((slug: string, given?: string): Promise<ShopPage> => ask(`/shops/${slug}${given ? `?${given}` : ""}`));
/** Stable argument order for buyerRead, including prefetch and Back.
 * No filters keeps the same cache key as the embedded home page. */
export function pickupArgs({ day, area, method }: PickupFilter): [] | [string] {
  const params = new URLSearchParams();
  if (day) params.set("day", day);
  if (area) params.set("area", area);
  if (method) params.set("method", method);
  const query = params.toString();
  return query ? [query] : [];
}

export const getHome = buyerRead((filters = ""): Promise<HomePage> => ask(filters ? `/home?${filters}` : "/home"));
/** 全部商品's addresses (T129): one kind of shop's, or every one's; what home's day, area and way leave (`pickupArgs`); from the `from`th on. Written one way, so that a page is kept under one name. */
export const goodsQuery = (kind: string | null, filters = "", from = 0): string => [kind ? `kind=${kind}` : "", filters, from ? `from=${from}` : ""].filter(Boolean).join("&");
const goodsAt = new Map<string, number>();
export const getGoods = buyerRead((query: string): Promise<GoodsPage> =>
  ask<GoodsPage>(query ? `/goods?${query}` : "/goods").then((page) => {
    goodsAt.set(query, Date.now());
    return page;
  }));
/** When a page of them was read (0: not in this document). */
export const goodsRead = (query: string): number => goodsAt.get(query) ?? 0;
/** Goods found by what's typed on home, at the shops shown there. */
export const searchGoods = buyerRead((q: string, filters = ""): Promise<SearchPage> => ask(`/search?q=${encodeURIComponent(q)}${filters ? "&" + filters : ""}`));
export const searchAlso = buyerRead((q: string): Promise<AlsoPage> => ask(`/search/also?q=${encodeURIComponent(q)}`));

/** What this phone searched for on home, newest first, a few. */
const SEARCHES_MAX = 8;
export const recentSearches = (): string[] => readJson<unknown[]>("tuan.searches", []).filter((one): one is string => typeof one === "string" && one.length > 0).slice(0, SEARCHES_MAX);
export function rememberSearch(q: string): string[] {
  const kept = [q, ...recentSearches().filter((one) => one !== q)].slice(0, SEARCHES_MAX);
  write("tuan.searches", JSON.stringify(kept));
  return kept;
}
export const forgetSearches = (): void => forget("tuan.searches");
/** 热门 15 (ui/Top.tsx): this phone's own order of the row, a number made once. */
export function topSeed(): string {
  let seed = read("tuan.top.seed");
  if (!seed) write("tuan.top.seed", (seed = newKey()));
  return seed;
}
/** The goods opened from there, by group buy and name, and when: an order within a day of it came of it. */
const TOP_MS = 86_400_000;
const topOpened = (): Record<string, number> => Object.fromEntries(Object.entries(readJson<Record<string, number>>("tuan.top.opened", {})).filter(([, at]) => typeof at === "number" && Date.now() - at < TOP_MS));
export function cameByTop(offerId: string, name: string): void {
  write("tuan.top.opened", JSON.stringify({ ...topOpened(), [`${offerId} ${name}`]: Date.now() }));
}
/** Of these goods in an order, the ones that came of it. */
export const fromTop = (offerId: string, goods: readonly { id: string; name: string }[]): string[] => {
  const opened = topOpened();
  return goods.filter((good) => opened[`${offerId} ${good.name}`]).map((good) => good.id);
};
/** Keep only a digest and the key while the answer is uncertain, across checkout remounts: the same thing sent again is sent under the same key. */
async function sentOnce<T>(name: string, contents: object, fresh: string, send: (body: object) => Promise<T>): Promise<T> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(JSON.stringify(contents)));
  const fingerprint = btoa(String.fromCharCode(...new Uint8Array(digest, 0, 16)));
  const pending = readJson<Partial<{ key: string; fingerprint: string; at: number }>>(name, {});
  const now = Date.now();
  const reuse = pending.fingerprint === fingerprint && typeof pending.key === "string" && /^[A-Za-z0-9_-]{24}$/.test(pending.key)
    && typeof pending.at === "number" && pending.at <= now && now - pending.at < 30 * 60_000;
  const key = reuse ? pending.key : fresh;
  const sent = JSON.stringify({ key, fingerprint, at: reuse ? pending.at : now });
  write(name, sent);
  const answer = await send({ ...contents, key });
  // A late answer mustn't clear a newer checkout's key.
  if (read(name) === sent) forget(name);
  return answer;
}
const tidied = (order: Omit<OrderInput, "quote" | "how"> | PresentInput) => ({ ...order, key: undefined, name: order.name.trim(), wechat: order.wechat?.trim() });
export const placeOrder = (offerId: string, order: OrderInput): Promise<OrderPage> =>
  sentOnce(`tuan.pending.${offerId}`, { ...tidied(order), address: order.address?.trim() }, order.key, (body) => ask<OrderPage>(`/offers/${offerId}/orders`, { method: "POST", body, account: true }));

// ---------- 送礼物 (T158) ----------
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
/** The orders of the account signed in on this phone, placed from any phone; the ones placed here before signing in join them. */
export const accountOrders = (): Promise<AccountOrders> => ask("/orders/account", { method: "POST", body: { orders: myOrders().map(({ code, tail }) => ({ code, tail })) }, account: true });
/** A code typed at checkout: what it takes off, from how much goods (checked again as the order goes in). */
export const checkCode = (offerId: string, code: string, phone: string): Promise<CodeCheck> => ask(`/offers/${offerId}/code`, { method: "POST", body: { code, phone } });

// Checkout hands the order to the next page in this document only. Its last four are
// part of the key, including on Back and when the same code is opened with another number.
export function handOver(page: OrderPage) {
  getOrderHere.seed({ page, kept: false }, page.order.code, page.order.tail);
}
export const getOrder = async (code: string, tail: string) => (await getOrderHere(code, tail)).page;
// 手机推送 (src/server/push.ts): the Worker's public key, and a phone asking to be told, or not any more
export const getPushKey = (): Promise<PushKey> => ask("/push");
export const setMyPush = (input: PushInput): Promise<PushState> => ask("/my/push", { method: "POST", body: input, signedIn: true });
export const setOrderPush = (code: string, tail: string, input: PushInput): Promise<PushState> => ask(`/orders/${code}/push`, { method: "POST", body: input, tail });
export const setMinePush = (input: PushInput & { orders: { code: string; tail: string }[] }): Promise<PushState> => ask("/orders/push", { method: "POST", body: input });
export const setGoodsPush = (input: PushInput & { goods: { offerId: string; itemId: string }[] }): Promise<PushState> => ask("/goods/push", { method: "POST", body: input });
export const setShopsPush = (input: PushInput & { shops: string[] }): Promise<PushState> => ask("/shops/push", { method: "POST", body: input });
/** 加到日历: a group buy's opening as a calendar file, in this language (the phone's calendar takes it from the link). */
export const opensIcsUrl = (offerId: string, lang: string): string => `${BASE}/api/offers/${offerId}/opens.ics?lang=${lang}`;
/** 加到日历 (T110): when something's to be picked up at a shop (or brought), or the day it's made for; `point`: which of its places. */
export const pickupIcsUrl = (slug: string, when: { at: number; end: number } | { day: string }, how: "pickup" | "delivery", point: string, lang: string): string =>
  `${BASE}/api/shops/${slug}/pickup.ics?${"day" in when ? `day=${when.day}` : `at=${when.at}&end=${when.end}`}&how=${how}${point ? `&point=${encodeURIComponent(point)}` : ""}&lang=${lang}`;
/** 开团提醒我: this phone is told when a group buy put up ahead opens, or not any more (off: it wasn't kept, having opened meanwhile). */
export const setOpensPush = (offerId: string, input: PushInput): Promise<PushState> => ask(`/offers/${offerId}/push`, { method: "POST", body: input });
/** An order, and whether it's the copy this phone kept (no network: src/client/sw.js), as it was when last opened. */
export const getOrderHere = buyerRead(async (code: string, tail: string) => {
  let kept = false;
  const page = await ask<OrderPage>(`/orders/${code}`, { tail, kept: () => (kept = true) });
  return { page, kept };
});
export const changeOrder = (code: string, tail: string, order: OrderInput): Promise<OrderPage> => ask(`/orders/${code}`, { method: "POST", body: order, tail });
export const cancelOrder = (code: string, tail: string): Promise<OrderPage> => ask(`/orders/${code}/cancel`, { method: "POST", body: {}, tail });
/** The buyer reviews their order, once it's in their hands (src/engine/review.ts): their order's page, with the review. */
export const reviewOrder = (code: string, tail: string, review: { stars: number; words: string; photos: string[] }): Promise<OrderPage> => ask(`/orders/${code}/review`, { method: "POST", body: review, tail });
/** A shop's reviews, a page at a time: the newest first after `before`; or (有用) the most helpful first after `skip` of them. */
export const getShopReviews = (slug: string, after: { before: number } | { skip: number }, shots = false): Promise<ReviewsPage> =>
  ask(`/shops/${slug}/reviews?${"skip" in after ? `sort=helpful&skip=${after.skip}` : `before=${after.before}`}${shots ? "&photos=1" : ""}`);

// ---------- 在线预约 (T80) ----------
/** What can be booked at a shop and what's taken, for its page to book on. */
export const getBook = buyerRead((slug: string): Promise<BookPage> => ask(`/shops/${slug}/booking`));
export const getBooking = buyerRead((code: string, tail: string): Promise<BookingPage> => ask(`/bookings/${code}`, { tail }));
export const setBookingPush = (code: string, tail: string, input: PushInput): Promise<PushState> => ask(`/bookings/${code}/push`, { method: "POST", body: input, tail });
export const lookBookings = buyerRead((bookings: { code: string; tail: string }[]): Promise<MyBookingsPage> => ask("/bookings/mine", { method: "POST", body: { bookings } }));

/** This phone's bookings: each with the last four it opens with, and its ticket as last known. */
export interface HeldBooking {
  code: string;
  tail: string;
  card: BookingCard;
}
export const BOOKINGS_KEPT = 20;
export const myBookings = (): HeldBooking[] => readJson<HeldBooking[]>("tuan.bookings", []).filter((one) => one && typeof one.code === "string" && typeof one.tail === "string" && typeof one.card?.at === "number");
export const bookingTail = (code: string): string | null => myBookings().find((one) => one.code === code)?.tail ?? null;
export function keepBookings(cards: readonly BookingCard[]): void {
  const now = new Map(cards.map((card) => [card.code, card]));
  write("tuan.bookings", JSON.stringify(myBookings().map((one) => ({ ...one, card: now.get(one.code) ?? one.card }))));
}

// ---------- 排队等位 (T85) ----------
/** A number in a shop's line, as it stands. */
export const getNumber = buyerRead((code: string, tail: string): Promise<LinePage> => ask(`/line/${code}`, { tail }));
export const setLinePush = (code: string, tail: string, input: PushInput): Promise<PushState> => ask(`/line/${code}/push`, { method: "POST", body: input, tail });
/** This phone's numbers: each with the last four it opens with, and how it stood when last looked at. */
export interface HeldNumber {
  code: string;
  tail: string;
  no: number;
  what: string;
  status: LineStatus;
  ahead: number;
  /** when it was taken */
  at: number;
  shop: { slug: string; name: string; color: Color; logo: string | null };
}
const NUMBERS_KEPT = 5;
/** A number is one evening's. */
const NUMBER_LASTS = 16 * 3_600_000;
export const myNumbers = (): HeldNumber[] => readJson<HeldNumber[]>("tuan.line", []).filter((one) => one && typeof one.code === "string" && typeof one.tail === "string" && typeof one.no === "number" && typeof one.shop?.slug === "string" && Date.now() - one.at < NUMBER_LASTS);
/** The ones still waiting, or called and not seated yet. */
export const numbersNow = (): HeldNumber[] => myNumbers().filter((one) => one.status === "waiting" || one.status === "called");
export const numberTail = (code: string): string | null => myNumbers().find((one) => one.code === code)?.tail ?? null;
/** Taken, or looked at again: kept as it stands. */
export function rememberNumber({ ticket, shop, ahead, over }: LinePage): void {
  const { code, tail, no, what, createdAt } = ticket;
  const mine: HeldNumber = { code, tail, no, what, status: over ? "gone" : ticket.status, ahead, at: createdAt, shop: { slug: shop.slug, name: shop.name, color: shop.color, logo: shop.logo } };
  write("tuan.line", JSON.stringify([mine, ...myNumbers().filter((one) => one.code !== code)].slice(0, NUMBERS_KEPT)));
  dispatchEvent(new Event(LINE_MOVED));
}
/** Said on the page when one of this phone's numbers has moved (ui/BookCard.tsx draws them, ui/LineWatch.tsx looks at them). */
export const LINE_MOVED = "tuan-line";

// ---------- 定制 (T83) ----------
/** What a shop makes to order, and the days one can be had. */
export const getCustomOffer = buyerRead((slug: string): Promise<CustomOffer> => ask(`/shops/${slug}/custom`));
/** (`lang`: an example shop answers by itself, in the reader's language) */
export const getCustom = buyerRead((code: string, tail: string, lang: string): Promise<CustomPage> => ask(`/customs/${code}?lang=${lang}`, { tail }));
export const setCustomPush = (code: string, tail: string, input: PushInput): Promise<PushState> => ask(`/customs/${code}/push`, { method: "POST", body: input, tail });
export const lookCustoms = buyerRead((customs: { code: string; tail: string }[]): Promise<MyCustomsPage> => ask("/customs/mine", { method: "POST", body: { customs } }));

/** This phone's: each with the last four it opens with, and its ticket as last known. */
export interface HeldCustom {
  code: string;
  tail: string;
  card: CustomCard;
}
export const CUSTOMS_KEPT = 20;
export const myCustoms = (): HeldCustom[] => readJson<HeldCustom[]>("tuan.customs", []).filter((one) => one && typeof one.code === "string" && typeof one.tail === "string" && typeof one.card?.day === "string");
export const customTail = (code: string): string | null => myCustoms().find((one) => one.code === code)?.tail ?? null;
export function keepCustoms(cards: readonly CustomCard[]): void {
  const now = new Map(cards.map((card) => [card.code, card]));
  write("tuan.customs", JSON.stringify(myCustoms().map((one) => ({ ...one, card: now.get(one.code) ?? one.card }))));
}


/** 有用: this phone's word for itself (made once, kept); the reviews it said helped it; the ones written on it. */
export function voterId(): string {
  const kept = read("tuan.voter");
  if (kept && /^[a-z0-9]{16,32}$/.test(kept)) return kept;
  const made = Array.from(crypto.getRandomValues(new Uint8Array(12)), (byte) => (byte % 36).toString(36)).join("") + Date.now().toString(36).slice(-4);
  write("tuan.voter", made);
  return made;
}
const VOTES_KEPT = 500;
export const votedHelpful = (): string[] => readJson<string[]>("tuan.helpful", []).filter((ref) => typeof ref === "string");
export const keepVote = (ref: string, on: boolean): void => write("tuan.helpful", JSON.stringify([...(on ? [ref] : []), ...votedHelpful().filter((one) => one !== ref)].slice(0, VOTES_KEPT)));
export const reviewedHere = (): string[] => readJson<string[]>("tuan.reviewed", []).filter((ref) => typeof ref === "string");
export const keepReviewed = (ref: string): void => {
  if (!reviewedHere().includes(ref)) write("tuan.reviewed", JSON.stringify([ref, ...reviewedHere()].slice(0, VOTES_KEPT)));
};
export const voteHelpful = (ref: string, on: boolean): Promise<HelpfulState> => ask(`/reviews/${ref}/helpful`, { method: "POST", body: { voter: voterId(), on } });
/** 拼单: whose link to a group buy this is (kept short), and how many ordered from it. */
export const getInvite = (offerId: string, ref: string): Promise<InviteCard> => ask(`/offers/${offerId}/invites/${ref}`);
/** 拼单: the friend's link each group buy was opened from on this phone (a week, till an order goes in from it); and this phone's own orders' links, which invite no one here. */
const FROM_MS = 7 * 86_400_000;
const FROMS_KEPT = 20;
type Froms = Record<string, { ref: string; at: number }>;
export const REF_RE = /^[0-9a-f]{12}$/;
export function fromOf(offerId: string): string | null {
  const kept = readJson<Froms>("tuan.from", {})[offerId];
  return kept && typeof kept.ref === "string" && REF_RE.test(kept.ref) && Date.now() - kept.at < FROM_MS && !myRefs().includes(kept.ref) ? kept.ref : null;
}
export function keepFrom(offerId: string, ref: string | null): void {
  const all = readJson<Froms>("tuan.from", {});
  if (ref) all[offerId] = { ref, at: Date.now() };
  else delete all[offerId];
  write("tuan.from", JSON.stringify(Object.fromEntries(Object.entries(all).sort(([, a], [, b]) => b.at - a.at).slice(0, FROMS_KEPT))));
}
/**
 * 订单从哪来: where this phone came in from on this visit (kept for the tab: sessionStorage), taken
 * as the visit starts, on a page reached from outside the tool: a poster's code (?from=poster), a
 * friend's 拼单 link (?from=<ref>), the tool's own home, opened in WeChat or in Xiaohongshu (their
 * browsers say so), or another way. Each group buy keeps the way it was first come to (a week), and
 * a new order in it says that one.
 */
const SOURCE_MS = 7 * 86_400_000;
const SOURCES_KEPT = 30;
type Sources = Record<string, { source: Source; at: number }>;
function sourceNow(home: boolean): Source {
  const from = new URLSearchParams(location.search).get("from");
  if (from === "poster") return "poster";
  if (from === "xhs") return "xhs";
  if (from && REF_RE.test(from)) return "friend";
  if (home) return "home";
  if (/MicroMessenger/i.test(navigator.userAgent)) return "wechat";
  if (/xhsdiscover|xiaohongshu/i.test(navigator.userAgent)) return "xhs";
  return "other";
}
/** At every buyer's page: a visit that starts here (not come to from one of the tool's own pages) notes its way in. `home`: this is the tool's home. */
export function noteEntry(home: boolean): void {
  try {
    const back = document.referrer ? new URL(document.referrer) : null;
    const within = back !== null && back.origin === location.origin && back.pathname.startsWith(BASE);
    if (within && sessionStorage.getItem("tuan.entry")) return;
    sessionStorage.setItem("tuan.entry", sourceNow(home));
  } catch {
    // (no storage: the group buy takes its way from its own address, as it opens)
  }
}
/** At a group buy's page: the way in that it keeps, if it has none from the last week yet. */
export function keepSource(offerId: string): void {
  const all = readJson<Sources>("tuan.sources", {});
  if (all[offerId] && Date.now() - all[offerId].at < SOURCE_MS) return;
  let entry: string | null = null;
  try {
    entry = sessionStorage.getItem("tuan.entry");
  } catch {
    // (as above)
  }
  all[offerId] = { source: (SOURCES as readonly (string | null)[]).includes(entry) ? (entry as Source) : sourceNow(false), at: Date.now() };
  write("tuan.sources", JSON.stringify(Object.fromEntries(Object.entries(all).sort(([, a], [, b]) => b.at - a.at).slice(0, SOURCES_KEPT))));
}
export function sourceOf(offerId: string): Source | null {
  const kept = readJson<Sources>("tuan.sources", {})[offerId];
  return kept && (SOURCES as readonly string[]).includes(kept.source) && Date.now() - kept.at < SOURCE_MS ? kept.source : null;
}
const MY_REFS_KEPT = 100;
export const myRefs = (): string[] => readJson<string[]>("tuan.myrefs", []).filter((ref) => typeof ref === "string");
export const keepMyRef = (ref: string): void => {
  if (!myRefs().includes(ref)) write("tuan.myrefs", JSON.stringify([ref, ...myRefs()].slice(0, MY_REFS_KEPT)));
};
/** This phone's orders, where each stands (the 我的 page): each with its last four. */
export const lookMine = buyerRead((orders: { code: string; tail: string }[]): Promise<MinePage> => ask("/orders/mine", { method: "POST", body: { orders } }));

// ---------- a merchant, signed in with their changle.ca account ----------

const STAFF = "tuan.staff";
/** Whether this phone has opened 商家后台 for a shop: track.ts counts nothing on it. */
export const staffPhone = (): boolean => read(STAFF) === "1";
/** 商家后台: what a merchant runs. A phone that opens it for a shop (its owner, a helper, the site's owner) is marked, so the shops' own visits stay out of 增长. */
export const getMy = (): Promise<MyHome> =>
  merchant<MyHome>("/my").then((home) => {
    write(STAFF, home.me.owner || home.shops.length ? "1" : "");
    return home;
  });
export const writeItem = (slug: string, body: { photo: string; note?: string; lang: "zh" | "en" }): Promise<AiItem> =>
  ask(`/my/shops/${slug}/ai/item`, { method: "POST", body, signedIn: true, signal: AbortSignal.timeout(20_000) });
export const writeXhs = (slug: string, input: XhsInput, draft: AiXhs): Promise<AiXhs> =>
  ask(`/my/shops/${slug}/ai/xhs`, { method: "POST", body: { input, draft }, signedIn: true });

/** What a shop says about itself, for its own people to change; and changing it. */
/** A shop's own goods, to order any day: the id of the ones there are, or of new empty ones. */
export const startStore = (slug: string): Promise<Made> => ask(`/my/shops/${slug}/store`, { method: "POST", body: {}, signedIn: true });
/** All of a shop's reviews, to answer them; answering one ({ reply }), or taking it down ({ hidden }, the site's owner). */
export const getMyReviews = (slug: string): Promise<{ reviews: MyReview[] }> => ask(`/my/shops/${slug}/reviews`, { signedIn: true });
/** 商品问答, for a shop's people: its questions; one answered ({ answer }) or hidden ({ hidden }); an answer hidden. */
export const getMyQuestions = (slug: string): Promise<QuestionsPage> => ask(`/my/shops/${slug}/questions`, { signedIn: true });
export const moveQuestion = (id: string, move: { answer?: string; hidden?: boolean }): Promise<QuestionsPage> => ask(`/my/questions/${id}`, { method: "POST", body: move, signedIn: true });
export const hideAnswer = (id: string, hidden: boolean): Promise<QuestionsPage> => ask(`/my/answers/${id}`, { method: "POST", body: { hidden }, signedIn: true });
export const answerReview = (code: string, move: { reply?: string; hidden?: boolean }): Promise<MyReview> => ask(`/my/reviews/${code}`, { method: "POST", body: move, signedIn: true });
export const getMyShop = (slug: string): Promise<MyShopPage> => merchant(`/my/shops/${slug}`);
/** 休息几天 (T112): the days a shop is away, and what stands for the days asked about; and set, or put off. */
export const getAway = (slug: string, from = "", until = ""): Promise<AwayPage> => ask(`/my/shops/${slug}/away${from ? `?from=${from}&until=${until}` : ""}`, { signedIn: true });
export const saveAway = (slug: string, days: Away | { off: true }): Promise<AwayPage> => ask(`/my/shops/${slug}/away`, { method: "POST", body: days, signedIn: true });
/** 现在有多少 (T126): what there is of a list's goods now; and as it was just counted. */
export const getStock = (offerId: string): Promise<StockPage> => ask(`/my/offers/${offerId}/stock`, { signedIn: true });
export const saveStock = (offerId: string, changes: StockChange[]): Promise<StockPage> => ask(`/my/offers/${offerId}/stock`, { method: "POST", body: { changes }, signedIn: true });
/** 成本 (T151): what a list's goods cost the shop, and as the merchant says now (`past`: for the orders before too). */
export const getCosts = (offerId: string): Promise<CostPage> => ask(`/my/offers/${offerId}/costs`, { signedIn: true });
export const saveCosts = (offerId: string, changes: CostChange[], past: boolean): Promise<CostPage> => ask(`/my/offers/${offerId}/costs`, { method: "POST", body: { changes, past }, signedIn: true });
/** 商家发券: the shop's buyers by choice, its sendings; and a sending. */
export const getMyGifts = (slug: string): Promise<GiftsPage> => ask(`/my/shops/${slug}/gifts`, { signedIn: true });
/** 顾客名单: a shop's customers, for its people. */
/** 中英对照 (T82): what a shop wrote and how it reads in the other language; and the shop's own wording for one of them ("": the translation's again). */
export const getWords = (slug: string): Promise<WordsPage> => merchant(`/my/shops/${slug}/words`);
export const saveWord = (slug: string, text: string, said: string): Promise<WordsPage> => ask(`/my/shops/${slug}/words`, { method: "POST", body: { text, said }, signedIn: true });
export const getMyCustomers = (slug: string): Promise<CustomersPage> => merchant(`/my/shops/${slug}/customers`);
/** The site's owner only (T135): what broke on people's phones and on the server. */
export const getFaults = (): Promise<FaultsPage> => ask("/owner/faults", { signedIn: true });
export const getOwnerTasks = (): Promise<OwnerTasks> => ask("/owner/tasks", { signedIn: true });
/** The site's owner only (T61): pictures still without a medium copy (up to 50 at a time), and how many in all. */
export const getMissingMedium = (): Promise<{ ids: string[]; left: number }> => ask("/owner/photos/medium", { signedIn: true });
/** The site's owner only (T75): the shops with health permits, the unchecked first. */
export const getPermitChecks = (): Promise<{ shops: PermitCheck[] }> => ask("/owner/permits", { signedIn: true });
/** The site's owner only (T75): a shop's health permits checked as read (stated `at`: 卫生许可 · 已核实), or the check taken back (null). */
export const checkPermit = (slug: string, at: number | null): Promise<{ ok: true }> => ask(`/owner/permits/${encodeURIComponent(slug)}`, { method: "POST", body: at === null ? { checked: false } : { checked: true, at }, signedIn: true });
/** The site's owner only (T61): a picture's medium copy, drawn on this phone from its large one. */
export async function sendMedium(id: string, medium: Blob): Promise<void> {
  let res: Response;
  try {
    res = await fetch(`${BASE}/api/owner/photos/${id}/medium`, { method: "POST", headers: { authorization: `Bearer ${session()}`, "content-type": medium.type }, body: medium });
  } catch {
    throw new ApiFail("network");
  }
  if (!res.ok) throw new ApiFail(((await res.json().catch(() => ({}))) as { error?: ApiError["error"] }).error ?? "failed");
}
/** 销售报表: a shop's sales a day, a week or a month at a time. */
export const getGrowth = (by: "week" | "month"): Promise<GrowthPage> => merchant(`/owner/growth?by=${by}`);
/** 推上热门 (src/server/top.ts): what a shop has at the top of home and may put there; putting a good there for some days; taking it down. */
export const getMyTop = (slug: string): Promise<TopPage> => merchant<TopPage>(`/my/shops/${slug}/top`);
export const putMyTop = (slug: string, offerId: string, itemId: string, days: readonly string[]): Promise<TopPut> => ask(`/my/shops/${slug}/top`, { method: "POST", body: { offerId, itemId, days }, signedIn: true });
export const takeMyTop = (slug: string, offerId: string, name: string, days: readonly string[]): Promise<TopPage> => ask(`/my/shops/${slug}/top/off`, { method: "POST", body: { offerId, name, days }, signedIn: true });
export const getMyReport = (slug: string, by: "day" | "week" | "month"): Promise<ReportPage> => merchant(`/my/shops/${slug}/report?by=${by}`);
/** 商家后台 · 订单 (T81): a shop's orders of the last 30 days, from all its group buys. */
export const deskPath = (slug: string): string => `/my/shops/${slug}/orders`;
export const getDesk = (slug: string): Promise<DeskPage> => merchant(deskPath(slug));
/** 记一单 (T146): the lists an order may be written into, and one of them written down. */
export const getWritable = (slug: string): Promise<WritePage> => ask(`/my/shops/${slug}/write`, { signedIn: true });
export const writeOrderDown = (offerId: string, input: WriteInput & { key: string }): Promise<Wrote> => ask(`/my/offers/${offerId}/write`, { method: "POST", body: input, signedIn: true });
/** 贴名单 (T147): who's in a list already. */
export const getWhoIsIn = (offerId: string): Promise<WhoIsIn> => ask(`/my/offers/${offerId}/write`, { signedIn: true });
/** 收款对账: a shop's recent orders, to match the bank's notices against on this phone. */
export const getMyPayments = (slug: string, fresh = false): Promise<PaymentsPage> => merchant(`/my/shops/${slug}/payments`, fresh);
/** 店员账号: helpers can be managed even without access to the rest of the shop's settings. */
export const getHelpers = (slug: string): Promise<HelpersPage> => merchant(`/my/shops/${slug}/helpers`);
export const moveHelper = (slug: string, what: "add" | "remove" | "rights", email: string, rights?: readonly Right[]): Promise<HelpersPage> => ask(`/my/shops/${slug}/helpers`, { method: "POST", body: { do: what, email, rights }, signedIn: true });
/** 顾客备注和标签: a customer's note and tags, kept (by their number's last ten digits). */
export const noteCustomer = (slug: string, key: string, note: CustomerNote): Promise<CustomerNote> => ask(`/my/shops/${slug}/customers`, { method: "POST", body: { ...note, phone: key }, signedIn: true });
export const sendMyGifts = (slug: string, terms: GiftTerms): Promise<GiftsPage> => ask(`/my/shops/${slug}/gifts`, { method: "POST", body: terms, signedIn: true });
/** 怎么收款、怎么找你 (T109): only these of what a shop says about itself, the rest as it is. */
export const saveTells = (slug: string, { pays, wechat, phone }: { pays: PayWays; wechat: string; phone: string }): Promise<MyShopPage> =>
  ask(`/my/shops/${slug}`, { method: "POST", body: { changed: ["pays", "look.wechat", "look.phone"], pays, look: { wechat, phone } }, signedIn: true });
export const saveMyShop = (slug: string, words: Omit<ShopCard, "slug" | "look" | "stamps" | "invite" | "notice">, look: ShopLook, listed: boolean, summary: boolean, stamps: StampTerms | null, invite: InviteTerms | null, notice: Announcement | null): Promise<MyShopPage> =>
  ask(`/my/shops/${slug}`, { method: "POST", body: { ...words, look, listed, summary, stamps, invite, notice }, signedIn: true });
export const getMyOffer = (offerId: string): Promise<MyOfferPage> => merchant(`/my/offers/${offerId}`);
export const moveOffer = (offerId: string, move: OfferMove): Promise<MyOfferPage> => ask(`/my/offers/${offerId}`, { method: "POST", body: move, signedIn: true });
export const moveOrder = (code: string, move: OrderMove): Promise<Moved> => ask(`/my/orders/${code}`, { method: "POST", body: move, signedIn: true });
/** 订单动态: what happened to an order, when, and who did it, the oldest first. */
export const getOrderSteps = (code: string): Promise<StepsPage> => ask(`/my/orders/${code}/steps`, { signedIn: true });
/** 订单有问题: the shop's answer to an order's problem: words, cents given back (or null), settled or not; the problem as it stands. */
export const answerIssue = (code: string, answer: IssueAnswer): Promise<Issue> => ask(`/my/orders/${code}/issue`, { method: "POST", body: answer, signedIn: true });
/** 订单留言 (T144), as whoever works the shop's orders reads it, and writes. */
export const getShopTalk = (code: string): Promise<TalkPage> => ask(`/my/orders/${code}/talk`, { signedIn: true });
export const sendShopTalk = (code: string, note: { ready: ReadyLine } | { words: string }): Promise<TalkPage> => ask(`/my/orders/${code}/talk`, { method: "POST", body: note, signedIn: true });
/** 订单批量操作: one move on many of a group buy's orders: how many moved, how many were passed by. */
export const moveOrders = (offerId: string, move: BulkMove, codes: string[], rows?: CheckedPayment[], reconcile?: boolean): Promise<BulkMoved> => ask(`/my/offers/${offerId}/orders`, { method: "POST", body: { do: move, codes, rows, reconcile }, signedIn: true });
/** A group buy as its document, each part under its id: to change it, or to start the next one from. */
export const getMyDoc = (offerId: string): Promise<MyOfferDoc> => merchant(`/my/offers/${offerId}/doc`);
/** Change a group buy: the whole document again, the parts that stay under their ids (src/engine/edit.ts). */
export const saveMyDoc = (offerId: string, doc: unknown): Promise<MyOfferDoc> => ask(`/my/offers/${offerId}/doc`, { method: "POST", body: doc, signedIn: true });
/** Start a group buy in a shop from the document a merchant sends (src/engine/offer.ts says what's in it). */
export const startOffer = (slug: string, offer: unknown): Promise<Made> => ask(`/my/shops/${slug}/offers`, { method: "POST", body: offer, signedIn: true });
/** Send a picture of the goods: its two copies, as src/client/ui/photos.ts made them. */
export const uploadPhoto = (slug: string, large: Blob, small: Blob, medium?: Blob): Promise<Made> => sendCopies(`${BASE}/api/my/shops/${slug}/photos`, { authorization: `Bearer ${session()}` }, large, small, medium);
/** Send a picture for an order's review (评价带照片), with its four digits, before the review goes in. */
export const uploadReviewPhoto = (code: string, tail: string, large: Blob, small: Blob, medium?: Blob): Promise<Made> => sendCopies(`${BASE}/api/orders/${code}/photos`, { [TAIL_HEADER]: tail }, large, small, medium);
/** Send a picture of what went wrong with an order (订单有问题), with its four digits, before the problem goes in. */
export const uploadIssuePhoto = (code: string, tail: string, large: Blob, small: Blob): Promise<Made> => sendCopies(`${BASE}/api/orders/${code}/issue/photos`, { [TAIL_HEADER]: tail }, large, small);
export async function sendCopies(url: string, headers: Record<string, string>, large: Blob, small: Blob, medium?: Blob): Promise<Made> {
  const form = new FormData();
  form.append("large", large, "large");
  form.append("small", small, "small");
  if (medium) form.append("medium", medium, "medium");
  let res: Response;
  try {
    res = await fetch(url, { method: "POST", headers, body: form });
  } catch {
    throw new ApiFail("network");
  }
  const data = (await res.json().catch(() => ({ error: res.status === 429 ? "limit" : "failed" }))) as Made | ApiError;
  if (!res.ok) throw new ApiFail(("error" in data && data.error) || "failed");
  return data as Made;
}
/** Ask to open a shop, or send the asking again, changed (src/engine/apply.ts says what's in it). */
export const applyForShop = (application: unknown): Promise<Made> => ask("/my/apply", { method: "POST", body: application, signedIn: true });
/** The site's owner only: set a shop up, or change one (src/engine/shop.ts). */
export const saveShop = (shop: unknown): Promise<Made> => ask("/admin/shops", { method: "POST", body: shop, signedIn: true });
/** The site's owner only: answer an application (let the shop in, send it back saying what to change, or say no). */
export const answerApplication = (slug: string, decision: { do: "accept" } | { do: "return" | "decline"; reply: string }): Promise<Made> => ask(`/admin/applications/${slug}`, { method: "POST", body: decision, signedIn: true });

/** Copy text; false when the phone won't (an old WeChat), so the page can show it to copy by hand. */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const scratch = document.createElement("textarea");
      scratch.value = text;
      scratch.className = "copy-scratch";
      scratch.setAttribute("readonly", "");
      document.body.appendChild(scratch);
      scratch.select();
      const done = document.execCommand("copy");
      scratch.remove();
      return done;
    } catch {
      return false;
    }
  }
}

// 在线预约 (T80): what only its own pages ask for (ui/Book.tsx, and the shop's ui/Board.tsx and ui/BookSetup.tsx), so
// that nobody downloads it with their first page. What the shop's page, home and 我的 need of it is in api.ts.
import { TAIL_HEADER, type BoardMoved, type BoardPage, type BookingPage, type BookingSetup, type CodesSetup, type Door, type LineMoved, type Made, type WantMoved } from "../api";
import { BASE } from "../base";
import type { BookingMove, BookingPlan } from "../engine/booking";
import type { LineMove } from "../engine/line";
import type { TableCodes, WantMove } from "../engine/table";
import { ask, BOOKINGS_KEPT, merchant, myBookings, sendCopies, write, type HeldBooking } from "./api";

export interface BookingInput {
  kind: string;
  at: number;
  minutes: number;
  people: number;
}
export const placeBooking = (slug: string, booking: BookingInput & { key: string; name: string; phone: string; note: string }): Promise<BookingPage> => ask(`/shops/${slug}/bookings`, { method: "POST", body: booking });
export const changeBooking = (code: string, tail: string, move: { do: "cancel" } | ({ do: "move" } & BookingInput)): Promise<BookingPage> => ask(`/bookings/${code}`, { method: "POST", body: move, tail });
/** 加到日历: the time at that shop as a calendar file; the address holds nothing about whose it is. */
export const bookingIcsUrl = (slug: string, one: { at: number; end: number; kind: string }, lang: string): string => `${BASE}/api/shops/${slug}/booking.ics?at=${one.at}&end=${one.end}&kind=${one.kind}&lang=${lang}`;
/** (T100) How it was, once it's over: its stars, words and pictures, each picture sent before. */
export const reviewBooking = (code: string, tail: string, review: { stars: number; words: string; photos: string[] }): Promise<BookingPage> => ask(`/bookings/${code}/review`, { method: "POST", body: review, tail });
export const sendBookingShot = (code: string, tail: string, large: Blob, small: Blob, medium: Blob): Promise<Made> => sendCopies(`${BASE}/api/bookings/${code}/shots`, { [TAIL_HEADER]: tail }, large, small, medium);
/** Booked, moved or opened on this phone: kept with its others, the newest first. */
export function rememberBooking({ booking, shop, mayReview }: BookingPage): void {
  const { code, what, unit, at, end, people, status, byShop, tail } = booking;
  const mine: HeldBooking = { code, tail, card: { code, what, unit, at, end, people, status, byShop, mayReview, shop: { slug: shop.slug, name: shop.name, color: shop.color, logo: shop.logo } } };
  write("tuan.bookings", JSON.stringify([mine, ...myBookings().filter((one) => one.code !== code)].slice(0, BOOKINGS_KEPT)));
}

// ---------- the shop's side ----------

/** The shop's side: what it takes bookings for, and its board for a day. */
export const getBookSetup = (slug: string): Promise<BookingSetup> => merchant(`/my/shops/${slug}/booking`);
export const saveBookSetup = (slug: string, plan: BookingPlan & Door): Promise<BookingSetup> => ask(`/my/shops/${slug}/booking`, { method: "POST", body: plan, signedIn: true });
/** A shop's board: a day's (today's: ""), or the day of a booking looked for by its code. */
export const boardPath = (slug: string, day = ""): string => `/my/shops/${slug}/bookings${day ? `?day=${day}` : ""}`;
export const getBoard = (slug: string, day = ""): Promise<BoardPage> => merchant(boardPath(slug, day));
export const findOnBoard = (slug: string, code: string): Promise<BoardPage> => ask(`/my/shops/${slug}/bookings?see=${encodeURIComponent(code)}`, { signedIn: true });
export const addBooking = (slug: string, booking: { key: string; kind: string; place?: number; walkin?: boolean; at?: number; minutes?: number | null; people?: number; name?: string; phone?: string; note?: string; /** 入座: the number in line it's opened for */ line?: string }): Promise<BoardMoved> =>
  ask(`/my/shops/${slug}/bookings`, { method: "POST", body: booking, signedIn: true });
/** 排队等位 (T85): someone written down at the desk, and what's done with a number. */
export const addToLine = (slug: string, one: { key: string; kind: string; people: number; name: string; phone: string }): Promise<LineMoved> => ask(`/my/shops/${slug}/line`, { method: "POST", body: one, signedIn: true });
export const moveInLine = (code: string, move: LineMove): Promise<LineMoved> => ask(`/my/line/${code}`, { method: "POST", body: { do: move }, signedIn: true });
export const moveBooking = (code: string, move: BookingMove): Promise<BoardMoved> => ask(`/my/bookings/${code}`, { method: "POST", body: move, signedIn: true });
/** 桌码 (T91): what a shop's tables may ask for, and something one asked for, seen to. */
export const getCodes = (slug: string): Promise<CodesSetup> => merchant(`/my/shops/${slug}/codes`);
export const saveCodes = (slug: string, codes: Pick<TableCodes, "on" | "menu"> & { /** 换一套码: the ones on the tables stop working */ renew?: true }): Promise<CodesSetup> => ask(`/my/shops/${slug}/codes`, { method: "POST", body: codes, signedIn: true });
export const seeToWant = (id: string, move: WantMove): Promise<WantMoved> => ask(`/my/wants/${id}`, { method: "POST", body: { do: move }, signedIn: true });

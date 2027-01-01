// Codes people read out, type and paste: no 0 or O, no 1, I or L.
import { asSeen } from "./text";

const LETTERS = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";

/** A random code. `rand` gives numbers in [0, 1). */
export function makeCode(rand: () => number, length: number, lower = false): string {
  let code = "";
  for (let i = 0; i < length; i++) code += LETTERS[Math.floor(rand() * LETTERS.length)];
  return lower ? code.toLowerCase() : code;
}

/** An order's code: 6 characters, upper case. It goes in the payment's memo. */
export const ORDER_LENGTH = 6;
export const ORDER_RE = /^[2-9A-HJKMNP-Z]{6}$/;
/** An offer's id, as in its address /tuan/t/<id>: 8 characters, lower case. */
export const OFFER_LENGTH = 8;
export const OFFER_RE = /^[2-9a-hjkmnp-z]{8}$/;
/** A shop's address /tuan/s/<slug>: lower-case letters, digits and hyphens. */
/** One of a group buy's goods (its page: /tuan/t/<group buy>/<good>). */
export const ITEM_RE = /^[0-9a-z]{4,24}$/;
export const SLUG_RE = /^[a-z0-9](?:[a-z0-9-]{0,38}[a-z0-9])?$/;
/** A table in its shop's address, /tuan/s/<shop>/x7k2-pool-3 (桌码, T91; src/engine/table.ts): the codes' mark, which kind, and which one. */
export const SPOT_RE = /^([2-9a-hjkmnp-z]{4})-([a-z0-9]{3,12})-([1-9]\d?)$/;
/** 帮人开店 (T122, src/engine/give.ts): what the link of a shop got ready for somebody ends in, long enough that nobody comes upon one. */
export const GIVE_LENGTH = 24;
export const GIVE_RE = /^[2-9a-hjkmnp-z]{24}$/;
/** 送礼物 (T158, src/engine/present.ts): what the link of a gift ends in, as long as nobody comes upon one. */
export const PRESENT_LENGTH = 20;
export const PRESENT_RE = /^[2-9a-hjkmnp-z]{20}$/;
/** 一起点 (T169, src/engine/party.ts): what the link of an order friends fill together ends in, as long as nobody comes upon one. */
export const PARTY_LENGTH = 16;
export const PARTY_RE = /^[2-9a-hjkmnp-z]{16}$/;
/** A picture of the goods: the first 128 bits of its SHA-256, in hex (src/server/photos.ts). */
export const PHOTO_RE = /^[0-9a-f]{32}$/;

/** An order code as someone typed it: spaces dropped, upper case. */
export const tidyOrderCode = (text: string): string => asSeen(text).normalize("NFKC").replace(/\s+/g, "").toUpperCase();

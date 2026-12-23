/**
 * The currencies a ledger settles in, and an expense is paid in: the site's eleven (tools/money.ts), and those of
 * the places people go (2026-12-23: a trip to Cancún or Bangkok had no money of its own here). Only the codes, the
 * signs and the decimals: the server reads this too (tools/split). Their names, and the places whose phones are
 * offered them, are in words.ts (CURRENCY_NAMES, CURRENCY_PLACES); their rates come with the others (/api/fx).
 */
import { CURRENCY_BY_CODE } from "../tools/money";
import type { Decimals } from "./core";

type Written = { symbol?: string; decimals: Decimals };

/** By how often people from here go there. One with no sign of its own is written with its code; money nobody writes cents of has none. */
export const TRIP_CURRENCIES: Record<string, Written> = {
  MXN: { symbol: "MX$", decimals: 2 },
  THB: { symbol: "฿", decimals: 2 },
  VND: { symbol: "₫", decimals: 0 },
  MYR: { symbol: "RM", decimals: 2 },
  PHP: { symbol: "₱", decimals: 2 },
  IDR: { symbol: "Rp", decimals: 0 },
  MOP: { symbol: "MOP$", decimals: 2 },
  NZD: { symbol: "NZ$", decimals: 2 },
  CHF: { decimals: 2 },
  ISK: { decimals: 0 },
  NOK: { decimals: 2 },
  SEK: { decimals: 2 },
  DKK: { decimals: 2 },
  CZK: { decimals: 2 },
  HUF: { decimals: 0 },
  PLN: { decimals: 2 },
  TRY: { symbol: "₺", decimals: 2 },
  AED: { decimals: 2 },
  EGP: { decimals: 2 },
  MAD: { decimals: 2 },
  INR: { symbol: "₹", decimals: 2 },
  DOP: { symbol: "RD$", decimals: 2 },
  CRC: { symbol: "₡", decimals: 0 },
  PEN: { symbol: "S/", decimals: 2 },
  BRL: { symbol: "R$", decimals: 2 },
};

/** Every one there is, by its code. */
const KNOWN: Record<string, Written> = { ...CURRENCY_BY_CODE, ...TRIP_CURRENCIES };

/** A currency money can be kept in here. */
export const isKnown = (code: unknown): code is string => typeof code === "string" && Object.hasOwn(KNOWN, code);

/** How a currency is written; undefined for one this side doesn't know. */
export const written = (code: string): Written | undefined => (isKnown(code) ? KNOWN[code] : undefined);

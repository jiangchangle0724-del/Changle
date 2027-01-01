// A shop, as the owner of the site sets it up by hand (merchants applying for themselves comes
// later), and what its own people may change about it themselves. Pure rules; the server keeps it
// (src/server/store.ts).
import { SLUG_RE } from "./ids";
import { readPayWays } from "./pay";
import { readPermits } from "./permits";
import { cleanLine, cleanLines, typedEmail } from "./text";
import { SHOP_KINDS, type Shop, type ShopKind, type ShopStatus } from "./types";

export const MEMBERS_MAX = 10;
/** An email address, loosely: the accounts themselves were checked when they signed up. */
const EMAIL_RE = /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,}$/;
/** An account's email as typed: trimmed, lower case as accounts keep it; null when it isn't one. */
export function readEmail(input: unknown): string | null {
  const email = typeof input === "string" ? typedEmail(input).toLowerCase() : "";
  return EMAIL_RE.test(email) ? email : null;
}

export interface NewShop {
  demo?: boolean;
  slug: string;
  name: string;
  kind: ShopKind;
  about: string;
  contact: string;
  pay: string;
  permit: string;
  /** one line under its name */
  tagline: string;
  status: ShopStatus;
  /** the accounts that run it, by email, lower case */
  members: string[];
}

/** What a shop says about itself: everything but its address, who runs it and whether it's taking orders. */
export type ShopWords = Pick<NewShop, "name" | "kind" | "about" | "contact" | "pay" | "permit" | "tagline"> & Pick<Shop, "pays" | "permits">;

export type ShopError = "bad" | "slug" | "name" | "members";
export type ReadShop = { ok: true; shop: NewShop } | { ok: false; error: ShopError };
export type WordsError = "bad" | "name" | "payemail" | "vouch" | "payown";
export type ReadWords = { ok: true; words: ShopWords } | { ok: false; error: WordsError };

/** A merchant saving their shop or applying again. Only the server dates a statement. */
export function readShopWords(input: unknown, previous?: Shop, now = 0): ReadWords {
  const result = readWords(input);
  if (!result.ok) return result;
  const raw = input as Record<string, unknown>;
  const { words } = result;
  if (previous && raw.contact === undefined) words.contact = previous.contact;
  const pays = raw.pays === undefined ? previous?.pays : readPayWays(raw.pays);
  if (typeof pays === "string") return { ok: false, error: pays };
  if (pays) words.pays = pays;
  if (previous && raw.permit === undefined) words.permit = previous.permit;
  // The editor can send the shop's full permits object. Discard any supplied timestamp.
  const value = raw.permits;
  const kinds = value && typeof value === "object" && "kinds" in value ? value.kinds : value;
  const permits = readPermits(kinds, words.permit, previous ?? { permit: "" }, raw.vouch, now);
  if (typeof permits === "string") return { ok: false, error: permits };
  if (previous || words.permit || kinds !== undefined) words.permits = permits;
  return result;
}

/** Check what a shop says about itself, as its own people (or the site's owner) sent it. */
function readWords(input: unknown, partial = false): { ok: true; words: ShopWords } | { ok: false; error: "bad" | "name" } {
  if (!input || typeof input !== "object" || Array.isArray(input)) return { ok: false, error: "bad" };
  const raw = input as Record<string, unknown>;
  const name = cleanLine(raw.name, 40);
  if (!name && !(partial && raw.name === undefined)) return { ok: false, error: "name" };
  const kind = raw.kind ?? "leader";
  if (!(SHOP_KINDS as readonly unknown[]).includes(kind)) return { ok: false, error: "bad" };
  return {
    ok: true,
    words: {
      name: name ?? "",
      kind: kind as ShopKind,
      about: cleanLines(raw.about, 600),
      contact: cleanLines(raw.contact, 300),
      pay: cleanLines(raw.pay, 600),
      permit: cleanLine(raw.permit, 200) ?? "",
      tagline: cleanLine(raw.tagline, 60) ?? "",
    },
  };
}

/** A place people come to (a hall, a KTV, a salon): it starts with what it takes bookings for, not with goods to list (T106). */
export const booksFirst = (kind: unknown): boolean => kind === "play" || kind === "salon";

export type ShopPatch = Partial<NewShop> & { slug: string };
type ReadPatch = { ok: true; shop: ShopPatch } | { ok: false; error: ShopError };

/** Creation requires a name and managers. Updates keep omitted fields out of the write. */
export function readShop(input: unknown): ReadShop;
export function readShop(input: unknown, update: boolean): ReadPatch;
export function readShop(input: unknown, update = false): ReadPatch {
  if (!input || typeof input !== "object" || Array.isArray(input)) return { ok: false, error: "bad" };
  const raw = input as Record<string, unknown>;
  if (typeof raw.slug !== "string" || !SLUG_RE.test(raw.slug)) return { ok: false, error: "slug" };
  const shop: ShopPatch = { slug: raw.slug };
  for (const key of ["name", "kind", "about", "contact", "pay", "permit", "tagline"] as const) {
    if (raw[key] !== undefined && typeof raw[key] !== "string") return { ok: false, error: "bad" };
  }
  const read = readWords(raw, update);
  if (!read.ok) return read;
  for (const [key, value] of Object.entries(read.words)) {
    if (!update || raw[key] !== undefined) Object.assign(shop, { [key]: value });
  }
  if (raw.demo !== undefined) {
    if (typeof raw.demo !== "boolean") return { ok: false, error: "bad" };
    shop.demo = raw.demo;
  }
  if (!update || raw.status !== undefined) {
    const status = raw.status === undefined ? "live" : raw.status;
    if (status !== "pending" && status !== "live" && status !== "paused") return { ok: false, error: "bad" };
    shop.status = status;
  }
  if (!update || raw.members !== undefined) {
    if (!Array.isArray(raw.members) || !raw.members.length || raw.members.length > MEMBERS_MAX) return { ok: false, error: "members" };
    const members = new Set<string>();
    for (const one of raw.members) {
      const email = readEmail(one);
      if (!email) return { ok: false, error: "members" };
      members.add(email);
    }
    shop.members = [...members];
  }
  return Object.keys(shop).length > 1 ? { ok: true, shop } : { ok: false, error: "bad" };
}

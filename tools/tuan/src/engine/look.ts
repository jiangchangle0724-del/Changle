// How a shop dresses its own page (Steve, 2026-11-29: each of 温村好物's shops decorates its own, from
// a style it picks and then its own touches). A style, a color and a type come from short lists, so
// every page stays readable on a phone and keeps the site's colors; then a cover picture and a logo,
// the page's parts in the order the shop likes (a part left out isn't shown), up to nine more
// pictures, its hours, and how to reach it. Kept as JSON on the shop's row: read leniently (what
// doesn't fit is left at its default), checked strictly when a shop sends it.
import { PHOTO_RE } from "./ids";
import { phoneDigits } from "./phone";
import { readEmail } from "./shop";
import { asSeen, cleanLines } from "./text";

/** clean: white and plain; warm: cream and soft, for handmade things; bold: a dark band and large pictures, for food. */
export const THEMES = ["clean", "warm", "bold"] as const;
/** The shop's color, from the site's own (src/client/styles.css maps each to a token). */
export const COLORS = ["amber", "coral", "rose", "jade", "sky", "violet", "ink"] as const;
/** sans: the phone's own type; serif: its book type, for the shop's name and headings. */
export const FONTS = ["sans", "serif"] as const;
/** The parts of a shop's page below its name, in the order a new shop gets them (its own goods first: they're what it sells any day). */
export const PARTS = ["goods", "buys", "about", "gallery", "hours", "contact"] as const;
export const GALLERY_MAX = 9;
/** Kept with a look when it's saved (src/server/store.ts saveShopLook): one saved before the shop's own goods were a part shows them, first. */
export const LOOK_VERSION = 2;
export const HOURS_MAX = 300;
const WECHAT_RE = /^[A-Za-z0-9_-]{1,40}$/;
const INSTAGRAM_RE = /^[A-Za-z0-9._]{1,30}$/;

export type Theme = (typeof THEMES)[number];
export type Color = (typeof COLORS)[number];
export type Font = (typeof FONTS)[number];
export type Part = (typeof PARTS)[number];

export interface ShopLook {
  theme: Theme;
  color: Color;
  font: Font;
  /** pictures, by their ids (src/server/photos.ts): the shop's own */
  cover: string | null;
  logo: string | null;
  /** the parts shown, in order */
  parts: Part[];
  gallery: string[];
  hours: string;
  /** a WeChat ID, an Instagram name (without the @), a phone number's digits and email: "" when none */
  wechat: string;
  instagram: string;
  phone: string;
  email: string;
}

export const LOOK: ShopLook = { theme: "clean", color: "amber", font: "sans", cover: null, logo: null, parts: [...PARTS], gallery: [], hours: "", wechat: "", instagram: "", phone: "", email: "" };

const isOne = <T extends string>(list: readonly T[], value: unknown): value is T => (list as readonly unknown[]).includes(value);
const isPhoto = (value: unknown): value is string => typeof value === "string" && PHOTO_RE.test(value);
/** An Instagram name however it was pasted: @name, or the address of the profile. */
const instagramOf = (value: string): string =>
  asSeen(value)
    .trim()
    .replace(/^https?:\/\/(www\.)?instagram\.com\//i, "")
    .replace(/^@/, "")
    .replace(/[/?#].*$/, "");

/** A look as its row keeps it. */
export function lookOf(stored: string): ShopLook {
  let raw: Record<string, unknown> = {};
  try {
    const parsed: unknown = JSON.parse(stored);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) raw = parsed as Record<string, unknown>;
  } catch {
    // (nothing kept, or not JSON: the default look)
  }
  const read = readLook(raw, true);
  const look = read.ok ? read.look : { ...LOOK, parts: [...LOOK.parts] };
  // (saved before the shop's own goods were one of the parts: it never chose to leave them out)
  if (raw.v !== LOOK_VERSION && !look.parts.includes("goods")) look.parts = ["goods", ...look.parts];
  return look;
}

/**
 * A look as its shop sent it, every part checked: a value that isn't one of the choices, a picture
 * that isn't a picture's id, too many pictures or a WeChat ID, Instagram name or phone number that
 * can't be one is refused. `lenient` (reading a row) puts the default in place of what doesn't fit.
 */
export function readLook(input: unknown, lenient = false): { ok: true; look: ShopLook } | { ok: false } {
  if (!input || typeof input !== "object" || Array.isArray(input)) return lenient ? { ok: true, look: { ...LOOK, parts: [...LOOK.parts] } } : { ok: false };
  const raw = input as Record<string, unknown>;
  let fine = true;
  const refuse = (): "" => {
    fine = false;
    return "";
  };
  const pick = <T>(value: unknown, good: (value: unknown) => value is T, fallback: T): T => {
    if (value === undefined) return fallback;
    if (good(value)) return value;
    fine = false;
    return fallback;
  };
  const theme = pick(raw.theme, (v): v is Theme => isOne(THEMES, v), LOOK.theme);
  const color = pick(raw.color, (v): v is Color => isOne(COLORS, v), LOOK.color);
  const font = pick(raw.font, (v): v is Font => isOne(FONTS, v), LOOK.font);
  const cover = pick(raw.cover, (v): v is string | null => v === null || isPhoto(v), null);
  const logo = pick(raw.logo, (v): v is string | null => v === null || isPhoto(v), null);
  const parts = pick(raw.parts, (v): v is Part[] => Array.isArray(v) && v.every((one) => isOne(PARTS, one)) && new Set(v).size === v.length, [...LOOK.parts]);
  const gallery = pick(raw.gallery, (v): v is string[] => Array.isArray(v) && v.length <= GALLERY_MAX && v.every(isPhoto) && new Set(v).size === v.length, []);
  const hours = typeof raw.hours === "string" ? cleanLines(raw.hours, HOURS_MAX) : pick(raw.hours, (v): v is string => false, "");
  const wechat = raw.wechat === undefined || raw.wechat === "" ? "" : typeof raw.wechat === "string" && WECHAT_RE.test(asSeen(raw.wechat).trim()) ? asSeen(raw.wechat).trim() : refuse();
  const gram = typeof raw.instagram === "string" ? instagramOf(raw.instagram) : "";
  const instagram = raw.instagram === undefined || gram === "" ? "" : INSTAGRAM_RE.test(gram) ? gram : refuse();
  const digits = typeof raw.phone === "string" && raw.phone.trim() !== "" ? phoneDigits(raw.phone) : "";
  const phone = digits === null ? refuse() : digits;
  const address = raw.email === undefined ? "" : typeof raw.email === "string" ? raw.email.trim() : refuse();
  const normalized = address ? readEmail(address) : "";
  const email = normalized !== null && normalized.length <= 80 ? normalized : refuse();
  if (!fine && !lenient) return { ok: false };
  return { ok: true, look: { theme, color, font, cover, logo, parts, gallery, hours, wechat, instagram, phone, email } };
}

/** The pictures a look names, each once: every one must be the shop's own. */
export const photosOf = (look: ShopLook): string[] => [...new Set([look.cover, look.logo, ...look.gallery].filter((id): id is string => id !== null))];

/** Whether a shop's contact line only says again what its buttons have (its WeChat, number, mail or Instagram): beside them it isn't shown a second time. Anything more in it ("请备注姓名") and it is. */
export function onlyRepeats(contact: string, { wechat, instagram, phone, email }: Pick<ShopLook, "wechat" | "instagram" | "phone" | "email">): boolean {
  const plain = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const digits = phone.replace(/\D/g, "").slice(-10);
  const known = [wechat, instagram, email].filter(Boolean).map(plain);
  // (a number is typed in many ways: 604-555-0100, (604) 555 0100)
  if (digits) known.push(`(?:\\+?1[\\s.-]*)?\\(?${[...digits].join("[\\s().-]*")}`);
  if (!known.length) return false;
  const left = contact.replace(new RegExp(known.join("|"), "gi"), " ").replace(/微信号?|we ?chat|weixin|电话|手机|phone|call|text|tel|短信|邮箱|e-?mail|instagram|ins|加|请|或|or|and|和|id/gi, " ");
  return !/[\p{L}\p{N}]/u.test(left);
}

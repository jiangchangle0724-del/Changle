// What's said on each picture to send on (flyer.ts draws it): one good, a group buy, a shop. The same whether it's sent by
// whoever found it (ShareSheet.tsx, `from` friend) or by its shop (ShopPoster.tsx, MyOffer.tsx; 发小红书's, XhsSheet.tsx).
import type { OfferPage, ShopPage } from "../../api";
import { BASE } from "../../base";
import { calledAreas } from "../../engine/areas";
import { labelAt } from "../../engine/quote";
import type { ShopLook } from "../../engine/look";
import type { Sale } from "../../engine/sale";
import { vancouverDay } from "../../engine/time";
import type { DeliveryRule, PickupPoint, ShopKind, Unit } from "../../engine/types";
import { clockText, getLang, packPrice, said, shortWeekday, slotDayWords, t, whenText } from "../i18n";
import { nowish } from "../now";
import { scanned } from "./brush";
import { BRAND_TOKENS, initial, kindWord, money, priceSuffix } from "./common";
import type { FlyerItem, FlyerParts } from "./flyer";
import { tilesOf } from "./Good";

/** A good as buyers and its shop have it (src/api.ts PublicItem, ShopGood; src/engine/types.ts Item). */
export interface Sold {
  name: string;
  variant: string;
  pack?: string;
  detail?: string;
  price: number;
  compareAt: number | null;
  sale: Sale | null;
  unit: Unit;
  photo: string | null;
  /** its other photos */
  photos?: string[];
}
/** Whose it is, how it's had, and where the code leads. */
export interface Whose {
  shop: { name: string; kind: ShopKind; look: ShopLook; demo?: boolean };
  /** its stars, once it has reviews enough to say */
  stars?: number | null;
  points: readonly PickupPoint[];
  rules: readonly DeliveryRule[];
  link: string;
  /** who sends it: its shop, or whoever found it */
  from: "poster" | "friend";
}

/** "$24", "$8.99" */
const short = (cents: number): string => money(cents).replace(/\.00$/, "");
/** "12月25日", "Dec 25": it's looked at on another day than today */
export const dated = (ms: number): string => slotDayWords(vancouverDay(ms), vancouverDay(ms)).date;
const dots = (...words: (string | false | null | undefined)[]): string => words.filter(Boolean).join(" · ");
const firstLine = (text = ""): string => text.split("\n").map((line) => line.trim()).find(Boolean) ?? "";

/** What one or all of its options cost now: the lowest, and whether they differ. */
function costOf(all: readonly Sold[], now: number) {
  const labels = all.map((one) => labelAt(one, now, getLang()));
  const low = labels.reduce((least, one) => (one.price < least.price ? one : least));
  return { ...low, good: all[labels.indexOf(low)], varies: labels.some((one) => one.price !== low.price) };
}

/** The areas its places are in: "本拿比、列治文" */
const areasOf = (points: readonly PickupPoint[]): string => calledAreas(points.flatMap((point) => point.area ?? []), getLang()).join(t("homeAnd"));

/** What every one has: whose it is, its color, where the code leads, and when it was made. */
function base({ shop, stars, points, rules, link, from }: Whose, now: number) {
  const areas = areasOf(points);
  // (where none is said, what the first of its places is called)
  const places = areas || (points.length ? said(points[0].name) : "");
  const brought = rules.some((rule) => rule.kind !== "post");
  return {
    shop: said(shop.name),
    mark: initial(shop.name),
    about: dots(kindWord(shop.kind), !!stars && !shop.demo && `★ ${stars.toFixed(1)}`),
    logo: shop.look.logo,
    accent: getComputedStyle(document.documentElement).getPropertyValue(BRAND_TOKENS[shop.look.color] ?? BRAND_TOKENS.amber).trim(),
    dark: shop.look.color === "ink",
    facts: [dots(places && t("picPlaces", { places }), brought && t(places ? "slipDoorToo" : "picDoor"))].filter(Boolean),
    areas,
    code: scanned(link, from),
    scan: dots(t("picScan"), t("picDay", { day: dated(now) })),
    only: shop.demo ? t("demoBanner") : "",
    brand: `${t("brand")} · ${location.host}${BASE}`,
  };
}

/** One good alone, or all its options together: its photo, and its price as the seal. */
export function goodFlyer({ good, options, closesAt, ...whose }: Whose & { good: Sold; options?: readonly Sold[] | null; /** a group buy's last moment; null: its shop's own goods, had any day */ closesAt: number | null }, now = nowish()): FlyerParts {
  const all = options?.length ? options : [good];
  const cost = costOf(all, now);
  const was = cost.varies ? null : (cost.was ?? (cost.good.compareAt !== null && cost.good.compareAt > cost.price ? cost.good.compareAt : null));
  const per = (cost.good.pack ? packPrice(cost.good.unit, cost.good.pack) : priceSuffix(cost.good.unit)).trim();
  const theirs = base(whose, now);
  const until = cost.until !== null ? t("picSale", { when: whenText(cost.until) }) : closesAt !== null ? t("orderBefore", { when: whenText(closesAt) }) : "";
  return {
    ...theirs,
    items: [{ name: said(good.name), price: "", photo: (options?.length ? all.find((one) => one.photo) : good)?.photo ?? null }],
    alone: true,
    name: dots(said(good.name), !options?.length && said(good.variant)),
    detail: firstLine(said(good.detail ?? "")),
    seal: { over: was === null ? "" : short(was), struck: true, main: short(cost.price), under: cost.varies ? t("picFrom", { per }) : per },
    facts: [until, ...theirs.facts].filter(Boolean),
  };
}

/** Goods with their prices, the options of one together at the lowest; on sale, till when. */
export const itemsOf = (goods: (Sold & { left: boolean })[], now: number): FlyerItem[] =>
  tilesOf(goods).map(({ good, options }) => {
    const all = options ?? [good];
    const { price, per, until, varies } = costOf(all, now);
    const [photo = null, ...photos] = new Set([...all.map((one) => one.photo), ...all.flatMap((one) => one.photos ?? [])].filter((id) => id !== null));
    return {
      name: options ? said(good.name) : dots(said(good.name), said(good.variant)),
      price: varies ? t("priceFrom", { m: short(price), unit: per }) : `${short(price)} / ${per}`,
      ...(until !== null && { note: t("picSaleEnd", { end: dated(until) }) }),
      photo,
      photos,
    };
  });

/** A group buy: what's in it, and when it closes (or opens) as the seal. `goods`: those that can still be had. `orders`: how many joined, where it's shown. */
export function buyFlyer({ offer, goods, orders = 0, ...whose }: Whose & { offer: { title: string; note: string; closesAt: number; opensAt?: number | null }; goods: (Sold & { left: boolean })[]; orders?: number }, now = nowish()): FlyerParts {
  const items = itemsOf(goods, now);
  const opens = offer.opensAt != null && now < offer.opensAt;
  const at = opens ? offer.opensAt! : offer.closesAt;
  return {
    ...base(whose, now),
    items,
    more: (n) => t("flyMore", { n }),
    name: said(offer.title),
    detail: [dots(items.length > 1 && t("flyCount", { n: items.length }), orders >= JOINED && t("joinedCount", { n: orders })), firstLine(said(offer.note))].filter(Boolean).join("\n"),
    seal: { over: t(opens ? "flyOpens" : "flyCloses"), main: shortWeekday(vancouverDay(at)), under: `${dated(at)} ${clockText(at)}` },
  };
}
/** …from its own page, as buyers have it. */
export const offerFlyer = (page: OfferPage, link: string, from: Whose["from"] = "friend"): FlyerParts =>
  buyFlyer({
    ...page,
    goods: page.items.filter((item) => item.left === null || item.left >= item.least).map((item) => ({ ...item, left: true })),
    orders: page.offer.roster === "off" ? 0 : page.orders,
    link,
    from,
  });
/** So many orders in, and it's worth saying. */
const JOINED = 3;

/** 开店 itself (T180, SellShare.tsx), to send to somebody with something to sell: what it costs and what it does, set out as a shop's price list. */
export const openFlyer = ({ rows, link, ...words }: Pick<FlyerParts, "name" | "detail" | "seal" | "about" | "facts" | "scan"> & { rows: readonly (readonly [sign: string, name: string, price: string])[]; link: string }): FlyerParts => ({
  ...words,
  items: rows.map(([sign, name, price]) => ({ sign, name, price, photo: null })),
  shop: t("brand"),
  logo: null,
  mark: initial(t("brand")),
  accent: getComputedStyle(document.documentElement).getPropertyValue(BRAND_TOKENS.amber).trim(),
  dark: false,
  areas: "",
  code: scanned(link, "friend"),
  only: "",
  brand: `${t("brand")} · ${location.host}${BASE}`,
});

/** Its line, or the first sentence of its story. */
export function shopLine(shop: { tagline: string; about: string }): string {
  return shop.tagline || (/^[^。！？!?\n]*[。！？!?]?/.exec(shop.about.trim())?.[0] ?? "").trim();
}

/**
 * A shop: its goods (the ones with a photo first), or else its group buys taking orders, or else what can be booked there or
 * is made to order (`also`: BookCard.tsx, CustomCard.tsx), or else what it says about itself; its stars as the seal.
 */
export function shopFlyer({ shop, store, offers, reviews, windows, booking, custom }: ShopPage, link: string, from: Whose["from"] = "friend", also: FlyerItem[] = [], now = nowish()): FlyerParts {
  const goods = itemsOf((store?.goods ?? []).filter((good) => good.left), now).sort((a, b) => Number(b.photo !== null) - Number(a.photo !== null));
  const buys = offers.filter((offer) => offer.state === "open").map((offer) => ({ name: said(offer.title), price: t("orderBefore", { when: whenText(offer.closesAt) }), photo: offer.photo }));
  const items = [goods, buys, also].find((some) => some.length) ?? [];
  const line = said(shopLine(shop));
  // (with group buys only, the areas they're picked up in)
  const points = store?.points ?? [...new Set(Object.values(windows ?? {}).flatMap((one) => one.areas))].map((area) => ({ id: area, name: "", address: "", hours: "", area }));
  return {
    ...base({ shop, points, rules: store?.rules ?? [], link, from }, now),
    shop: kindWord(shop.kind),
    about: dots(store && t("storeOpen"), !store && buys.length > 0 && t("flyBuying"), booking && t("bookTitle"), custom && t("customTitle")) || t("brand"),
    items,
    more: (n) => t("flyMore", { n }),
    cover: shop.look.cover,
    name: said(shop.name),
    detail: items.length ? line : said(shop.about.trim()) || line,
    seal: reviews.stars && !shop.demo ? { over: "", main: `★ ${reviews.stars.toFixed(1)}`, under: t("reviewsCount", { n: reviews.count }) } : null,
    scan: dots(t("flyVisit"), items.length > 0 && t("picDay", { day: dated(now) })),
  };
}

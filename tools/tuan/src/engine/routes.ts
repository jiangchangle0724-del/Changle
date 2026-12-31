// 网址: which page an address is, a buyer's and a merchant's: one list for the Worker and for the app, so a page reached
// by tapping also opens when its address is typed. Each part is matched on its own, so a slash inside a decoded slug
// can't make another path.
import { GIVE_RE, ITEM_RE, OFFER_RE, ORDER_RE, PARTY_RE, PRESENT_RE, SLUG_RE, SPOT_RE, tidyOrderCode } from "./ids";

/** A buyer's pages, and which of their scripts each is in (src/client/ui/lazy.tsx). */
export const BUYER_PAGES = {
  home: "home",
  shops: "shops",
  privacy: "privacy",
  cart: "me",
  me: "me",
  shop: "shop",
  offer: "offer",
  good: "good",
  order: "order",
  book: "book",
  booking: "book",
  line: "line",
  number: "line",
  ask: "custom",
  custom: "custom",
  table: "table",
  present: "present",
  // (一起点, T169: starting one, one by its link, choosing one's part of it, and its host's checkout)
  start: "party",
  party: "party",
  pick: "party",
  pay: "party",
} as const;
export type BuyerPage = keyof typeof BUYER_PAGES;

/** The scripts of the pages people open all the time: they wear one stylesheet between them (src/client/ui/lazy.tsx). */
export const USUAL_PAGES: readonly string[] = ["home", "shops", "shop", "offer", "checkout", "good", "order", "me", "privacy"];

/** Which of a buyer's pages an address is (`parts`: after /tuan, split at "/"), or null: one list for the app and for the server, which sends the page with its script. */
export function buyerPage(parts: readonly string[]): BuyerPage | null {
  const [a, b, item] = parts;
  if (!a) return "home";
  if (parts.length === 1 && (a === "shops" || a === "privacy" || a === "cart" || a === "me")) return a;
  if (parts.length === 2 && a === "s" && SLUG_RE.test(b)) return "shop";
  if (parts.length === 2 && a === "o" && ORDER_RE.test(tidyOrderCode(b))) return "order";
  if (parts.length === 3 && a === "s" && SLUG_RE.test(b) && item === "book") return "book";
  if (parts.length === 2 && a === "b" && ORDER_RE.test(tidyOrderCode(b))) return "booking";
  if (parts.length === 3 && a === "s" && SLUG_RE.test(b) && item === "line") return "line";
  if (parts.length === 2 && a === "q" && ORDER_RE.test(tidyOrderCode(b))) return "number";
  if (parts.length === 3 && a === "s" && SLUG_RE.test(b) && item === "custom") return "ask";
  if (parts.length === 3 && a === "s" && SLUG_RE.test(b) && SPOT_RE.test(item)) return "table";
  if (parts.length === 2 && a === "c" && ORDER_RE.test(tidyOrderCode(b))) return "custom";
  if (parts.length === 2 && a === "g" && PRESENT_RE.test(b)) return "present";
  if (parts.length === 3 && a === "p" && b === "new" && OFFER_RE.test(item)) return "start";
  if (a === "p" && PARTY_RE.test(b)) {
    if (parts.length === 2) return "party";
    if (parts.length === 3 && (item === "pick" || item === "pay")) return item;
  }
  if (a === "t" && OFFER_RE.test(b)) {
    if (parts.length === 2) return "offer";
    if (parts.length === 3 && ITEM_RE.test(item)) return "good";
  }
  return null;
}

/** The script an address comes with. A group buy opened at its checkout (去结算, 再来一单, an order being changed) comes with that, which has the group buy's in it (T189). */
export function buyerScript(parts: readonly string[], query: URLSearchParams): (typeof BUYER_PAGES)[BuyerPage] | "checkout" | null {
  const page = buyerPage(parts);
  return page === "offer" && (query.has("change") || query.get("go") === "checkout" || query.get("go") === "again") ? "checkout" : page && BUYER_PAGES[page];
}

export const MERCHANT_ROUTES = {
  home: "my",
  // (商家后台's other places along the bottom, T81: 订单, 商品, 店铺, 站长)
  list: "my/orders",
  goods: "my/goods",
  mine: "my/shop",
  site: "my/owner",
  apply: "my/apply",
  take: "my/take/:key",
  growth: "my/owner/growth",
  weekly: "my/owner/weekly",
  orders: "my/t/:offer",
  edit: "my/t/:offer/edit",
  create: "my/new/:shop",
  shop: "my/s/:shop",
  customers: "my/s/:shop/customers",
  payments: "my/s/:shop/pay",
  report: "my/s/:shop/report",
  bookings: "my/s/:shop/bookings",
  booking: "my/s/:shop/booking",
  screen: "my/s/:shop/screen",
  codes: "my/s/:shop/codes",
  customs: "my/s/:shop/customs",
  custom: "my/s/:shop/customs/:custom",
  makes: "my/s/:shop/custom",
  words: "my/s/:shop/words",
  top: "my/s/:shop/top",
  run: "my/s/:shop/run",
} as const;

export type MerchantRoute = keyof typeof MERCHANT_ROUTES;

/** 定制 (T83): a request's code, as an order's; or one of an example shop's made-up ones (src/engine/custom.ts sampleCustoms), or one written down there to try it (S-W1, ui/CustomDesk.tsx). */
const CUSTOM_RE = new RegExp(`${ORDER_RE.source}|^S-([1-9]|W\\d{1,2})$`);

/** Which merchant page an address is: `parts` is the address after /tuan, split at "/" (the first is "my"). */
export function merchantRoute(parts: readonly string[]): MerchantRoute | null {
  for (const [name, path] of Object.entries(MERCHANT_ROUTES) as [MerchantRoute, string][]) {
    const route = path.split("/");
    const same = route.length === parts.length && route.every((part, i) => (part === ":offer" ? OFFER_RE.test(parts[i]) : part === ":shop" ? SLUG_RE.test(parts[i]) : part === ":custom" ? CUSTOM_RE.test(parts[i]) : part === ":key" ? GIVE_RE.test(parts[i]) : part === parts[i]));
    if (same) return name;
  }
  return null;
}

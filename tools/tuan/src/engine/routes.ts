// 商家页的网址: one list for the Worker (which addresses are merchant pages) and the merchant app
// (which page each one shows), so a page reached by tapping also opens when its address is typed.
// Each part is matched on its own, so a slash inside a decoded slug can't make another path.
import { OFFER_RE, ORDER_RE, SLUG_RE } from "./ids";

export const MERCHANT_ROUTES = {
  home: "my",
  // (商家后台's other places along the bottom, T81: 订单, 商品, 店铺, 站长)
  list: "my/orders",
  goods: "my/goods",
  mine: "my/shop",
  site: "my/owner",
  apply: "my/apply",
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
} as const;

export type MerchantRoute = keyof typeof MERCHANT_ROUTES;

/** 定制 (T83): a request's code, as an order's; or one of an example shop's made-up ones (src/engine/custom.ts sampleCustoms), or one written down there to try it (S-W1, ui/CustomDesk.tsx). */
const CUSTOM_RE = new RegExp(`${ORDER_RE.source}|^S-([1-9]|W\\d{1,2})$`);

/** Which merchant page an address is: `parts` is the address after /tuan, split at "/" (the first is "my"). */
export function merchantRoute(parts: readonly string[]): MerchantRoute | null {
  for (const [name, path] of Object.entries(MERCHANT_ROUTES) as [MerchantRoute, string][]) {
    const route = path.split("/");
    const same = route.length === parts.length && route.every((part, i) => (part === ":offer" ? OFFER_RE.test(parts[i]) : part === ":shop" ? SLUG_RE.test(parts[i]) : part === ":custom" ? CUSTOM_RE.test(parts[i]) : part === parts[i]));
    if (same) return name;
  }
  return null;
}

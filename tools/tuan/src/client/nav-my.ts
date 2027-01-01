// The merchant's half of going from page to page (nav.ts): what each address of 商家后台 reads, asked for as a
// finger comes down on a link to it, and whether this phone already has enough of it to draw it whole.
import type { MyHome } from "../api";
import { OFFER_RE, SLUG_RE } from "../engine/ids";
import { asPressed, deskPath, getDesk, getGrowth, getHelpers, getMy, getMyCustomers, getMyDoc, getMyOffer, getMyPayments, getMyReport, getMyShop, getMyTop, session, shopShown, topPath } from "./api";
import { boardPath, getBoard, getBookSetup } from "./api-book";
import { getCustoms, getCustomSetup, getShopCustom } from "./api-custom";
import { getRun, runPath } from "./api-run";
import { kept } from "./kept";
import { partsOf } from "./nav";

export async function warmMerchant(url: URL) {
  if (!session()) return;
  if (partsOf(url.pathname)[1] === "orders") {
    const home = await asPressed(getMy);
    const shop = shopShown(home.shops, url.searchParams.get("shop") ?? "");
    return shop && asPressed(() => getDesk(shop.slug));
  }
  return asPressed(() => readFor(url));
}
function readFor(url: URL): Promise<unknown> | undefined {
  const [, kind, id, sub, one] = partsOf(url.pathname);
  if (kind === "new") {
    const from = url.searchParams.get("from");
    return from && OFFER_RE.test(from) ? Promise.all([getMy(), getMyDoc(from)]) : getMy();
  }
  if (!kind || kind === "apply" || kind === "goods" || kind === "shop" || (kind === "owner" && id !== "growth")) return getMy();
  if (kind === "owner") return getGrowth("week");
  if (kind === "t" && OFFER_RE.test(id)) return sub === "edit" ? getMyDoc(id) : getMyOffer(id);
  if (kind !== "s" || !SLUG_RE.test(id)) return;
  if (sub === "customers") return getMyCustomers(id);
  if (sub === "report") return getMyReport(id, "week");
  if (sub === "pay") return getMyPayments(id);
  if (sub === "bookings") return url.searchParams.has("see") ? undefined : getBoard(id, url.searchParams.get("day") ?? "");
  if (sub === "booking") return getBookSetup(id);
  // (定制, T83: a made-up one comes out of its example shop's list)
  if (sub === "customs") return one && !one.startsWith("S-") ? getShopCustom(one) : getCustoms(id);
  if (sub === "custom") return getCustomSetup(id);
  if (sub === "top") return getMyTop(id, url.searchParams.get("at") === "near" ? "near" : "home");
  if (sub === "run") return getRun(id);
  return url.searchParams.get("helpers") === "1" ? getHelpers(id) : getMyShop(id);
}

/** The merchant's reads behind an address (as warmMerchant asks for them). */
function merchantReads(url: URL): string[] {
  const [, kind, id, sub, one] = partsOf(url.pathname);
  if (kind === "new") {
    const from = url.searchParams.get("from");
    return from && OFFER_RE.test(from) ? ["/my", `/my/offers/${from}/doc`] : ["/my"];
  }
  if (kind === "orders") {
    const shop = shopShown(kept<MyHome>("/my")?.shops ?? [], url.searchParams.get("shop") ?? "");
    return ["/my", ...(shop ? [deskPath(shop.slug)] : [])];
  }
  if (!kind || kind === "apply" || kind === "goods" || kind === "shop" || (kind === "owner" && id !== "growth")) return ["/my"];
  if (kind === "owner") return ["/owner/growth?by=week"];
  if (kind === "t" && OFFER_RE.test(id)) return [sub === "edit" ? `/my/offers/${id}/doc` : `/my/offers/${id}`];
  if (kind !== "s" || !SLUG_RE.test(id)) return [];
  if (sub === "customers") return [`/my/shops/${id}/customers`];
  if (sub === "report") return [`/my/shops/${id}/report?by=week`];
  if (sub === "pay") return [`/my/shops/${id}/payments`];
  if (sub === "bookings") return [boardPath(id, url.searchParams.get("day") ?? "")];
  if (sub === "booking") return [`/my/shops/${id}/booking`];
  if (sub === "customs") return [one && !one.startsWith("S-") ? `/my/customs/${one}` : `/my/shops/${id}/customs`];
  if (sub === "custom") return [`/my/shops/${id}/custom`];
  if (sub === "top") return [topPath(id, url.searchParams.get("at") === "near" ? "near" : "home")];
  if (sub === "run") return [runPath(id)];
  return [url.searchParams.get("helpers") === "1" ? `/my/shops/${id}/helpers` : `/my/shops/${id}`];
}
/** A group buy, or a shop's own list, as 商家后台 was read last: whose it is and what it's called, for its page's heading while its orders or its goods come (T220). */
export function listAsKept(id: string | null): { shop: string; title: string; store: boolean; draft: boolean; orders: number } | null {
  for (const shop of kept<MyHome>("/my")?.shops ?? []) {
    const offer = shop.offers.find((one) => one.id === id);
    if (offer) return { shop: shop.name, title: offer.title, store: offer.kind === "store", draft: offer.status === "draft", orders: offer.orders };
  }
  return null;
}
/** A merchant page draws whole at once from what this phone kept of it. */
export const merchantDrawable = (url: URL) => !session() || merchantReads(url).every((path) => kept(path) !== null);

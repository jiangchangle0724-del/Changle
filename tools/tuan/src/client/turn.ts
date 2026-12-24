import { BASE } from "../base";

const path = (address: string) => address.split(/[?#]/, 1)[0];
/** The places along the bottom: a buyer's, and a merchant's (商家后台, T81). */
const tabs = new Set(["/", "/shops", "/cart", "/me", "/my", "/my/orders", "/my/goods", "/my/shop", "/my/owner"].map((at) => BASE + at));
export const isTab = (address: string) => tabs.has(path(address));

type Options = { back?: boolean; uaDidIt?: boolean; reduced?: boolean };

/** History traversal (including Forward) and the page's own back links both return. */
export function turnOf(from: string, to: string, { back, uaDidIt, reduced }: Options) {
  if (path(from) === path(to) || (back && uaDidIt)) return "none";
  if (reduced) return "fade";
  if (isTab(from) && isTab(to)) return "tab";
  return back ? "pop" : "push";
}

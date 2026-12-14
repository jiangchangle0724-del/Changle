import { BASE } from "../base";

const path = (address: string) => address.split(/[?#]/, 1)[0];
const tabs = new Set([BASE + "/", BASE + "/cart", BASE + "/me"]);
export const isTab = (address: string) => tabs.has(path(address));

type Options = { back?: boolean; uaDidIt?: boolean; reduced?: boolean };

/** History traversal (including Forward) and the page's own back links both return. */
export function turnOf(from: string, to: string, { back, uaDidIt, reduced }: Options) {
  if (path(from) === path(to) || (back && uaDidIt)) return "none";
  if (reduced) return "fade";
  if (isTab(from) && isTab(to)) return "tab";
  return back ? "pop" : "push";
}

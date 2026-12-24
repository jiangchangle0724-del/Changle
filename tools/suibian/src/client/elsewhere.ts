// What people say of a place on other sites: links that look it up there. None of them lets its ratings be shown
// here for free or beside Google's (README, "Cards"), so a tap goes and looks. Only the place's name and its city
// go along, only when someone taps, and without our address as the referrer.
import type { Place, Text } from "../engine";
import { searchName } from "./delivery";

export interface Elsewhere {
  id: "xhs" | "yelp" | "tripadvisor";
  label: Text;
  href: (p: Pick<Place, "name" | "address">) => string;
  /** Its page may want its app: tapping copies this first, to paste into the search there. */
  copy?: (p: Pick<Place, "name" | "address">) => string;
}

/** The city in Google's short address: "130-1425 Marine Dr, West Vancouver". */
const cityOf = (address: string | undefined) => address?.split(",").pop()?.trim() || "Vancouver";

/** What Chinese-speaking people write it as: its Chinese name, when it has one. */
export function chineseName(name: string): string {
  const base = name.replace(/[(（][^)）]*[)）]/g, " ");
  return base.match(/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]{2,}/gu)?.join(" ") ?? searchName(name);
}

const q = encodeURIComponent;

export const ELSEWHERE: Elsewhere[] = [
  // (its posts are tagged 温哥华 all over the region)
  { id: "xhs", label: { zh: "小红书", en: "Xiaohongshu" }, href: (p) => `https://www.xiaohongshu.com/search_result?keyword=${q(`${chineseName(p.name)} 温哥华`)}`, copy: (p) => `${chineseName(p.name)} 温哥华` },
  { id: "yelp", label: { zh: "Yelp", en: "Yelp" }, href: (p) => `https://www.yelp.ca/search?find_desc=${q(searchName(p.name))}&find_loc=${q(`${cityOf(p.address)}, BC`)}` },
  { id: "tripadvisor", label: { zh: "Tripadvisor", en: "Tripadvisor" }, href: (p) => `https://www.tripadvisor.ca/Search?q=${q(`${searchName(p.name)} ${cityOf(p.address)}`)}` },
];

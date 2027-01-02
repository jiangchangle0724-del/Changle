import type { ShopKind } from "./types";

export const XHS_TITLE_MAX = 20;
export const XHS_BODY_MAX = 1000;
export const XHS_GOODS = 6;
export const XHS_TAGS = 8;

// Try the more specific names first, including where one is a prefix of another (高贵林港).
const cities = [
  ["north-vancouver", /\bnorth\s+vancouver\b|北温/i],
  ["west-vancouver", /\bwest\s+vancouver\b|西温/i],
  ["port-coquitlam", /\bport\s+coquitlam\b|高贵林港/i],
  ["port-moody", /\bport\s+moody\b|满地宝/i],
  ["new-westminster", /\bnew\s+westminster\b|新西敏/i],
  ["richmond", /\brichmond\b|列治文/i],
  ["burnaby", /\bburnaby\b|本拿比/i],
  ["coquitlam", /\bcoquitlam\b|高贵林/i],
  ["surrey", /\bsurrey\b|素里/i],
  ["delta", /\bdelta\b|三角洲/i],
  ["langley", /\blangley\b|兰里/i],
  ["white-rock", /\bwhite\s+rock\b|白石/i],
  ["maple-ridge", /\bmaple\s+ridge\b|枫树岭/i],
  ["vancouver", /\bvancouver\b|温哥华/i],
] as const;
export type CityId = (typeof cities)[number][0];

export function citiesOf(places: readonly string[]): CityId[] {
  const found = new Set<CityId>();
  for (const place of places) {
    let first: CityId | undefined;
    let at = place.length;
    for (const [id, pattern] of cities) {
      const index = place.search(pattern);
      if (index >= 0 && index < at) {
        first = id;
        at = index;
      }
    }
    if (first) found.add(first);
  }
  return [...found];
}

export interface XhsInput {
  shop: string;
  /** the shop's page as words to type, no scheme: "changle.ca/tuan/s/lele" (Steve, 2026-12-13: searching
   * 温村好物 found nothing, so the post says where to go; words, not a link, and no code) */
  address: string;
  kind: ShopKind;
  title: string | null;
  line: string;
  goods: { name: string; price: string }[];
  when: string | null;
  pickup: string[];
  delivery: string[];
  posts: boolean;
}

export interface XhsWords {
  buyTitle(shop: string, title: string): string;
  shopTitle(city: string | null, kind: string, shop: string): string;
  kindWord(kind: ShopKind): string;
  thisTime(title: string): string;
  goodsHead: string;
  more(n: number): string;
  how(ways: string): string;
  pickup(places: string | null): string;
  delivery: string;
  post: string;
  find(shop: string, address: string): string;
  and: string;
  ways: string;
  city: Record<CityId, string>;
  tags: { always: string[]; kind: Record<ShopKind, string[]>; groupBuy: string[] };
}

// The post and its picture share only public fields. Strip links and contact details
// pasted into those fields too, and keep each name on one line.
export function xhsText(value: string): string {
  return value
    .replace(/(?:https?:\/\/|www\.)[^\s，。！？；]+/gi, " ")
    .replace(/(?:[\w.+-]+@)?(?:[\w-]+\.)+[a-z]{2,}\b(?:\/[^\s，。！？；]*)?/gi, " ")
    .replace(/(?:\+?86[ -]?)?1[3-9]\d[ .-]\d{4}[ .-]\d{4}|(?:\+?1[ .-]?)?\(?\d{3}\)?[ .-]?\d{3}[ .-]?\d{4}/g, " ")
    .replace(/(?:微信号?|wechat)\s*[:：]\s*[\w.-]+/gi, " ")
    .replace(/\s+/g, " ").trim();
}

function tagsOf(input: XhsInput, words: XhsWords): string {
  const { kind, groupBuy, always } = words.tags;
  const topic = [...kind[input.kind], ...(input.title === null ? [] : groupBuy)];
  const places = citiesOf([...input.pickup, ...input.delivery]).map((id) => words.city[id]);
  // Count after de-duplication: Vancouver, for instance, can be both a city and an always tag.
  const tags = () => [...new Set([...topic, ...places, ...always].map((s) => s.replace(/\s+/g, "")).filter(Boolean))];
  while (places.length && tags().length > XHS_TAGS) places.pop();
  return tags().slice(0, XHS_TAGS).map((tag) => "#" + tag).join(" ");
}

export function xhsPost(input: XhsInput, words: XhsWords): { title: string; body: string } {
  const shop = xhsText(input.shop);
  const buy = input.title === null ? null : xhsText(input.title);
  const pickup = citiesOf(input.pickup).map((id) => words.city[id]);
  let title = buy === null ? words.shopTitle(pickup[0] ?? null, words.kindWord(input.kind), shop) : words.buyTitle(shop, buy);
  if ([...title].length > XHS_TITLE_MAX) title = buy || shop;
  if ([...title].length > XHS_TITLE_MAX) title = [...title].slice(0, XHS_TITLE_MAX - 1).join("") + "…";

  const ways = [
    input.pickup.length && words.pickup(pickup.join(words.and) || null),
    input.delivery.length && words.delivery,
    input.posts && words.post,
  ].filter(Boolean).join(words.ways);
  const how = [input.when, ways && words.how(ways)].filter(Boolean).join("\n");
  const head = buy !== null ? words.thisTime(buy) : input.goods.length ? words.goodsHead : "";
  const goods = input.goods.slice(0, XHS_GOODS).map(({ name, price }) => xhsText(name + " " + price));
  const tail = [how, words.find(shop, input.address), tagsOf(input, words)].filter(Boolean).join("\n\n");
  const line = [...xhsText(input.line)];
  for (;;) {
    const more = input.goods.length - goods.length;
    const list = [head, ...goods, more && words.more(more)].filter(Boolean).join("\n");
    const rest = [list, tail].filter(Boolean).join("\n\n");
    const room = XHS_BODY_MAX - [...rest].length;
    if (goods.length && room < (line.length ? line.length + 2 : 0)) {
      goods.pop();
      continue;
    }
    const intro = line.slice(0, Math.max(0, room - 2)).join("");
    return { title, body: [intro, rest].filter(Boolean).join("\n\n") };
  }
}

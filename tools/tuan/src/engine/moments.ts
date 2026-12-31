// 发朋友圈 (T181): a post in WeChat's Moments, ready to go: up to nine pictures and the words with them. Moments sets a post's
// pictures three across, each cut to a square, so they're drawn square (src/client/ui/squares.ts) and there are always as
// many as fill their rows. The goods come first; the code a friend scans is the middle one of nine, else the last.
// Pure rules: which pictures, in what order, and what's said.

/** As many goods as go in one post: with the code among them, nine. */
export const MOMENTS_GOODS = 8;
/** As many of them as the words name: a longer post is folded away in Moments. */
export const MOMENTS_NAMED = 5;
/** So many pictures leave no hole: a row, two by two, two rows, three. */
const WHOLE = [3, 4, 6, 9] as const;

export type Cell =
  /** the `at`th of the goods chosen, its name and price on it */
  | { kind: "good"; at: number }
  /** another photo of one of them, nothing on it */
  | { kind: "photo"; id: string }
  /** what there is and what it costs, a line each */
  | { kind: "list" }
  /** how to order */
  | { kind: "how" }
  /** the code */
  | { kind: "code" };

/** The pictures of a post about `goods` goods, `photos`: the other ones there are of them. */
export function cellsOf(goods: number, photos: readonly string[] = []): Cell[] {
  const many = Math.min(goods, MOMENTS_GOODS);
  if (many < 1) return [];
  // (a list of one or two says nothing their own pictures don't)
  const fills: Cell[] = many < 3 ? [{ kind: "how" }] : [{ kind: "list" }, { kind: "how" }];
  let shown = many;
  let whole: number | undefined;
  for (shown = Math.min(MOMENTS_GOODS, many + photos.length); ; shown--) {
    whole = WHOLE.find((all) => all > shown);
    if (whole! - 1 - shown <= fills.length || shown === many) break;
  }
  const cells: Cell[] = [
    ...Array.from({ length: many }, (_, at): Cell => ({ kind: "good", at })),
    ...photos.slice(0, shown - many).map((id): Cell => ({ kind: "photo", id })),
    ...fills.slice(0, whole! - 1 - shown),
  ];
  cells.splice(cells.length === 8 ? 4 : cells.length, 0, { kind: "code" });
  return cells;
}

export interface Post {
  /** "圣诞家宴团", or the shop's own name */
  title: string;
  /** whose it is, where the title doesn't say; or what a shop says of itself */
  by: string;
  /** what's on its pictures, first to last: "🥟", "手工水饺", "$22 / 袋" */
  goods: readonly { sign: string; name: string; price: string }[];
  /** how many there are in all */
  all: number;
  /** when it closes, where it's had: a line each */
  facts: readonly string[];
  link: string;
}
/** The words that go with them. `more`: "还有 3 样"; `scan`: what to do with the code. */
export function postText({ title, by, goods, all, facts, link }: Post, more: (n: number) => string, scan: string): string {
  const named = goods.slice(0, MOMENTS_NAMED);
  const rest = all - named.length;
  return [[title, by].filter(Boolean).join(" · "), ...named.map(({ sign, name, price }) => [sign, name, price].filter(Boolean).join(" ")), rest > 0 && more(rest), ...facts, scan, link].filter(Boolean).join("\n");
}

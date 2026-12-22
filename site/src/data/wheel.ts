import type { T } from "../i18n";

export type Slice = {
  id: string;
  label: T;
  kind: "drink" | "safe" | "truth" | "dare" | "again" | "custom";
  /** how wide it is next to the others: left out, 1 */
  w?: number;
};

/** The three widths a slice can have. */
export const WIDTHS = { small: 0.55, normal: 1, big: 1.7 } as const;
/** A slice's width, whatever a link or an old phone says. */
export const widthOf = (s: { w?: number }) => (s.w === WIDTHS.small || s.w === WIDTHS.big ? s.w : 1);

const s = (id: string, zh: string, en: string, kind: Slice["kind"] = "drink"): Slice => ({ id, label: { zh, en }, kind });

export const DEFAULT_SLICES: Slice[] = [
  s("sip", "喝一口", "A sip"),
  s("full", "喝一杯", "Finish it"),
  s("pick", "指定一人喝", "Pick one"),
  s("neighbors", "左右两人喝", "Both sides"),
  s("all", "全桌喝", "All drink"),
  s("safe", "免罪", "Safe", "safe"),
  s("truth", "真心话", "Truth", "truth"),
  s("dare", "大冒险", "Dare", "dare"),
  s("two", "喝两口", "Two sips"),
  s("again", "再转一次", "Spin again", "again"),
];

/**
 * The drinking slices when the table plays for its own penalty: the wheel picks who takes it.
 * A sip, two sips and a whole glass all come to the same penalty, so those three read the same.
 */
const CUSTOM_LABELS: Record<string, T> = {
  sip: { zh: "自己罚", en: "You" },
  full: { zh: "自己罚", en: "You" },
  two: { zh: "自己罚", en: "You" },
  pick: { zh: "指定一人罚", en: "Pick one" },
  neighbors: { zh: "左右两人罚", en: "Both sides" },
  all: { zh: "全桌罚", en: "All of us" },
};

/**
 * A slice whose words are still the built-in ones. Rewording a built-in slice keeps its id and kind
 * (so 喝一杯 renamed 喝一杯啤酒 still costs a glass, 指定一人喝 still asks who, 真心话 still deals a card);
 * only its words are the table's own from then on.
 */
export function untouched(slice: Pick<Slice, "id" | "label">): boolean {
  const d = DEFAULT_SLICES.find((x) => x.id === slice.id);
  return !!d && d.label.zh === slice.label.zh && d.label.en === slice.label.en;
}

/** What the penalty's stamp adds under its big word: nothing when that is all the slice says (一口、两口、一杯, in the built-in words). */
export function stampNote(slice: Pick<Slice, "id" | "kind" | "label">, custom: boolean): T | undefined {
  return slice.kind === "drink" && untouched(slice) && (slice.id === "sip" || slice.id === "two" || slice.id === "full") ? undefined : sliceLabel(slice, custom);
}

/** What a slice says: an untouched built-in drinking slice reads as the table's own penalty when there is one. */
export function sliceLabel(slice: Pick<Slice, "id" | "kind" | "label">, custom: boolean): T {
  return custom && slice.kind === "drink" && untouched(slice) ? CUSTOM_LABELS[slice.id] ?? slice.label : slice.label;
}

/** Tonight's luck, person by person (a name on one phone, a seat online): how often 免罪, how many drinks in a row; and how often the whole table drank. */
export type Luck = { safe: Record<string, number>; row: Record<string, number>; all: number };
export const NO_LUCK: Luck = { safe: {}, row: {}, all: 0 };

/**
 * Count what the wheel just gave `who`, and the line the stamp carries when the wheel is being funny:
 * a third 免罪, a third drink in a row, the first round for the whole table. Most landings say nothing.
 */
export function withLuck(luck: Luck, who: string, slice: Pick<Slice, "id" | "kind">, custom: boolean): { luck: Luck; line?: T } {
  if (slice.kind === "again") return { luck };
  const own = slice.kind === "drink" && (slice.id === "sip" || slice.id === "two" || slice.id === "full");
  const safe = (luck.safe[who] ?? 0) + (slice.kind === "safe" ? 1 : 0);
  // (a round for everybody, or one handed to somebody else, neither adds to a streak nor breaks it)
  const row = own ? (luck.row[who] ?? 0) + 1 : slice.kind === "drink" ? (luck.row[who] ?? 0) : 0;
  const all = luck.all + (slice.id === "all" ? 1 : 0);
  const next: Luck = { safe: { ...luck.safe, [who]: safe }, row: { ...luck.row, [who]: row }, all };
  if (slice.kind === "safe" && safe >= 3) return { luck: next, line: { zh: `今晚第 ${safe} 次免罪了`, en: `Safe number ${safe} tonight` } };
  if (own && row >= 3) return { luck: next, line: custom ? { zh: `连着第 ${row} 把挨罚`, en: `${row} penalties in a row` } : { zh: `连着第 ${row} 把喝`, en: `${row} drinks in a row` } };
  if (slice.id === "all" && all === 1) return { luck: next, line: custom ? { zh: "今晚第一次全桌受罚", en: "The table's first together" } : { zh: "今晚第一次全桌喝", en: "First round for the table" } };
  return { luck: next };
}

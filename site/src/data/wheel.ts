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

/** How often each slice has come up tonight, by what it says ("=" in front of it: somebody may write "constructor"). */
export type Hits = Record<string, number>;
export const countHit = (hits: Hits | undefined, s: Pick<Slice, "label">): Hits => ({ ...hits, [`=${s.label.zh}`]: (hits?.[`=${s.label.zh}`] ?? 0) + 1 });
/** The one on this wheel that came up most, twice or more: the table's own words before one of ours that came up as often. */
export function mostHit(slices: readonly Slice[], hits: Hits | undefined): { i: number; n: number } | null {
  let best: { i: number; n: number } | null = null;
  const own = (i: number) => (slices[i].kind === "custom" ? 1 : 0);
  slices.forEach((s, i) => {
    const n = s.kind === "again" ? 0 : (hits?.[`=${s.label.zh}`] ?? 0);
    if (n > 1 && (!best || n > best.n || (n === best.n && own(i) > own(best.i)))) best = { i, n };
  });
  return best;
}

/** The toys a thing to do can have on the disc (their pictures: games/wheel/looks.ts); its id says which (own-sing-3). */
export const OWN_TOYS = ["star", "sing", "dance", "joke", "mimic", "animal", "praise", "photo", "squat", "gift", "nye", "cny"] as const;
export type OwnToy = (typeof OWN_TOYS)[number];

/** What a slice can say: 16 Chinese characters, or 30 letters (they are narrower, and there are more of them to a word). */
export const LABEL_WIDE = 16;
export const LABEL_LETTERS = 30;
export function cutLabel(text: string): string {
  let wide = 0;
  let out = "";
  for (const ch of text) {
    wide += ch > "\u2e7f" ? 1 : LABEL_WIDE / LABEL_LETTERS;
    if (wide > LABEL_WIDE + 1e-6) break;
    out += ch;
  }
  return out.trim();
}
/** For a field somebody writes a slice in: how many characters it takes, by what is in it so far. */
export const labelRoom = (text: string) => (/[\u2e80-\uffff]/.test(text) ? LABEL_WIDE : LABEL_LETTERS);

/** 大家来写: how many slices each person puts in, so that the wheel has six or more. */
export const eachOf = (people: number) => (people >= 6 ? 1 : people >= 3 ? 2 : 3);

/**
 * Things to do, for a slice of the table's own: one tap instead of typing. In the maker, on every
 * phone when the whole table writes (大家来写), and for a wheel that came out a little thin.
 */
export const IDEAS: { toy: OwnToy; label: T }[] = [
  { toy: "sing", label: { zh: "唱一句歌", en: "Sing a line" } },
  { toy: "dance", label: { zh: "跳十秒舞", en: "Dance ten seconds" } },
  { toy: "joke", label: { zh: "讲个冷笑话", en: "Tell a bad joke" } },
  { toy: "mimic", label: { zh: "模仿一个人", en: "Mimic someone" } },
  { toy: "animal", label: { zh: "学动物叫", en: "Animal sound" } },
  { toy: "praise", label: { zh: "夸左边的人", en: "Praise your left" } },
  { toy: "photo", label: { zh: "和左边合影", en: "Selfie, your left" } },
  { toy: "squat", label: { zh: "深蹲十个", en: "Ten squats" } },
  { toy: "star", label: { zh: "用方言说句话", en: "Say it in an accent" } },
  { toy: "joke", label: { zh: "讲件糗事", en: "An oops story" } },
  { toy: "star", label: { zh: "来段绕口令", en: "Tongue twister" } },
  { toy: "dance", label: { zh: "走一圈猫步", en: "One catwalk lap" } },
  { toy: "sing", label: { zh: "全桌合唱", en: "All sing" } },
  { toy: "squat", label: { zh: "单脚站十秒", en: "One leg, ten seconds" } },
  { toy: "photo", label: { zh: "摆搞怪表情", en: "Silliest face" } },
  { toy: "mimic", label: { zh: "学左边的人说话", en: "Talk like your left" } },
  { toy: "dance", label: { zh: "学机器人走路", en: "Walk like a robot" } },
  { toy: "joke", label: { zh: "憋笑十秒", en: "No laughing, ten sec" } },
  { toy: "praise", label: { zh: "叫对面一声老板", en: "Call one across Boss" } },
  { toy: "star", label: { zh: "一轮不许说「我」", en: "Don't say I for a round" } },
  { toy: "mimic", label: { zh: "学一个表情包", en: "Act out an emoji" } },
  { toy: "sing", label: { zh: "唱生日快乐歌", en: "Sing Happy Birthday" } },
  { toy: "star", label: { zh: "给大家倒一圈水", en: "Pour for everyone" } },
  { toy: "dance", label: { zh: "用屁股写名字", en: "Hip-write your name" } },
  { toy: "squat", label: { zh: "五个俯卧撑", en: "Five push-ups" } },
  { toy: "star", label: { zh: "大喊我最棒", en: "Shout: I'm the best" } },
  { toy: "mimic", label: { zh: "假装接老板电话", en: "Fake a call from work" } },
  { toy: "animal", label: { zh: "学猫叫三声", en: "Meow three times" } },
  { toy: "joke", label: { zh: "说一个小秘密", en: "Tell a small secret" } },
  { toy: "star", label: { zh: "和对面击掌", en: "High-five across" } },
];

/** A wheel the table wrote has at least this many slices, and at most fifteen people's and the way out. */
export const WRITTEN = { least: 6, most: 16 } as const;
/**
 * What nobody needs offering any more, because somebody else has put it in: the ready-made ones only.
 * A line of somebody's own stays between them and the wheel till it turns over.
 */
export const takenBut = (me: string, got: Readonly<Record<string, readonly Slice[]>>): string[] =>
  Object.entries(got)
    .flatMap(([who, list]) => (who === me ? [] : list.filter((x) => x.kind !== "custom" || IDEAS.some((y) => y.label.zh === x.label.zh)).map((x) => x.label.zh)))
    .sort();
/**
 * 大家来写: what everyone put in (`by`: whose), as one wheel: in no order that says whose is whose, with
 * one way out among them, and a few things to do of ours when there is little on it. `by` goes with the
 * slices, null for ours.
 */
export function wheelOf<S extends Slice, W>(put: readonly { slice: S; by: W }[], shuffle: <X>(list: X[]) => X[]): { slices: S[]; by: (W | null)[] } {
  const all: { slice: S; by: W | null }[] = [...put, { slice: { ...DEFAULT_SLICES.find((x) => x.id === "safe")! } as S, by: null }];
  for (const x of shuffle([...IDEAS])) {
    if (all.length >= WRITTEN.least) break;
    if (!all.some((y) => y.slice.label.zh === x.label.zh)) all.push({ slice: { id: `own-${x.toy}`, kind: "custom", label: { ...x.label } } as S, by: null });
  }
  const mixed = shuffle(all.slice(-WRITTEN.most));
  return { slices: mixed.map(({ slice }, i) => ownId(slice, i)), by: mixed.map((x) => x.by) };
}
/** A written slice's id is its toy and its place on the wheel; one of the wheel's own keeps its name. */
export const ownId = <S extends Slice>(s: S, at: number): S => (s.kind === "custom" ? { ...s, id: `${/^own-[a-z]+/.exec(s.id)?.[0] ?? "own-star"}-${at.toString(36)}` } : s);
/** What the stamp says of a slice somebody put in, `who` having to do it: whose it was, or that they walked into it themselves. */
export const putInBy = (name: string, own: boolean): T => (own ? { zh: "自己塞的，自己来", en: "Your own idea. Enjoy" } : { zh: `${name} 塞的`, en: `${name} put this in` });

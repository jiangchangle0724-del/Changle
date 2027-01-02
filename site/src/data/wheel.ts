import type { T } from "../i18n";
import { GROWN, PLAYS, type Play } from "./wheelPlays";

export type Slice = {
  id: string;
  label: T;
  /** game, rule: something to play (data/wheelPlays.ts), its id says which. custom: a thing to do, its words are all there is to it */
  kind: "drink" | "safe" | "truth" | "dare" | "again" | "custom" | "game" | "rule";
  /** how wide it is next to the others: left out, 1 */
  w?: number;
};

/** The three widths a slice can have. */
export const WIDTHS = { small: 0.55, normal: 1, big: 1.7 } as const;
/** A slice's width, whatever a link or an old phone says. */
export const widthOf = (s: { w?: number }) => (s.w === WIDTHS.small || s.w === WIDTHS.big ? s.w : 1);

const s = (id: string, zh: string, en: string, kind: Slice["kind"] = "drink"): Slice => ({ id, label: { zh, en }, kind });

/** The wheel's own slices: what they do is in the rules (data/wheelNight.ts has whom each comes down on). The wheels made of them: data/wheelReady.ts. */
export const BUILT_IN: readonly Slice[] = [
  s("sip", "喝一口", "A sip"),
  s("two", "喝两口", "Two sips"),
  s("full", "喝一杯", "Finish it"),
  s("pick", "指定一人喝", "Pick one"),
  s("next", "下家喝", "Next player"),
  s("prev", "上家喝", "Player before"),
  s("neighbors", "左右两人喝", "Both sides"),
  s("all", "全桌喝", "All drink"),
  s("fate", "命运点名", "Fate picks"),
  s("truth", "真心话", "Truth", "truth"),
  s("dare", "大冒险", "Dare", "dare"),
  s("safe", "免罪", "Safe", "safe"),
  s("again", "再转一次", "Spin again", "again"),
];
/** One of them, to put on a wheel. */
export const ours = (id: string): Slice => {
  const x = BUILT_IN.find((y) => y.id === id) ?? BUILT_IN[0];
  return { ...x, label: { ...x.label } };
};
/** A game or a rule, as a slice. */
export const playSlice = (p: Play): Slice => ({ id: p.id, kind: p.kind, label: { ...p.label } });

/**
 * The drinking slices when the table plays for its own penalty: the wheel picks who takes it.
 * A sip, two sips and a whole glass all come to the same penalty, so those three read the same.
 */
const CUSTOM_LABELS: Record<string, T> = {
  sip: { zh: "自己罚", en: "You" },
  full: { zh: "自己罚", en: "You" },
  two: { zh: "自己罚", en: "You" },
  pick: { zh: "指定一人罚", en: "Pick one" },
  next: { zh: "下家罚", en: "Next player" },
  prev: { zh: "上家罚", en: "Player before" },
  neighbors: { zh: "左右两人罚", en: "Both sides" },
  all: { zh: "全桌罚", en: "All of us" },
};

/**
 * A slice whose words are still the built-in ones. Rewording a built-in slice keeps its id and kind
 * (so 喝一杯 renamed 喝一杯啤酒 still costs a glass, 指定一人喝 still asks who, 真心话 still deals a card);
 * only its words are the table's own from then on.
 */
export function untouched(slice: Pick<Slice, "id" | "label">): boolean {
  const d = BUILT_IN.find((x) => x.id === slice.id);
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
  // (a game isn't their luck yet: it's for the table to lose)
  if (slice.kind === "again" || slice.kind === "game" || slice.kind === "rule") return { luck };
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

/**
 * The toys a thing to do can have on the disc: the wheel's own, then the site's (where each picture is: games/wheel/pictures.ts).
 * Its id says which (own-sing-3). The list is in links and codes: it only grows, at the end.
 */
export const OWN_TOYS = [
  "star", "sing", "dance", "joke", "mimic", "animal", "praise", "photo", "squat", "gift", "nye", "cny",
  "ghost", "cake", "camera", "clap", "clock", "cold", "cozy", "crack", "desk", "drama", "eat", "fail", "family", "guitar", "heart", "hide", "king", "laugh", "megaphone", "mic",
  "oracle", "passphrase", "pencil", "postit", "price", "prompts", "punchline", "rose", "rude", "shock", "speaker", "straightface", "superlatives", "tape", "taunt", "topoff", "trip",
  "tuan", "tune", "vip", "when", "wish",
] as const;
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

/** 大家来写: how many slices each person puts in, for a wheel with plenty on it. Where one phone goes round (`one`) everybody waits for everybody: fewer. */
export const eachOf = (people: number, phones: "each" | "one" = "each") => (phones === "one" ? (people >= 6 ? 1 : people >= 3 ? 2 : 3) : people > 10 ? 1 : people >= 6 ? 2 : people >= 3 ? 3 : 4);

const i = (toy: OwnToy, zh: string, en: string) => ({ toy, label: { zh, en } });
/**
 * Things to do, for a slice of the table's own: one tap instead of typing. In the maker, on every phone when the whole
 * table writes (大家来写), on the ready-made wheels, and for a wheel that came out a little thin.
 */
export const IDEAS: { toy: OwnToy; label: T }[] = [
  i("sing", "唱一句歌", "Sing a line"),
  i("dance", "跳十秒舞", "Dance ten seconds"),
  i("joke", "讲个冷笑话", "Tell a bad joke"),
  i("mimic", "模仿一个人", "Mimic someone"),
  i("animal", "学动物叫", "Animal sound"),
  i("praise", "夸左边的人", "Praise your left"),
  i("photo", "和左边合影", "Selfie, your left"),
  i("squat", "深蹲十个", "Ten squats"),
  i("megaphone", "用方言说句话", "Say it in an accent"),
  i("joke", "讲件糗事", "An oops story"),
  i("punchline", "来段绕口令", "Tongue twister"),
  i("dance", "走一圈猫步", "One catwalk lap"),
  i("sing", "全桌合唱", "All sing"),
  i("squat", "单脚站十秒", "One leg, ten seconds"),
  i("photo", "摆搞怪表情", "Silliest face"),
  i("mimic", "学左边的人说话", "Talk like your left"),
  i("dance", "学机器人走路", "Walk like a robot"),
  i("joke", "憋笑十秒", "No laughing, ten sec"),
  i("king", "叫对面一声老板", "Call one across Boss"),
  i("mimic", "学一个表情包", "Act out an emoji"),
  i("cake", "唱生日快乐歌", "Sing Happy Birthday"),
  i("topoff", "给大家倒一圈水", "Pour for everyone"),
  i("dance", "用屁股写名字", "Hip-write your name"),
  i("squat", "五个俯卧撑", "Five push-ups"),
  i("megaphone", "大喊我最棒", "Shout: I'm the best"),
  i("desk", "假装接老板电话", "Fake a call from work"),
  i("animal", "学猫叫三声", "Meow three times"),
  i("passphrase", "说一个小秘密", "Tell a small secret"),
  i("clap", "和对面击掌", "High-five across"),
  // (2027-01-01: looked up, and written in our own words)
  i("mimic", "介绍右边的人", "Introduce your right"),
  i("praise", "夸对面一句", "Praise one across"),
  i("tune", "说首本命歌", "Name your song"),
  i("mimic", "模仿在座一人", "Mimic someone here"),
  i("postit", "给右边起外号", "Nickname your right"),
  i("tuan", "推销手边的东西", "Sell us something"),
  i("megaphone", "用新闻腔报菜名", "Read the menu as news"),
  i("topoff", "给杯子配句台词", "Your glass speaks"),
  i("when", "三个词讲今天", "Today in three words"),
  i("rose", "说句土味情话", "A cheesy love line"),
  i("tape", "倒着念自己名字", "Your name backwards"),
  i("clock", "十秒不眨眼", "Ten sec, no blinking"),
  i("vip", "夸自己三句", "Brag three times"),
  i("drama", "用表情演部电影", "Act a film, face only"),
  i("crack", "和左边对视十秒", "Ten-second stare, left"),
  i("superlatives", "露一手绝活", "Show a hidden talent"),
  i("ghost", "三句话鬼故事", "Three-line ghost story"),
  i("guitar", "空气吉他十秒", "Air guitar, ten sec"),
  i("mic", "唱着说下一句", "Sing your next words"),
  i("prompts", "给右边看手相", "Read your right's palm"),
  i("animal", "学动物走路", "Walk like an animal"),
  i("laugh", "大笑十秒", "Laugh for ten seconds"),
  i("rude", "教大家一句方言", "Teach us some slang"),
  i("eat", "推荐一家好吃的", "Your best place to eat"),
  i("heart", "对杯子表白", "Woo your glass"),
  i("straightface", "学老师点名", "Call the register"),
  i("fail", "学婴儿哭", "Cry like a baby"),
  i("desk", "说说第一份工作", "Your first job"),
  i("pencil", "用左手签个名", "Sign left-handed"),
  i("tune", "哼歌让大家猜", "Hum one, we guess"),
  i("dance", "慢动作走一圈", "A lap in slow motion"),
  i("cold", "说个冷知识", "A useless fact"),
  i("camera", "给左边拍张大片", "Photo shoot, your left"),
  i("camera", "晒张旧照片", "Show an old photo"),
  i("wish", "今天最开心的事", "Best bit of today"),
  i("trip", "当一回导游", "Be our tour guide"),
  i("speaker", "解说左边的人", "Narrate your left"),
  i("squat", "平板支撑十秒", "Plank, ten seconds"),
  i("price", "五秒说五种水果", "Five fruits, five sec"),
  i("family", "全桌学动物叫", "All make animal noises"),
  i("clap", "拍桌子打节奏", "Drum on the table"),
  i("oracle", "变个小魔术", "Do a magic trick"),
  i("hide", "叫出所有人名字", "Name everyone here"),
  i("taunt", "说句霸总台词", "Talk like a film boss"),
  i("cozy", "慢三倍说句话", "Say it super slowly"),
  i("heart", "给对面比个心", "Finger heart, across"),
  i("shock", "学机器人客服", "Be a phone robot"),
  i("joke", "来个谐音梗", "Tell us a pun"),
  i("mimic", "模仿一种家电", "Be a home appliance"),
];
/** One of ours that isn't offered any more, for the wheels and the codes it is on. */
export const RETIRED: typeof IDEAS = [i("star", "一轮不许说「我」", "Don't say I for a round")];

/** A wheel the table wrote has at least this many slices, and at most twenty people's and the way out. */
export const WRITTEN = { least: 12, most: 21 } as const;
/**
 * What nobody needs offering any more, because somebody else has put it in: the ready-made ones only.
 * A line of somebody's own stays between them and the wheel till it turns over.
 */
export const takenBut = (me: string, got: Readonly<Record<string, readonly Slice[]>>): string[] =>
  Object.entries(got)
    .flatMap(([who, list]) => (who === me ? [] : list.filter((x) => x.kind !== "custom" || IDEAS.some((y) => y.label.zh === x.label.zh)).map((x) => x.label.zh)))
    .sort();
/** What a thin wheel is filled up with, by turns: something to play, something to do, and one rule. */
const FILL = ["game", "custom", "game", "rule", "custom", "game", "custom"] as const;
/**
 * 大家来写: what everyone put in (`by`: whose), as one wheel: in no order that says whose is whose, with
 * one way out among them, and some games and things to do of ours when there is little on it. `by` goes with the
 * slices, null for ours.
 */
export function wheelOf<W>(put: readonly { slice: Slice; by: W }[], shuffle: <X>(list: X[]) => X[]): { slices: Slice[]; by: (W | null)[] } {
  const all: { slice: Slice; by: W | null }[] = [...put, { slice: ours("safe"), by: null }];
  const more = {
    game: shuffle(PLAYS.filter((p) => p.kind === "game" && !GROWN.includes(p.id)).map(playSlice)),
    rule: shuffle(PLAYS.filter((p) => p.kind === "rule").map(playSlice)),
    custom: shuffle(IDEAS.map((x): Slice => ({ id: `own-${x.toy}`, kind: "custom", label: { ...x.label } }))),
  };
  for (let k = 0; all.length < WRITTEN.least; k++) {
    const x = more[FILL[k % FILL.length]].find((y) => !all.some((z) => z.slice.label.zh === y.label.zh));
    if (x) all.push({ slice: x, by: null });
  }
  const mixed = shuffle(all.slice(-WRITTEN.most));
  return { slices: mixed.map(({ slice }, i) => ownId(slice, i)), by: mixed.map((x) => x.by) };
}
/** A written slice's id is its toy and its place on the wheel; one of the wheel's own keeps its name. */
export const ownId = <S extends Slice>(s: S, at: number): S => (s.kind === "custom" ? { ...s, id: `${/^own-[a-z]+/.exec(s.id)?.[0] ?? "own-star"}-${at.toString(36)}` } : s);
/** What the stamp says of a slice somebody put in, `who` having to do it: whose it was, or that they walked into it themselves. */
export const putInBy = (name: string, own: boolean): T => (own ? { zh: "自己塞的，自己来", en: "Your own idea. Enjoy" } : { zh: `${name} 塞的`, en: `${name} put this in` });

import type { T } from "../i18n";
import { BUILT_IN, IDEAS, ours, playSlice, RETIRED, widthOf, type OwnToy, type Slice } from "./wheel";
import { playOf, PLAYS, type PlayKind } from "./wheelPlays";

/**
 * 命运转盘 · the ready-made wheels, for the phones and the rooms server alike. Each has sixteen slices up at a time and far
 * more behind them: a game, a rule or a thing to do that has come up makes room for a fresh one before the next turn
 * (`swap`), and nothing comes back before everything has been up. The ones that do something by themselves (喝一口, 免罪,
 * 再转一次…) stay where they are.
 */
export type ReadyId = "classic" | "games" | "sober" | "heavy" | "ice" | "show" | "xmas" | "nye" | "cny";
export type Ready = {
  id: ReadyId;
  name: T;
  blurb: T;
  /** the line for a table with a penalty of its own */
  dry?: T;
  slices: readonly Slice[];
  /** what waits behind them, by what it is; nothing: those stay on */
  more: Partial<Record<Slice["kind"], readonly Slice[]>>;
};

/** Things to do that only belong to a few days a year. */
const SEASONAL: { toy: OwnToy; label: T }[] = [
  ["sing", "唱句圣诞歌", "Sing a carol"],
  ["gift", "送左边一样东西", "Give your left a gift"],
  ["mimic", "学圣诞老人笑", "Ho ho ho like Santa"],
  ["praise", "谢在座一个人", "Thank someone here"],
  ["dance", "学麋鹿跑一圈", "One reindeer lap"],
  ["photo", "全桌合影", "Group photo"],
  ["wish", "说出你的愿望", "Say your wish aloud"],
  ["nye", "说句祝酒词", "Make a toast"],
  ["joke", "今年最糗的事", "Your worst moment"],
  ["sing", "唱你的年度歌", "Your song of the year"],
  ["star", "明年想做的事", "One wish for next year"],
  ["nye", "大喊十秒倒数", "Shout a countdown"],
  ["photo", "今年最后合影", "Last photo of the year"],
  ["cny", "说句吉祥话", "A lucky wish"],
  ["gift", "发个小红包", "A tiny red packet"],
  ["animal", "学羊叫三声", "Bleat three times"],
  ["mimic", "学亲戚催婚", "Play the nosy aunt"],
  ["praise", "夸长辈一句", "Praise an elder"],
  ["sing", "唱句过年的歌", "Sing a New Year song"],
  ["photo", "拍张全家福", "Family photo"],
  ["megaphone", "学春晚主持人", "Host the big gala"],
].map(([toy, zh, en]) => ({ toy: toy as OwnToy, label: { zh, en } }));

/** Everything to do that comes with the game, by its Chinese words. */
export const THINGS: ReadonlyMap<string, { toy: OwnToy; label: T }> = new Map([...RETIRED, ...SEASONAL, ...IDEAS].map((x) => [x.label.zh, x]));
const NUMBER = new Map([...THINGS.keys()].map((zh, n) => [zh, n.toString(36)]));

/** A slice by its name: one of the wheel's own (sip), a game or a rule (g-seven, r-me), or a thing to do by its Chinese words. */
function one(name: string): Slice {
  const play = playOf(name);
  if (play) return playSlice(play);
  const x = THINGS.get(name);
  return x ? { id: `own-${x.toy}-${NUMBER.get(name)}`, kind: "custom", label: { ...x.label } } : ours(name);
}
const list = (names: string): Slice[] => names.split(/\s+/).filter(Boolean).map(one);
const plays = (kind: PlayKind, but: string[] = []) => PLAYS.filter((p) => p.kind === kind && !but.includes(p.id)).map(playSlice);
const ideas = () => IDEAS.map((x) => one(x.label.zh));
/** (singles are for a table of grown-ups) */
const GAMES = plays("game", ["g-single"]);
const RULES = plays("rule");

/**
 * Each goes on with one tap and can be changed from there. A written slice is a thing to do (it lands as its own stamp); the
 * drinking ones are the built-in kinds, so a table that plays for its own penalty (设置里的自定义惩罚) sees them in those words.
 */
export const PRESETS: readonly Ready[] = [
  {
    id: "classic",
    name: { zh: "经典", en: "Classic" },
    blurb: { zh: "喝的、问的、玩的都有", en: "Drinks, questions, games" },
    dry: { zh: "罚的、问的、玩的都有", en: "Penalties, questions, games" },
    slices: list("sip g-kinds full truth pick g-likely safe all dare r-me neighbors g-hands two fate 给右边起外号 again"),
    more: { game: GAMES, rule: RULES, custom: ideas() },
  },
  {
    // (with 全桌喝 on it: whoever loses here drinks, as on 经典; on a wheel with no drink at all they do something small instead, data/wheelPlays.ts `payOn`)
    id: "games",
    name: { zh: "小游戏", en: "Mini games" },
    blurb: { zh: "一格一种玩法，玩过就换", en: "Play one, and a new one is on" },
    slices: list("g-seven g-likely r-king g-melon g-eyes safe g-lie g-bomb all r-me g-have g-three again g-kinds g-rpsall g-frog"),
    more: { game: GAMES, rule: RULES },
  },
  {
    id: "sober",
    name: { zh: "清醒局", en: "Sober" },
    blurb: { zh: "一口酒都没有", en: "Not a drop" },
    slices: list("truth g-nose 唱一句歌 dare g-story 夸左边的人 safe r-king g-fingers truth 模仿一种家电 g-battery again dare 讲个冷笑话 g-moves"),
    more: { game: GAMES, rule: RULES, custom: ideas() },
  },
  {
    id: "ice",
    name: { zh: "破冰", en: "Icebreaker" },
    blurb: { zh: "刚认识的人先玩这个", en: "For people who just met" },
    slices: list("truth g-lie 介绍右边的人 g-have safe 说首本命歌 g-birthday 叫出所有人名字 again g-far 三个词讲今天 g-hands truth r-ask 和对面击掌 g-match"),
    more: {
      game: list("g-lie g-have g-birthday g-far g-hands g-match g-never g-count g-fingers g-palms g-eyes g-story g-late g-steps g-battery g-time g-hotpot g-whisper g-rps g-shop g-moves g-likely g-kinds g-nose"),
      rule: list("r-ask r-me r-no r-tongue r-thumb r-own r-left"),
      custom: list("介绍右边的人 说首本命歌 叫出所有人名字 三个词讲今天 和对面击掌 推荐一家好吃的 说说第一份工作 今天最开心的事 讲件糗事 夸对面一句 和左边合影 说个冷知识 教大家一句方言 晒张旧照片 给右边看手相 说一个小秘密 给对面比个心 来个谐音梗 露一手绝活 夸左边的人 推销手边的东西 当一回导游 用方言说句话 哼歌让大家猜 摆搞怪表情 用左手签个名"),
    },
  },
  {
    id: "show",
    name: { zh: "才艺秀", en: "Showtime" },
    blurb: { zh: "又唱又跳又演", en: "Sing it, dance it, act it" },
    slices: list("唱一句歌 g-mime 跳十秒舞 模仿在座一人 safe g-sing 空气吉他十秒 用表情演部电影 走一圈猫步 again g-moves 说句霸总台词 全桌合唱 r-meow 来段绕口令 学机器人客服"),
    more: {
      game: list("g-mime g-sing g-moves g-story g-freeze g-laugh g-opposite g-squat"),
      rule: list("r-meow r-king r-hush r-tongue r-teeth"),
      custom: list("唱一句歌 跳十秒舞 模仿在座一人 空气吉他十秒 用表情演部电影 走一圈猫步 说句霸总台词 全桌合唱 来段绕口令 学机器人客服 唱着说下一句 慢动作走一圈 学老师点名 用新闻腔报菜名 露一手绝活 变个小魔术 哼歌让大家猜 拍桌子打节奏 模仿一种家电 解说左边的人 三句话鬼故事 给杯子配句台词 对杯子表白 学动物走路 摆搞怪表情 学猫叫三声 讲个冷笑话 来个谐音梗 学机器人走路 学婴儿哭 说句土味情话 假装接老板电话 学左边的人说话 大喊我最棒 学一个表情包 唱生日快乐歌"),
    },
  },
  {
    id: "heavy",
    name: { zh: "猛局", en: "Heavy" },
    blurb: { zh: "酒多话少，免罪只有一格", en: "More drinking, one Safe" },
    dry: { zh: "罚多话少，免罪只有一格", en: "More penalties, one Safe" },
    slices: list("sip g-seven two pick full next dare g-rpsall safe all prev r-mate neighbors fate sip again"),
    more: { game: plays("game"), rule: RULES },
  },
];

/** The ones that come out for a few days a year, at the front of the shelf. What makes them that day's stays on. */
export const SEASONS: readonly Ready[] = [
  {
    id: "xmas",
    name: { zh: "圣诞", en: "Christmas" },
    blurb: { zh: "只摆到 26 号", en: "Here till the 26th" },
    slices: list("唱句圣诞歌 truth 送左边一样东西 g-likely 学圣诞老人笑 safe 谢在座一个人 g-shop dare 学麋鹿跑一圈 r-hush again 全桌合影 g-whisper 说出你的愿望 g-sing"),
    more: { game: GAMES, rule: RULES },
  },
  {
    id: "nye",
    name: { zh: "跨年", en: "New Year's Eve" },
    blurb: { zh: "倒数之前先转几把", en: "A few spins before midnight" },
    slices: list("说句祝酒词 g-count 今年最糗的事 truth 谢在座一个人 safe 唱你的年度歌 g-have 明年想做的事 again 大喊十秒倒数 r-no all 今年最后合影 dare g-likely"),
    more: { game: GAMES, rule: RULES },
  },
  {
    id: "cny",
    name: { zh: "过年", en: "Lunar New Year" },
    blurb: { zh: "吉祥话、小红包、学羊叫", en: "Lucky words and red packets" },
    slices: list("说句吉祥话 g-seven 发个小红包 truth 学羊叫三声 safe 学亲戚催婚 g-hotpot 夸长辈一句 again 唱句过年的歌 g-melon 拍张全家福 r-no 学春晚主持人 dare"),
    more: { game: GAMES, rule: RULES },
  },
];

export const readyOf = (id: unknown): Ready | undefined => [...PRESETS, ...SEASONS].find((p) => p.id === id);
export const copyOf = (slices: readonly Slice[]): Slice[] => slices.map((x) => ({ ...x, label: { ...x.label } }));

/** What makes two slices the same one, wherever each came from. */
const key = (x: Slice) => (x.kind === "custom" ? x.label.zh : x.id);
/** The ones of `kind` that wait behind a ready-made wheel, none of them on `slices` and none in `seen`. */
const waiting = (p: Ready, kind: Slice["kind"], slices: readonly Slice[], seen: readonly string[]) => (p.more[kind] ?? []).filter((x) => !seen.includes(key(x)) && !slices.some((y) => key(y) === key(x)));
const draw = <X>(from: readonly X[], rand: () => number): X => from[Math.min(from.length - 1, Math.floor(rand() * from.length))];

/** A ready-made wheel for a new night: the same places for the same kinds of thing, and not last night's games on them. */
export function deal(id: ReadyId, rand: () => number): Slice[] {
  const p = readyOf(id)!;
  const out = copyOf(p.slices);
  out.forEach((x, i) => {
    const from = [...waiting(p, x.kind, out, []), ...(p.more[x.kind] ? [x] : [])];
    if (from.length > 1) out[i] = copyOf([draw(from, rand)])[0];
  });
  return out;
}

/**
 * 转过的换新: slice `i` of a ready-made wheel has come up. Something fresh of the same kind takes its place, none that has
 * been up before (`seen`) until all of them have. Null: it stays.
 */
export function swap(id: ReadyId | null | undefined, slices: readonly Slice[], i: number, seen: readonly string[], rand: () => number): { slices: Slice[]; seen: string[] } | null {
  const p = readyOf(id);
  const old = slices[i];
  if (!p || !old || !p.more[old.kind]?.length) return null;
  let known = [...new Set([...seen, key(old)])];
  let from = waiting(p, old.kind, slices, known);
  if (!from.length) {
    // (everything has had its turn: all over again)
    const all = new Set(p.more[old.kind]!.map(key));
    known = [...known.filter((k) => !all.has(k)), key(old)];
    from = waiting(p, old.kind, slices, known);
  }
  if (!from.length) return null;
  const fresh = copyOf([draw(from, rand)])[0];
  return { slices: slices.map((x, k) => (k === i ? fresh : x)), seen: known };
}

/* ---------- a wheel kept from before ---------- */

/** What the ready-made wheels were until 2027-01-01, with ten to twelve slices: a phone that kept one of those gets today's. */
const BEFORE: Record<Exclude<ReadyId, "games">, string> = {
  classic: "喝一口|喝一杯|指定一人喝|左右两人喝|全桌喝|免罪|真心话|大冒险|喝两口|再转一次",
  sober: "真心话|唱一句歌|大冒险|学动物叫|免罪|夸左边的人|真心话|深蹲十个|再转一次|模仿一个人|大冒险|讲个冷笑话",
  ice: "真心话|和对面击掌|讲件糗事|和左边合影|免罪|介绍右边的人|学动物叫|真心话|夸对面一句|再转一次|说首本命歌",
  show: "唱一句歌|跳十秒舞|模仿在座一人|全桌合唱|免罪|讲个冷笑话|走一圈猫步|学猫叫三声|再转一次|来段绕口令|摆搞怪表情",
  heavy: "喝一口|喝两口|喝一杯|全桌喝|左右两人喝|指定一人喝|大冒险|免罪|喝一口|再转一次",
  xmas: "唱句圣诞歌|真心话|送左边一样东西|学圣诞老人笑|免罪|谢在座一个人|大冒险|学麋鹿跑一圈|再转一次|全桌合影|说出你的愿望",
  nye: "说句祝酒词|今年最糗的事|真心话|谢在座一个人|免罪|唱你的年度歌|明年想做的事|再转一次|大喊十秒倒数|全桌喝|今年最后合影|大冒险",
  cny: "说句吉祥话|发个小红包|真心话|学羊叫三声|免罪|学亲戚催婚|夸长辈一句|再转一次|唱句过年的歌|拍张全家福|学春晚主持人|大冒险",
};
export function wasReady(slices: readonly Slice[]): ReadyId | null {
  const words = slices.map((x) => x.label.zh).join("|");
  return slices.every((x) => widthOf(x) === 1) ? ((Object.keys(BEFORE) as (keyof typeof BEFORE)[]).find((id) => BEFORE[id] === words) ?? null) : null;
}

/** A wheel kept by an older version of the page, our own slices on it in today's words. */
export function refresh(slices: readonly Slice[]): Slice[] {
  return slices.map((x) => {
    const now = x.kind === "custom" ? (x.label.en !== x.label.zh ? THINGS.get(x.label.zh) : undefined) : (playOf(x.id) ?? BUILT_IN.find((y) => y.id === x.id));
    return now && now.label.zh === x.label.zh ? { ...x, label: { ...now.label } } : x;
  });
}

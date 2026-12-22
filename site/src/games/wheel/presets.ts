import type { Heat } from "../../data/truthDare";
import { DEFAULT_SLICES, widthOf, type Slice } from "../../data/wheel";
import type { T } from "../../i18n";
import { homeSeason } from "../../router";
import { OWN_TOYS, type Toy } from "./looks";

/**
 * 命运转盘 · the wheels a table can put on: the ready-made ones, the things to do a slice can say,
 * the ones this phone keeps, and a wheel as a link (`?c=`), so a friend's phone can have it too.
 */

const s = (id: string, zh: string, en: string, kind: Slice["kind"] = "custom"): Slice => ({ id, label: { zh, en }, kind });
const SIP = DEFAULT_SLICES.find((x) => x.id === "sip")!;
const built = (id: string) => ({ ...(DEFAULT_SLICES.find((x) => x.id === id) ?? SIP) });

export type Preset = { id: "classic" | "sober" | "heavy" | "ice" | "show" | "xmas" | "nye" | "cny"; name: T; blurb: T; /** the line for a table with a penalty of its own */ dry?: T; slices: Slice[] };

/**
 * Each goes on with one tap and can be changed from there. A written slice is a thing to do (it lands
 * as its own stamp); the drinking ones are the built-in kinds, so a table that plays for its own
 * penalty (设置里的自定义惩罚) sees them in those words.
 */
export const PRESETS: Preset[] = [
  { id: "classic", name: { zh: "经典", en: "Classic" }, blurb: { zh: "喝的、问的、做的都有", en: "Drinks, questions, dares" }, dry: { zh: "罚的、问的、做的都有", en: "Penalties, questions, dares" }, slices: DEFAULT_SLICES },
  {
    id: "sober",
    name: { zh: "清醒局", en: "Sober" },
    blurb: { zh: "一口酒都没有", en: "Not a drop" },
    slices: [
      built("truth"),
      s("task-sing", "唱一句歌", "Sing a line"),
      built("dare"),
      s("task-animal", "学动物叫", "Animal sound"),
      built("safe"),
      s("task-compliment", "夸左边的人", "Praise your left"),
      built("truth"),
      s("task-squats", "深蹲十个", "Ten squats"),
      built("again"),
      s("task-impersonate", "模仿一个人", "Mimic someone"),
      built("dare"),
      s("task-joke", "讲个冷笑话", "Tell a bad joke"),
    ],
  },
  {
    id: "ice",
    name: { zh: "破冰", en: "Icebreaker" },
    blurb: { zh: "刚认识的人先玩这个", en: "For people who just met" },
    slices: [
      built("truth"),
      s("own-star-i1", "和对面击掌", "High-five across"),
      s("own-joke-i2", "讲件糗事", "An oops story"),
      s("own-photo-i3", "和左边合影", "Selfie, your left"),
      built("safe"),
      s("own-mimic-i4", "介绍右边的人", "Introduce your right"),
      s("own-animal-i5", "学动物叫", "Animal sound"),
      built("truth"),
      s("own-praise-i6", "夸对面一句", "Praise one across"),
      built("again"),
      s("own-sing-i7", "说首本命歌", "Name your song"),
    ],
  },
  {
    id: "show",
    name: { zh: "才艺秀", en: "Showtime" },
    blurb: { zh: "又唱又跳又演", en: "Sing it, dance it, act it" },
    slices: [
      s("own-sing-s1", "唱一句歌", "Sing a line"),
      s("own-dance-s2", "跳十秒舞", "Dance ten seconds"),
      s("own-mimic-s3", "模仿在座一人", "Mimic someone here"),
      s("own-sing-s4", "全桌合唱", "All sing"),
      built("safe"),
      s("own-joke-s5", "讲个冷笑话", "Tell a bad joke"),
      s("own-dance-s6", "走一圈猫步", "One catwalk lap"),
      s("own-animal-s7", "学猫叫三声", "Meow three times"),
      built("again"),
      s("own-star-s8", "来段绕口令", "Tongue twister"),
      s("own-photo-s9", "摆搞怪表情", "Silliest face"),
    ],
  },
  {
    id: "heavy",
    name: { zh: "猛局", en: "Heavy" },
    blurb: { zh: "酒多话少，免罪只有一格", en: "More drinking, one Safe" },
    dry: { zh: "罚多话少，免罪只有一格", en: "More penalties, one Safe" },
    slices: [built("sip"), built("two"), built("full"), built("all"), built("neighbors"), built("pick"), built("dare"), built("safe"), built("sip"), built("again")],
  },
];

/** The ones that come out for a few days a year, at the front of the shelf. */
export const SEASONS: Preset[] = [
  {
    id: "xmas",
    name: { zh: "圣诞", en: "Christmas" },
    blurb: { zh: "只摆到 26 号", en: "Here till the 26th" },
    slices: [
      s("own-sing-x1", "唱句圣诞歌", "Sing a carol"),
      built("truth"),
      s("own-gift-x2", "送左边一样东西", "Give your left a gift"),
      s("own-mimic-x3", "学圣诞老人笑", "Ho ho ho like Santa"),
      built("safe"),
      s("own-praise-x4", "谢在座一个人", "Thank someone here"),
      built("dare"),
      s("own-dance-x5", "学麋鹿跑一圈", "One reindeer lap"),
      built("again"),
      s("own-photo-x6", "全桌合影", "Group photo"),
      s("own-star-x7", "说出你的愿望", "Say your wish aloud"),
    ],
  },
  {
    id: "nye",
    name: { zh: "跨年", en: "New Year's Eve" },
    blurb: { zh: "倒数之前先转几把", en: "A few spins before midnight" },
    slices: [
      s("own-nye-n1", "说句祝酒词", "Make a toast"),
      s("own-joke-n2", "今年最糗的事", "Your worst moment"),
      built("truth"),
      s("own-praise-n3", "谢在座一个人", "Thank someone here"),
      built("safe"),
      s("own-sing-n4", "唱你的年度歌", "Your song of the year"),
      s("own-star-n5", "明年想做的事", "One wish for next year"),
      built("again"),
      s("own-nye-n6", "大喊十秒倒数", "Shout a countdown"),
      built("all"),
      s("own-photo-n7", "今年最后合影", "Last photo of the year"),
      built("dare"),
    ],
  },
  {
    id: "cny",
    name: { zh: "过年", en: "Lunar New Year" },
    blurb: { zh: "吉祥话、小红包、学羊叫", en: "Lucky words and red packets" },
    slices: [
      s("own-cny-c1", "说句吉祥话", "A lucky wish"),
      s("own-gift-c2", "发个小红包", "A tiny red packet"),
      built("truth"),
      s("own-animal-c3", "学羊叫三声", "Bleat three times"),
      built("safe"),
      s("own-mimic-c4", "学亲戚催婚", "Play the nosy aunt"),
      s("own-praise-c5", "夸长辈一句", "Praise an elder"),
      built("again"),
      s("own-sing-c6", "唱句过年的歌", "Sing a New Year song"),
      s("own-photo-c7", "拍张全家福", "Family photo"),
      s("own-joke-c8", "学春晚主持人", "Host the big gala"),
      built("dare"),
    ],
  },
];
/** Which of them are out today, on this phone's clock. (New Year's Eve and 过年 come and go with the home page's own.) */
export function seasonWheels(today: Date): Preset[] {
  const at = homeSeason(today);
  const xmas = today.getMonth() === 11 && today.getDate() >= 15 && today.getDate() <= 26;
  return SEASONS.filter((p) => (p.id === "xmas" ? xmas : p.id === at));
}

/** Things to do, for a slice of the table's own: one tap instead of typing. */
export const IDEAS: { toy: Toy; label: T }[] = [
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
];
let made = 0;
/** A slice of the table's own: a thing to do, with its toy. */
export const ownSlice = (toy: Toy, label: T, w?: number): Slice => ({ id: `own-${toy}-${(made = (made + 1) % 1000).toString(36)}`, kind: "custom", label: { ...label }, ...(w && w !== 1 ? { w } : {}) });

const same = (a: readonly Slice[], b: readonly Slice[]) => a.length === b.length && a.every((x, i) => x.id === b[i].id && x.kind === b[i].kind && x.label.zh === b[i].label.zh && x.label.en === b[i].label.en && widthOf(x) === widthOf(b[i]));

/** Which ready-made wheel a list of slices still is, if any. */
export const presetOf = (list: readonly Slice[]) => [...PRESETS, ...SEASONS].find((p) => same(p.slices, list)) ?? null;

/** What the wheel on the screen is called: a ready-made one, one this phone keeps, or just the table's own. */
export function wheelName(list: readonly Slice[]): T {
  const ready = presetOf(list);
  if (ready) return { zh: `${ready.name.zh}转盘`, en: `${ready.name.en} wheel` };
  const mine = loadMine().find((w) => same(w.slices, list));
  return mine ? { zh: mine.name, en: mine.name } : { zh: "我们的转盘", en: "Our own wheel" };
}
export const isSame = same;

/** A wheel kept by an older version of the page, its built-in slices in today's words. */
export function refresh(list: readonly Slice[]): Slice[] {
  const now = new Map(PRESETS.flatMap((p) => p.slices).filter((x) => x.id.startsWith("task-")).map((x) => [x.id, x]));
  return list.map((x) => {
    const n = now.get(x.id);
    return n && n.label.zh === x.label.zh ? { ...x, label: { ...n.label } } : x;
  });
}

/* ---------- the ones this phone keeps ---------- */

export type SavedWheel = { id: string; name: string; slices: Slice[]; heat: Heat };
const MINE_KEY = "lazysusan.wheel.mine.v1";
export const MAX_SAVED = 12;

/** Newest first. */
export function loadMine(): SavedWheel[] {
  try {
    const list = JSON.parse(localStorage.getItem(MINE_KEY) ?? "[]") as SavedWheel[];
    return Array.isArray(list) ? list.filter((w) => w && typeof w.name === "string" && Array.isArray(w.slices) && w.slices.length >= 2) : [];
  } catch {
    return [];
  }
}

export function storeMine(list: SavedWheel[]) {
  try {
    localStorage.setItem(MINE_KEY, JSON.stringify(list.slice(0, MAX_SAVED)));
  } catch {
    /* fine */
  }
}

/* ---------- a wheel as a link ---------- */

export const NAME_MAX = 16;
export const LABEL_MAX = 16;
export const SLICES_MAX = 12;

const BUILT_IN = new Map(DEFAULT_SLICES.map((x) => [x.id, x]));
/** One line of plain words, no longer than `max`: what comes in a link is anybody's. */
const tidy = (x: unknown, max: number) =>
  typeof x === "string"
    ? Array.from(x.replace(/[\p{C}\p{Z}\s]+/gu, " ").trim())
        .slice(0, max)
        .join("")
        .trim()
    : "";

const to64 = (text: string) => {
  let bytes = "";
  for (const b of new TextEncoder().encode(text)) bytes += String.fromCharCode(b);
  return btoa(bytes).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};
const from64 = (code: string) => new TextDecoder("utf-8", { fatal: true }).decode(Uint8Array.from(atob(code.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0)));

/** The page takes at most 1600 characters after ?c= (router.ts). */
const CODE_MAX = 1500;

/** `[1, name, [[id], [id, zh, en, width], …]]`: a built-in slice in its own words is only its id. */
export function packWheel(name: string, slices: readonly Slice[], both = true): string {
  const rows = slices.slice(0, SLICES_MAX).map((x) => {
    const b = BUILT_IN.get(x.id);
    const plain = b && b.label.zh === x.label.zh && b.label.en === x.label.en;
    const id = b ? x.id : /^(own-[a-z]+|task-[a-z]+)/.exec(x.id)?.[0] ?? "own-star";
    const row: (string | number)[] = plain ? [id] : [id, tidy(x.label.zh, LABEL_MAX)];
    const w = widthOf(x);
    const en = both && x.label.en !== x.label.zh ? tidy(x.label.en, 24) : "";
    if (!plain && (en || w !== 1)) row.push(en);
    else if (plain && w !== 1) row.push("", "");
    if (w !== 1) row.push(w);
    return row;
  });
  const code = to64(JSON.stringify([1, tidy(name, NAME_MAX), rows]));
  // (too much for a link in two languages: then in the first)
  return both && code.length > CODE_MAX ? packWheel(name, slices, false) : code;
}

export function readWheel(code: string): { name: string; slices: Slice[] } | null {
  try {
    const got = JSON.parse(from64(code)) as [number, unknown, unknown[]];
    if (!Array.isArray(got) || got[0] !== 1 || !Array.isArray(got[2])) return null;
    const slices: Slice[] = [];
    got[2].slice(0, SLICES_MAX).forEach((raw, i) => {
      if (!Array.isArray(raw) || typeof raw[0] !== "string") return;
      const b = BUILT_IN.get(raw[0]);
      const zh = tidy(raw[1], LABEL_MAX);
      const en = tidy(raw[2], 24) || zh;
      if (!b && !zh) return;
      const w = widthOf({ w: raw[3] as number });
      const toy = (/^own-([a-z]+)$/.exec(raw[0])?.[1] ?? "star") as Toy;
      const id = b ? b.id : /^task-[a-z]{1,12}$/.test(raw[0]) ? raw[0] : `own-${OWN_TOYS.includes(toy) ? toy : "star"}-l${i.toString(36)}`;
      slices.push({ id, kind: b ? b.kind : "custom", label: zh ? { zh, en } : { ...b!.label }, ...(w !== 1 ? { w } : {}) });
    });
    return slices.length >= 2 ? { name: tidy(got[1], NAME_MAX), slices } : null;
  } catch {
    return null;
  }
}

export const wheelLink = (name: string, slices: readonly Slice[], from: "friend" | "qr") => `https://changle.ca/g/wheel-of-fate/play?c=${packWheel(name, slices)}&from=${from}`;

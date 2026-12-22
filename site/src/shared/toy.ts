/**
 * Everyone's 公仔 (their Mini): a glossy vinyl toy of themselves, cousin of the dumpling and of the
 * game toys on the home page. What it wears is a handful of ids and colour numbers, kept on the phone
 * and on the account (the rooms server checks it with `checkToy`). The parts are made by
 * site/scripts/toy/ and drawn by src/account/toy/.
 *
 * Only add to these lists, at the end: a colour is saved as its place in the list.
 */

/** the skin: the toy's own colours, like a photo's, so they live here as data and not as design tokens */
export const TOY_SKINS = ["#ffe6d6", "#ffd2b3", "#f3ba93", "#dd9f73", "#c28253", "#a76b42", "#8a5735", "#6f4529", "#56341f"] as const;
export const TOY_HAIR = ["#2b2024", "#4a2c20", "#7a4326", "#a2542c", "#c98a4b", "#ecc873", "#f1e8d8", "#b9b6c9", "#c93b32", "#f08a3c", "#ff8fb8", "#8a63e8", "#4a86ff", "#43d6a0"] as const;
export const TOY_EYES = ["#6b3f6e", "#7a4a26", "#2f6fd0", "#2c9a6b", "#8d8fa6", "#c9862b", "#d23f6e", "#7b4be0"] as const;

/** what the clothes and hats come in: two colours that go together, with trousers and shoes that suit them */
export const TOY_COLORS = [
  { main: "#ffb62a", trim: "#ff8f1f", pants: "#4a6cf0", shoe: "#ff5fa2" },
  { main: "#ffffff", trim: "#ff5fa2", pants: "#4b7bd6", shoe: "#ffb82e" },
  { main: "#e5383b", trim: "#ffcf4a", pants: "#2f2a48", shoe: "#ffffff" },
  { main: "#22d3a6", trim: "#ff8c42", pants: "#33305a", shoe: "#ff8c42" },
  { main: "#2b3fb0", trim: "#ffb82e", pants: "#3a3550", shoe: "#f4f0ff" },
  { main: "#ff8fbf", trim: "#ff4d8d", pants: "#fbf3ff", shoe: "#ff4d7e" },
  { main: "#8a63ff", trim: "#31d6e0", pants: "#2b2550", shoe: "#31d6e0" },
  { main: "#2f2a3c", trim: "#b6e83a", pants: "#211e2c", shoe: "#b6e83a" },
  { main: "#5fb8ff", trim: "#ffffff", pants: "#3d4fb5", shoe: "#ffffff" },
  { main: "#9fd356", trim: "#fff1c9", pants: "#6b4f3a", shoe: "#fff1c9" },
  { main: "#c98d5b", trim: "#ffe3c2", pants: "#5b3d2b", shoe: "#ffe3c2" },
  { main: "#ff6b5e", trim: "#4be38f", pants: "#2f6b4f", shoe: "#4be38f" },
  { main: "#b9b3c9", trim: "#ff9cc5", pants: "#5a5470", shoe: "#ff9cc5" },
  { main: "#fff1dc", trim: "#a9713f", pants: "#8a5a3a", shoe: "#a9713f" },
  { main: "#ffe14a", trim: "#31b9ff", pants: "#2f6bff", shoe: "#ff5fa2" },
  { main: "#8f1f3b", trim: "#2b2735", pants: "#2b2735", shoe: "#8f1f3b" },
] as const;

type Item = { id: string; zh: string; en: string; /** the colours it comes in when picked (a place in TOY_COLORS); -1 its own */ c?: number };

export const TOY_HAIRS = [
  { id: "messy", zh: "碎发", en: "Messy" },
  { id: "curtain", zh: "中分", en: "Curtains" },
  { id: "sidepart", zh: "侧分", en: "Side part" },
  { id: "bob", zh: "波波头", en: "Bob" },
  { id: "long", zh: "齐刘海长发", en: "Long, blunt bangs" },
  { id: "wavy", zh: "大波浪", en: "Waves" },
  { id: "pony", zh: "高马尾", en: "Ponytail" },
  { id: "twin", zh: "双马尾", en: "Twin tails" },
  { id: "bun", zh: "丸子头", en: "Bun" },
  { id: "buns", zh: "哪吒头", en: "Space buns" },
  { id: "braids", zh: "麻花辫", en: "Braids" },
  { id: "bowl", zh: "蘑菇头", en: "Bowl cut" },
  { id: "wolf", zh: "狼尾", en: "Wolf cut" },
  { id: "crop", zh: "寸头", en: "Crop" },
  { id: "slick", zh: "大背头", en: "Slicked back" },
  { id: "curly", zh: "小卷毛", en: "Curls" },
  { id: "afro", zh: "爆炸头", en: "Afro" },
  { id: "spiky", zh: "刺猬头", en: "Spikes" },
  { id: "mohawk", zh: "莫西干", en: "Mohawk" },
  { id: "dad", zh: "地中海", en: "The dad" },
  { id: "none", zh: "光头", en: "Bald" },
] as const satisfies readonly Item[];

export const TOY_WEAR = [
  { id: "hoodie", zh: "卫衣", en: "Hoodie", c: 0 },
  { id: "tee", zh: "T 恤", en: "T-shirt", c: 1 },
  { id: "varsity", zh: "棒球服", en: "Varsity jacket", c: 4 },
  { id: "puffer", zh: "羽绒服", en: "Puffer", c: 3 },
  { id: "raincoat", zh: "雨衣", en: "Raincoat", c: 14 },
  { id: "overalls", zh: "背带裤", en: "Overalls", c: 8 },
  { id: "dress", zh: "连衣裙", en: "Dress", c: 5 },
  { id: "suit", zh: "西装", en: "Suit", c: 4 },
  { id: "tang", zh: "唐装", en: "Tang jacket", c: 2 },
  { id: "jersey", zh: "冰球衣", en: "Hockey sweater", c: 8 },
  { id: "sport", zh: "背心短裤", en: "Tank and shorts", c: 11 },
  { id: "chef", zh: "大厨", en: "Chef", c: 11 },
  { id: "bear", zh: "小熊连体衣", en: "Bear onesie", c: 10 },
  { id: "hero", zh: "披风战衣", en: "Caped hero", c: 6 },
  { id: "robe", zh: "国王袍", en: "King's robe", c: 15 },
] as const satisfies readonly Item[];

export const TOY_TOPS = [
  { id: "none", zh: "不戴", en: "None" },
  { id: "cap", zh: "鸭舌帽", en: "Cap", c: 5 },
  { id: "bucket", zh: "渔夫帽", en: "Bucket hat", c: 3 },
  { id: "beanie", zh: "毛线帽", en: "Beanie", c: 0 },
  { id: "phones", zh: "耳机", en: "Headphones", c: 6 },
  { id: "crown", zh: "皇冠", en: "Crown", c: -1 },
  { id: "party", zh: "派对帽", en: "Party hat", c: 14 },
  { id: "santa", zh: "圣诞帽", en: "Santa hat", c: -1 },
  { id: "chefhat", zh: "厨师帽", en: "Chef's hat", c: -1 },
  { id: "cowboy", zh: "牛仔帽", en: "Cowboy hat", c: 10 },
  { id: "tophat", zh: "高礼帽", en: "Top hat", c: 7 },
  { id: "cat", zh: "猫耳", en: "Cat ears", c: -1 },
  { id: "bunny", zh: "兔耳", en: "Bunny ears", c: -1 },
  { id: "bow", zh: "蝴蝶结", en: "Bow", c: 2 },
  { id: "flowers", zh: "花环", en: "Flower crown", c: 5 },
  { id: "duck", zh: "小黄鸭", en: "Rubber duck", c: -1 },
  { id: "sprout", zh: "小豆芽", en: "Sprout", c: -1 },
  { id: "halo", zh: "光环", en: "Halo", c: -1 },
  { id: "horns", zh: "小恶魔角", en: "Little horns", c: 2 },
] as const satisfies readonly Item[];

export const TOY_SPECS = [
  { id: "none", zh: "不戴", en: "None" },
  { id: "round", zh: "圆框", en: "Round" },
  { id: "square", zh: "方框", en: "Square" },
  { id: "shades", zh: "墨镜", en: "Sunglasses" },
  { id: "hearts", zh: "爱心镜", en: "Hearts" },
  { id: "star", zh: "星星镜", en: "Stars" },
  { id: "pixel", zh: "像素墨镜", en: "Pixels" },
  { id: "mask", zh: "口罩", en: "Mask" },
] as const satisfies readonly Item[];
/** the frames (and the mask) */
export const TOY_FRAMES = ["#2a2338", "#c98a4b", "#ffc24a", "#fbf6ee", "#ff4d6d", "#ff8fbf", "#5fb8ff", "#22d3a6"] as const;

export const TOY_BEARDS = [
  { id: "none", zh: "不留", en: "None" },
  { id: "handlebar", zh: "翘胡子", en: "Handlebar" },
  { id: "goatee", zh: "山羊胡", en: "Goatee" },
  { id: "beard", zh: "络腮胡", en: "Full beard" },
] as const satisfies readonly Item[];

export const TOY_EYE = [
  { id: "oval", zh: "圆眼", en: "Round" },
  { id: "big", zh: "大眼", en: "Big" },
  { id: "lash", zh: "睫毛", en: "Lashes" },
  { id: "cat", zh: "丹凤眼", en: "Cat-eye" },
  { id: "dot", zh: "豆豆眼", en: "Dots" },
  { id: "smile", zh: "笑眼", en: "Smiling" },
  { id: "sharp", zh: "剑眉星目", en: "Sharp" },
  { id: "sleepy", zh: "没睡醒", en: "Sleepy" },
  { id: "side", zh: "斜眼", en: "Side-eye" },
  { id: "star", zh: "星星眼", en: "Starry" },
  { id: "wide", zh: "瞪眼", en: "Wide" },
  { id: "wink", zh: "眨一只", en: "Wink" },
] as const satisfies readonly Item[];

export const TOY_MOUTH = [
  { id: "smile", zh: "微笑", en: "Smile" },
  { id: "grin", zh: "大笑", en: "Big smile" },
  { id: "cat", zh: "猫嘴", en: "Cat" },
  { id: "fang", zh: "小虎牙", en: "Little fang" },
  { id: "teeth", zh: "露齿", en: "Teeth" },
  { id: "tongue", zh: "吐舌", en: "Tongue out" },
  { id: "smirk", zh: "歪嘴", en: "Smirk" },
  { id: "flat", zh: "面无表情", en: "Poker face" },
  { id: "o", zh: "哦", en: "Oh" },
  { id: "pout", zh: "嘟嘴", en: "Pout" },
  { id: "lips", zh: "红唇", en: "Red lips" },
  { id: "wavy", zh: "尴尬", en: "Awkward" },
] as const satisfies readonly Item[];

export const TOY_BROW = [
  { id: "soft", zh: "弯眉", en: "Soft" },
  { id: "thick", zh: "粗眉", en: "Thick" },
  { id: "angry", zh: "倒竖", en: "Fierce" },
  { id: "worried", zh: "八字", en: "Worried" },
  { id: "thin", zh: "细眉", en: "Thin" },
  { id: "none", zh: "没有", en: "None" },
] as const satisfies readonly Item[];

export const TOY_CHEEK = [
  { id: "blush", zh: "红晕", en: "Blush" },
  { id: "spot", zh: "圆腮红", en: "Spots" },
  { id: "lines", zh: "害羞线", en: "Shy lines" },
  { id: "freckles", zh: "雀斑", en: "Freckles" },
  { id: "maple", zh: "枫叶", en: "Maple leaf" },
  { id: "hearts", zh: "小爱心", en: "Hearts" },
  { id: "whiskers", zh: "猫须", en: "Whiskers" },
  { id: "none", zh: "没有", en: "None" },
] as const satisfies readonly Item[];

/** what it does when someone comes by (src/account/toy/moves.ts has how; tests/toy.test.ts checks the two lists agree) */
export const TOY_MOVES = ["idle", "wave", "cheer", "dance", "twist", "disco", "robot", "spin", "flip", "heart", "laugh", "cry", "angry", "shy", "bless", "cheers", "tea", "photo", "sing", "dj", "sword", "kungfu", "think", "zombie", "sleep"] as const;
export type MoveId = (typeof TOY_MOVES)[number];

type IdOf<T extends readonly { id: string }[]> = T[number]["id"];
export type HairId = IdOf<typeof TOY_HAIRS>;
export type WearId = IdOf<typeof TOY_WEAR>;
export type TopId = IdOf<typeof TOY_TOPS>;
export type SpecsId = IdOf<typeof TOY_SPECS>;
export type BeardId = IdOf<typeof TOY_BEARDS>;
export type EyeId = IdOf<typeof TOY_EYE>;
export type MouthId = IdOf<typeof TOY_MOUTH>;
export type BrowId = IdOf<typeof TOY_BROW>;
export type CheekId = IdOf<typeof TOY_CHEEK>;

export type Toy = {
  v: 2;
  /** places in TOY_SKINS, TOY_HAIR and TOY_EYES */
  skin: number;
  hair: HairId;
  hairColor: number;
  eye: EyeId;
  iris: number;
  brow: BrowId;
  mouth: MouthId;
  cheek: CheekId;
  beard: BeardId;
  wear: WearId;
  /** a place in TOY_COLORS */
  color: number;
  top: TopId;
  /** a place in TOY_COLORS, or -1: the hat's own colours */
  topColor: number;
  specs: SpecsId;
  /** a place in TOY_FRAMES */
  frame: number;
  /** its signature move: how it says hello on your page */
  move: MoveId;
};

const has = <T extends readonly { id: string }[]>(list: T, id: unknown): id is IdOf<T> => list.some((x) => x.id === id);
const place = (x: unknown, n: number, d: number, lo = 0) => (typeof x === "number" && Number.isInteger(x) && x >= lo && x < n ? x : d);

export const FIRST_TOY: Toy = { v: 2, skin: 1, hair: "messy", hairColor: 1, eye: "oval", iris: 0, brow: "soft", mouth: "smile", cheek: "blush", beard: "none", wear: "hoodie", color: 0, top: "none", topColor: -1, specs: "none", frame: 0, move: "wave" };

/** A toy from anywhere (this phone, the account), checked: what's missing or unknown takes the first toy's. */
export function checkToy(raw: unknown): Toy {
  const o = (raw && typeof raw === "object" ? raw : {}) as Partial<Record<keyof Toy, unknown>>;
  const f = FIRST_TOY;
  return {
    v: 2,
    skin: place(o.skin, TOY_SKINS.length, f.skin),
    hair: has(TOY_HAIRS, o.hair) ? o.hair : f.hair,
    hairColor: place(o.hairColor, TOY_HAIR.length, f.hairColor),
    eye: has(TOY_EYE, o.eye) ? o.eye : f.eye,
    iris: place(o.iris, TOY_EYES.length, f.iris),
    brow: has(TOY_BROW, o.brow) ? o.brow : f.brow,
    mouth: has(TOY_MOUTH, o.mouth) ? o.mouth : f.mouth,
    cheek: has(TOY_CHEEK, o.cheek) ? o.cheek : f.cheek,
    beard: has(TOY_BEARDS, o.beard) ? o.beard : f.beard,
    wear: has(TOY_WEAR, o.wear) ? o.wear : f.wear,
    color: place(o.color, TOY_COLORS.length, f.color),
    top: has(TOY_TOPS, o.top) ? o.top : f.top,
    topColor: place(o.topColor, TOY_COLORS.length, -1, -1),
    specs: has(TOY_SPECS, o.specs) ? o.specs : f.specs,
    frame: place(o.frame, TOY_FRAMES.length, f.frame),
    move: (TOY_MOVES as readonly unknown[]).includes(o.move) ? (o.move as MoveId) : f.move,
  };
}

/**
 * Another toy at random. Not every part evenly: most people get natural hair, a friendly face and
 * nothing on their nose, so a shake of the dice nearly always gives one worth keeping.
 */
export function randomToy(rnd: () => number = Math.random, keep: Partial<Toy> = {}): Toy {
  const n = (k: number) => Math.floor(rnd() * k);
  const one = <T,>(list: readonly T[]) => list[n(list.length)];
  const often = <T,>(p: number, usual: readonly T[], rare: readonly T[]) => (rnd() < p ? one(usual) : one(rare));
  const wear = one(TOY_WEAR);
  const top = rnd() < 0.5 ? TOY_TOPS[0] : one(TOY_TOPS.slice(1));
  const hair = often<HairId>(0.93, ["messy", "curtain", "sidepart", "bob", "long", "wavy", "pony", "twin", "bun", "buns", "braids", "bowl", "wolf", "crop", "slick", "curly", "afro", "spiky"], ["mohawk", "dad", "none"]);
  return {
    v: 2,
    skin: n(TOY_SKINS.length),
    hair,
    hairColor: rnd() < 0.72 ? n(6) : 6 + n(TOY_HAIR.length - 6),
    eye: often<EyeId>(0.7, ["oval", "big", "lash", "cat", "dot", "smile"], ["sharp", "sleepy", "side", "star", "wide", "wink"]),
    iris: rnd() < 0.6 ? n(2) : n(TOY_EYES.length),
    brow: often<BrowId>(0.8, ["soft", "thick", "thin"], ["angry", "worried", "none"]),
    mouth: often<MouthId>(0.75, ["smile", "grin", "cat", "fang", "tongue"], ["teeth", "smirk", "flat", "o", "pout", "lips", "wavy"]),
    cheek: often<CheekId>(0.7, ["blush", "spot", "freckles"], ["lines", "maple", "hearts", "whiskers", "none"]),
    beard: rnd() < 0.94 ? "none" : one(["handlebar", "goatee", "beard"] as const),
    wear: wear.id,
    color: rnd() < 0.4 ? wear.c : n(TOY_COLORS.length),
    top: top.id,
    topColor: "c" in top ? top.c : -1,
    specs: rnd() < 0.72 ? "none" : one(["round", "square", "shades", "hearts", "star", "pixel"] as const),
    frame: n(TOY_FRAMES.length),
    move: one(["wave", "cheer", "dance", "twist", "disco", "heart", "flip", "photo", "tea"] as const),
    ...keep,
  };
}

// ---- a toy in a message ----

const lists = [TOY_HAIRS, TOY_EYE, TOY_BROW, TOY_MOUTH, TOY_CHEEK, TOY_BEARDS, TOY_WEAR, TOY_TOPS, TOY_SPECS] as const;
const D36 = "0123456789abcdefghijklmnopqrstuvwxyz";
/** What it wears in sixteen letters, one for each choice (a list only ever grows at its end, so an old message keeps its look). */
export function packToy(t: Toy): string {
  const ids = [t.hair, t.eye, t.brow, t.mouth, t.cheek, t.beard, t.wear, t.top, t.specs];
  const at = ids.map((id, i) => (lists[i] as readonly { id: string }[]).findIndex((x) => x.id === id));
  return [t.skin, t.hairColor, t.iris, t.color, t.topColor + 1, t.frame, TOY_MOVES.indexOf(t.move), ...at].map((n) => D36[Math.max(0, n)]).join("");
}
export function unpackToy(code: string): Toy {
  const n = [...code].map((c) => D36.indexOf(c));
  const id = (i: number) => (lists[i] as readonly { id: string }[])[n[7 + i]]?.id;
  return checkToy({ v: 2, skin: n[0], hairColor: n[1], iris: n[2], color: n[3], topColor: (n[4] ?? 0) - 1, frame: n[5], move: TOY_MOVES[n[6]], hair: id(0), eye: id(1), brow: id(2), mouth: id(3), cheek: id(4), beard: id(5), wear: id(6), top: id(7), specs: id(8) });
}
/** A sticker is a message like any other: whose toy, as it was dressed then, and what it does. */
export const stickerOf = (t: Toy, move: MoveId) => `[toy:${move}:${packToy(t)}]`;
export function readSticker(body: string): { toy: Toy; move: MoveId } | null {
  const m = /^\[toy:([a-z]{2,12}):([0-9a-z]{16})\]$/.exec(body);
  return m && (TOY_MOVES as readonly string[]).includes(m[1]) ? { move: m[1] as MoveId, toy: unpackToy(m[2]) } : null;
}

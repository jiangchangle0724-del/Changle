// What everybody wears: the coach's costume for each song (and its own tracksuit for the practice
// dances), and each player's 团子 (shared/looks.ts). Only data: which pieces of the wardrobe
// (art/wardrobe.py's groups), each colour, how the sleeves and legs are cut, what's printed on the
// chest. The TV dresses its dancers from it, and art/covers.py the songs' covers and the portraits.
import { LOOKS, lookAt, type Hat, type Look } from "../../shared/looks";

export type SlotName =
  | "skin" | "ink" | "white" | "cheek" | "pip" | "tongue"
  | "top" | "trim" | "pants" | "waist" | "glove" | "glow" | "shoe" | "sole"
  | "hat" | "hat2" | "skirt" | "sleeve" | "flower" | "lapel" | "hair" | "gold" | "glass" | "leaf";

export interface Print {
  /** a word or a character, or one of these shapes */
  mark: string | "heart" | "star" | "bolt" | "smile";
  color: string;
  /** a round patch behind it */
  patch?: string;
}

export interface Dress<P = unknown> {
  /** pieces of the wardrobe ("cap@back": turned half round) */
  wear: string[];
  dye: Partial<Record<SlotName, string>>;
  /** a colour's own finish: roughness, metalness, glow */
  finish?: Partial<Record<SlotName, [number, number, number]>>;
  /** a stripe down the sleeves and the legs (3: with a thin line either side) */
  stripe?: string;
  stripes?: 1 | 3;
  /** bare from this far down the arm, and down the leg (m); absent: long ones */
  sleeves?: number;
  legs?: number;
  /** pieces of the body, or of the face, it goes without */
  without?: string[];
  marked?: Print;
  /** the picture of `marked`, once a page has drawn it */
  print?: P | null;
}

const WHITE = "#ffffff";
const INK = "#17142e";
const NIGHT = "#0e0c22";
/** the face, the same on everyone but the players' own colours */
const FACE: Dress["dye"] = { skin: "#fbf8ff", ink: "#14112a", white: WHITE, cheek: "#ff9cc5", pip: "#ff5fa2", tongue: "#ff5c8d", glove: "#f4f1ff", glow: "#ffe14a", sole: "#f7f5ff", gold: "#ffc24a", glass: "#0b0a18", leaf: "#4be38f", hair: "#1b1524", lapel: INK };
const dress = (wear: string[], dye: Dress["dye"], more: Omit<Dress, "wear" | "dye"> = {}): Dress => ({ wear, dye: { ...FACE, ...dye }, ...more });

/** The coach's own: a tracksuit, a sweatband, a whistle. */
export const TRACKSUIT: Dress = dress(["headband", "whistle"], { top: "#8f7bff", trim: WHITE, pants: "#2c2955", waist: WHITE, shoe: "#ff5fa2", hat: "#ff5fa2", hat2: WHITE }, { stripe: WHITE, stripes: 3 });

const SHINY: [number, number, number] = [0.22, 0.12, 0.05];
const RED = "#e5203a";
const GOLD = "#ffc83d";

/** The costumes, song by song. */
const COSTUMES: Record<string, Dress> = {
  // the pale blue tuxedo, the bow tie, the sunglasses
  "song-gangnam-style": dress(["hair", "shades", "lapels", "bowtie"], { top: "#6fd0f5", trim: "#6fd0f5", pants: INK, waist: INK, shoe: "#0b0a18", sole: "#2c2955", lapel: "#0f0d20", hair: "#120e1a" }, { without: ["collar"], stripe: undefined }),
  "song-apt": dress(["tails", "skirt"], { top: "#ff3f86", trim: "#17142e", pants: "#fbf8ff", waist: "#17142e", skirt: "#17142e", shoe: "#17142e", sole: "#ff3f86", hair: "#ffd97a", hat: "#17142e" }, { marked: { mark: "APT", color: WHITE }, sleeves: 0.16, finish: { skirt: SHINY } }),
  "song-ai-ni": dress(["tails", "skirt"], { top: "#ff9ec9", trim: WHITE, pants: "#fbf8ff", waist: "#ff5fa2", skirt: WHITE, shoe: "#ff5fa2", hair: "#8a4b2f", hat: "#ff5fa2" }, { marked: { mark: "heart", color: "#ff3f7d" }, sleeves: 0.15 }),
  "song-cupid-shuffle": dress(["cap@back"], { top: "#e5304a", trim: WHITE, pants: "#33508f", waist: WHITE, shoe: WHITE, sole: "#e5304a", hat: "#17142e", hat2: "#e5304a" }, { stripe: WHITE, marked: { mark: "C", color: WHITE } }),
  "song-cha-cha-slide": dress(["cap", "phones"], { top: "#2f7bff", trim: WHITE, pants: "#2f7bff", waist: WHITE, shoe: WHITE, sole: "#ffd23d", hat: WHITE, hat2: "#ffd23d" }, { stripe: WHITE, stripes: 3, marked: { mark: "C", color: "#ffd23d" } }),
  // the Village People's cowboy
  "song-ymca": dress(["cowboy", "scarf"], { top: "#fff6e6", trim: "#fff6e6", pants: "#3f63b8", waist: "#8a5a2b", shoe: "#8a5a2b", sole: "#4a2f16", hat: "#a86a35", hat2: "#e5304a" }, { without: ["collar"] }),
  "song-watch-me": dress(["cap", "shades"], { top: WHITE, trim: "#ff4d6d", pants: "#1c1930", waist: WHITE, shoe: "#ff4d6d", hat: "#ff4d6d", hat2: "#17142e" }, { sleeves: 0.17, marked: { mark: "bolt", color: "#ff4d6d" } }),
  // Las Ketchup's black dresses, a red flower
  "song-ketchup": dress(["flower", "skirt"], { top: "#17121c", trim: RED, pants: "#fbf8ff", waist: RED, skirt: "#17121c", flower: RED, shoe: RED, sole: "#17121c" }, { sleeves: 0.10, finish: { skirt: SHINY, top: SHINY } }),
  // white tees, bright skinny jeans
  "song-gee": dress(["bow"], { top: WHITE, trim: "#ff5fa2", pants: "#ff4fa0", waist: "#f5df3b", shoe: "#f5df3b", hat: "#31b9ff", hat2: "#f5df3b" }, { sleeves: 0.15, marked: { mark: "Gee", color: "#31b9ff" } }),
  // the video's lime suit, and what the song's about
  "song-hai-cao-wu": dress(["seaweed", "shades", "lei"], { top: "#b6e83a", trim: "#b6e83a", pants: "#b6e83a", waist: "#17142e", shoe: WHITE, sole: "#2ed3d9", hat: "#ff8c42", flower: "#ff5fa2", leaf: "#22d3a6" }, { sleeves: 0.17, legs: 0.36 }),
  // a kimono
  "song-gokuraku-jodo": dress(["flower", "kimono", "obi", "hair"], { top: "#7a2cff", trim: "#ffd84a", pants: "#1d1640", waist: "#ff2f5f", sleeve: "#7a2cff", flower: "#ff5fa2", shoe: "#ff2f5f", sole: "#1d1640", hair: "#140f1e", gold: GOLD }, { finish: { top: SHINY, sleeve: SHINY } }),
  "song-dynamite": dress(["stars"], { top: "#ff9cc5", trim: WHITE, pants: "#ff9cc5", waist: WHITE, shoe: WHITE, sole: "#31b9ff", hat: "#ffd23d", glass: "#7a2cff" }, { stripe: WHITE, marked: { mark: "star", color: "#ffd23d" } }),
  "song-gentleman": dress(["hair", "shades", "lapels", "bowtie"], { top: "#f7f5ff", trim: "#f7f5ff", pants: "#f7f5ff", waist: INK, shoe: INK, sole: "#2c2955", lapel: "#0f0d20", hair: "#120e1a" }, { without: ["collar"] }),
  "song-levitating": dress(["stars", "party"], { top: "#5b3bff", trim: "#e765f0", pants: "#5b3bff", waist: "#e765f0", shoe: "#e765f0", hat: "#2ed3d9", hat2: "#f5df3b", glass: "#e765f0" }, { finish: { top: SHINY, pants: SHINY }, stripe: "#e765f0", marked: { mark: "star", color: "#f5df3b" }, without: ["pip"] }),
  "song-zui-xuan-min-zu-feng": dress(["shades", "sash", "flower"], { top: RED, trim: GOLD, pants: "#1c1930", waist: "#22c98f", flower: GOLD, shoe: GOLD, sole: WHITE }, { stripe: GOLD, stripes: 3 }),
  // a hotpot restaurant's waiter
  "song-yi-xiao-jiang-hu": dress(["bowtie", "sash", "shades"], { top: WHITE, trim: RED, pants: "#17142e", waist: RED, lapel: RED, shoe: "#17142e", sole: RED }, { marked: { mark: "科三", color: RED } }),
  "song-macarena": dress(["headband", "flower"], { top: "#ff5fa2", trim: "#ffd23d", pants: "#2ec3ff", waist: "#ffd23d", hat: "#ffd23d", hat2: "#ff5fa2", flower: "#ffd23d", shoe: WHITE, sole: "#ff5fa2" }, { sleeves: 0.12, legs: 0.42 }),
  "song-waka-waka": dress(["headband", "skirt", "lei"], { top: "#22b573", trim: "#ffd23d", pants: "#fbf8ff", waist: "#e5304a", skirt: "#ffb82e", hat: "#e5304a", hat2: "#ffd23d", flower: "#ff6b3d", shoe: "#e5304a" }, { sleeves: 0.09 }),
  "song-uptown-funk": dress(["fedora", "shades", "whistle"], { top: "#ff4f9a", trim: "#ffd23d", pants: "#f7f5ff", waist: "#17142e", hat: "#17142e", hat2: "#ff4f9a", shoe: "#17142e", sole: WHITE }, { finish: { top: SHINY, trim: [0.24, 0.9, 0.06] } }),
  "song-cant-stop-the-feeling": dress(["beanie"], { top: "#ffd23d", trim: "#2f7bff", pants: "#2f7bff", waist: "#ffd23d", hat: "#ff5a3d", hat2: WHITE, shoe: "#ff5a3d" }, { marked: { mark: "smile", color: "#17142e" } }),
  // the New Year's: the god of wealth
  "song-gong-xi-fa-cai": dress(["wealth", "sash"], { top: RED, trim: GOLD, pants: "#a3122a", waist: GOLD, hat: RED, hat2: "#ff5a6e", shoe: "#17142e", sole: GOLD }, { stripe: GOLD, marked: { mark: "财", color: RED, patch: GOLD }, finish: { trim: [0.30, 0.55, 0.06], waist: [0.30, 0.45, 0.05] }, without: ["pip"] }),
  "song-hao-yun-lai": dress(["tails", "sash"], { top: "#ff2f4f", trim: GOLD, pants: "#fbf8ff", waist: "#ff2f4f", hair: "#17101c", hat: "#ff2f4f", shoe: "#ff2f4f", sole: GOLD }, { marked: { mark: "福", color: "#ff2f4f", patch: GOLD }, finish: { top: SHINY } }),
  // 2027 is the Year of the Goat
  "song-bai-xin-nian": dress(["lamb", "scarf"], { top: "#fff6e6", trim: "#fff6e6", pants: "#e5304a", waist: GOLD, hat: "#fffaf0", hat2: "#e8a13c", shoe: "#e5304a", sole: GOLD }, { without: ["pip", "collar"], finish: { hat: [0.75, 0, 0.06] } }),
  "song-huan-le-zhong-guo-nian": dress(["beanie", "scarf"], { top: "#ff8c42", trim: GOLD, pants: "#7a1024", waist: GOLD, hat: "#e5203a", hat2: "#ffe9c2", shoe: GOLD, sole: WHITE }, { without: ["collar"], marked: { mark: "春", color: "#e5203a", patch: "#ffe9c2" } }),
  "song-celebration": dress(["party", "stars"], { top: "#7a3bff", trim: GOLD, pants: "#17142e", waist: GOLD, hat: "#ff4f9a", hat2: "#f5df3b", glass: "#17142e", shoe: GOLD, sole: "#7a3bff" }, { finish: { top: SHINY, trim: [0.24, 0.9, 0.06] }, without: ["pip"] }),
};

export const costumeOf = (songId: string | null | undefined): Dress => (songId ? (COSTUMES[songId] ?? TRACKSUIT) : TRACKSUIT);
export const costumed = (): string[] => Object.keys(COSTUMES);

// ---------- the players

const hex = (h: string) => [1, 3, 5].map((i) => Number.parseInt(h.slice(i, i + 2), 16)) as [number, number, number];
/** a colour some way (0 to 1) towards another */
export function blend(a: string, b: string, t: number): string {
  const [x, y] = [hex(a), hex(b)];
  return `#${x.map((v, i) => Math.round(v + (y[i]! - v) * t).toString(16).padStart(2, "0")).join("")}`;
}

/** Each hat's own colours, on its wearer's. */
const HATS: Record<Hat, (c: string) => Dress["dye"]> = {
  leaf: () => ({ leaf: "#3ecf7d" }),
  cap: () => ({ hat: WHITE, hat2: "#ff4d6d" }),
  shades: () => ({}),
  beanie: () => ({ hat: "#ff8c42", hat2: WHITE }),
  bunny: (c) => ({ hat: blend(c, WHITE, 0.45), hat2: "#ff9cc5" }),
  sprout: () => ({ leaf: "#4be38f" }),
  flower: () => ({ flower: "#ff5fa2" }),
  bear: (c) => ({ hat: c, hat2: blend(c, "#fff3dc", 0.65) }),
  headband: () => ({ hat: "#4be38f", hat2: WHITE }),
  frog: () => ({ hat: "#5fd45a" }),
  phones: () => ({ hat: "#ff5fa2", hat2: WHITE }),
  crown: () => ({ hat: "#ff4d6d" }),
  bow: () => ({ hat: "#ff3f6c", hat2: "#ff3f6c" }),
  cowboy: () => ({ hat: "#8a5a2b", hat2: "#ff4d6d" }),
  party: () => ({ hat: "#31b9ff", hat2: "#f5df3b" }),
  cat: (c) => ({ hat: c, hat2: "#ff9cc5" }),
};
const TEAM_TOPS = ["#ff3b57", "#1f9dff"] as const;

/** A player's 团子: the head its flavour's colour, its own hat, clothes to match; in a team battle, its team's top. */
export function playerDress(look: number | Pick<Look, "color" | "hat">, team?: 0 | 1): Dress {
  const l = typeof look === "number" ? lookAt(look) : look;
  const c = l.color;
  return dress([l.hat], {
    ...HATS[l.hat](c),
    skin: c,
    cheek: blend(c, "#ff2f63", 0.42),
    pip: blend(c, NIGHT, 0.62),
    top: team === undefined ? blend(c, WHITE, 0.74) : TEAM_TOPS[team],
    trim: team === undefined ? c : WHITE,
    pants: "#2f2b5e",
    waist: team === undefined ? c : WHITE,
    shoe: team === undefined ? c : TEAM_TOPS[team],
    sole: "#f7f5ff",
    // (a king lent by another game: the crown has to shine from across the room)
  }, { ...(typeof look !== "number" && l.hat === "crown" ? { finish: { gold: [0.34, 0.3, 0.34] } } : {}), stripe: team === undefined ? c : WHITE, ...(["leaf", "frog", "cap", "headband", "beanie", "cowboy"].includes(l.hat) ? { without: ["pip"] } : {}) });
}
export const everyLook = () => LOOKS.map((_, k) => playerDress(k));

// How the coach looks for each song: what it wears (its colours and extras: PSY's sunglasses and bow
// tie, a cowboy hat for Y.M.C.A., a kimono for 極楽浄土), how big it dances (its moves pushed further
// than the steps need: a performer's version, not a teacher's), and its face as it goes (a grin, a
// wink, a cool smirk behind the shades). The library's dances keep the coach's own look.
import { inLibrary } from "../../shared/catalog";
import { HUAGU_MOVES } from "../../shared/songmoves";
import { SONGS, songMoves } from "../../shared/songs";

/** The coach's faces (rig.ts draws them). */
export type Face = "smile" | "grin" | "laugh" | "cool" | "wink" | "wow" | "smug" | "shy" | "focus";

/** The colours the coach can change (rig.ts COLORS); the rest stay its own. */
export type Dye = "skin" | "hair" | "top" | "topLight" | "pants" | "waist" | "shoe" | "headband" | "hat" | "skirt" | "sleeve" | "flower" | "lapel";

/** Extras over the clothes. */
export type Wear = "shades" | "bowtie" | "lapels" | "cowboy" | "cap" | "capBack" | "flower" | "bow" | "headphones" | "skirt" | "kimono";

export interface Outfit {
  dye: Partial<Record<Dye, string>>;
  wear: Wear[];
  /** the headband and the ponytail off (short hair, or a hat) */
  short?: boolean;
}

export interface Style {
  outfit: Outfit;
  /** how much bigger than its key frames it dances (1 as written) */
  big: number;
  /** its face when a move doesn't say */
  face: Face;
}

export const PLAIN: Style = { outfit: { dye: {}, wear: [] }, big: 1, face: "smile" };

const STYLES: Record<string, Style> = {
  // PSY: the light blue tuxedo, the bow tie, the sunglasses
  "song-gangnam-style": {
    outfit: { dye: { top: "#7fd3f2", topLight: "#7fd3f2", lapel: "#16141f", pants: "#16141f", waist: "#16141f", shoe: "#16141f", hair: "#16121c" }, wear: ["shades", "bowtie", "lapels"], short: true },
    big: 1.4,
    face: "smug",
  },
  "song-macarena": { outfit: { dye: { top: "#ff5fa2", topLight: "#ffd84a", pants: "#2f9bff", headband: "#ffd84a", flower: "#ffd84a" }, wear: ["flower"] }, big: 1.3, face: "grin" },
  "song-yi-xiao-jiang-hu": { outfit: { dye: { top: "#1c1a26", topLight: "#e8333c", pants: "#1c1a26", waist: "#e8333c", headband: "#e8333c" }, wear: ["shades"] }, big: 1.35, face: "smug" },
  // the school exercises are drill: exactly as the figures are written, the arms straight
  "song-qi-cai-yang-guang": { outfit: { dye: { top: "#2f6fe0", topLight: "#ffffff", pants: "#22418f", waist: "#f0182f", headband: "#e5203a" }, wear: [] }, big: 1, face: "smile" },
  "song-wu-dong-qing-chun": { outfit: { dye: { top: "#19a06b", topLight: "#ffffff", pants: "#16324a", waist: "#ffffff", headband: "#ffffff" }, wear: [], short: true }, big: 1, face: "smile" },
  "song-fang-fei-li-xiang": { outfit: { dye: { top: "#f4f6ff", topLight: "#23347d", pants: "#23347d", waist: "#23347d", headband: "#23347d" }, wear: [] }, big: 1, face: "smile" },
  "song-zui-xuan-min-zu-feng": { outfit: { dye: { top: "#e8323c", topLight: "#ffd84a", pants: "#1c1a26", headband: "#ffd84a", flower: "#e8323c" }, wear: ["flower"] }, big: 1.3, face: "grin" },
  "song-ai-ni": { outfit: { dye: { top: "#ff9ec9", topLight: "#ffffff", pants: "#efbe9c", skirt: "#ffffff", headband: "#ff5fa2", flower: "#ff5fa2" }, wear: ["skirt", "bow"] }, big: 1.2, face: "smile" },
  "song-apt": { outfit: { dye: { top: "#ff4f9a", topLight: "#16141f", pants: "#16141f", hair: "#f3d37a", headband: "#16141f" }, wear: ["headphones"] }, big: 1.3, face: "grin" },
  "song-cupid-shuffle": { outfit: { dye: { top: "#e53950", topLight: "#ffffff", pants: "#3d5ea8", hat: "#16141f" }, wear: ["capBack"], short: true }, big: 1.3, face: "grin" },
  "song-cha-cha-slide": { outfit: { dye: { top: "#2b6fd6", topLight: "#ffffff", pants: "#2b6fd6", hat: "#ffffff", waist: "#ffffff" }, wear: ["cap"], short: true }, big: 1.3, face: "grin" },
  // the Village People's cowboy
  "song-ymca": { outfit: { dye: { top: "#f2ede0", topLight: "#8a5a2b", pants: "#3d5ea8", waist: "#8a5a2b", hat: "#8a5a2b", shoe: "#8a5a2b" }, wear: ["cowboy"], short: true }, big: 1.35, face: "laugh" },
  "song-watch-me": { outfit: { dye: { top: "#f4f4fb", topLight: "#e53950", pants: "#16141f", hat: "#e53950" }, wear: ["shades", "cap"], short: true }, big: 1.35, face: "smug" },
  // Las Ketchup's black dresses, a red flower
  "song-ketchup": { outfit: { dye: { top: "#16141f", topLight: "#e8333c", pants: "#efbe9c", skirt: "#16141f", headband: "#e8333c", flower: "#e8333c", shoe: "#e8333c" }, wear: ["skirt", "flower"] }, big: 1.3, face: "grin" },
  // white tees, bright skinny jeans
  "song-gee": { outfit: { dye: { top: "#ffffff", topLight: "#ff4fa3", pants: "#ff4fa3", headband: "#ffd84a", flower: "#ffd84a" }, wear: ["bow"] }, big: 1.25, face: "smile" },
  // the video's lime suit and sunglasses
  "song-hai-cao-wu": { outfit: { dye: { top: "#c6e83c", topLight: "#c6e83c", lapel: "#16141f", pants: "#c6e83c", waist: "#16141f" }, wear: ["shades", "lapels"], short: true }, big: 1.35, face: "laugh" },
  // the songs danced to the library's moves: the look, at least
  "song-dynamite": { outfit: { dye: { top: "#9fd8ff", topLight: "#ffffff", pants: "#f2d7ff", headband: "#ffd84a" }, wear: [] }, big: 1.2, face: "grin" },
  "song-gentleman": { outfit: { dye: { top: "#f4f4fb", topLight: "#f4f4fb", lapel: "#16141f", pants: "#16141f", hair: "#16121c" }, wear: ["shades", "bowtie", "lapels"], short: true }, big: 1.3, face: "smug" },
  "song-levitating": { outfit: { dye: { top: "#c9a3ff", topLight: "#ffd84a", pants: "#2a1d3a", headband: "#ffd84a" }, wear: [] }, big: 1.2, face: "smile" },
  "song-waka-waka": { outfit: { dye: { top: "#ffd84a", topLight: "#1fa35b", pants: "#1fa35b", headband: "#1fa35b", hair: "#b8742e" }, wear: [] }, big: 1.25, face: "grin" },
  "song-uptown-funk": { outfit: { dye: { top: "#e8333c", topLight: "#e8333c", lapel: "#16141f", pants: "#16141f", hat: "#16141f" }, wear: ["lapels", "cap"], short: true }, big: 1.3, face: "smug" },
  "song-cant-stop-the-feeling": { outfit: { dye: { top: "#ffd84a", topLight: "#ffffff", pants: "#3d5ea8", headband: "#ff5fa2" }, wear: [] }, big: 1.2, face: "grin" },
  // the New Year songs: red and gold. 恭喜发财's tang jacket, 好运来's red dress, 拜新年's festival
  // red, 欢乐中国年's qipao red, Celebration's disco gold behind shades
  "song-gong-xi-fa-cai": { outfit: { dye: { top: "#d7262e", topLight: "#ffd84a", pants: "#1c1a26", waist: "#ffd84a", headband: "#ffd84a" }, wear: [] }, big: 1.3, face: "grin" },
  "song-hao-yun-lai": { outfit: { dye: { top: "#e8323c", topLight: "#ffd84a", pants: "#efbe9c", skirt: "#e8323c", headband: "#ffd84a", flower: "#ffd84a" }, wear: ["skirt", "flower"] }, big: 1.2, face: "smile" },
  "song-bai-xin-nian": { outfit: { dye: { top: "#ff3d6e", topLight: "#ffd84a", pants: "#16141f", headband: "#ffd84a", flower: "#ffd84a" }, wear: ["flower"] }, big: 1.3, face: "grin" },
  "song-huan-le-zhong-guo-nian": { outfit: { dye: { top: "#c8102e", topLight: "#ffd84a", pants: "#efbe9c", skirt: "#c8102e", headband: "#ffd84a", flower: "#ffd84a" }, wear: ["skirt", "bow"] }, big: 1.2, face: "smile" },
  "song-celebration": { outfit: { dye: { top: "#ffd84a", topLight: "#ff5fa2", pants: "#6b2fa3", headband: "#ff5fa2" }, wear: ["shades"] }, big: 1.3, face: "grin" },
  "song-gokuraku-jodo": {
    outfit: { dye: { top: "#6b2fa3", topLight: "#ffd84a", pants: "#2a1d3a", skirt: "#6b2fa3", sleeve: "#9a5fd6", waist: "#ffd84a", headband: "#ff4f7b", flower: "#ff4f7b" }, wear: ["kimono", "skirt", "flower"] },
    big: 1.2,
    face: "smile",
  },
  // ---- a practice dance with a look of its own: 花鼓灯's drummer
  "flash-step": { outfit: { dye: { top: "#fff8ec", topLight: "#e5203a", pants: "#1c1930", waist: "#e5203a", headband: "#e5203a" }, wear: [] }, big: 1.12, face: "grin" },
};

/** A move's face: the same all through, or by count (1 to 8: a face from that count on). */
type FaceBy = Face | [number, Face][];
const FACES: Record<string, FaceBy> = {
  // 江南Style: deadpan behind the shades, then everything at once
  "horse-ride": [[1, "smug"], [5, "grin"]],
  "horse-lasso": "laugh",
  "sexy-lady": [[1, "wink"], [5, "smug"]],
  "disco-point": [[1, "wow"], [5, "laugh"]],
  "gangnam-bounce": [[1, "grin"], [7, "wow"]],
  "gs-lounge": "cool",
  "gs-strut": "smug",
  "gs-fling": [[1, "wow"], [3, "focus"], [5, "wow"], [7, "focus"]],
  "gs-lean": "wink",
  "gs-bus": "laugh",
  "gs-boom": [[1, "focus"], [3, "wow"], [5, "cool"]],
  "gs-ready": "focus",
  "gs-low": "smug",
  "gs-shuffle": "grin",
  "gs-pull": [[1, "focus"], [5, "laugh"]],
  "gs-elevator": "cool",
  "gs-drive": [[1, "grin"], [5, "laugh"]],
  "gs-subway": "wow",
  "gs-wave": "smile",
  "gs-clap": "grin",
  "gs-rap": [[1, "focus"], [5, "smug"]],
  "hey-point": "laugh",
  "gangnam-pose": "cool",
  "macarena-hips": [[1, "wink"], [7, "laugh"]],
  "kms-guai": "smug",
  "kms-roll-throw": [[1, "cool"], [5, "smug"]],
  "kms-cross": [[1, "smug"], [5, "laugh"]],
  "kms-open-up": [[1, "wink"], [5, "smug"]],
  "kms-xiao": [[1, "focus"], [5, "laugh"]],
  // 闪身步, 浪子踢球: off with a grin, stopped with a look
  "hg-cart": "grin",
  "hg-flash": [[1, "wow"], [2, "cool"], [5, "wow"], [6, "cool"]],
  "hg-kick": [[1, "focus"], [5, "cool"]],
  "hg-kick-l": [[1, "focus"], [5, "cool"]],
  "hg-bear": [[1, "wow"], [2, "laugh"], [3, "wow"], [4, "laugh"], [5, "wow"], [6, "laugh"], [7, "wow"], [8, "laugh"]],
  "hg-sway": "smug",
  "hg-tiger": [[1, "focus"], [4, "grin"], [5, "focus"], [8, "grin"]],
  // the school exercises: a good pupil, and the jumps are the best part
  "gb-jump-1": "laugh",
  "gb-jump-1-r": "laugh",
  "gb-jump-2": "laugh",
  "gb-side-1": [[1, "smile"], [3, "grin"], [5, "smile"]],
  "gb-side-1-r": [[1, "smile"], [3, "grin"], [5, "smile"]],
  "gb-calm-1": "grin",
  "gb-calm-1-r": "grin",
  "wd-jump-1": "laugh",
  "wd-jump-1-r": "laugh",
  "wd-jump-2": "laugh",
  "wd-jump-2-r": "laugh",
  "ff-jump-1": "laugh",
  "ff-jump-2": "laugh",
  "ff-jump-2-r": "laugh",
  "zx-oath": "focus",
  "zx-pose": "laugh",
  "aini-heart": "wink",
  "aini-wings": "grin",
  "aini-heels": [[1, "shy"], [5, "laugh"]],
  "aini-skip": "laugh",
  "aini-waves": "grin",
  "aini-collar": [[1, "smile"], [2, "smug"], [4, "grin"], [7, "smug"]],
  "aini-shy": [[1, "grin"], [2, "shy"], [7, "laugh"]],
  "aini-think": [[1, "smile"], [2, "wow"], [3, "wink"], [7, "grin"]],
  "aini-ring": [[1, "smile"], [3, "grin"], [7, "wow"], [8, "laugh"]],
  "aini-jianzi": "grin",
  "aini-push": [[1, "laugh"], [5, "smug"]],
  "aini-arc": [[1, "smile"], [5, "grin"], [6, "smug"], [7, "grin"], [8, "smug"]],
  "aini-good": [[1, "grin"], [3, "shy"], [5, "smile"], [7, "laugh"]],
  "aini-hands": "laugh",
  "aini-row": "grin",
  "aini-pat": [[1, "smile"], [3, "smug"], [5, "smile"], [7, "smug"]],
  "aini-run": "laugh",
  "aini-one": [[1, "wink"], [2, "smile"], [6, "shy"], [8, "wow"]],
  "aini-hair": [[1, "smile"], [2, "wink"], [3, "smile"], [4, "wink"], [5, "shy"], [7, "laugh"]],
  "aini-flower": [[1, "shy"], [2, "laugh"], [5, "smile"]],
  "aini-hug": [[1, "smile"], [2, "shy"], [5, "laugh"]],
  "aini-bridge": [[1, "laugh"], [5, "shy"]],
  "aini-slow": [[1, "shy"], [5, "smile"]],
  "aini-wish": [[1, "smile"], [5, "shy"], [7, "laugh"]],
  "aini-bye": "smile",
  "aini-end": [[1, "shy"], [3, "smile"], [5, "shy"], [7, "laugh"]],
  "gee-doll": [[1, "cool"], [3, "smug"], [5, "smile"], [7, "wow"], [8, "wink"]],
  "gee-knees": [[1, "grin"], [5, "wink"], [7, "smile"]],
  "gee-shrug": [[1, "smug"], [4, "shy"], [5, "smile"], [8, "laugh"]],
  "gee-brush": [[1, "smile"], [3, "grin"]],
  "gee-crab": "grin",
  "gee-ear": [[1, "grin"], [3, "wow"], [7, "smile"], [8, "shy"]],
  "gee-shy": [[1, "shy"], [5, "laugh"]],
  "gee-v": [[1, "cool"], [4, "wink"], [8, "smile"]],
  "gee-plead": [[1, "shy"], [5, "smile"]],
  "gee-dream": [[1, "shy"], [4, "wow"], [5, "smug"]],
  "gee-tick": [[1, "laugh"], [3, "smug"], [5, "wink"], [7, "shy"], [8, "laugh"]],
  "gee-sparkle": [[1, "laugh"], [5, "shy"], [6, "smug"]],
  "gee-surprise": [[1, "grin"], [3, "wow"], [5, "laugh"]],
  "gee-shiver": [[1, "smile"], [3, "laugh"], [6, "shy"], [7, "grin"]],
  "gee-scent": [[1, "shy"], [2, "smile"], [5, "wow"], [7, "laugh"]],
  "gee-bump": "smug",
  "gee-antenna": [[1, "grin"], [3, "shy"], [5, "laugh"]],
  "gee-heart": [[1, "shy"], [5, "smile"]],
  "gee-knock": [[1, "focus"], [5, "wow"]],
  "gee-lookout": [[1, "cool"], [4, "wow"], [5, "focus"]],
  "apt-stack": [[1, "focus"], [7, "laugh"]],
  "apt-uh": [[1, "smug"], [5, "laugh"]],
  "apt-kiss": [[1, "smile"], [2, "wink"], [3, "smile"], [4, "wink"], [5, "smile"], [6, "wink"], [7, "smile"], [8, "wink"]],
  "apt-phone": [[1, "wow"], [5, "smile"], [7, "wink"]],
  "apt-hearts": "smile",
  "apt-beckon": "wink",
  "apt-drum": "focus",
  "apt-hair": [[1, "focus"], [2, "laugh"], [3, "focus"], [4, "laugh"], [5, "focus"], [6, "laugh"], [7, "focus"], [8, "laugh"]],
  "apt-crazy": "laugh",
  "apt-meet": [[1, "smile"], [5, "wow"], [8, "laugh"]],
  "apt-monkey": [[1, "grin"], [7, "laugh"]],
  "apt-glasses": [[1, "grin"], [7, "wow"]],
  "apt-bruno": "smug",
  "apt-club": [[1, "smile"], [5, "laugh"]],
  "apt-cheers": [[1, "laugh"], [5, "focus"], [8, "grin"]],
  "apt-bow": [[1, "focus"], [4, "wow"], [5, "laugh"]],
  "apt-holdon": "wow",
  "apt-headbang": [[1, "focus"], [5, "wow"]],
  "apt-guitar": [[1, "wow"], [5, "focus"]],
  "apt-shimmy": "laugh",
  "apt-swim": "smug",
  "apt-twist": "laugh",
  "apt-pump": "laugh",
  "apt-finale": [[1, "focus"], [5, "laugh"], [6, "wink"]],
  "cupid-walk": "smug",
  "cupid-kick": "laugh",
  "cha-freeze": "wow",
  "cha-low": [[1, "focus"], [5, "laugh"]],
  "cha-top": "laugh",
  "cha-funky": "laugh",
  "cha-reverse": "wow",
  "cha-knees": "laugh",
  "cha-charlie": "grin",
  "ymca-letters": [[1, "wow"], [5, "laugh"]],
  "ymca-pump": "focus",
  "wm-whip": [[1, "smug"], [3, "cool"], [5, "grin"]],
  "wm-whip2": [[1, "cool"], [5, "grin"]],
  "wm-stanky": "laugh",
  "wm-yule": [[1, "smug"], [5, "focus"]],
  "wm-duff": "wink",
  "ketchup-head": "smug",
  "ketchup-hands": "grin",
  "hc-dream": "shy",
  "hc-hero": [[1, "shy"], [5, "focus"]],
  "hc-look": "focus",
  "hc-where": [[1, "shy"], [5, "grin"]],
  "gj-bloom": "shy",
  "gj-wings": [[1, "smile"], [2, "laugh"], [4, "shy"], [5, "smile"], [7, "grin"]],
  "gj-skip": "laugh",
  "gj-hop": [[1, "smile"], [5, "shy"], [6, "laugh"]],
  "gj-moon": [[1, "smile"], [3, "smug"], [5, "grin"], [8, "shy"]],
  "gj-lantern": [[1, "smile"], [5, "focus"], [7, "shy"]],
  "gj-butterfly": [[1, "shy"], [3, "laugh"], [5, "smile"]],
  "gj-flung": [[1, "smug"], [3, "laugh"], [5, "smile"], [7, "shy"], [8, "smug"]],
  "gj-window": [[1, "laugh"], [3, "wow"], [6, "wow"], [7, "grin"], [8, "focus"]],
  "gj-peek": [[1, "focus"], [3, "smug"], [7, "laugh"]],
  "gj-fun": [[1, "wow"], [2, "grin"], [4, "smile"], [6, "wink"]],
  "gj-paradise": [[1, "wink"], [3, "smile"], [5, "smug"], [7, "laugh"]],
  "gj-sing": [[1, "smile"], [2, "laugh"], [4, "grin"], [7, "wow"]],
  "gj-voice": [[1, "smug"], [3, "smile"], [5, "wink"], [7, "laugh"]],
  "gj-dance": [[1, "laugh"], [4, "shy"], [5, "smile"]],
  "gj-flower": [[1, "smile"], [3, "laugh"], [4, "smile"]],
  "gj-land": [[1, "focus"], [2, "smile"], [3, "cool"], [7, "grin"]],
  "gj-goddess": "smile",
  // the real steps (basics.ts), and six songs' own (hits.ts)
  "disco-fever": [[1, "wow"], [2, "grin"], [3, "wow"], [4, "grin"], [5, "wow"], [6, "grin"], [7, "wow"], [8, "grin"]],
  "hip-bump": [[1, "wink"], [5, "laugh"]],
  "raise-roof": "laugh",
  "cabbage-patch": "grin",
  sprinkler: [[1, "smug"], [7, "laugh"]],
  lawnmower: [[1, "focus"], [5, "grin"]],
  "shopping-cart": "smile",
  swim: [[1, "grin"], [5, "wow"]],
  twist: "laugh",
  floss: "focus",
  "body-roll": "smug",
  "running-man": "grin",
  "t-step": "focus",
  charleston: "grin",
  jianzi: "grin",
  "grapevine-turn": [[1, "grin"], [4, "laugh"], [5, "grin"], [8, "laugh"]],
  "eight-step-sway": [[1, "grin"], [8, "laugh"]],
  "kemusan-hand-twirl": "smug",
  "gm-arrogant": "smug",
  "gm-turn": "smug",
  "lev-float": "wow",
  "lev-fly": "smile",
  "uf-snap": "smug",
  "gm-up": "cool",
  "gm-bags": "smug",
  "gm-point": [[1, "wow"], [3, "cool"], [7, "smug"]],
  "gm-box": [[1, "focus"], [5, "grin"], [6, "focus"]],
  "gm-shoo": "smug",
  "gm-run": [[1, "focus"], [7, "grin"]],
  "gm-chair": [[1, "smile"], [3, "smug"], [5, "laugh"]],
  "gm-lift": [[1, "wow"], [5, "focus"]],
  "gm-ball": [[1, "smug"], [4, "focus"], [6, "wow"], [7, "laugh"]],
  "gm-noodle": [[1, "focus"], [2, "wow"], [5, "smile"], [8, "wink"]],
  "gm-hair": [[1, "focus"], [7, "laugh"]],
  "gm-hug": [[1, "smug"], [8, "wink"]],
  "gm-hop": "laugh",
  // Levitating (coach/dances/levitating.ts)
  "lev-moon": [[1, "smile"], [5, "wink"], [7, "smile"]],
  "lev-need": [[1, "smug"], [4, "smile"], [8, "laugh"]],
  "lev-shine": [[1, "focus"], [3, "smug"], [5, "wink"], [7, "smile"]],
  "lev-beckon": [[1, "smug"], [3, "shy"], [5, "wow"], [7, "smile"]],
  "lev-star": "wow",
  "lev-lift": [[1, "focus"], [5, "grin"], [7, "focus"], [8, "laugh"]],
  "lev-rap": [[1, "cool"], [6, "grin"]],
  "lev-two": "grin",
  "lev-shake": [[1, "wow"], [7, "laugh"]],
  "lev-who": [[1, "wow"], [3, "smug"], [5, "wow"], [7, "grin"]],
  "lev-pals": "laugh",
  "lev-skate": "grin",
  "lev-disco": [[1, "smile"], [5, "laugh"], [8, "smug"]],
  "lev-come": [[1, "smug"], [5, "wink"], [7, "smile"]],
  "lev-halo": "smug",
  "lev-wave": [[1, "smile"], [5, "laugh"]],
  "lev-clap": [[1, "smug"], [3, "grin"], [5, "laugh"]],
  "lev-slide": [[1, "smile"], [4, "wink"], [5, "smug"]],
  "lev-snap": [[1, "smile"], [5, "cool"]],
  "lev-zero": [[1, "wow"], [3, "smile"], [5, "wow"], [7, "smile"]],
  "lev-frame": [[1, "smug"], [5, "wink"], [7, "smile"]],
  // Waka Waka (coach/dances/waka.ts)
  "waka-eh": [[1, "grin"], [5, "laugh"], [7, "grin"]],
  "waka-africa": [[1, "grin"], [5, "laugh"], [8, "grin"]],
  "waka-hips": "wink",
  "waka-stomp": "focus",
  "waka-whip": "laugh",
  "waka-open": [[1, "laugh"], [3, "smile"], [5, "laugh"], [7, "smile"]],
  "waka-roll": [[1, "grin"], [5, "laugh"], [8, "wink"]],
  "waka-low": [[1, "wow"], [3, "grin"]],
  "waka-fall": [[1, "wow"], [3, "laugh"], [5, "wow"], [7, "laugh"]],
  "waka-soldier": [[1, "focus"], [5, "smug"], [7, "grin"]],
  "waka-goal": [[1, "focus"], [6, "laugh"]],
  "waka-keeper": [[1, "focus"], [5, "wow"], [6, "grin"], [8, "focus"]],
  "waka-jump": "laugh",
  "waka-line": "smile",
  "dyn-sky": [[1, "smile"], [5, "wow"], [8, "smile"]],
  "dyn-snap": [[1, "smug"], [5, "cool"]],
  "dyn-shoes": [[1, "smile"], [4, "shy"], [5, "smug"], [6, "laugh"]],
  "dyn-kick": [[1, "grin"], [2, "focus"], [4, "laugh"], [7, "wow"]],
  "dyn-jump": [[1, "focus"], [3, "grin"], [5, "focus"], [8, "laugh"]],
  "dyn-phone": [[1, "smile"], [3, "laugh"], [5, "shy"], [7, "focus"]],
  "dyn-heavy": [[1, "focus"], [8, "grin"]],
  "dyn-honey": [[1, "smug"], [5, "wow"], [8, "cool"]],
  "dyn-disco": [[1, "wow"], [3, "grin"], [7, "smug"], [8, "wink"]],
  "dyn-glow": [[1, "laugh"], [5, "focus"], [7, "laugh"], [8, "smug"]],
  "dyn-stars": [[1, "smug"], [3, "smile"], [5, "focus"], [6, "grin"], [8, "wink"]],
  "dyn-fire": [[1, "grin"], [4, "focus"], [6, "smug"], [8, "laugh"]],
  "dyn-funk": [[1, "smile"], [3, "laugh"], [5, "focus"], [6, "smug"]],
  "dyn-light": [[1, "focus"], [3, "smile"], [6, "laugh"]],
  "dyn-crowd": [[1, "smile"], [2, "wow"], [4, "wink"], [6, "smug"]],
  "dyn-wall": [[1, "smile"], [2, "smug"], [5, "cool"], [8, "wink"]],
  "dyn-dawn": [[1, "smug"], [5, "wow"], [7, "smile"]],
  "dyn-ball": [[1, "grin"], [2, "focus"], [5, "laugh"], [8, "wink"]],
  "dyn-nana": [[1, "focus"], [2, "grin"], [6, "laugh"]],
  "dyn-nana-l": [[1, "focus"], [2, "grin"], [6, "laugh"]],
  "dyn-life": [[1, "smug"], [3, "wow"], [5, "grin"], [8, "laugh"]],
  "dyn-arm": [[1, "laugh"], [6, "wow"], [7, "grin"]],
  "dyn-friends": "smile",
  "uf-style": [[1, "focus"], [2, "smug"], [8, "wow"]],
  "uf-pretty": [[1, "focus"], [3, "smug"], [5, "cool"], [6, "wink"], [7, "cool"], [8, "wink"]],
  "uf-hot": [[1, "wow"], [4, "smug"]],
  "uf-halle": [[1, "smile"], [4, "laugh"], [6, "smug"]],
  "uf-give": [[1, "focus"], [5, "grin"]],
  "uf-watch": [[1, "grin"], [5, "smug"], [7, "focus"], [8, "wink"]],
  "uf-walk": "grin",
  "uf-slide": [[1, "wow"], [3, "laugh"], [7, "smug"]],
  "uf-cool": "cool",
  "uf-whip": [[1, "focus"], [5, "laugh"]],
  "uf-stop": [[1, "wow"], [3, "smug"], [5, "focus"]],
  "uf-sip": [[1, "shy"], [3, "focus"], [5, "wow"], [7, "grin"]],
  "uf-ride": [[1, "cool"], [8, "laugh"]],
  "uf-show": [[1, "smug"], [5, "cool"], [8, "wink"]],
  "uf-jump": [[1, "laugh"], [5, "smug"]],
  "uf-up": [[1, "laugh"], [5, "grin"]],
  "cs-tube": [[1, "laugh"], [7, "wow"], [8, "laugh"]],
  "hand-jive-1": "grin",
  "hand-jive-2": [[1, "focus"], [5, "wink"]],
  "disco-roll": [[1, "focus"], [5, "wow"]],
  // the New Year songs
  "ny-gongxi": "grin",
  "ny-thumbs": [[1, "wink"], [3, "grin"], [5, "wink"], [7, "grin"]],
  "ny-come-go": [[1, "smile"], [5, "smug"]],
  "ny-mahjong": [[1, "focus"], [5, "laugh"]],
  "ny-swagger": "smug",
  "ny-shout": "laugh",
  "ny-zhaocai": "grin",
  "ny-firework": [[1, "focus"], [3, "wow"], [5, "focus"], [7, "wow"]],
  "ny-drum": [[1, "focus"], [4, "laugh"], [5, "focus"], [8, "laugh"]],
  "ny-scoop": [[1, "focus"], [5, "grin"]],
  "ny-circle": [[1, "smile"], [7, "shy"]],
  "ny-ribbon": "grin",
  "ny-crane": [[1, "focus"], [3, "smile"]],
  "ny-lantern": "grin",
  "ny-knock": [[1, "smile"], [3, "grin"]],
  "ny-dumpling": [[1, "grin"], [5, "laugh"]],
  "ny-toast": [[1, "smile"], [3, "wink"], [4, "grin"]],
};

/** The song a move of its own dance belongs to, for a page that shows moves alone (the library's are the coach's own; 花鼓灯's have the drummer's clothes). */
const SONG_OF = new Map<string, string>(HUAGU_MOVES.map((m) => [m.id, "flash-step"]));
for (const song of SONGS) for (const id of songMoves(song)) if (!SONG_OF.has(id) && !inLibrary(id)) SONG_OF.set(id, song.id);
export const songOfMove = (id: string): string | null => SONG_OF.get(id) ?? null;

export const styleOf = (songId: string | null | undefined): Style => (songId ? (STYLES[songId] ?? PLAIN) : PLAIN);

/** The moves that make a face of their own (for the tests). */
export const faceMoves = (): string[] => Object.keys(FACES);

/** The face for a move at a beat position (p: 0 is count 1), or null when the move doesn't say. */
export function faceOf(id: string, p: number): Face | null {
  const f = FACES[id];
  if (!f) return null;
  if (typeof f === "string") return f;
  const count = (((Math.floor(p) % 8) + 8) % 8) + 1;
  let out: Face | null = null;
  for (const [from, face] of f) if (count >= from) out = face;
  return out ?? f[0]![1];
}

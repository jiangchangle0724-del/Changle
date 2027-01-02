// What the teachers wear for each song: which suit (a file of art/coach's, assets/coach/<suit>.gz: the
// shapes), and its colours, what it's made of, what's printed on it, their hair, eyes and lips. 小乐 and
// 小常 are the teachers' own names; whoever a song suits teaches it.
import type { Print } from "./dress";
import type { Attire, Paint, Stuff } from "./attire";

export interface Outfit extends Omit<Attire, "print"> {
  suit: string;
  marked?: Print;
}

const WHITE = "#ffffff";
const INK = "#17142e";
const of = (color: string, stuff: Stuff, finish?: readonly [number, number, number]): Paint => ({ color, stuff, finish });
/** with something all over it */
const all = (p: Paint, ...a: NonNullable<Paint["all"]>): Paint => ({ ...p, all: a });
/** both of them, whatever they wear */
const SKIN = { skin: "#f4cbb3", glow: "#ffe14a", nail: "#ee90a6", button: of("#fdfbff", "plain"), metal: "#dcd8f2", gold: of("#ffc24a", "metal", [0.28, 0.85, 0.08]), glass: of("#0b0a18", "plain", [0.05, 0.2, 0]), frame: of("#14112a", "plain", [0.2, 0.1, 0]), leaf: of("#3ecf7d", "plain"), lace: of(WHITE, "plain", [0.6, 0, 0.05]), sock: of("#fbf8ff", "cloth"), under: of("#1b1838", "cloth"), rib3: of(WHITE, "knit"), inner: of("#fbf8ff", "cloth") };
const HER: Partial<Outfit> = { eyes: "#6a3c20", lips: ["#e0566a", 0.60], shadow: ["#c87a6c", 0.38] };
const HIM: Partial<Outfit> = { eyes: "#4a2c1c", lips: ["#b8655f", 0.26] };

const her = (suit: string, dye: Outfit["dye"], more: Partial<Outfit> = {}): Outfit => ({ ...HER, suit, dye: { ...SKIN, ...dye }, fit: { trunk: 0.012, arms: 0.003, legs: 0.004 }, ...more });
const him = (suit: string, dye: Outfit["dye"], more: Partial<Outfit> = {}): Outfit => ({ ...HIM, suit, dye: { ...SKIN, skin: "#deb59c", nail: "#e2ae98", ...dye }, fit: { trunk: 0.012, arms: 0.003, legs: 0.004 }, ...more });

/** hair colours */
const BROWN = "#5a332b";
const BLACK = "#2a2230";
const STEEL = "#4a4d6e";

/** Their own clothes: hers in the lobby and for the real steps one by one. */
export const TRACKSUIT = her("track-g", { hair: BROWN, tie: "#ff5fa2", top: "#8f7bff", trim: WHITE, rib: WHITE, pants: "#2c2955", rib2: "#2c2955", cord: of("#ffe14a", "plain"), whistle: of("#ff5fa2", "plain", [0.25, 0.1, 0.05]), shoe: "#8f7bff", shoe2: WHITE, shoe3: "#ffe14a", sole: WHITE, sole2: "#ff5fa2" }, { tips: ["#ff5fa2", 0.45, 1.0, 0.8], stripe: WHITE, lines: 3 });

const SUITED = { trunk: 0.013, arms: 0.002, legs: 0.001 };
const SHIRTED = { trunk: 0.008, arms: 0, legs: 0 };
const SKIRTED = (down: number, wide: number, trunk = 0.006) => ({ trunk, arms: 0, legs: 0, skirt: [down, wide] as const });

export const OUTFITS: Record<string, Outfit> = {
  // the pale blue jacket, the bow tie, the sunglasses
  "song-gangnam-style": him("suit-b", { hair: BLACK, top: of("#6fd0f5", "cloth", [0.52, 0, 0.02]), lapel: of("#0f0d20", "satin"), trim: "#ff5fa2", pants: INK, waist: of(INK, "satin"), bow: of("#0f0d20", "satin"), button: of("#0f0d20", "plain"), shoe: of("#0b0a18", "plain", [0.12, 0, 0]), sole: "#2c2955", lace: "#0b0a18", sock: INK }, { fit: SUITED }),
  "song-apt": her("pop-g", { hair: "#f3b7c9", tie: of("#17142e", "satin"), top: "#17142e", rib: "#17142e", skirt: all(of("#ff3f86", "cloth"), "tartan", "#1d1030", 0.0785, 0.8), waist: of("#17142e", "satin"), sock: "#17142e", sock2: "#ff3f86", shoe: "#17142e", shoe2: "#ff3f86", shoe3: WHITE, sole: WHITE, sole2: "#ff3f86" }, { tips: ["#ff3f86", 0.4, 1, 0.9], marked: { mark: "APT", color: "#ff6fa8" }, eyes: "#7a3a5c", printAt: [1.225, 0.185], fit: SKIRTED(0.16, 0.235) }),
  "song-ai-ni": her("pop-g", { hair: "#8a4b2f", tie: of("#ff5fa2", "satin"), top: "#ff9ec9", rib: WHITE, skirt: all(of(WHITE, "cloth"), "dots", "#ff8fc0", 0.0393), waist: of("#ff5fa2", "satin"), sock: WHITE, sock2: "#ff9ec9", shoe: WHITE, shoe2: "#ff9ec9", shoe3: "#ff5fa2", sole: WHITE, sole2: "#ff5fa2" }, { marked: { mark: "heart", color: "#ff3f7d" }, printAt: [1.225, 0.17], fit: SKIRTED(0.16, 0.235) }),
  "song-cupid-shuffle": him("hoodie-b", { hair: BLACK, hat: "#17142e", hat2: "#e5304a", top: "#e5304a", rib: "#c4213a", pants: of("#395690", "denim"), turnup: of("#9fb3d6", "denim"), waist: of("#5a3a22", "plain"), shoe: WHITE, shoe2: "#e5304a", shoe3: "#17142e", sole: WHITE, sole2: "#e5304a" }, { marked: { mark: "C", color: WHITE }, printAt: [1.20, 0.17], fit: { trunk: 0.018, arms: 0.007, legs: 0.004 } }),
  "song-cha-cha-slide": him("track-b", { hair: STEEL, hat: WHITE, hat2: "#ffd23d", top: "#2f7bff", trim: WHITE, rib: WHITE, pants: "#2f7bff", rib2: "#2f7bff", shoe: WHITE, shoe2: "#ffd23d", shoe3: "#2f7bff", sole: WHITE, sole2: "#ffd23d" }, { stripe: WHITE, lines: 3 }),
  "song-ymca": him("cowboy-b", { hair: "#6a3d24", hat: of("#a86a35", "cloth"), hat2: of("#5a2f16", "plain"), top: all(of("#f4ead8", "cloth"), "tartan", "#c8402f", 0.052, 0.75), trim: of("#5a2f16", "plain"), vest: of("#8a4f26", "plain", [0.62, 0, 0]), pants: of("#3a5898", "denim"), turnup: of("#9fb3d6", "denim"), waist: of("#5a2f16", "plain"), scarf: all(of("#e5304a", "cloth"), "dots", WHITE, 0.0115, 0.85), shoe: of("#8a4f26", "plain", [0.36, 0, 0]), shoe2: "#f3c48a", sole: "#4a2f16" }, { fit: { trunk: 0.017, arms: 0, legs: 0.003 } }),
  "song-watch-me": him("beanie-b", { hair: "#e9d9a8", hat: "#ff4d6d", rib3: of("#ff4d6d", "knit"), hat2: WHITE, top: WHITE, rib: "#ff4d6d", pants: of("#1f1c38", "denim"), turnup: of("#4a4678", "denim"), waist: "#1c1930", shoe: "#ff4d6d", shoe2: WHITE, shoe3: "#17142e", sole: WHITE, sole2: "#17142e" }, { marked: { mark: "bolt", color: "#ff4d6d" }, printAt: [1.16, 0.23], fit: { trunk: 0.018, arms: 0, legs: 0.003 } }),
  // Las Ketchup's black dresses, a red flower
  "song-ketchup": her("dress-g", { hair: BLACK, flower: "#e5203a", top: all(of("#1f1924", "cloth", [0.5, 0, 0.02]), "dots", "#e5203a", 0.030), trim: of("#e5203a", "satin"), skirt: all(of("#1f1924", "cloth", [0.5, 0, 0.02]), "dots", "#e5203a", 0.0393), waist: of("#e5203a", "satin"), shoe: of("#e5203a", "plain", [0.2, 0, 0]), shoe2: "#e5203a", sole: "#17121c" }, { lips: ["#d4213a", 0.95], fit: SKIRTED(0.24, 0.25, 0.002) }),
  // white tees, bright skinny jeans
  "song-gee": her("jeans-g", { hair: "#7a4a33", bow: of("#31b9ff", "satin"), top: WHITE, rib: "#ff5fa2", pants: of("#ff4fa0", "denim"), waist: of("#f5df3b", "plain"), shoe: "#f5df3b", shoe2: WHITE, shoe3: "#31b9ff", sole: WHITE, sole2: "#ff4fa0" }, { marked: { mark: "Gee", color: "#31b9ff" }, printAt: [1.165, 0.19], fit: { trunk: 0.009, arms: 0, legs: 0 } }),
  // the video's lime, and what the song's about
  "song-hai-cao-wu": him("beach-b", { hair: "#8a5a34", leaf: of("#22c08a", "plain"), top: of("#b6e83a", "cloth"), trim: of("#c9f35c", "cloth"), inner: WHITE, pants: "#1fb6c9", waist: of("#17848f", "knit"), flower: "#ff5fa2", flower2: "#fff4d6", flower3: "#ff8c42", shoe: "#ff8c42", shoe2: "#ffd23d", sole: WHITE }, { fit: { trunk: 0.016, arms: 0, legs: 0.004 } }),
  "song-gokuraku-jodo": her("kimono-g", { hair: "#3a2338", tie: of("#ffd84a", "satin"), flower: "#ff5fa2", top: all(of("#7a2cff", "satin"), "waves", "#ffd84a", 0.060, 0.5), trim: of("#ffd84a", "satin"), skirt: all(of("#3b1a8a", "satin"), "brocade", "#ff8fd0", 0.0785, 0.7), waist: of("#ff2f5f", "satin"), cord: of("#ffd84a", "plain"), sock: "#1d1640", sock2: "#ff2f5f", shoe: of("#ff2f5f", "plain"), shoe2: "#ffd84a", sole: "#1d1640" }, { tips: ["#c05cff", 0.5, 1, 0.6], eyes: "#6a3f9e", fit: SKIRTED(0.18, 0.22, 0.012) }),
  "song-dynamite": him("suit-b", { hair: "#c98f6a", top: of("#ff9cc5", "cloth"), lapel: of("#ff86b6", "satin"), trim: "#ffd23d", pants: "#ff9cc5", waist: of(WHITE, "plain"), bow: of("#7a2cff", "satin"), inner: "#fff6e6", button: "#fff6e6", glass: of("#5b2fbf", "plain", [0.05, 0.2, 0]), frame: "#ffd23d", shoe: of(WHITE, "plain", [0.2, 0, 0.05]), sole: "#31b9ff", lace: WHITE, sock: "#31b9ff" }, { fit: SUITED }),
  "song-gentleman": him("suit-b", { hair: BLACK, top: of("#fbf9ff", "cloth"), lapel: of("#0f0d20", "satin"), trim: "#0f0d20", pants: "#fbf9ff", waist: of(INK, "satin"), bow: of("#0f0d20", "satin"), inner: "#15122a", button: "#0f0d20", shoe: of(INK, "plain", [0.12, 0, 0]), sole: "#2c2955", lace: INK, sock: INK }, { fit: SUITED }),
  "song-levitating": her("disco-g", { hair: BLACK, glass: of("#e765f0", "plain", [0.05, 0.3, 0.08]), frame: of("#f5df3b", "metal", [0.3, 0.8, 0.1]), top: of("#6d3bff", "sequin"), trim: of("#e765f0", "satin"), inner: "#e765f0", pants: of("#6d3bff", "sequin"), waist: of("#f5df3b", "metal", [0.3, 0.8, 0.1]), shoe: of("#e765f0", "metal", [0.22, 0.6, 0.05]), shoe2: "#f5df3b", sole: "#2ed3d9" }, { tips: ["#6d3bff", 0.4, 1, 0.8], eyes: "#6a3f9e", fit: SHIRTED }),
  "song-zui-xuan-min-zu-feng": him("track-b", { hair: BLACK, hat: "#e5203a", hat2: "#ffc83d", top: "#e5203a", trim: "#ffc83d", rib: "#ffc83d", pants: "#1c1930", rib2: "#1c1930", shoe: "#e5203a", shoe2: "#ffc83d", shoe3: WHITE, sole: WHITE, sole2: "#e5203a" }, { stripe: "#ffc83d", lines: 3 }),
  // a hotpot restaurant's waiter
  "song-yi-xiao-jiang-hu": him("waiter-b", { hair: BLACK, top: WHITE, trim: WHITE, bow: of("#e5203a", "satin"), apron: of("#e5203a", "cloth"), apron2: of("#a3122a", "cloth"), pants: INK, waist: INK, button: "#e5203a", shoe: of("#0b0a18", "plain", [0.12, 0, 0]), sole: "#2c2955", lace: "#0b0a18", sock: INK }, { fit: SHIRTED }),
  "song-macarena": her("summer-g", { hair: "#7a4a2c", tie: "#ffd23d", rib3: of("#ffd23d", "knit"), top: of("#ff5fa2", "cloth"), pants: of("#2ec3ff", "cloth"), waist: of("#ffd23d", "knit"), flower: "#ffd23d", flower2: "#ff8c42", flower3: WHITE, shoe: WHITE, shoe2: "#ff5fa2", shoe3: "#ffd23d", sole: WHITE, sole2: "#ff5fa2" }, { fit: { trunk: 0.004, arms: -0.006, legs: 0.006 } }),
  "song-waka-waka": her("summer-g", { hair: "#4a2a1c", tie: "#e5304a", rib3: of("#e5304a", "knit"), top: of("#22b573", "cloth"), pants: of("#ffb82e", "cloth"), waist: of("#e5304a", "knit"), flower: "#ff6b3d", flower2: "#ffd23d", flower3: "#22b573", shoe: "#22b573", shoe2: "#ffd23d", shoe3: "#e5304a", sole: WHITE, sole2: "#e5304a", skin: "#f1bd95" }, { fit: { trunk: 0.004, arms: -0.006, legs: 0.006 } }),
  "song-uptown-funk": him("fedora-b", { hair: BLACK, hat: "#17142e", hat2: of("#ff4f9a", "satin"), top: of("#ff4f9a", "cloth", [0.54, 0, 0.02]), lapel: of("#17142e", "satin"), trim: "#ffd23d", pants: "#fbf9ff", waist: of("#17142e", "plain"), inner: "#fbf9ff", button: "#ffd23d", shoe: of("#17142e", "plain", [0.12, 0, 0]), sole: WHITE, lace: "#17142e", sock: "#ff4f9a" }, { fit: SUITED }),
  "song-cant-stop-the-feeling": him("beanie-b", { hair: "#a0683f", hat: "#ff5a3d", rib3: of("#ff5a3d", "knit"), hat2: WHITE, top: "#ffd23d", rib: "#2f7bff", pants: of("#4470b4", "denim"), turnup: of("#b4c8e6", "denim"), waist: WHITE, shoe: "#ff5a3d", shoe2: WHITE, shoe3: "#ffd23d", sole: WHITE, sole2: "#2f7bff" }, { marked: { mark: "smile", color: "#17142e" }, printAt: [1.16, 0.22], fit: { trunk: 0.018, arms: 0, legs: 0.003 } }),
  // the New Year's: the god of wealth
  "song-gong-xi-fa-cai": him("wealth-b", { hair: BLACK, hat: of("#17142e", "satin"), hat2: of("#ff3b57", "plain", [0.1, 0.2, 0.2]), top: all(of("#e5203a", "satin"), "brocade", "#ffc83d", 0.066, 0.75), trim: of("#ffc83d", "metal", [0.32, 0.6, 0.08]), trim2: of("#ffc83d", "satin"), sash: of("#ffc83d", "satin"), pants: "#7a1024", waist: "#7a1024", shoe: "#17142e", shoe2: "#ffc83d", sole: WHITE }, { marked: { mark: "财", color: "#e5203a", patch: "#ffc83d" }, printAt: [1.10, 0.19], fit: { trunk: 0.014, arms: 0.006, legs: 0, skirt: [0.30, 0.22] } }),
  "song-hao-yun-lai": her("tang-g", { hair: BLACK, tie: of("#ff2f4f", "satin"), top: all(of("#ff2f4f", "satin"), "brocade", "#ffd05a", 0.056, 0.7), trim: of("#ffc83d", "metal", [0.32, 0.6, 0.08]), trim2: of("#ffc83d", "satin"), skirt: all(of("#ff2f4f", "satin"), "brocade", "#ffd05a", 0.0785, 0.55), waist: of("#ffc83d", "satin"), sock: WHITE, sock2: "#ff2f4f", shoe: of("#ff2f4f", "plain"), shoe2: "#ffc83d", sole: WHITE }, { fit: SKIRTED(0.19, 0.225, 0.014) }),
  // 2027 is the Year of the Goat
  "song-bai-xin-nian": her("goat-g", { hair: "#7a4a33", wool: of("#fffaf0", "cloth", [0.95, 0, 0.08]), wool2: of("#ffd3c4", "cloth"), gold: of("#e0a24a", "plain", [0.4, 0.1, 0.03]), top: of("#fff6e6", "cloth", [0.92, 0, 0.06]), rib: of("#ffe7c4", "knit"), scarf: of("#e5304a", "cloth"), skirt: "#e5304a", waist: of("#ffc83d", "satin"), sock: WHITE, sock2: "#e5304a", shoe: of("#e5304a", "plain", [0.4, 0, 0]), shoe2: "#ffc83d", sole: WHITE }, { fit: { trunk: 0.018, arms: 0.007, legs: 0, skirt: [0.17, 0.235] } }),
  "song-huan-le-zhong-guo-nian": her("tang-g", { hair: "#4a2a22", tie: of("#ffc83d", "satin"), top: all(of("#ff8c42", "satin"), "brocade", "#ffe08a", 0.056, 0.75), trim: of("#e5203a", "satin"), trim2: of("#e5203a", "satin"), skirt: all(of("#e5203a", "satin"), "waves", "#ffc83d", 0.0628, 0.55), waist: of("#ffc83d", "satin"), sock: "#ffe9c2", sock2: "#e5203a", shoe: of("#e5203a", "plain"), shoe2: "#ffc83d", sole: WHITE }, { fit: SKIRTED(0.19, 0.225, 0.014) }),
  "song-celebration": her("disco-g", { hair: "#c98a4a", glass: of("#17142e", "plain", [0.05, 0.3, 0]), frame: of("#ffc83d", "metal", [0.3, 0.8, 0.1]), top: of("#ffc83d", "sequin"), trim: of("#ff4f9a", "satin"), inner: "#ff4f9a", pants: of("#7a3bff", "sequin"), waist: of("#ff4f9a", "satin"), shoe: of("#ff4f9a", "metal", [0.22, 0.6, 0.05]), shoe2: "#ffc83d", sole: WHITE }, { tips: ["#ff4f9a", 0.4, 1, 0.8], fit: SHIRTED }),
  // the school's own blue and white, and the red scarf
  "song-qi-cai-yang-guang": her("school-g", { hair: "#33262b", tie: of("#e5203a", "satin"), top: "#2f6fe0", trim: WHITE, rib: WHITE, pants: "#22418f", rib2: "#22418f", scarf: of("#f0182f", "satin"), shoe: WHITE, shoe2: "#2f6fe0", shoe3: "#e5203a", sole: WHITE, sole2: "#2f6fe0" }, { stripe: WHITE, lines: 2 }),
  // the secondary schools': green and white; white and navy, with nothing at the collar
  "song-wu-dong-qing-chun": him("school-b", { hair: "#2c2628", top: "#19a06b", trim: WHITE, rib: WHITE, pants: "#16324a", rib2: "#16324a", shoe: WHITE, shoe2: "#19a06b", shoe3: "#16324a", sole: WHITE, sole2: "#19a06b" }, { stripe: WHITE, lines: 2 }),
  "song-fang-fei-li-xiang": her("senior-g", { hair: "#2f2430", top: "#f4f6ff", trim: "#2f56c8", rib: "#2f56c8", pants: "#23347d", rib2: "#23347d", shoe: WHITE, shoe2: "#2f56c8", shoe3: "#ff8a7a", sole: WHITE, sole2: "#2f56c8" }, { stripe: "#2f56c8", lines: 2 }),
  // ---- the practice dances
  "square-easy": her("track-g", { hair: BROWN, tie: "#ffd23d", top: "#19bfae", trim: WHITE, rib: WHITE, pants: "#16314e", rib2: "#16314e", cord: of("#ffe14a", "plain"), whistle: of("#ff5fa2", "plain", [0.25, 0.1, 0.05]), shoe: "#19bfae", shoe2: WHITE, shoe3: "#ffe14a", sole: WHITE, sole2: "#ffd23d" }, { stripe: WHITE, lines: 3 }),
  "pop-easy": her("pop-g", { hair: "#5c3426", tie: of("#ff7a4d", "satin"), top: "#ffd23d", rib: WHITE, skirt: all(of("#ff6b4a", "cloth"), "check", "#ffe9d2", 0.0628, 0.6), waist: of(WHITE, "satin"), sock: WHITE, sock2: "#ff6b4a", shoe: WHITE, shoe2: "#ffb82e", shoe3: "#ff6b4a", sole: WHITE, sole2: "#ff6b4a" }, { marked: { mark: "smile", color: "#17142e" }, printAt: [1.225, 0.17], fit: SKIRTED(0.16, 0.235) }),
  // the northeast's red and green
  "square-medium": her("tang-g", { hair: BLACK, tie: of("#1fa36f", "satin"), top: all(of("#e5204a", "satin"), "brocade", "#ffd05a", 0.060, 0.65), trim: of("#ffc83d", "metal", [0.32, 0.6, 0.08]), trim2: of("#1fa36f", "satin"), skirt: all(of("#1f9d6b", "satin"), "brocade", "#ff9ec0", 0.0785, 0.7), waist: of("#ffc83d", "satin"), sock: WHITE, sock2: "#1f9d6b", shoe: of("#e5204a", "plain"), shoe2: "#ffc83d", sole: WHITE }, { fit: SKIRTED(0.19, 0.225, 0.014) }),
  "pop-medium": her("jeans-g", { hair: "#4a2a52", bow: of("#ffe14a", "satin"), top: "#ff6fb5", rib: WHITE, pants: of("#4a74bc", "denim"), waist: of(WHITE, "plain"), shoe: WHITE, shoe2: "#ff6fb5", shoe3: "#ffe14a", sole: WHITE, sole2: "#4a78e0" }, { tips: ["#ff6fb5", 0.45, 1.0, 0.8], marked: { mark: "bolt", color: "#ffe14a" }, printAt: [1.165, 0.17], fit: { trunk: 0.009, arms: 0, legs: 0 } }),
  // the shuffler in the square after dark
  "square-hard": him("track-b", { hair: STEEL, hat: "#17142e", hat2: "#c6ff3d", top: "#1b1838", trim: "#c6ff3d", rib: "#c6ff3d", pants: "#1b1838", rib2: "#1b1838", shoe: WHITE, shoe2: "#c6ff3d", shoe3: "#17142e", sole: WHITE, sole2: "#c6ff3d" }, { stripe: "#c6ff3d", lines: 3 }),
  "pop-hard": him("hoodie-b", { hair: "#7a4a2c", hat: "#7a2cff", hat2: "#3dffe0", top: "#7a2cff", rib: "#3dffe0", pants: of("#2f2a63", "denim"), turnup: of("#8d86d8", "denim"), waist: of("#ff8f3d", "plain"), shoe: WHITE, shoe2: "#ff8f3d", shoe3: "#7a2cff", sole: WHITE, sole2: "#3dffe0" }, { marked: { mark: "bolt", color: "#ffe14a" }, printAt: [1.20, 0.17], fit: { trunk: 0.018, arms: 0.007, legs: 0.004 } }),
  // a drummer of 花鼓灯: white and red, a sash and a headband
  "flash-step": him("drum-b", { hair: BLACK, rib3: of("#e5203a", "knit"), top: of("#fff8ec", "cloth", [0.60, 0, 0.02]), trim: of("#e5203a", "satin"), trim2: of("#e5203a", "satin"), sash: of("#e5203a", "satin"), pants: of("#1c1930", "cloth"), rib2: "#1c1930", waist: "#1c1930", lace: "#1c1930", shoe: of("#1c1930", "plain"), shoe2: "#e5203a", sole: WHITE }),
};

export const outfitOf = (song: string | null | undefined): Outfit => (song ? (OUTFITS[song] ?? TRACKSUIT) : TRACKSUIT);
/** every suit there is (art/coach/build.py makes them) */
export const suits = (): string[] => [...new Set([TRACKSUIT, ...Object.values(OUTFITS)].map((o) => o.suit))];

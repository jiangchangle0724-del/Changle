import { OWN_TOYS, type OwnToy, type Slice } from "../../data/wheel";
import { playOf } from "../../data/wheelPlays";
import type { Lang } from "../../i18n";
import { toyPic, type StageSlice } from "./pictures";

/**
 * 命运转盘 · what each slice looks like: the wheel's colours, in the order of the rainbow so that any
 * number of slices reads as one wheel (the toy on the game's card has the same), and the toy that
 * stands for each thing a slice can do (public/art/v1/wheel, drawn by scripts/art/wheel.py).
 */

/** The site's gels round the colour circle. Night text reads on every one of them (docs/DESIGN.md). */
const ROUND = ["#ff6b5e", "#ff8c42", "#ffb82e", "#f5df3b", "#b6e83a", "#4be38f", "#22d3a6", "#2ed3d9", "#31b9ff", "#5b9bff", "#8c86ff", "#b072ff", "#e765f0", "#ff5fa2"];

/** `n` colours evenly round the circle, never two alike next to each other. */
export function colorsFor(n: number): string[] {
  if (n <= 0) return [];
  // with only a few slices neighbours sit far apart; past the circle's own number it goes round again
  return Array.from({ length: n }, (_, i) => ROUND[Math.floor((i * ROUND.length) / Math.min(n, ROUND.length)) % ROUND.length]);
}

/** The toy on a slice. A slice the table wrote itself picks one by what it says, or gets the star; a game or a rule says where its own is. */
export type Toy = OwnToy | "me" | "crowd" | "sip" | "two" | "full" | "pick" | "next" | "prev" | "neighbors" | "all" | "fate" | "safe" | "truth" | "dare" | "again" | `${"thumb" | "wheel"}/${string}`;
export { OWN_TOYS };
const BUILT_IN = new Set<string>(["sip", "two", "full", "pick", "next", "prev", "neighbors", "all", "fate", "safe", "truth", "dare", "again"]);
const TASKS: Record<string, Toy> = { "task-sing": "sing", "task-animal": "animal", "task-compliment": "praise", "task-squats": "squat", "task-impersonate": "mimic", "task-joke": "joke" };
const DRY: Record<string, Toy> = { sip: "me", two: "me", full: "me", all: "crowd" };

export function toyOf(s: Pick<Slice, "id" | "kind">, dry = false): Toy {
  // a table with a penalty of its own (a family's, say) gets no glasses
  if (dry && DRY[s.id]) return DRY[s.id];
  if (BUILT_IN.has(s.id)) return s.id as Toy;
  const play = playOf(s.id);
  if (play) return play.toy as Toy;
  if (TASKS[s.id]) return TASKS[s.id];
  // one the table made: its toy is in its id (own-sing-3)
  const own = /^own-([a-z]+)/.exec(s.id)?.[1] as OwnToy | undefined;
  if (own && OWN_TOYS.includes(own)) return own;
  if (s.kind === "truth" || s.kind === "dare" || s.kind === "safe" || s.kind === "again") return s.kind;
  return "star";
}

/** The toy for a line somebody typed, by what it says: the first of these it has a word of, or the star. */
const SAYS: [OwnToy, RegExp][] = [
  ["cake", /生日|寿星|蛋糕|birthday|cake/i],
  ["animal", /猫|狗|动物|鸡|鸭|猪|羊|牛|喵|汪|\b(cat|dog|animal|meow|bark|moo|chicken|duck|pig|monkey)\b/i],
  ["sing", /唱|歌|sing|song|karaoke/i],
  ["dance", /跳|舞|扭|猫步|danc|wiggle|twerk|moonwalk/i],
  ["photo", /拍|照|合影|自拍|朋友圈|photo|selfie|picture|\bpost\b/i],
  ["squat", /蹲|俯卧撑|仰卧|平板|单脚|开合跳|push-?ups?|squats?|plank|jumping jack/i],
  ["gift", /送|礼物|红包|请客|买单|gift|\bbuy\b|treat/i],
  ["praise", /夸|谢|赞|抱|亲|爱|praise|compliment|thank|hug|love/i],
  ["eat", /吃|菜|饭|锅|\b(eat|food|snack|dish)/i],
  ["megaphone", /喊|叫|shout|yell|scream/i],
  ["mimic", /学|模仿|装|扮|演|mimic|imitate|pretend|act like|impress/i],
  ["joke", /笑|糗|秘密|段子|joke|laugh|secret|embarrass/i],
];
export const toyFor = (words: string): OwnToy => SAYS.find(([, r]) => r.test(words))?.[0] ?? "star";

/** What the disc shows for these slices (Stage.tsx): their words, colours and toys. `dry`: the table plays for a penalty of its own. `news`: this one has just been put on. */
export function slicesOf<S extends Pick<Slice, "id" | "kind">>(list: readonly S[], label: (s: S) => string, dry: boolean, news?: number | null, lang: Lang = "zh"): StageSlice[] {
  const colors = colorsFor(list.length);
  return list.map((s, i) => ({ label: label(s), color: colors[i], pic: toyPic(toyOf(s, dry)), ...(i === news ? { plate: lang === "zh" ? "新" : "New" } : {}) }));
}

/** The disc's other side: everyone's name on the colour they have all night (lib/people.ts), each with 骰子团子 in a mood of its own. */
const MOODS = ["idle", "wave", "wow", "cheer", "left", "dizzy", "right", "blink"];
export function facesOf(people: readonly { name: string; color?: string; mood?: "idle" | "cheer" | "dizzy"; /** 被抽中几次, as it is said; or that their phone has dropped */ plate?: string }[]): StageSlice[] {
  const colors = colorsFor(people.length);
  return people.map((p, i) => ({ label: p.name, color: p.color ?? colors[i], pic: `/art/v1/mascot/${p.mood ?? MOODS[i % MOODS.length]}.webp`, ...(p.plate ? { plate: p.plate } : {}) }));
}

/** Which landing sound a slice gets. */
export function soundOf(s: Pick<Slice, "id" | "kind">): "drink" | "all" | "pick" | "safe" | "truth" | "dare" | "again" | "custom" | "game" | "rule" {
  if (s.kind === "drink") return s.id === "all" ? "all" : s.id === "pick" || s.id === "fate" ? "pick" : "drink";
  return s.kind;
}

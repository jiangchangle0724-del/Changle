/**
 * 接头暗号: who lives behind which window, what they say when somebody knocks, and what tonight's operation is called.
 * All of it follows from the words and from what has been turned over, so every phone and the big screen show the same
 * neighbour saying the same thing, and none of it says anything about a window that is still shut.
 */
import type { T } from "../../i18n";
import type { Owner, Team, Turn } from "../../shared/passphrase/rules";

const t = (zh: string, en: string): T => ({ zh, en });

/** Everybody who can open the door, by the name of their picture, and what they say. (sound/voice.ts has them say it.) */
export const LINES = {
  // the building
  mask: t("别逗我笑，面膜要裂了！", "Don't make me laugh, my mask will crack!"),
  noodle: t("有事快说，面要坨了。", "Make it quick, my noodles are going soggy."),
  gamer: t("等一下！正在打团！", "Not now! I'm fighting the boss!"),
  catlady: t("特工没有，猫有六只。", "Agents? No. Cats? Six."),
  singer: t("我还没唱完呢！", "I wasn't finished singing!"),
  lifter: t("九十八，九十九，谁啊？", "Ninety-eight, ninety-nine, WHAT?"),
  worker: t("别敲了，我还在加班。", "Stop knocking. I'm still at work."),
  cook: t("来都来了，吃个蛋再走。", "You're here now. Stay for an egg."),
  sleeper: t("你知道现在几点吗？", "Do you know what time it is?"),
  nosy: t("我什么都没看见，真的。", "I saw nothing. Nothing at all."),
  granny: t("大点声，我听不见！", "Speak up, dear, I can't hear you!"),
  planter: t("嘘，它们刚睡着。", "Shh. The plants just fell asleep."),
  // the motel
  robe: t("客房服务？酒放门口。", "Room service? Leave the bottle at the door."),
  movie: t("我在看纪录片！动物的！", "It's a documentary! About animals!"),
  hiding: t("别出声，她先生回来了。", "Quiet! The husband is back."),
  disco: t("要么进来跳，要么关门！", "Come in and dance, or shut the door!"),
  charmer: t("我等的不是你，不过也行。", "I was expecting someone else. But hello."),
  cop: t("我不是警察，这是制服。", "I'm not a real cop. It's that kind of party."),
  grump: t("隔壁能不能小点声？", "Can you tell next door to keep it down?"),
  tub: t("水还热着呢，转过去！", "Eyes up. The water's still warm."),
  // the two teams, whoever they were waiting for
  agent1: t("暗号正确！", "Password accepted!"),
  agent2: t("你们可算来了！", "What took you so long?"),
  agent3: t("快撤！", "Let's go!"),
  wrong1: t("谢啦，帮大忙了。", "Thanks! That's one for us."),
  wrong2: t("敲错门了吧？", "Wrong door, my friend."),
  wrong3: t("多谢带路。", "Much obliged."),
  killer: t("晚上好。", "Good evening."),
} satisfies Record<string, T>;
export type Line = keyof typeof LINES;

/** Headquarters, over the radio: who starts, whose turn it is, how it ends. */
export const RADIO = {
  "go-red": t("行动开始，红队先手。", "Operation is live. Red team, you're first."),
  "go-blue": t("行动开始，蓝队先手。", "Operation is live. Blue team, you're first."),
  "go-coop": t("行动开始，注意安全。", "Operation is live. Stay sharp, everyone."),
  "turn-red": t("红队，轮到你们了。", "Red team, you're up."),
  "turn-blue": t("蓝队，轮到你们了。", "Blue team, you're up."),
  "one-red": t("红队，只差最后一个了。", "Red team needs just one more."),
  "one-blue": t("蓝队，只差最后一个了。", "Blue team needs just one more."),
  "win-red": t("红队赢了，任务完成！", "Red team wins. Mission accomplished!"),
  "win-blue": t("蓝队赢了，任务完成！", "Blue team wins. Mission accomplished!"),
  "win-coop": t("全员接上头了，干得漂亮！", "Every agent found. Beautiful work!"),
  fail: t("行动失败，全体撤退。", "Mission failed. Everybody out."),
  foul: t("暗号作废，换对方。", "That clue is no good. Other team."),
} satisfies Record<string, T>;
export type Radio = keyof typeof RADIO;

const TOWN = ["noodle", "catlady", "granny", "gamer", "mask", "sleeper", "cook", "lifter", "nosy", "singer", "worker", "planter"] as const;
const MOTEL = ["movie", "tub", "robe", "disco", "hiding", "cop", "charmer", "grump"] as const;
export type Neighbour = (typeof TOWN)[number] | (typeof MOTEL)[number];

/** a number out of the words, the same on every screen */
export function seedOf(words: readonly string[]): number {
  let h = 2166136261;
  for (const c of words.join("|")) h = Math.imul(h ^ c.codePointAt(0)!, 16777619) >>> 0;
  return h;
}
const dice = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) >>> 0;
  let x = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
  return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
};
function mixed<X>(list: readonly X[], rand: () => number): X[] {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/**
 * Who is at home behind the civilians' windows, no two the same: handed out as they are found, then (once the game is over
 * and all are open) from the first window on.
 */
export function neighbours(o: { words: readonly string[]; shown: readonly (Owner | null)[]; turns?: readonly Turn[]; night?: boolean }): Map<number, Neighbour> {
  const line = mixed<Neighbour>(o.night ? MOTEL : TOWN, dice(seedOf(o.words)));
  const found = (o.turns ?? []).flatMap((c) => (c.miss !== undefined && o.shown[c.miss] === "civil" ? [c.miss] : []));
  const out = new Map<number, Neighbour>();
  for (const i of [...found, ...o.shown.flatMap((x, k) => (x === "civil" ? [k] : []))]) if (!out.has(i)) out.set(i, line[out.size % line.length]);
  return out;
}

/** which of a team's three agents stands behind window `i` */
export const agentOf = (i: number) => ((i * 7) % 3) + 1;
const pic = (name: string) => `/art/v1/passphrase/${name}.webp`;
export const art = pic;
export const whoIs = (o: Owner, i: number, who?: Neighbour) => pic(o === "killer" ? "killer" : o === "civil" ? (who ?? `civil${((i * 3) % 2) + 1}`) : `${o}${agentOf(i)}`);
/** the room behind it: five in the building, three at the motel, and the assassin's */
export const roomOf = (o: Owner, i: number, night?: boolean) => pic(`room${o === "killer" ? 6 : night ? 7 + (i % 3) : 1 + ((i * 3 + Math.floor(i / 5)) % 5)}`);

/** What is said as the blind goes up: by whom depends on whose turn it was. */
export const lineOf = (what: Owner, team: Team, i: number, who?: Neighbour): Line => (what === "killer" ? "killer" : what === "civil" ? (who ?? "noodle") : `${what === team ? "agent" : "wrong"}${agentOf(i)}` as Line);

/* ------------------------------------------------------------------ the operation's name */
const HOW: T[] = [t("午夜", "Midnight"), t("静音", "Silent"), t("霓虹", "Neon"), t("失眠", "Sleepless"), t("第三", "Third"), t("隐形", "Invisible"), t("会说话的", "Talking"), t("倒立的", "Upside-Down"), t("迟到的", "Late"), t("双面", "Two-Faced"), t("打折", "Half-Price"), t("过期", "Expired"), t("半熟", "Half-Baked"), t("丝绒", "Velvet"), t("假胡子", "False"), t("漏雨的", "Leaking")];
const WHAT: T[] = [t("茶壶", "Teapot"), t("雨伞", "Umbrella"), t("企鹅", "Penguin"), t("饺子", "Dumpling"), t("钢琴", "Piano"), t("浴缸", "Bathtub"), t("信鸽", "Pigeon"), t("拖鞋", "Slipper"), t("沙发", "Sofa"), t("电梯", "Elevator"), t("蘑菇", "Mushroom"), t("手风琴", "Accordion"), t("金鱼", "Goldfish"), t("胡子", "Moustache"), t("闹钟", "Alarm Clock"), t("椰子", "Coconut")];
const HOW_NIGHT: T[] = [t("午夜", "Midnight"), t("丝绒", "Velvet"), t("粉红", "Pink"), t("微醺", "Tipsy"), t("未接", "Missed"), t("临时", "Last-Minute"), t("勿扰", "Do-Not-Disturb"), t("双人", "Double")];
const WHAT_NIGHT: T[] = [t("房卡", "Room Key"), t("浴袍", "Bathrobe"), t("口红", "Lipstick"), t("来电", "Phone Call"), t("冰桶", "Ice Bucket"), t("泳池", "Pool"), t("领带", "Necktie"), t("玫瑰", "Rose")];
export function operation(words: readonly string[], night?: boolean): T {
  const r = dice(seedOf(words) ^ 0x5bd1e995);
  const [a, b] = night ? [HOW_NIGHT, WHAT_NIGHT] : [HOW, WHAT];
  const how = a[Math.floor(r() * a.length)];
  const what = b[Math.floor(r() * b.length)];
  return t(`${how.zh}${what.zh}`, `${how.en} ${what.en}`);
}

/* ------------------------------------------------------------------ Morse */
const CODE: Record<string, string> = { a: ".-", b: "-...", c: "-.-.", d: "-..", e: ".", f: "..-.", g: "--.", h: "....", i: "..", j: ".---", k: "-.-", l: ".-..", m: "--", n: "-.", o: "---", p: ".--.", q: "--.-", r: ".-.", s: "...", t: "-", u: "..-", v: "...-", w: ".--", x: "-..-", y: "-.--", z: "--..", 0: "-----", 1: ".----", 2: "..---", 3: "...--", 4: "....-", 5: ".....", 6: "-....", 7: "--...", 8: "---..", 9: "----." };
/**
 * A clue in dots and dashes, never more than `most` of them. English as it is sent; a Chinese character as telegraphists
 * send one, by a number (its place in Unicode, the last digits of it).
 */
export function morse(word: string, most = 22): string {
  let out = "";
  for (const c of word.toLowerCase()) {
    const m = CODE[c] ?? (/\p{Script=Han}/u.test(c) ? [...String(c.codePointAt(0)! % 97)].map((d) => CODE[d]).join("") : "");
    if (!m) continue;
    if (out.length + m.length > most) break;
    out += out ? ` ${m}` : m;
  }
  return out || ".- .";
}

/**
 * 接头暗号: who lives behind which window, what they say when somebody knocks, and what tonight's operation is called.
 * All of it follows from the words and from what has been turned over, so every phone and the big screen show the same
 * neighbour saying the same thing, and none of it says anything about a window that is still shut.
 */
import type { T } from "../../i18n";
import type { Owner, Team, Turn } from "../../shared/passphrase/rules";

const t = (zh: string, en: string): T => ({ zh, en });

/**
 * Everybody who can open the door, by the name of their picture, and what they say (sound.ts has them say it). A second line
 * (`b`, `c`) is for another evening, or for the next agent who looks the same.
 */
export const LINES = {
  // the building
  mask: t("别逗我笑，面膜要裂了！", "Don't make me laugh, my mask will crack!"),
  maskb: t("还有十分钟，别让我说话。", "Ten more minutes. Don't make me talk."),
  noodle: t("有事快说，面要坨了。", "Make it quick, my noodles are going soggy."),
  noodleb: t("要不要来一口？", "Want a bite?"),
  gamer: t("等一下！正在打团！", "Not now! I'm fighting the boss!"),
  gamerb: t("妈，我马上就睡！", "I'm going to bed, Mom! Five minutes!"),
  catlady: t("特工没有，猫有六只。", "Agents? No. Cats? Six."),
  catladyb: t("进来可以，别踩到猫。", "Come in, but mind the cats."),
  singer: t("我还没唱完呢！", "I wasn't finished singing!"),
  singerb: t("下一首你来点！", "You pick the next song!"),
  lifter: t("九十八，九十九，谁啊？", "Ninety-eight, ninety-nine, WHAT?"),
  lifterb: t("数到哪儿了？重来。", "Now I've lost count. Start again."),
  worker: t("别敲了，我还在加班。", "Stop knocking. I'm still at work."),
  workerb: t("是我的外卖到了吗？", "Is that my takeout?"),
  cook: t("来都来了，吃个蛋再走。", "You're here now. Stay for an egg."),
  cookb: t("先洗手，再说话。", "Wash your hands, then we'll talk."),
  sleeper: t("你知道现在几点吗？", "Do you know what time it is?"),
  sleeperb: t("五分钟，再睡五分钟。", "Five more minutes."),
  nosy: t("我什么都没看见，真的。", "I saw nothing. Nothing at all."),
  nosyb: t("他往那边跑了！大概吧。", "He went that way! I think."),
  granny: t("大点声，我听不见！", "Speak up, dear, I can't hear you!"),
  grannyb: t("孩子，你吃饭了没有？", "Have you eaten yet, dear?"),
  planter: t("嘘，它们刚睡着。", "Shh. The plants just fell asleep."),
  planterb: t("小声点，它要开花了。", "Keep it down. She's about to bloom."),
  // the motel
  robe: t("客房服务？酒放门口。", "Room service? Leave the bottle at the door."),
  robeb: t("我没点这个。留下吧。", "I didn't order that. Leave it anyway."),
  movie: t("我在看纪录片！动物的！", "It's a documentary! About animals!"),
  movieb: t("你什么都没看见！", "You didn't see anything!"),
  hiding: t("别出声，她先生回来了。", "Quiet! The husband is back."),
  hidingb: t("他走了没有？", "Is he gone yet?"),
  disco: t("要么进来跳，要么关门！", "Come in and dance, or shut the door!"),
  discob: t("关小声？不可能！", "Turn it down? Never!"),
  charmer: t("我等的不是你，不过也行。", "I was expecting someone else. But hello."),
  charmerb: t("门没锁，一直没锁。", "The door was open all along."),
  cop: t("我不是警察，这是制服。", "I'm not a real cop. It's that kind of party."),
  copb: t("举起手来！开玩笑的。", "Hands up! Just kidding."),
  grump: t("隔壁能不能小点声？", "Can you tell next door to keep it down?"),
  grumpb: t("又是你们？", "You again?"),
  tub: t("水还热着呢，转过去！", "Eyes up. The water's still warm."),
  tubb: t("毛巾，快递我一条毛巾！", "Towel! Somebody pass me a towel!"),
  // the two teams, whoever they were waiting for
  agent1: t("暗号正确！", "Password accepted!"),
  agent1b: t("自己人，自己人！", "Friend! I'm a friend!"),
  agent1c: t("今晚月亮真圆。走吧。", "The moon is full tonight. Let's move."),
  agent2: t("你们可算来了！", "What took you so long?"),
  agent2b: t("我的茶都凉了。", "My tea's gone cold."),
  agent2c: t("等得我腿都麻了。", "My leg fell asleep waiting."),
  agent3: t("快撤！", "Let's go!"),
  agent3b: t("降落伞哪头朝上？", "Which way up is this parachute?"),
  agent3c: t("我跳，我跳，别推我！", "I'm jumping, I'm jumping! Don't push!"),
  wrong1: t("谢啦，帮大忙了。", "Thanks! That's one for us."),
  wrong1b: t("找错人了，不过谢谢。", "Wrong agent. Thanks anyway."),
  wrong2: t("敲错门了吧？", "Wrong door, my friend."),
  wrong2b: t("你们队长要哭了。", "Your captain is going to cry."),
  wrong3: t("多谢带路。", "Much obliged."),
  wrong3b: t("还送上门，太客气了。", "Door-to-door service? How kind."),
  killer: t("晚上好。", "Good evening."),
  killerb: t("终于轮到我了。", "My turn, at last."),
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
  // (somebody takes their time: say.ts says after how long)
  "slow-1": t("给队长一点时间，别偷看手机。", "Give the captain a minute. Eyes off that phone."),
  "slow-2": t("不急，我们先泡碗面。", "No rush. We'll put the kettle on."),
  "slow-3": t("整栋楼都开始打哈欠了。", "The whole building is yawning."),
  "slow-eve": t("再想下去，就到明年了。", "Think any longer, and it's next year."),
  "slow-4": t("特工躲在窗帘后面，腿都站麻了。", "Our agents' legs have gone to sleep."),
  "slow-5": t("要不，先随便说一个？", "Or, you know, just say something?"),
  "argue-1": t("吵出结果了吗？", "Have you stopped arguing yet?"),
  "argue-2": t("要不，举手表决。", "A show of hands, maybe?"),
  "argue-3": t("对面那队在偷笑。", "The other team is giggling."),
  "streak-3": t("漂亮，一个接一个！", "Lovely! One after another!"),
  "streak-4": t("神了，这队长是读心术吧！", "Incredible! Is that captain a mind reader?"),
  "new-year": t("今晚跨年，注意烟花。", "It's New Year's Eve. Mind the fireworks."),
  // (somebody who waits has turned the sand-glass; and when it has nearly run out)
  "glass-on": t("有人翻了沙漏，还有一分钟。", "Somebody turned the sand-glass. One minute."),
  "glass-ten": t("只剩十秒了！", "Ten seconds!"),
  // (to somebody who plays alone: Solo.tsx)
  "solo-go": t("今晚就靠你一个人了。", "You're on your own tonight. Good luck."),
  "solo-next": t("新电报，听好了。", "New telegram. Listen closely."),
  "solo-nextb": t("又来一封。", "Here comes another one."),
  "solo-last": t("这是最后一封。", "This is the last one."),
  "solo-again": t("还漏了人，我再说一遍。", "You missed somebody. I'll say it again."),
  "solo-slow": t("不急，特工在窗帘后面喝茶。", "No rush. Our agents are having tea back there."),
  "solo-slowb": t("再不敲，天都要亮了。", "Knock soon, or it'll be morning."),
  "solo-ace": t("一扇都没敲错，邻居还在做梦。", "Not one wrong door. The neighbours are still dreaming."),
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
export const dice = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) >>> 0;
  let x = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
  return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
};
export function mixed<X>(list: readonly X[], rand: () => number): X[] {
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

/**
 * What is said as the blind goes up: by whom depends on whose turn it was, and which of their lines on the table (the
 * neighbours) or on how many who look the same have been found before (the agents: two in a row don't say the same).
 */
export function lineOf(o: { what: Owner; team: Team; i: number; who?: Neighbour; words: readonly string[]; shown: readonly (Owner | null)[] }): Line {
  const many = (name: string) => ["", "b", "c"].filter((x) => name + x in LINES);
  const pick = (name: string, n: number) => (name + many(name)[n % many(name).length]) as Line;
  const evening = seedOf(o.words) >>> 3;
  if (o.what === "killer") return pick("killer", evening);
  if (o.what === "civil") return pick(o.who ?? "noodle", evening);
  const same = o.shown.filter((x, k) => k !== o.i && (x === "red" || x === "blue") && agentOf(k) === agentOf(o.i)).length;
  return pick(`${o.what === o.team ? "agent" : "wrong"}${agentOf(o.i)}`, same);
}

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

import type { T } from "../i18n";

export type Rank = "A" | "2" | "3" | "4" | "5" | "6" | "7" | "8" | "9" | "10" | "J" | "Q" | "K";
export type Suit = "spade" | "heart" | "club" | "diamond";
export type Card = { rank: Rank; suit: Suit };

export const RANKS: Rank[] = ["A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"];
export const SUITS: Suit[] = ["spade", "heart", "club", "diamond"];

export const SUIT_GLYPH: Record<Suit, string> = { spade: "♠", heart: "♥", club: "♣", diamond: "♦" };
export const SUIT_RED: Record<Suit, boolean> = { spade: false, heart: true, club: false, diamond: true };

export type RuleKind =
  | "pick" // choose a player to drink
  | "self-sip"
  | "self-full"
  | "left" // 上家: whoever drew just before (the seat on the left)
  | "right" // 下家: whoever draws next (the seat on the right)
  | "sides" // both of them
  | "all" // everyone
  | "group" // one of the table's own rounds starts (`play`), the loser drinks
  | "judge" // the table plays something off the screen, then the drawer names who lost (or nobody)
  | "cup" // 国王杯: every king pours into the cup on the table, the deck's last one pays for all of it
  | "hold"; // the holder keeps a standing power

/** The five standing powers (the `hold` cards), by name: who holds each, and each one's sound. */
export type Power = "buddy" | "camera" | "nose" | "wc" | "trouble";

/** The table's own rounds, the ones the screens run with clocks and buttons. */
export type Play = "garden" | "grab" | "sevens";

export type Rule = {
  /** which way of playing the rank this is; the table's choices (House) are kept by it, the classic one first in VARIANTS */
  id: string;
  rank: Rank;
  title: T;
  /** the whole rule, for the rules sheet */
  rule: T;
  /** the card's own line: one breath, read off the card from across the table */
  line: T;
  kind: RuleKind;
  /** For standing powers: which one this card gives. */
  power?: Power;
  /** For the table's rounds: which one. */
  play?: Play;
  /** For standing powers: the short badge shown next to the holder's name. */
  badge?: T;
  /** A power with words of its own for the tap on the held card (the troublemaker's cousins). */
  action?: T;
  /** A power with a line of its own under the penalty it hands out. */
  note?: T;
  /** The card when the table plays for its own penalty instead of drinks (what it leaves out stays). */
  custom?: { title?: T; rule: T; line: T; badge?: T };
};

/** A way the table wrote itself (Steve, 12-02): its own words, and who pays. */
export type CustomWay = { id: "custom"; title: string; rule: string; kind: "pick" | "self-sip" | "all" | "judge" };
export const CUSTOM_KINDS: CustomWay["kind"][] = ["pick", "self-sip", "all", "judge"];
/** How long the table's own words may be: a name that fits the card's band (a Chinese character counts double), a rule that fits a card's text. */
export const CUSTOM_TITLE_MAX = 20;
export const CUSTOM_RULE_MAX = 80;
/** Cut `text` to `units`, a Chinese (or other wide) character counting two. */
export function cutWide(text: string, units: number) {
  let used = 0;
  let out = "";
  for (const ch of text) {
    used += ch.codePointAt(0)! > 0x2e7f ? 2 : 1;
    if (used > units) break;
    out += ch;
  }
  return out;
}

/** 每张牌可换玩法 (Steve, 11-26): the table's choice for each rank, by the variant's id, or a way of the table's own writing; a rank left out plays the classic way. */
export type House = Partial<Record<Rank, string | CustomWay>>;

/** A written way out of anything (a message, a saved file): trimmed and cut to size, or null when it isn't one. */
export function customWay(x: unknown): CustomWay | null {
  if (!x || typeof x !== "object") return null;
  const o = x as Record<string, unknown>;
  if (o.id !== "custom" || typeof o.title !== "string" || typeof o.rule !== "string") return null;
  const kind = CUSTOM_KINDS.find((k) => k === o.kind);
  const title = cutWide(o.title.trim(), CUSTOM_TITLE_MAX);
  const rule = o.rule.trim().slice(0, CUSTOM_RULE_MAX);
  if (!kind || !title || !rule) return null;
  return { id: "custom", title, rule, kind };
}

/** Where one phone keeps the table's house rules between games. */
export const HOUSE_KEY = "changle.rogue.house";

/** The camera's clocks, in ms: the freeze, then how long its holder has to say who moved (after that nobody did). */
export const ROGUE_MS = { freeze: 3500, judge: 20000 };

/** From this many people on, a table takes its cards one at a time, unless it says otherwise (慢慢来). */
export const MANY = 6;
/**
 * How fast a table goes, in ms (Steve, 2027-01-01, after a party: 人多之后玩起来就很混乱，节奏有点快). Quick: whoever is
 * next draws as soon as the card has been seen. Slow: a card is up for longer, the rounds give everyone more time, and
 * nobody draws until whoever it landed on has drunk (REST_MS at the most).
 *
 * `told`: a card that says who pays, from the draw to the stamp; `keep`, `pick`: one that is kept, or asks its drawer to
 * pick somebody, before it goes; `ready`: 抢数字, from the draw to the number, the same moment on every phone; `grab`: the
 * race itself; `garden`: one word of 逛三园; `sevens`: 逢七过's first number, and then from `from` down to `least`; `nose`: 摸鼻子's window.
 */
export const PACE = {
  quick: { told: 2700, keep: 2700, pick: 2000, ready: 2400, grab: 15000, garden: 7000, sevens: 6000, from: 5200, least: 2600, nose: 6000 },
  slow: { told: 4400, keep: 4200, pick: 3200, ready: 3600, grab: 20000, garden: 10000, sevens: 9000, from: 8000, least: 4200, nose: 9000 },
};
export const paceOf = (slow: boolean | undefined) => PACE[slow ? "slow" : "quick"];
/** 慢慢来: how long the table waits for whoever drinks when they never say they have, by the penalty. */
export const REST_MS = { sip: 12000, full: 20000, everyone: 15000 };

/**
 * 抢票 (Dec 31)'s clocks, in ms. `dare`: how long the pass's holder has to take somebody on (online: they may not be
 * looking); `tense`: the wait before the word 抢, at least and at most, so that nobody can count it out; `slap`: how
 * long they have to answer it; `line`: how long one phone's answer waits for the other's, which may only be slower to
 * arrive; `won`: how long everyone sees who has it before the loser's penalty lands.
 */
export const SNATCH_MS = { dare: 12000, tense: [1400, 4200] as const, slap: 4000, line: 700, won: 2600 };
/** The wait before the word, for a random number from 0 to 1. */
export const tenseFor = (r: number) => Math.round(SNATCH_MS.tense[0] + r * (SNATCH_MS.tense[1] - SNATCH_MS.tense[0]));

/** The line under a penalty a power or a round handed out (the same words on one phone and online). */
export const ROGUE_NOTES = {
  garden: { zh: "逛三园：说不出或重复", en: "Three Gardens: stalled or repeated" },
  gardenSlow: { zh: "逛三园：没接上", en: "Three Gardens: too slow" },
  grabLast: { zh: "抢数字：最后一个", en: "Grab the Number: last one left" },
  grabCollide: { zh: "抢数字：撞数了", en: "Grab the Number: same number" },
  grabNone: { zh: "抢数字：没抢到", en: "Grab the Number: never grabbed" },
  grabEarly: { zh: "抢数字：抢跑了", en: "Grab the Number: too early" },
  sevensWrong: { zh: "逢七过：说错了", en: "Sevens: wrong call" },
  sevensSlow: { zh: "逢七过：没接上", en: "Sevens: too slow" },
  camera: { zh: "照相机：动了", en: "Camera: you moved" },
  noseSlow: { zh: "摸鼻子：最慢", en: "Nose: last one" },
  noseMiss: { zh: "摸鼻子：没摸", en: "Nose: never touched it" },
  trouble: { zh: "神经病：接了话", en: "Troublemaker: you answered" },
  wc: { zh: "没有 WC 票：先喝再去", en: "No bathroom pass: drink first" },
  wcCustom: { zh: "没有 WC 票：先受罚再去", en: "No bathroom pass: penalty first" },
  snatchSlow: { zh: "抢票：慢了一步", en: "Pass fight: a beat too slow" },
  snatchEarly: { zh: "抢票：抢跑了", en: "Pass fight: too early" },
  cup: { zh: "国王杯：整杯喝掉", en: "King's Cup: every last drop" },
  cupCustom: { zh: "国王杯：攒的都归你", en: "King's Cup: all of them are yours" },
} satisfies Record<string, T>;

/** The line under a card's own penalty, when it takes a name to say why it is yours: whose 上家 or 下家, whose pick. */
export function whyNote(r: Rule, drawer: string): T | null {
  if (!drawer) return null;
  if (r.kind === "left") return { zh: `${drawer} 的上家`, en: `Drew just before ${drawer}` };
  if (r.kind === "right") return { zh: `${drawer} 的下家`, en: `Next after ${drawer}` };
  if (r.kind === "sides") return { zh: `${drawer} 的上家和下家`, en: `Before and after ${drawer}` };
  if (r.kind === "pick") return { zh: `${drawer} 点的`, en: `${drawer}'s pick` };
  return null;
}

/** A card's words for the table's penalty: drinking, or the host's own (`custom`). */
export function ruleWords(r: Rule, custom: boolean): { title: T; rule: T; line: T; badge?: T } {
  if (!custom || !r.custom) return r;
  return { title: r.custom.title ?? r.title, rule: r.custom.rule, line: r.custom.line, badge: r.custom.badge ?? r.badge };
}

export const RULES: Rule[] = [
  {
    id: "point",
    rank: "A",
    kind: "pick",
    title: { zh: "指定", en: "Point" },
    rule: { zh: "指定在座任何一个人喝一口。", en: "Point at anyone at the table. They drink." },
    line: { zh: "点一个人，他喝一口", en: "Pick anyone. They drink." },
    custom: { line: { zh: "点一个人，他受罚", en: "Pick anyone. They take the penalty." }, rule: { zh: "指定在座任何一个人受罚。", en: "Point at anyone at the table. They take the penalty." } },
  },
  {
    id: "buddy",
    rank: "2",
    kind: "hold",
    power: "buddy",
    title: { zh: "陪酒", en: "Drinking Buddy" },
    badge: { zh: "陪酒", en: "Buddy" },
    rule: {
      zh: "从现在起你负责陪酒：谁被罚酒时喊一声“陪酒”，你就得起身双手举杯，大声说“谢谢老板！”，陪着一起喝。直到下一张 2 被抽出。",
      en: "You're the drinking buddy. Whenever someone is penalized and shouts “buddy!”, you stand, raise your glass with both hands, shout “thank you, boss!” and drink with them. Lasts until the next 2 is drawn.",
    },
    line: { zh: "谁被罚，你都陪他喝", en: "Whoever pays, you drink with them." },
    custom: {
      line: { zh: "谁被罚，你都陪他一起", en: "Whoever pays, you pay with them." },
      title: { zh: "陪罚", en: "Penalty Buddy" },
      badge: { zh: "陪罚", en: "Buddy" },
      rule: {
        zh: "从现在起你负责陪罚：谁受罚时喊一声“陪罚”，你就得起身大声说“谢谢老板！”，陪他一起受罚。直到下一张 2 被抽出。",
        en: "You're the penalty buddy. Whenever someone is penalized and shouts “buddy!”, you stand, shout “thank you, boss!” and take the penalty with them. Lasts until the next 2 is drawn.",
      },
    },
  },
  {
    id: "gardens",
    rank: "3",
    kind: "group",
    play: "garden",
    title: { zh: "逛三园", en: "Three Gardens" },
    rule: {
      zh: "你选一个园：蔬菜园、水果园或动物园。从下一个人开始，每人说出园里的一样东西，说不出或重复别人说过的，喝。",
      en: "Choose a garden: vegetables, fruits or animals. Starting with the next player, each person names one thing from it. Stall or repeat and you drink.",
    },
    line: { zh: "轮流说一样，说不出就喝", en: "Name one each. Go blank and you drink." },
    custom: {
      line: { zh: "轮流说一样，说不出就受罚", en: "Name one each. Go blank and you pay." },
      rule: {
        zh: "你选一个园：蔬菜园、水果园或动物园。从下一个人开始，每人说出园里的一样东西，说不出或重复别人说过的，受罚。",
        en: "Choose a garden: vegetables, fruits or animals. Starting with the next player, each person names one thing from it. Stall or repeat and you take the penalty.",
      },
    },
  },
  {
    id: "grab",
    rank: "4",
    kind: "group",
    play: "grab",
    title: { zh: "抢数字", en: "Grab the Number" },
    rule: {
      zh: "你喊“1”，其他人抢着喊“2”、“3”……往下数。两个人同时喊同一个数，两个都喝；最后一个始终没开口的，也喝。",
      en: "You shout “1”. Everyone else races to shout “2”, “3” and so on. Two voices on one number both drink; the last person who never spoke drinks too.",
    },
    line: { zh: "喊“抢”就抢，最后一个喝", en: "On “go”, grab one. The last one drinks." },
    custom: {
      line: { zh: "喊“抢”就抢，最后一个受罚", en: "On “go”, grab one. The last one pays." },
      rule: {
        zh: "你喊“1”，其他人抢着喊“2”、“3”……往下数。两个人同时喊同一个数，两个都受罚；最后一个始终没开口的，也受罚。",
        en: "You shout “1”. Everyone else races to shout “2”, “3” and so on. Two voices on one number both take the penalty, and so does the last person who never spoke.",
      },
    },
  },
  {
    id: "camera",
    rank: "5",
    kind: "hold",
    power: "camera",
    title: { zh: "照相机", en: "Camera" },
    badge: { zh: "照相机", en: "Camera" },
    rule: {
      zh: "在这副牌发完之前，你有一次机会喊“照相机”，什么时候喊你挑。所有人立刻定格不动，动了的喝。",
      en: "Until this deck runs out you have one “camera!” to call, whenever you like. Everyone freezes. Whoever moves drinks.",
    },
    line: { zh: "留着，随时喊定格，谁动谁喝", en: "Keep it. Shout freeze any time: whoever moves drinks." },
    custom: {
      line: { zh: "留着，随时喊定格，谁动谁受罚", en: "Keep it. Shout freeze any time: whoever moves pays." },
      rule: {
        zh: "在这副牌发完之前，你有一次机会喊“照相机”，什么时候喊你挑。所有人立刻定格不动，动了的受罚。",
        en: "Until this deck runs out you have one “camera!” to call, whenever you like. Everyone freezes. Whoever moves takes the penalty.",
      },
    },
  },
  {
    id: "nose",
    rank: "6",
    kind: "hold",
    power: "nose",
    title: { zh: "摸鼻子", en: "Nose" },
    badge: { zh: "摸鼻子", en: "Nose" },
    rule: {
      zh: "在这副牌发完之前，你有一次机会喊“摸鼻子”，什么时候喊你挑。所有人都得摸鼻子，最后一个摸到的喝。",
      en: "Until this deck runs out you have one “nose!” to call, whenever you like. Everyone touches their nose. The last one drinks.",
    },
    line: { zh: "留着，随时喊摸鼻子，最慢的喝", en: "Keep it. Call noses any time: the slowest drinks." },
    custom: {
      line: { zh: "留着，随时喊摸鼻子，最慢的受罚", en: "Keep it. Call noses any time: the slowest pays." },
      rule: {
        zh: "在这副牌发完之前，你有一次机会喊“摸鼻子”，什么时候喊你挑。所有人都得摸鼻子，最后一个摸到的受罚。",
        en: "Until this deck runs out you have one “nose!” to call, whenever you like. Everyone touches their nose. The last one takes the penalty.",
      },
    },
  },
  {
    id: "sevens",
    rank: "7",
    kind: "group",
    play: "sevens",
    title: { zh: "逢七过", en: "Sevens" },
    rule: {
      zh: "你从 1 到 20 之间任选一个数开始，大家依次往下数。遇到 7 的倍数或带 7 的数（7、14、17、21……）要说“过”。说错了或把数报出来的，喝。",
      en: "Start counting from any number between 1 and 20, going around the table. On multiples of 7 or numbers containing 7 (7, 14, 17, 21…) say “pass” instead. Slip up and you drink.",
    },
    line: { zh: "轮流数数，碰到 7 就说“过”", en: "Count round the table. On a seven, say pass." },
    custom: {
      line: { zh: "轮流数数，碰到 7 就说“过”", en: "Count round the table. On a seven, say pass." },
      rule: {
        zh: "你从 1 到 20 之间任选一个数开始，大家依次往下数。遇到 7 的倍数或带 7 的数（7、14、17、21……）要说“过”。说错了或把数报出来的，受罚。",
        en: "Start counting from any number between 1 and 20, going around the table. On multiples of 7 or numbers containing 7 (7, 14, 17, 21…) say “pass” instead. Slip up and you take the penalty.",
      },
    },
  },
  {
    id: "snatch",
    rank: "8",
    kind: "hold",
    power: "wc",
    title: { zh: "WC 票", en: "Bathroom Pass" },
    badge: { zh: "WC票", en: "WC pass" },
    rule: {
      zh: "你拿到了唯一一张上厕所的票。别人想去，先喝一口，或者来抢你的票：一喊“抢”，谁先拍到，票归谁，输的喝一口，抢跑算输。用掉的票不能抢，每个人只能抢你一次。",
      en: "You hold the only bathroom pass. Anyone else who needs to go drinks first, or fights you for it: on GO, the faster slap wins the pass and the loser drinks. Too early loses. A used pass can't be snatched, and everyone gets one try at you.",
    },
    line: { zh: "只有你能上厕所，小心被抢", en: "Only you may go. Don't let them snatch it." },
    custom: {
      line: { zh: "只有你能上厕所，小心被抢", en: "Only you may go. Don't let them snatch it." },
      rule: {
        zh: "你拿到了唯一一张上厕所的票。别人想去，先受罚，或者来抢你的票：一喊“抢”，谁先拍到，票归谁，输的受罚，抢跑算输。用掉的票不能抢，每个人只能抢你一次。",
        en: "You hold the only bathroom pass. Anyone else who needs to go takes the penalty first, or fights you for it: on GO, the faster slap wins the pass and the loser takes the penalty. Too early loses. A used pass can't be snatched, and everyone gets one try at you.",
      },
    },
  },
  {
    id: "me",
    rank: "9",
    kind: "self-sip",
    title: { zh: "自己喝", en: "Your Round" },
    rule: { zh: "自己喝一口。", en: "You take a sip." },
    line: { zh: "自己喝一口", en: "You drink." },
    custom: { line: { zh: "你自己受罚", en: "You take the penalty." }, title: { zh: "自罚", en: "On You" }, rule: { zh: "你自己受罚。", en: "You take the penalty." } },
  },
  {
    id: "trouble",
    rank: "10",
    kind: "hold",
    power: "trouble",
    title: { zh: "神经病", en: "Troublemaker" },
    badge: { zh: "神经病", en: "Trouble" },
    action: { zh: "谁接话了", en: "Got one" },
    note: { zh: "神经病：接了话", en: "Troublemaker: you answered" },
    rule: {
      zh: "在这副牌发完之前，你可以随时搭讪任何人。谁接了你的话，谁喝。",
      en: "Until this deck runs out, you may strike up a conversation with anyone at any time. Whoever answers you drinks.",
    },
    line: { zh: "随便找人说话，谁接话谁喝", en: "Talk to anyone. Whoever answers drinks." },
    custom: {
      line: { zh: "随便找人说话，谁接话谁受罚", en: "Talk to anyone. Whoever answers pays." },
      rule: {
        zh: "在这副牌发完之前，你可以随时搭讪任何人。谁接了你的话，谁受罚。",
        en: "Until this deck runs out, you may strike up a conversation with anyone at any time. Whoever answers you takes the penalty.",
      },
    },
  },
  {
    id: "left",
    rank: "J",
    kind: "left",
    title: { zh: "上家", en: "Before You" },
    rule: { zh: "上家喝一口。上家就是刚抽完牌的那个人。", en: "Whoever drew just before you drinks." },
    line: { zh: "刚抽完的那个人喝一口", en: "Whoever drew just before you drinks." },
    custom: { line: { zh: "刚抽完的那个人受罚", en: "Whoever drew just before you pays." }, rule: { zh: "上家受罚。上家就是刚抽完牌的那个人。", en: "Whoever drew just before you takes the penalty." } },
  },
  {
    id: "right",
    rank: "Q",
    kind: "right",
    title: { zh: "下家", en: "After You" },
    rule: { zh: "下家喝一口。下家就是下一个要抽牌的人。", en: "Whoever draws next drinks." },
    line: { zh: "下一个要抽的人喝一口", en: "Whoever draws next drinks." },
    custom: { line: { zh: "下一个要抽的人受罚", en: "Whoever draws next pays." }, rule: { zh: "下家受罚。下家就是下一个要抽牌的人。", en: "Whoever draws next takes the penalty." } },
  },
  {
    id: "king",
    rank: "K",
    kind: "self-full",
    title: { zh: "国王", en: "King" },
    rule: { zh: "自己喝一杯。", en: "You finish your drink." },
    line: { zh: "自己干一杯", en: "Finish your drink." },
    // a sip and a whole glass are the same penalty once it isn't drinking
    custom: { line: { zh: "你自己受罚", en: "You take the penalty." }, rule: { zh: "你自己受罚。", en: "You take the penalty." } },
  },
];

/** The classic way of each rank (what a table plays with nothing chosen). */
export const RULE_BY_RANK: Record<Rank, Rule> = Object.fromEntries(RULES.map((r) => [r.rank, r])) as Record<Rank, Rule>;

/* ---------- the other ways a rank can play (每张牌可换玩法) ---------- */

/** The rounds the table plays off the screen, then the drawer names who lost: the same words for every rank that offers one. */
const judge = (id: string, title: T, line: [T, T], rule: T, custom: T): Omit<Rule, "rank"> => ({ id, kind: "judge", title, rule, line: line[0], custom: { rule: custom, line: line[1] } });
const RHYME = judge(
  "rhyme",
  { zh: "押韵", en: "Rhyme" },
  [{ zh: "你说个词，轮流押韵，接不上喝", en: "Say a word. Rhyme in turn. Stall and you drink." }, { zh: "你说个词，轮流押韵，接不上受罚", en: "Say a word. Rhyme in turn. Stall and you pay." }],
  { zh: "你说一个词，从下一个人开始轮流说一个押韵的词，接不上或重复的，喝。", en: "Say a word. From the next player on, each says one that rhymes. Stall or repeat and you drink." },
  { zh: "你说一个词，从下一个人开始轮流说一个押韵的词，接不上或重复的，受罚。", en: "Say a word. From the next player on, each says one that rhymes. Stall or repeat and you take the penalty." },
);
const CATEGORIES = judge(
  "categories",
  { zh: "分类", en: "Categories" },
  [{ zh: "你出一类，轮流说一个，接不上喝", en: "Name a category, one each. Stall and you drink." }, { zh: "你出一类，轮流说一个，接不上受罚", en: "Name a category, one each. Stall and you pay." }],
  { zh: "你出一个类别（比如汽车牌子），从下一个人开始轮流说一个，接不上或重复的，喝。", en: "Name a category (car brands, say). From the next player on, each names one. Stall or repeat and you drink." },
  { zh: "你出一个类别（比如汽车牌子），从下一个人开始轮流说一个，接不上或重复的，受罚。", en: "Name a category (car brands, say). From the next player on, each names one. Stall or repeat and you take the penalty." },
);
const HEAVEN = judge(
  "heaven",
  { zh: "举手", en: "Heaven" },
  [{ zh: "你一举手大家都举，最慢的喝", en: "Raise a hand and all follow. The last one up drinks." }, { zh: "你一举手大家都举，最慢的受罚", en: "Raise a hand and all follow. The last one up pays." }],
  { zh: "这张牌打完之前，你随时可以举手，大家得跟着举，最后一个举的喝。", en: "Before this card is done, raise a hand whenever you like. Everyone follows; the last hand up drinks." },
  { zh: "这张牌打完之前，你随时可以举手，大家得跟着举，最后一个举的受罚。", en: "Before this card is done, raise a hand whenever you like. Everyone follows; the last hand up takes the penalty." },
);
const FLOOR = judge(
  "floor",
  { zh: "摸地", en: "Floor" },
  [{ zh: "你一摸地大家都摸，最慢的喝", en: "Touch the floor and all follow. The last one down drinks." }, { zh: "你一摸地大家都摸，最慢的受罚", en: "Touch the floor and all follow. The last one to touch it pays." }],
  { zh: "这张牌打完之前，你随时可以摸地板，大家得跟着摸，最后一个摸到的喝。", en: "Before this card is done, touch the floor whenever you like. Everyone follows; the last hand down drinks." },
  { zh: "这张牌打完之前，你随时可以摸地板，大家得跟着摸，最后一个摸到的受罚。", en: "Before this card is done, touch the floor whenever you like. Everyone follows; the last one to touch it takes the penalty." },
);
const TRUTH = judge(
  "truth",
  { zh: "真心话", en: "Truth" },
  [{ zh: "问一个人一个问题，不答就喝", en: "Ask anyone anything. Dodge it and they drink." }, { zh: "问一个人一个问题，不答就受罚", en: "Ask anyone anything. Dodge it and they pay." }],
  { zh: "你问在座一个人一个问题，不肯答的，喝。", en: "Ask anyone at the table one question. Dodge it and you drink." },
  { zh: "你问在座一个人一个问题，不肯答的，受罚。", en: "Ask anyone at the table one question. Dodge it and you take the penalty." },
);
const WATERFALL: Omit<Rule, "rank"> = {
  id: "waterfall",
  kind: "all",
  title: { zh: "瀑布", en: "Waterfall" },
  rule: { zh: "全场一起喝：你先开始，下一个人等你开始了才能开始，等你停了才能停，依次往下传。", en: "Everyone drinks: you start; each next player starts after the one before, and may only stop once they have stopped." },
  line: { zh: "从你开始，一个接一个，全场喝", en: "Everyone drinks, one after another, from you." },
  custom: { line: { zh: "从你开始，全场一起受罚", en: "Everyone takes the penalty, from you." }, rule: { zh: "全场一起受罚，从你开始依次往下。", en: "Everyone takes the penalty, starting with you, round the table." } },
};
const ME: Omit<Rule, "rank"> = { id: "me", kind: "self-sip", title: { zh: "自己喝", en: "Me" }, rule: { zh: "自己喝一口。", en: "You take a sip." }, line: { zh: "自己喝一口", en: "You drink." }, custom: { line: { zh: "你自己受罚", en: "You take the penalty." }, title: { zh: "自罚", en: "On You" }, rule: { zh: "你自己受罚。", en: "You take the penalty." } } };

/** The 8 as it was until Dec 31 (Steve: 厕所牌可以被别的玩家抢): the same pass, and nobody can take it off its holder. */
const SAFE_PASS: Omit<Rule, "rank"> = {
  id: "wc",
  kind: "hold",
  power: "wc",
  title: { zh: "抢不走的票", en: "Safe Pass" },
  badge: { zh: "WC票", en: "WC pass" },
  rule: {
    zh: "你拿到了唯一一张上厕所的票。其他人想去厕所，得先喝一口。",
    en: "You hold the only bathroom pass. Anyone else who needs to go drinks first.",
  },
  line: { zh: "只有你能上厕所，别人先喝再去", en: "Only you may go. Anyone else drinks first." },
  custom: {
    line: { zh: "只有你能上厕所，别人先受罚再去", en: "Only you may go. Anyone else pays first." },
    rule: {
      zh: "你拿到了唯一一张上厕所的票。其他人想去厕所，得先受罚。",
      en: "You hold the only bathroom pass. Anyone else who needs to go takes the penalty first.",
    },
  },
};

/**
 * 国王杯 (Dec 22), what the Kings Cup of the world is named after: a big empty cup stands in the middle of
 * the table, every king pours some of their own drink in, and whoever turns the deck's last king drinks
 * it all. A table with a penalty of its own saves one up with every king, and the last one does them all.
 */
const CUP: Omit<Rule, "rank"> = {
  id: "cup",
  kind: "cup",
  title: { zh: "国王杯", en: "King's Cup" },
  rule: {
    zh: "桌子中间放一个大空杯。抽到 K，往里倒一点自己的酒，倒多少随你。这副牌的最后一张 K，整杯喝掉。",
    en: "Put a big empty cup in the middle. Draw a king and pour in some of your drink, as much as you like. The deck's last king drinks the whole cup.",
  },
  line: { zh: "往杯子里倒一点，最后一张 K 全喝掉", en: "Pour some in. The last king drinks it all." },
  custom: {
    rule: {
      zh: "抽到 K 先不罚，往杯子里攒一次。这副牌的最后一张 K，杯子里攒了几次就受罚几次。",
      en: "A king pays nothing yet: it saves one penalty up in the cup. The deck's last king takes every one that is in it.",
    },
    line: { zh: "往杯子里攒一次罚，最后一张 K 全包了", en: "Save one up in the cup. The last king pays them all." },
  },
};

/**
 * Every way each rank can play, the classic one first. A power stays with its classic rank (two
 * ranks can't both hand out the camera), so the 10's other ways are the troublemaker's cousins:
 * the same held card, other words.
 */
export const VARIANTS: Record<Rank, Rule[]> = Object.fromEntries(
  RANKS.map((rank) => {
    const more: Omit<Rule, "rank">[] =
      rank === "A"
        ? [WATERFALL]
        : rank === "2"
          ? [{ id: "you", kind: "pick", title: { zh: "点名", en: "Two Is You" }, rule: { zh: "点一个人，他喝一口。", en: "Point at someone. They drink." }, line: { zh: "点一个人，他喝一口", en: "Point at someone. They drink." }, custom: { line: { zh: "点一个人，他受罚", en: "Point at someone. They take the penalty." }, rule: { zh: "点一个人，他受罚。", en: "Point at someone. They take the penalty." } } }]
          : rank === "3"
            ? [ME, RHYME]
            : rank === "4"
              ? [FLOOR]
              : rank === "5"
                ? [HEAVEN]
                : rank === "6"
                  ? [TRUTH]
                  : rank === "7"
                    ? [HEAVEN]
                    : rank === "8"
                      ? [SAFE_PASS, { id: "sides", kind: "sides", title: { zh: "上下家", en: "Before & After" }, rule: { zh: "上家和下家各喝一口：刚抽完的那个人，和下一个要抽的人。", en: "Whoever drew just before you and whoever draws next both drink." }, line: { zh: "上家下家，一人一口", en: "The one before you and the one after both drink." }, custom: { line: { zh: "上家下家都受罚", en: "The one before you and the one after both pay." }, rule: { zh: "上家和下家都受罚：刚抽完的那个人，和下一个要抽的人。", en: "Whoever drew just before you and whoever draws next both take the penalty." } } }]
                      : rank === "9"
                        ? [RHYME]
                        : rank === "10"
                          ? [
                              {
                                id: "question",
                                kind: "hold",
                                power: "trouble",
                                title: { zh: "问题大师", en: "Question Master" },
                                badge: { zh: "问题大师", en: "Q-Master" },
                                action: { zh: "谁答了", en: "Got one" },
                                note: { zh: "问题大师：答了问题", en: "Question master: you answered" },
                                rule: { zh: "在这副牌发完之前，你是问题大师：谁回答了你的问题，谁喝。", en: "Until this deck runs out you're the question master: whoever answers a question of yours drinks." },
                                line: { zh: "你问的话，谁答谁喝", en: "Ask away. Whoever answers drinks." },
                                custom: { line: { zh: "你问的话，谁答谁受罚", en: "Ask away. Whoever answers pays." }, rule: { zh: "在这副牌发完之前，你是问题大师：谁回答了你的问题，谁受罚。", en: "Until this deck runs out you're the question master: whoever answers a question of yours takes the penalty." } },
                              },
                              {
                                id: "rulemaker",
                                kind: "hold",
                                power: "trouble",
                                title: { zh: "定规矩", en: "Rule Maker" },
                                badge: { zh: "规矩", en: "Rule" },
                                action: { zh: "谁犯规了", en: "Broken!" },
                                note: { zh: "定规矩：犯规了", en: "Rule maker: you broke the rule" },
                                rule: { zh: "你定一条规矩（比如不许叫名字），这副牌发完之前谁犯规谁喝。", en: "Make a rule (no first names, say). Until this deck runs out, break it and you drink." },
                                line: { zh: "你定条规矩，谁犯谁喝", en: "Make a rule. Break it and you drink." },
                                custom: { line: { zh: "你定条规矩，谁犯谁受罚", en: "Make a rule. Break it and you pay." }, rule: { zh: "你定一条规矩（比如不许叫名字），这副牌发完之前谁犯规谁受罚。", en: "Make a rule (no first names, say). Until this deck runs out, break it and you take the penalty." } },
                              },
                            ]
                          : rank === "J"
                            ? [CATEGORIES]
                            : rank === "Q"
                              ? [TRUTH]
                              : [
                                  CUP,
                                  { id: "round", kind: "all", title: { zh: "国王请客", en: "King's Round" }, rule: { zh: "全场每人喝一口。", en: "Everyone takes a sip." }, line: { zh: "全场每人喝一口", en: "Everyone takes a sip." }, custom: { line: { zh: "全场都受罚", en: "Everyone takes the penalty." }, rule: { zh: "全场每人都受罚。", en: "Everyone takes the penalty." } } },
                                ];
    return [rank, [RULE_BY_RANK[rank], ...more.map((m) => ({ ...m, rank }))]];
  }),
) as Record<Rank, Rule[]>;

/** The rule a rank plays by at this table: the house's choice, or the classic one. */
export function ruleFor(rank: Rank, house?: House | null): Rule {
  const way = house?.[rank];
  if (way && typeof way === "object") {
    // the table's own words, the same in both languages (they are whatever was typed)
    const t = { zh: way.title, en: way.title };
    const said = { zh: way.rule, en: way.rule };
    return { id: "custom", rank, kind: way.kind, title: t, rule: said, line: said };
  }
  return (way && VARIANTS[rank].find((r) => r.id === way)) || RULE_BY_RANK[rank];
}

/** Whether this table plays 国王杯: the cup stands on it. */
export const hasCup = (house?: House | null) => ruleFor("K", house).kind === "cup";
/** Whether this table's bathroom pass can be snatched off whoever has it (抢票). */
export const canSnatch = (house?: House | null) => ruleFor("8", house).id === "snatch";
/** The K's place in a deck's stock (how many of each rank are still in it, in RANKS order). */
export const KING = RANKS.indexOf("K");
/** The card of the king who has all of it coming has a scene of its own (games/roguePlaces.ts): the empty cup upside down on its head, to prove it. */
export const CUP_ALL = "cupAll";
/**
 * The cup as the table sees it. `poured`: the kings that have poured into it this deck, one that is up
 * included; `kings`: how many are still in the deck; `up`: a king is up in front of the table, and what it
 * does to the cup is still to come. Gone by, the deck's last king has drunk whatever was in it.
 */
export function cupNow(poured: number, kings: number, up: boolean): { holds: number; drunk: boolean } {
  if (kings > 0) return { holds: Math.max(0, poured - (up ? 1 : 0)), drunk: false };
  return up ? { holds: poured, drunk: false } : { holds: 0, drunk: poured > 0 };
}

/** The rank that hands out a power (powers stay with their classic rank). */
export const POWER_RANK: Record<Power, Rank> = { buddy: "2", camera: "5", nose: "6", wc: "8", trouble: "10" };

export function fullDeck(): Card[] {
  const deck: Card[] = [];
  for (const suit of SUITS) for (const rank of RANKS) deck.push({ rank, suit });
  return deck;
}

/** 快局 (Dec 22): half the deck, a black suit and a red one, so two of every rank and a game half as long. */
const QUICK_SUITS: Suit[] = ["spade", "heart"];
/** The cards a deck is shuffled from, as places in fullDeck(). */
export const cardsOf = (quick: boolean): number[] => fullDeck().flatMap((c, i) => (!quick || QUICK_SUITS.includes(c.suit) ? [i] : []));
/** How many of each rank are in it. */
export const perRank = (quick: boolean) => (quick ? QUICK_SUITS : SUITS).length;

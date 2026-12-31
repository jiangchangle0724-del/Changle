/**
 * 国王游戏 · a turn of another game (Steve, 2026-12-31: 你画我猜 and 猜歌名 too, the way 一起跳 is borrowed). The ones
 * called draw one word while the rest guess, or race to name three songs; then the court is back, and whoever lost
 * pays for it or does what the order says. The games are the site's own, their screens and their rules
 * (party/king/play/, shared/engine/games/kingPlay.ts); here are only the orders.
 *
 * Two kinds: the ones that turn up among a king's three (ORDERS), and what he picks himself off the sheet of shows
 * (`showText`): a record to race to, or a way to draw, for whichever numbers he likes.
 */
import type { T } from "../i18n";
import type { Command, Heat, Play } from "./kingKit";
import type { ListId } from "./records";

/** A drawing takes one number (everybody else guesses) or two (only the second may); a race, up to six or everyone. */
export const RACERS = 6;

/** The ways to draw a king may ask for. */
export const WAYS = ["plain", "eyes", "hand"] as const;
export type Way = (typeof WAYS)[number];
export const WAY_NAMES: Record<Way, T> = {
  plain: { zh: "好好画", en: "Fair and square" },
  eyes: { zh: "闭着眼睛画", en: "Eyes shut" },
  hand: { zh: "用另一只手画", en: "Wrong hand" },
};
export const isWay = (x: unknown): x is Way => (WAYS as readonly unknown[]).includes(x);

/** What a king picks off the sheet. */
export type Show = { game: "draw"; way: Way } | { game: "tune"; rec: ListId };

/** What it goes by, for the screens (a show of his own is no order of ours: nothing to remember). */
export const showId = (x: Show) => (x.game === "draw" ? `pd-own-${x.way}` : `pt-own-${x.rec}`);

/** Everybody's own rule for a show he picks himself: a drawing nobody gets is a sip, a race lost is two (one, when it's everyone's). */
export const showPlay = (x: Show, n: number | "all"): Play => (x.game === "draw" ? { game: "draw", pay: 1, ...(n !== "all" && n > 1 ? { only: true as const } : {}) } : { game: "tune", rec: x.rec, pay: n === "all" ? 1 : 2 });

const list = (n: number, zh: boolean) => {
  const at = [..."abcdef"].slice(0, n).map((k) => `{${k}}`);
  if (!zh) return at.length === 1 ? `No. ${at[0]}` : `Nos. ${at.slice(0, -1).join(", ")} and ${at[at.length - 1]}`;
  // (four or more: the numbers alone, or the edict is all 号)
  return at.length > 3 ? `${at.join("、")}号` : at.length === 2 ? `${at[0]}号和${at[1]}号` : at.map((k) => `${k}号`).join("、");
};

/** The order's words for a show the king picked, as this table pays (`custom`: its own penalty). `n` numbers called, or everyone. */
export function showText(x: Show, n: number | "all", custom: boolean): T {
  const sip = custom ? { zh: "受罚", en: "pays" } : { zh: "喝一口", en: "drinks" };
  const two = custom ? { zh: "受罚", en: "pays" } : { zh: "喝两口", en: "takes two sips" };
  if (x.game === "draw") {
    const zh = { plain: "", eyes: "闭着眼睛", hand: "用平时不用的那只手" }[x.way];
    const en = { plain: "", eyes: " with both eyes shut", hand: " with the wrong hand" }[x.way];
    if (n !== "all" && n > 1) return { zh: `{a}号${zh}画，只许{b}号猜，别人不许出声。猜不中，两个人都${sip.zh}。`, en: `No. {a} draws${en}, and only No. {b} may guess. Miss it and you both ${custom ? "pay" : "drink"}.` };
    return { zh: `{a}号${zh}画一幅，全桌来猜。没人猜中，{a}号${sip.zh}。`, en: `No. {a} draws${en}, and everyone guesses. Nobody gets it? No. {a} ${sip.en}.` };
  }
  if (n === "all") return { zh: `全体抢歌名，三首歌，一首都没抢到的${sip.zh}。`, en: `Everyone races to name three songs. Get none and you ${custom ? "pay" : "drink"}.` };
  if (n <= 1) return { zh: `{a}号一个人听三首歌，猜对两首算过关，过不了${two.zh}。`, en: `No. {a} hears three songs and has to name two. Can't? No. {a} ${two.en}.` };
  return n === 2
    ? { zh: `{a}号和{b}号抢歌名，三首定胜负，输的${two.zh}。`, en: `Nos. {a} and {b} race to name three songs. The loser ${two.en}.` }
    : { zh: `${list(n, true)}抢歌名，三首歌，垫底的${two.zh}。`, en: `${list(n, false)} race to name three songs. Last place ${two.en}.` };
}

/** One among a king's three: heat, id, how it's settled, Chinese, English, and both again where it has anyone drink. */
type Row = readonly [heat: Heat, id: string, play: Omit<Play, "game">, zh: string, en: string, zhOwn?: string, enOwn?: string];

const DRAW: readonly Row[] = [
  // (nobody drinks and nobody touches: a family table's)
  [1, "pd-animal", { then: "lose" }, "{a}号画一幅，全桌来猜。没人猜中，{a}号学三种动物叫。", "No. {a} draws and everyone guesses. Nobody gets it? No. {a} does three animal noises."],
  [1, "pd-eyes", { then: "lose" }, "{a}号闭着眼睛画，全桌来猜。没人猜中，{a}号夸自己的画三句。", "No. {a} draws with both eyes shut. Nobody gets it? No. {a} says three nice things about the drawing."],
  [1, "pd-hand", { then: "lose" }, "{a}号用平时不用的那只手画，全桌来猜。没人猜中，{a}号向画里的东西鞠躬道歉。", "No. {a} draws with the wrong hand. Nobody gets it? No. {a} bows and says sorry to whatever it was."],
  [1, "pd-only", { only: true, then: "lose" }, "{a}号画，只许{b}号猜，别人不许出声。猜不中，两个人合唱一句。", "No. {a} draws, and only No. {b} may guess. No help from anyone! Miss it and you sing a line together."],
  [1, "pd-sing", { then: "lose" }, "{a}号一边唱歌一边画，全桌来猜。没人猜中，{a}号站起来再唱一遍。", "No. {a} sings while drawing, and everyone guesses. Nobody gets it? Stand up and sing it again."],
  [1, "pd-praise", { then: "lose" }, "{a}号画，{b}号在旁边解说，使劲夸他画得好。没人猜中，{b}号夸到下一轮。", "No. {a} draws while No. {b} commentates and praises every line. Nobody gets it? The praise goes on until the next round."],
  [1, "pd-relay", { then: "lose" }, "{a}号和{b}号一人画一笔，轮流画完一幅。没人猜中，两个人鞠躬谢幕。", "Nos. {a} and {b} draw it together, one line each in turn. Nobody gets it? You both take a bow."],
  [1, "pd-expert", { then: "lose" }, "{a}号画，全桌来猜。没人猜中，国王站起来当专家，讲讲这幅画好在哪。", "No. {a} draws and everyone guesses. Nobody gets it? The king stands up as the expert and says what makes it great."],

  [2, "pd-sip", { pay: 1 }, "{a}号画一幅，全桌来猜。没人猜中，{a}号喝一口。", "No. {a} draws and everyone guesses. Nobody gets it? No. {a} takes a sip.", "{a}号画一幅，全桌来猜。没人猜中，{a}号受罚。", "No. {a} draws and everyone guesses. Nobody gets it? No. {a} pays."],
  [2, "pd-bet", { pay: 1, king: 1 }, "{a}号闭着眼睛画，全桌来猜。有人猜中，国王喝一口；没人猜中，{a}号喝一口。", "No. {a} draws with both eyes shut. Somebody gets it? The king takes a sip. Nobody? No. {a} does.", "{a}号闭着眼睛画，全桌来猜。有人猜中，国王受罚；没人猜中，{a}号受罚。", "No. {a} draws with both eyes shut. Somebody gets it? The king pays. Nobody? No. {a} does."],
  [2, "pd-whisper", { pay: 1 }, "{a}号画，{b}号在他耳边小声说话捣乱。没人猜中，两个人都喝一口。", "No. {a} draws while No. {b} whispers nonsense in their ear. Nobody gets it? You both take a sip.", "{a}号画，{b}号在他耳边小声说话捣乱。没人猜中，两个人都受罚。", "No. {a} draws while No. {b} whispers nonsense in their ear. Nobody gets it? You both pay."],
  [2, "pd-shoulders", { pay: 1, payer: "a" }, "{a}号画，{b}号给他捏肩，捏到画完为止。没人猜中，{a}号喝一口。", "No. {a} draws and gets a shoulder rub from No. {b} all the way through. Nobody gets it? No. {a} takes a sip.", "{a}号画，{b}号给他捏肩，捏到画完为止。没人猜中，{a}号受罚。", "No. {a} draws and gets a shoulder rub from No. {b} all the way through. Nobody gets it? No. {a} pays."],
  [2, "pd-guide", { pay: 1 }, "{a}号看词，握着{b}号的手画，{b}号不许使劲。没人猜中，两个人都喝一口。", "No. {a} sees the word and draws it with No. {b}'s hand. Nobody gets it? You both take a sip.", "{a}号看词，握着{b}号的手画，{b}号不许使劲。没人猜中，两个人都受罚。", "No. {a} sees the word and draws it with No. {b}'s hand. Nobody gets it? You both pay."],
  [2, "pd-only-two", { only: true, pay: 2 }, "{a}号画，只许{b}号猜，别人不许出声。猜不中，两个人都喝两口。", "No. {a} draws, and only No. {b} may guess. No help! Miss it and it's two sips each.", "{a}号画，只许{b}号猜，别人不许出声。猜不中，两个人都受罚。", "No. {a} draws, and only No. {b} may guess. No help! Miss it and you both pay."],
  [2, "pd-honest", { then: "lose" }, "{a}号画，全桌来猜。没人猜中，国王问{a}号一个问题，必须说实话。", "No. {a} draws and everyone guesses. Nobody gets it? The king asks No. {a} one question, and it has to be the truth."],
  [2, "pd-favour", { pay: 2, then: "win" }, "{a}号画，谁先猜中，{a}号就替谁做一件小事；没人猜中，{a}号喝两口。", "No. {a} draws. Whoever gets it first is owed one small favour. Nobody? No. {a} takes two sips.", "{a}号画，谁先猜中，{a}号就替谁做一件小事；没人猜中，{a}号受罚。", "No. {a} draws. Whoever gets it first is owed one small favour. Nobody? No. {a} pays."],

  [3, "pd-lap", { then: "lose" }, "{a}号坐在{b}号腿上画。没人猜中，{a}号亲{b}号一下，亲哪里国王说了算。", "No. {a} draws sitting on No. {b}'s lap. Nobody gets it? No. {a} kisses No. {b}, and the king says where."],
  [3, "pd-hug", { pay: 2 }, "{a}号画，{b}号从背后抱着他，画完才能松手。没人猜中，两个人都喝两口。", "No. {a} draws while No. {b} hugs them from behind and doesn't let go. Nobody gets it? Two sips each.", "{a}号画，{b}号从背后抱着他，画完才能松手。没人猜中，两个人都受罚。", "No. {a} draws while No. {b} hugs them from behind and doesn't let go. Nobody gets it? You both pay."],
  [3, "pd-breeze", { pay: 2, payer: "a" }, "{a}号画，{b}号对着他的脖子吹气捣乱。没人猜中，{a}号喝两口。", "No. {a} draws while No. {b} blows on the back of their neck. Nobody gets it? No. {a} takes two sips.", "{a}号画，{b}号对着他的脖子吹气捣乱。没人猜中，{a}号受罚。", "No. {a} draws while No. {b} blows on the back of their neck. Nobody gets it? No. {a} pays."],
  [3, "pd-first-kiss", { pay: 2, then: "win" }, "{a}号画，谁先猜中，{a}号就亲谁一下；没人猜中，{a}号喝两口。", "No. {a} draws. Whoever gets it first gets a kiss from No. {a}. Nobody? No. {a} takes two sips.", "{a}号画，谁先猜中，{a}号就亲谁一下；没人猜中，{a}号受罚。", "No. {a} draws. Whoever gets it first gets a kiss from No. {a}. Nobody? No. {a} pays."],
  [3, "pd-dark", { then: "lose" }, "{b}号从背后捂住{a}号的眼睛，{a}号摸黑画。没人猜中，两个人嘴对嘴亲三秒。", "No. {b} covers No. {a}'s eyes from behind, and No. {a} draws in the dark. Nobody gets it? Kiss on the lips for three seconds."],
  [3, "pd-layer", { then: "lose" }, "{a}号画，全桌来猜。没人猜中，{a}号脱一件，外套、袜子、首饰都算。", "No. {a} draws and everyone guesses. Nobody gets it? One layer comes off: a jacket, a sock or a ring all count."],
  [3, "pd-either", { only: true, then: "any" }, "{a}号画，只许{b}号猜。猜中了，{b}号亲{a}号一下；猜不中，{a}号亲{b}号一下。", "No. {a} draws, and only No. {b} may guess. Right? No. {b} kisses No. {a}. Wrong? No. {a} kisses No. {b}."],
  [3, "pd-nibble", { pay: 2, payer: "b" }, "{a}号画，{b}号轻轻咬他的耳朵捣乱。有人猜中算{a}号赢；没人猜中，{b}号喝两口。", "No. {a} draws while No. {b} nibbles their ear. Nobody gets it? That's on No. {b}, who takes two sips.", "{a}号画，{b}号轻轻咬他的耳朵捣乱。有人猜中算{a}号赢；没人猜中，{b}号受罚。", "No. {a} draws while No. {b} nibbles their ear. Nobody gets it? That's on No. {b}, who pays."],
];

const TUNE: readonly Row[] = [
  [1, "pt-rooster", { then: "lose" }, "{a}号和{b}号抢歌名，三首定胜负，输的学公鸡打鸣。", "Nos. {a} and {b} race to name three songs. The loser crows like a rooster."],
  [1, "pt-teacher", { then: "lose" }, "{a}号和{b}号抢歌名，三首定胜负，输的管赢的叫老师，叫到下一轮。", "Nos. {a} and {b} race to name three songs. The loser calls the winner “Professor” until the next round."],
  [1, "pt-encore", { then: "lose" }, "{a}号和{b}号抢歌名，三首定胜负，输的把最后那首唱两句。", "Nos. {a} and {b} race to name three songs. The loser sings two lines of the last one."],
  [1, "pt-jukebox", { then: "lose" }, "{a}号和{b}号抢歌名，三首定胜负，输的当点唱机，国王点什么就哼什么。", "Nos. {a} and {b} race to name three songs. The loser is the jukebox and hums whatever the king asks for."],
  [1, "pt-echo", { then: "lose" }, "{a}号、{b}号、{c}号抢歌名，三首歌，垫底的学第一名说话，学到下一轮。", "Nos. {a}, {b} and {c} race to name three songs. Last place repeats everything the winner says until the next round."],
  [1, "pt-alone", { then: "lose" }, "{a}号一个人听三首歌，猜对两首算过关，过不了就跟着最后一首跳一段。", "No. {a} hears three songs and has to name two. Can't? Then dance to the last one."],

  [2, "pt-two", { pay: 2 }, "{a}号和{b}号抢歌名，三首定胜负，输的喝两口。", "Nos. {a} and {b} race to name three songs. The loser takes two sips.", "{a}号和{b}号抢歌名，三首定胜负，输的受罚。", "Nos. {a} and {b} race to name three songs. The loser pays."],
  [2, "pt-three", { pay: 2 }, "{a}号、{b}号、{c}号抢歌名，三首歌，垫底的喝两口。", "Nos. {a}, {b} and {c} race to name three songs. Last place takes two sips.", "{a}号、{b}号、{c}号抢歌名，三首歌，垫底的受罚。", "Nos. {a}, {b} and {c} race to name three songs. Last place pays."],
  [2, "pt-bet", { pay: 2, king: 2 }, "{a}号一个人听三首歌。猜对两首，国王喝两口；猜不对，自己喝两口。", "No. {a} hears three songs. Name two and the king takes two sips. Can't? Then they're yours.", "{a}号一个人听三首歌。猜对两首，国王受罚；猜不对，自己受罚。", "No. {a} hears three songs. Name two and the king pays. Can't? Then you do."],
  [2, "pt-shoulders", { then: "lose" }, "{a}号和{b}号抢歌名，三首定胜负，输的给赢的捏肩一分钟。", "Nos. {a} and {b} race to name three songs. The loser gives the winner a one-minute shoulder rub."],
  [2, "pt-hug", { then: "lose" }, "{a}号和{b}号抢歌名，三首定胜负，输的抱赢的十秒，全桌数数。", "Nos. {a} and {b} race to name three songs. The loser hugs the winner for ten seconds while everyone counts."],
  [2, "pt-secret", { then: "lose" }, "{a}号和{b}号抢歌名，三首定胜负，输的说一件没跟在座的人说过的事。", "Nos. {a} and {b} race to name three songs. The loser tells something nobody here has heard before."],
  [2, "pt-feed", { then: "lose" }, "{a}号和{b}号抢歌名，三首定胜负，输的喂赢的吃三口东西。", "Nos. {a} and {b} race to name three songs. The loser feeds the winner three bites of something."],
  [2, "pt-kneel", { then: "lose" }, "{a}号和{b}号抢歌名，三首定胜负，输的单膝跪地，夸赢的三句。", "Nos. {a} and {b} race to name three songs. The loser goes down on one knee and pays the winner three compliments."],

  [3, "pt-lap", { then: "lose" }, "{a}号和{b}号抢歌名，三首定胜负，输的坐到赢的腿上，坐到下一轮。", "Nos. {a} and {b} race to name three songs. The loser sits on the winner's lap until the next round."],
  [3, "pt-kiss", { then: "lose" }, "{a}号和{b}号抢歌名，三首定胜负，输的亲赢的一下，亲哪里赢的说了算。", "Nos. {a} and {b} race to name three songs. The loser owes the winner a kiss, and the winner says where."],
  [3, "pt-neck", { then: "lose" }, "{a}号和{b}号抢歌名，三首定胜负，输的亲赢的脖子，停三秒。", "Nos. {a} and {b} race to name three songs. The loser kisses the winner's neck and stays there for three seconds."],
  [3, "pt-layer", { then: "lose" }, "{a}号和{b}号抢歌名，三首定胜负，输的脱一件，外套、袜子、首饰都算。", "Nos. {a} and {b} race to name three songs. The loser takes one thing off: a jacket, a sock or a ring all count."],
  [3, "pt-matchmaker", { then: "lose" }, "{a}号、{b}号、{c}号抢歌名，三首歌，第一名点一个人，垫底的去亲他的脸。", "Nos. {a}, {b} and {c} race to name three songs. The winner points at someone, and last place kisses them on the cheek."],
  [3, "pt-slow", { then: "lose" }, "{a}号和{b}号抢歌名，三首定胜负，输的贴着赢的慢舞二十秒。", "Nos. {a} and {b} race to name three songs. The loser slow dances with the winner, close, for twenty seconds."],
  [3, "pt-truth", { then: "lose" }, "{a}号和{b}号抢歌名，三首定胜负，赢的问一件最想知道的，输的不许撒谎。", "Nos. {a} and {b} race to name three songs. The winner asks what they've always wanted to know, and the loser can't lie."],
];

/** For everyone at once: no numbers called. */
const ALL: readonly Row[] = [
  [1, "pt-ovation", { then: "lose" }, "全体抢歌名，三首歌。一首都没抢到的，站起来给抢到的人鼓掌喊好。", "Everyone races to name three songs. Get none and you stand up and cheer for the ones who did."],
  [2, "pt-all", { pay: 1 }, "全体抢歌名，三首歌，一首都没抢到的喝一口。", "Everyone races to name three songs. Get none and you take a sip.", "全体抢歌名，三首歌，一首都没抢到的受罚。", "Everyone races to name three songs. Get none and you pay."],
  [3, "pt-all-hand", { then: "lose" }, "全体抢歌名，三首歌，一首都没抢到的，亲一下左边那个人的手背。", "Everyone races to name three songs. Get none and you kiss the hand of whoever is on your left."],
];

const order = (game: Play["game"], all = false) => ([heat, id, play, zh, en, zhOwn, enOwn]: Row): Command => ({
  id,
  toy: game,
  heat,
  people: all || zh.includes("{c}") ? 3 : zh.includes("{b}") ? 2 : 1,
  zh,
  en,
  ...(zhOwn && enOwn ? { custom: { zh: zhOwn, en: enOwn } } : {}),
  play: { game, ...play },
  ...(all ? { all: true as const } : {}),
});

export const ORDERS: readonly Command[] = [...DRAW.map(order("draw")), ...TUNE.map(order("tune")), ...ALL.map(order("tune", true))];

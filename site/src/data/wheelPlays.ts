import type { T } from "../i18n";

/**
 * 命运转盘 · the slices with something to play: a little game for the whole table, or a rule that stays until whoever
 * spun it spins again (Steve, 2027-01-01: 「单个转盘上的内容还是太少了，您可以去网上多找一找一些好玩的加进去」). What people
 * play at tables everywhere (逛三园、数七、大小西瓜, kings' thumb and questions, never have I ever), looked up in Chinese and
 * English and written here in our own words: what to do, in the two or three sentences somebody reads out over the noise.
 * Nothing in them is rude about anybody, nobody has to touch more than a hand, and whoever it catches takes one sip at most.
 *
 * {N}: whoever spun. {罚}, {pays}, {pay}: what it costs, as the table plays (`howTo`): a sip, the table's own penalty, or on
 * a wheel with no drink on it a little thing to do (FORFEITS). A time in figures ("5 秒", "5 seconds") puts a countdown
 * under it, as on a dare's card. The ids are in links and in pictures with a code on them: one that is here stays.
 */
export type PlayKind = "game" | "rule";
export type Play = {
  id: string;
  kind: PlayKind;
  /** the picture on the slice: where it is under public/art/v1 (games/wheel/looks.ts) */
  toy: string;
  label: T;
  how: T;
  /** it can only catch one person: a tap on them is the end of it. Left out: as many as it takes */
  one?: true;
  /** a rule that isn't about breaking it: what is asked when somebody taps it, and when to (`tap`) */
  ask?: T;
  tap?: T;
};

const game = (id: string, toy: string, zh: string, en: string, howZh: string, howEn: string, one?: true): Play => ({ id: `g-${id}`, kind: "game", toy, label: { zh, en }, how: { zh: howZh, en: howEn }, ...(one && { one }) });
const rule = (id: string, toy: string, zh: string, en: string, howZh: string, howEn: string, more?: Pick<Play, "ask" | "tap">): Play => ({ id: `r-${id}`, kind: "rule", toy, label: { zh, en }, how: { zh: howZh, en: howEn }, ...more });
const ONE = true;

export const PLAYS: readonly Play[] = [
  /* ---------- round the table, one after another ---------- */
  game("seven", "thumb/clap", "数七", "Sevens", "从{N}开始，轮流报数。7、带 7 的数和 7 的倍数不能说，拍一下手代替。报错的、卡住的{罚}。", "Count up round the table, starting with {N}. Never say 7, a number with a 7 in it, or 14, 21, 28 and so on: clap instead. Whoever gets it wrong or gets stuck {pays}.", ONE),
  game("kinds", "thumb/price", "逛三园", "Fruit or zoo", "{N}说去哪个园：水果园、蔬菜园还是动物园。从 TA 开始，轮流说一种，不许重复。想不出来的{罚}。", "{N} says where we're going: fruit, vegetables or the zoo. Then take turns naming one, with no repeats. Whoever can't think of one {pays}.", ONE),
  game("frog", "wheel/frog", "青蛙跳水", "Frog, splash!", "从{N}开始，一人接一句：一只青蛙，一张嘴，两只眼睛，四条腿，扑通跳下水。然后是两只青蛙。数错的{罚}。", "One bit each, starting with {N}: one frog, one mouth, two eyes, four legs, splash! Then two frogs, and so on. Whoever counts wrong {pays}.", ONE),
  game("chain", "thumb/saynext", "词语接龙", "Word chain", "{N}先说一个词，下一个人用它最后一个字开头，同音也行，一直接下去。接不上的{罚}。", "{N} says a word. The next person says one that starts with its last letter, and so on round the table. Whoever gets stuck {pays}.", ONE),
  game("melon", "wheel/melon", "大小西瓜", "Big melon", "从{N}开始轮流：嘴上说「大西瓜」，手上比小的；说「小西瓜」，手上比大的。越来越快，比错的{罚}。", "Take turns, starting with {N}. Say 'big melon' and show a small one with your hands, or say 'small melon' and show a big one. Get faster. Whoever gets it wrong {pays}.", ONE),
  game("back", "thumb/tape", "倒着说", "Say it back", "{N}说一个三个字的词，左边的人马上倒着说，「新年好」就是「好年新」，再出一个给下一位。说错的{罚}。", "{N} says a short word. The person on their left spells it backwards right away, then says one for the next person. Whoever gets it wrong {pays}.", ONE),
  game("moves", "thumb/dance", "动作接龙", "Add a move", "{N}做一个动作，下一个人照做，再加一个，一直传下去。漏了的、做错的{罚}。", "{N} does a move. The next person copies it and adds one more, and so on round the table. Whoever forgets one or gets it wrong {pays}.", ONE),
  game("shop", "thumb/bag-left", "超市清单", "Shopping list", "{N}说：「我去超市，买了鸡蛋。」下一个人重复一遍，再加一样，越来越长。漏了的、记错的{罚}。", "{N} says 'I went shopping and bought eggs.' The next person repeats it and adds one more thing, and the list gets longer. Whoever forgets something {pays}.", ONE),
  game("hotpot", "thumb/spill", "火锅点菜", "Hot pot", "从{N}开始，轮流说一样能下火锅的，不许重复。想不出来的{罚}。", "Starting with {N}, take turns naming something you'd put in a hot pot, with no repeats. Whoever can't think of one {pays}.", ONE),
  game("sing", "thumb/duet", "接歌", "Next line", "{N}唱一句，下一个人接着唱，再起一首新的传下去。接不上的{罚}。", "{N} sings a line. The next person sings what comes after it, then starts a new song for the one after them. Whoever can't go on {pays}.", ONE),
  game("story", "thumb/punchline", "编故事", "Make up a story", "一起编个故事，{N}开头：「昨天晚上……」，一人接一句。卡住的、笑场的{罚}。", "Make up a story together. {N} begins with 'Last night...' and everyone adds a sentence. Whoever gets stuck or laughs {pays}.", ONE),
  game("whisper", "thumb/passphrase", "传悄悄话", "Whisper it on", "{N}在左边的人耳边说一句话，一个传一个，最后一个人大声说出来。走样了，最后那个人{罚}。", "{N} whispers a sentence to the person on their left. Everyone whispers it on, and the last one says it out loud. If it has changed, the last one {pays}.", ONE),
  game("squat", "wheel/radish", "萝卜蹲", "Veggie squats", "每人当一种菜。{N}先蹲，边蹲边念：「白菜蹲，白菜蹲，白菜蹲完萝卜蹲。」叫到谁谁接。慢了的、叫错的{罚}。", "Everyone is a vegetable. {N} goes first, squatting: 'Carrot squats, carrot squats, now tomato squats!' Tomato goes next. Whoever is slow or gets it wrong {pays}.", ONE),

  /* ---------- everyone at once ---------- */
  game("hands", "wheel/up", "抢举手", "Hands up!", "所有人，马上举手！最后一个举起来的{罚}。", "Everyone, hands up, right now! The last one {pays}.", ONE),
  game("nose", "wheel/mimic", "摸鼻子", "Touch your nose", "所有人摸自己的鼻子，快！最后一个摸到的{罚}。", "Everyone, touch your own nose. Quick! The last one {pays}.", ONE),
  game("laugh", "thumb/laugh", "谁先笑", "Don't laugh", "都不许说话，互相看着。第一个笑出来的{罚}。", "Nobody talks. Look at each other. The first one to laugh {pays}.", ONE),
  game("freeze", "thumb/freeze", "木头人", "Statues", "{N}喊「一二三，木头人」，所有人定住，不许动，不许笑。第一个动的{罚}。", "{N} says 'One, two, three, freeze!' Nobody moves, nobody laughs. The first one to move {pays}.", ONE),
  game("eyes", "thumb/crack", "对上眼", "Eye contact", "大家低头。{N}数三二一，一起抬头看一个人。两个人正好对上眼，就都{罚}。", "Everyone looks down. {N} counts three, two, one, and you all look up at somebody. If two people are looking at each other, they both {pay}."),
  game("palms", "thumb/prompts", "手心手背", "Palm or back", "{N}数三二一，每人出手心或者手背。人少的那一边都{罚}，一样多就再来一次。", "{N} counts three, two, one, and everyone shows a palm or the back of a hand. The smaller side all {pay}. If it's even, go again."),
  game("opposite", "thumb/drama", "反着来", "Opposites", "{N}说一个动作，大家做反的：说举左手，就举右手；说站起来，就坐着别动。连说三个，做错的{罚}。", "{N} says a move, and everyone does the opposite: for 'left hand up', right hand up. Three moves in a row. Whoever gets one wrong {pays}."),
  game("count", "thumb/finance", "抢数", "Count up", "从 1 数到人数，谁想喊谁喊，一人只喊一个，不许商量。两个人同时喊，都{罚}；最后剩下的那个也{罚}。", "Count from 1 to the number of people here. Anyone can say the next number, once each, with no signals. If two people speak at once, both of them {pay}. So does the last one left."),
  game("catch", "thumb/count-1", "抓手指", "Catch a finger", "每人左手摊开，右手食指点在右边人的手心。{N}数三二一，一起抓，一起躲。手指被抓住的{罚}。", "Everyone holds their left palm open and puts a finger on the palm to their right. {N} counts three, two, one: grab, and pull your own finger away. Whoever gets caught {pays}."),
  game("fingers", "thumb/count-3", "数手指", "Add up fingers", "{N}数三二一，每人伸出一到五根手指，全部加起来。从 TA 开始往左一个一个数，数到谁谁{罚}。", "{N} counts three, two, one, and everyone holds out one to five fingers. Add them all up. Count that many people to the left, starting with {N}. The last one {pays}.", ONE),
  game("rps", "thumb/count-2", "猜拳", "Rock paper scissors", "{N}和右边的人猜拳，一把定输赢。输的{罚}。", "{N} plays rock, paper, scissors with the person on their right, just once. The loser {pays}.", ONE),
  game("rpsall", "wheel/crowd", "一人猜全桌", "One against all", "{N}一个人跟全桌一起猜拳，只猜一把。输给 TA 的都{罚}；没人输，TA {罚}。", "{N} plays rock, paper, scissors against everyone at once, just one round. Everyone who loses to them {pays}. If nobody does, {N} {pays}."),
  game("time", "thumb/clock", "猜几点", "Guess the time", "谁都不许看时间。每人猜现在几点几分，差得最远的{罚}。", "Nobody looks at the time. Everyone guesses what it is, to the minute. Whoever is furthest off {pays}.", ONE),

  /* ---------- guess, and give away ---------- */
  game("likely", "thumb/superlatives", "谁最可能", "Most likely to", "{N}出一句「谁最可能……」。数到三，大家一起指一个人。被指得最多的{罚}。", "{N} finishes this: 'Who is most likely to...' On three, everyone points at somebody. Whoever gets the most fingers {pays}."),
  game("have", "thumb/taunt", "我有你没有", "I have, have you?", "{N}说一件自己做过、别人多半没做过的事。没做过的都{罚}。", "{N} names something they have done and most people here haven't. Everyone who hasn't done it {pays}."),
  game("never", "thumb/imp", "我从来没有", "Never have I ever", "{N}说一件自己从来没做过的事。做过的都{罚}。", "{N} names something they have never done. Everyone who has done it {pays}."),
  game("lie", "thumb/bag-smug", "两真一假", "Two truths, one lie", "{N}说三件自己的事，两件真，一件假。大家猜哪件是假的，猜错的{罚}；全猜对了，TA {罚}。", "{N} says three things about themselves: two true, one false. Everyone guesses the false one. Whoever gets it wrong {pays}. If everyone gets it, {N} {pays}."),
  game("bomb", "thumb/oracle", "数字炸弹", "Number bomb", "{N}心里想一个 1 到 100 的数。大家轮流猜，TA 只说大了还是小了。谁猜中谁{罚}。", "{N} thinks of a number from 1 to 100. Take turns to guess, and {N} only says higher or lower. Whoever hits it {pays}.", ONE),
  game("hide", "thumb/postit", "猜几颗", "Guess how many", "{N}在手里藏几颗花生，牙签也行，最多和人数一样多。大家轮流猜，不许重样。猜中的{罚}；没人猜中，TA {罚}。", "{N} hides some peanuts in one hand, or anything small: up to as many as there are people. Everyone guesses how many, no two the same. Whoever is right {pays}. If nobody is, {N} {pays}.", ONE),
  game("mime", "thumb/star", "比划猜", "Charades", "{N}想一部电影，只比划，不出声。30 秒里没人猜出来，TA {罚}；猜出来了，TA 挑一个人{罚}。", "{N} thinks of a film and acts it out without a sound. If nobody gets it in 30 seconds, {N} {pays}. If somebody does, {N} picks who {pays}.", ONE),
  game("three", "thumb/rocket", "五秒三样", "Three in five", "右边的人出一类东西，比如「零食」，{N}要在 5 秒里说出三样。说不完，TA {罚}；说完了，出题的{罚}。", "The person on their right names a kind of thing, like snacks. {N} has 5 seconds to name three. If they can't, {N} {pays}. If they can, the one who asked {pays}.", ONE),

  /* ---------- who here... ---------- */
  game("battery", "thumb/shock", "比电量", "Lowest battery", "都看看手机还有多少电。最低的{罚}。", "Everyone checks their battery. Whoever has the lowest {pays}.", ONE),
  game("screen", "thumb/desk", "比刷屏", "Screen time", "看看今天的屏幕使用时间。刷得最久的{罚}。", "Everyone checks today's screen time. Whoever has the longest {pays}.", ONE),
  game("unread", "wheel/truth", "比未读", "Most unread", "看看微信还有多少条没读。最多的{罚}。", "Everyone checks how many messages they haven't read. Whoever has the most {pays}.", ONE),
  game("steps", "thumb/go", "比步数", "Fewest steps", "看看今天走了多少步。最少的{罚}。", "Everyone checks today's steps. Whoever has the fewest {pays}.", ONE),
  game("match", "thumb/family", "撞色", "Same color", "看{N}上衣的颜色。谁身上也有这个颜色，都{罚}；一个都没有，TA {罚}。", "Look at the color of {N}'s top. Everyone else wearing that color {pays}. If nobody is, {N} {pays}."),
  game("glasses", "thumb/straightface", "戴眼镜的", "Glasses", "戴眼镜的都{罚}，隐形眼镜也算。一个都没有，{N}{罚}。", "Everyone wearing glasses {pays}. Contacts count. If nobody is, {N} {pays}."),
  game("black", "thumb/undercover", "穿黑色的", "Wearing black", "身上有黑色的都{罚}，袜子也算。一个都没有，{N}{罚}。", "Everyone wearing something black {pays}. Socks count. If nobody is, {N} {pays}."),
  game("birthday", "thumb/cake", "下个寿星", "Next birthday", "下一个过生日的是谁？大家先祝 TA 生日快乐，TA {罚}。", "Whose birthday is next? Everyone says happy birthday early, and they {pay}.", ONE),
  game("late", "thumb/when", "到得最晚", "Last to arrive", "今天最后一个到的{罚}，再说说路上干什么了。", "Whoever got here last {pays}, and says what kept them.", ONE),
  game("far", "thumb/taxi", "住得最远", "Lives farthest", "住得最远的{罚}，再告诉大家今晚怎么回去。", "Whoever lives farthest away {pays}, then tells everyone how they're getting home.", ONE),
  game("single", "thumb/rose", "单身的", "Singles", "单身的都{罚}。一个都没有，{N}{罚}。", "Everyone who is single {pays}. If nobody is, {N} {pays}."),

  /* ---------- 立规矩: it stays until they spin again ---------- */
  rule("me", "thumb/rude", "不许说「我」", "No saying I", "谁说「我」，谁{罚}。", "Anyone who says 'I' {pays}."),
  rule("no", "thumb/fail", "不许说「不」", "No saying no", "谁说「不」，谁{罚}。", "Anyone who says 'no' {pays}."),
  rule("name", "thumb/hide", "不许叫名字", "No names", "谁叫了别人的名字，谁{罚}。", "Anyone who calls somebody by name {pays}."),
  // (a big screen shows both: it can't say "only English" in one and "no English" in the other)
  rule("tongue", "thumb/abroad", "换门语言", "Switch language", "都换一门语言说话：英文、粤语、家乡话，自己编的也行。忘了的{罚}。", "Everyone switches to another language. Any will do, even one you make up. Whoever forgets {pays}."),
  rule("meow", "wheel/animal", "句句加喵", "Say meow", "每句话最后都要加一声「喵」。忘了的{罚}。", "End every sentence with 'meow'. Whoever forgets {pays}."),
  rule("hush", "thumb/cozy", "小声说话", "Whisper only", "全桌只能小声说话。谁大声，谁{罚}。", "Everyone whispers. Whoever gets loud {pays}."),
  rule("teeth", "thumb/cold", "不许露牙", "No teeth", "笑可以，不许露牙齿。露出来的{罚}。", "You can laugh, but don't show your teeth. Whoever does {pays}."),
  rule("left", "thumb/eat", "只能用左手", "Left hand only", "拿杯子、拿筷子，都只能用左手。忘了的{罚}。", "Pick everything up with your left hand. Whoever forgets {pays}."),
  rule("ask", "thumb/bag-wow", "提问王", "Question master", "谁回答了{N}的问题，谁{罚}。TA 会想办法骗你们开口。", "Anyone who answers a question from {N} {pays}. They will try to trick you."),
  rule("ghost", "wheel/ghost", "隐身", "The ghost", "{N}是隐形的。谁跟 TA 说话，谁{罚}。", "{N} is invisible. Anyone who talks to them {pays}."),
  rule("king", "thumb/king", "叫声陛下", "Your Majesty", "跟{N}说话，要先叫一声「陛下」。忘了的{罚}。", "Call {N} 'Your Majesty' before you say anything to them. Whoever forgets {pays}."),
  rule("thumb", "wheel/praise", "拇指令", "Thumb master", "{N}随时会把拇指按在桌上，大家要跟着按。最后一个{罚}。", "{N} can put a thumb on the table at any time. Everyone copies them, and the last one {pays}."),
  rule("own", "thumb/pencil", "定条规矩", "Make a rule", "{N}定一条规矩，比如「说话前先拍手」。忘了的{罚}。", "{N} makes a rule, like 'clap before you talk'. Whoever forgets {pays}."),
  rule("mate", "thumb/heart", "有难同当", "In it together", "{N}挑一个人绑在一起。两个人里一个挨罚，另一个也跟着{罚}。", "{N} picks a partner. When one of the two gets caught, the other {pays} too.", {
    ask: { zh: "谁来陪？", en: "Who joins in?" },
    tap: { zh: "一个挨罚了，就点一下转盘下面的这条规矩", en: "One of them got caught? Tap it under the wheel" },
  }),
];

/** For a table of grown-ups: it only comes up where somebody puts it on, or on the wheels that are for them. */
export const GROWN: readonly string[] = ["g-single"];

const BY_ID = new Map(PLAYS.map((p) => [p.id, p]));
export const playOf = (id: string): Play | undefined => BY_ID.get(id);

/* ---------- what it costs ---------- */

/** What getting caught costs: a sip, the table's own penalty, or (a wheel with no drink on it) a little thing to do, by its place in FORFEITS. */
export type Pay = "sip" | "penalty" | number;
type Cost = { zh: string; pays: string; pay: string };
const COSTS: Record<"sip" | "penalty", Cost> = {
  sip: { zh: "喝一口", pays: "takes a sip", pay: "take a sip" },
  penalty: { zh: "受罚", pays: "takes the penalty", pay: "take the penalty" },
};
export const FORFEITS: readonly (Cost & { say: T })[] = [
  { zh: "学一声猫叫", pays: "meows like a cat", pay: "meow like a cat", say: { zh: "学一声猫叫", en: "Meow like a cat" } },
  { zh: "唱一句歌", pays: "sings a line", pay: "sing a line", say: { zh: "唱一句歌", en: "Sing a line" } },
  { zh: "摆个搞怪表情", pays: "pulls a silly face", pay: "pull a silly face", say: { zh: "摆个搞怪表情", en: "Pull a silly face" } },
  { zh: "夸左边的人一句", pays: "praises the person on their left", pay: "praise the person on their left", say: { zh: "夸左边的人一句", en: "Praise the person on your left" } },
  { zh: "蹲三下", pays: "does three squats", pay: "do three squats", say: { zh: "蹲三下", en: "Three squats" } },
  { zh: "给大家鞠个躬", pays: "takes a bow", pay: "take a bow", say: { zh: "给大家鞠个躬", en: "Take a bow" } },
];
/** What it costs on this wheel. `custom`: the table plays for a penalty of its own. */
export const payOn = (slices: readonly { kind: string }[], custom: boolean, rand: () => number): Pay => (custom ? "penalty" : slices.some((s) => s.kind === "drink") ? "sip" : Math.floor(rand() * FORFEITS.length));
/** What the stamp says instead of a drink, when it's a thing to do. */
export const forfeitOf = (pay: Pay): T | undefined => (typeof pay === "number" ? (FORFEITS[pay] ?? FORFEITS[0]).say : undefined);

/** A name in the middle of Chinese: with a space on the side where it ends in Latin letters or figures, unless a mark stands there. */
const MARK = /[，。：；！？、「」（）…]/;
const put = (text: string, name: string) =>
  text.replace(/(.?)\{N\}(.?)/gu, (_, a: string, b: string) => `${a}${a && /^[!-~]/.test(name) && !MARK.test(a) ? " " : ""}${name}${b && /[!-~]$/.test(name) && !MARK.test(b) ? " " : ""}${b}`);

/** How it goes at this table: who spun it, and what getting caught costs here. A rule says how long it holds. */
export function howTo(play: Play, name: string, pay: Pay): T {
  const cost = typeof pay === "number" ? (FORFEITS[pay] ?? FORFEITS[0]) : COSTS[pay];
  const until = play.kind === "rule";
  const zh = put((play.how.zh + (until ? "管到{N}下次转。" : "")).replace(/\{罚\}/g, cost.zh), name);
  const en = (play.how.en + (until ? " It holds until {N} spins again." : "")).replace(/\{N\}/g, () => name).replace(/\{pays\}/g, cost.pays).replace(/\{pay\}/g, cost.pay);
  return { zh, en };
}

/* ---------- the rules that hold just now ---------- */

/** A rule in force: which one, whose, and what breaking it costs. */
export type Ruled = { id: string; who: string; pay: Pay };
/** How many a table can keep in its head: a third one puts the oldest away. */
export const RULES_MAX = 2;
export const withRule = (rules: readonly Ruled[] | undefined, r: Ruled): Ruled[] => [...(rules ?? []).filter((x) => x.id !== r.id), r].slice(-RULES_MAX);
/** Their turn has come round again, or they have left: what they laid down is over. */
export const without = (rules: readonly Ruled[] | undefined, who: string): Ruled[] => (rules ?? []).filter((x) => x.who !== who);

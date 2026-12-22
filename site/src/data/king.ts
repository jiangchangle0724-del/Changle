import type { T } from "../i18n";

/**
 * King's Game: what a king can order (shared with the rooms server, so nothing here touches a page).
 * {a} {b} {c} are the numbers the king calls. The king calls numbers, never names, and may call the
 * one slip nobody looked at: that one is the king's own.
 *
 * Three heats: 温和 1 (nobody touches or drinks: a family table can play them all), 辣 2 (teasing, a
 * hand on a shoulder, a sip) and 特辣 3 (close and bold). Nothing here has anyone hold their breath,
 * down a glass, be lifted, or be blindfolded; whoever doesn't want to can always say no.
 */
export type Heat = 1 | 2 | 3;
export const HEATS: readonly Heat[] = [1, 2, 3];
export const HEAT_NAMES: Record<Heat, T> = {
  1: { zh: "温和", en: "Mild" },
  2: { zh: "辣", en: "Spicy" },
  3: { zh: "特辣", en: "Extra hot" },
};

/** The site's 3D toy that stands for an order (public/art/v1/thumb). */
export type Toy =
  | "clock"
  | "dance"
  | "drama"
  | "draw"
  | "eat"
  | "freeze"
  | "hide"
  | "join"
  | "king"
  | "limbo"
  | "postit"
  | "price"
  | "prompts"
  | "punchline"
  | "straightface"
  | "superlatives"
  | "tip"
  | "trip"
  | "truth"
  | "tune"
  | "undercover"
  | "wheel"
  | "wish";

/** `custom`: the order when the table plays for its own penalty instead of drinks. */
export type Command = T & { id: string; people: 1 | 2 | 3; heat: Heat; toy: Toy; custom?: T };

/** An order in the words of the table's penalty: drinking, or the host's own. */
export function commandText(c: Pick<Command, "zh" | "en" | "custom">, custom: boolean): T {
  return custom && c.custom ? c.custom : { zh: c.zh, en: c.en };
}

/** The king's own words, at most (nothing typed: he says it out loud). */
export const OWN_MAX = 60;
const BLANKS = ["{a}", "{b}", "{c}"];
/** The king's own order: what he typed after the numbers, or just whose ears should prick up. */
export function ownText(own: string, n: number): T {
  const who = BLANKS.slice(0, Math.max(1, Math.min(3, n)));
  const zh = who.map((x) => `${x}号`).join("、");
  const en = who.length === 1 ? `No. ${who[0]}` : `Nos. ${who.slice(0, -1).join(", ")} and ${who[who.length - 1]}`;
  return own ? { zh: `${zh}：${own}`, en: `${en}: ${own}` } : { zh: `${zh}，听国王的。`, en: `${en}, do as the king says.` };
}

/** What a table at this heat may be given: a mild table only mild ones, a hotter one mostly its own. */
export function poolFor(heat: Heat, most: number): Command[] {
  return COMMANDS.filter((c) => c.people <= most && (heat === 1 ? c.heat === 1 : heat === 2 ? c.heat <= 2 : c.heat >= 2));
}

/**
 * Three orders to choose from: ones not used tonight while there are any, at least two of them at the
 * table's own heat, and not three of a kind (one for a single number, one for two or more, and no two
 * with the same picture when it can help it).
 */
export function offerThree(heat: Heat, most: number, used: readonly string[], rand: () => number): Command[] {
  const all = poolFor(heat, most);
  const old = new Set(used);
  const recent = new Set(used.slice(-12));
  const out: Command[] = [];
  const take = (ok: (c: Command) => boolean) => {
    const can = all.filter((c) => ok(c) && !out.includes(c));
    // new tonight; else not lately; else anything
    let list = can.filter((c) => !old.has(c.id));
    if (!list.length) list = can.filter((c) => !recent.has(c.id));
    if (!list.length) list = can;
    const other = list.filter((c) => !out.some((o) => o.toy === c.toy));
    if (other.length) list = other;
    if (!list.length) return false;
    // the heat the table chose is what it gets; one from the heat below may slip in
    const own = list.filter((c) => c.heat === heat);
    if (own.length && (out.some((o) => o.heat !== heat) || rand() < 0.75)) list = own;
    out.push(list[Math.floor(rand() * list.length)]);
    return true;
  };
  take((c) => c.people === 1);
  take((c) => c.people >= 2);
  while (out.length < 3 && take(() => true));
  // shuffled, so where one stands says nothing
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

const heatOf = (heat: Heat) => (id: string, toy: Toy, zh: string, en: string, zhOwn?: string, enOwn?: string): Command => ({
  id,
  toy,
  heat,
  people: zh.includes("{c}") ? 3 : zh.includes("{b}") ? 2 : 1,
  zh,
  en,
  ...(zhOwn && enOwn ? { custom: { zh: zhOwn, en: enOwn } } : {}),
});
const mild = heatOf(1);
const spicy = heatOf(2);
const hot = heatOf(3);

export const COMMANDS: Command[] = [
  /* ————————————————————— 温和 ————————————————————— */
  mild("m-weather", "punchline", "{a}号用播音腔播报这桌人今晚的天气。", "No. {a} reads tonight's weather forecast for this table like a newsreader."),
  mild("m-animals", "drama", "{a}号学三种动物叫，大家猜是什么。", "No. {a} makes three animal sounds. Everyone guesses the animals."),
  mild("m-praise-king", "king", "{a}号用三句话夸国王，一句比一句离谱。", "No. {a} praises the king in three sentences, each more ridiculous than the last."),
  mild("m-long-live", "king", "{a}号大喊三声“国王万岁”，一声比一声响。", "No. {a} shouts “Long live the king!” three times, louder each time."),
  mild("m-twister", "punchline", "{a}号快速说三遍：四是四，十是十，十四是十四，四十是四十。", "No. {a} says “She sells seashells by the seashore” three times, fast."),
  mild("m-slowmo", "freeze", "{a}号用慢动作打一个喷嚏，打足十秒。", "No. {a} sneezes in slow motion, for a full ten seconds."),
  mild("m-robot", "hide", "{a}号当机器人，说话走路都要像，直到下一个国王出现。", "No. {a} is a robot until the next king: walk like one, talk like one."),
  mild("m-rock-lullaby", "tune", "{a}号把一句儿歌唱成摇滚。", "No. {a} sings one line of a nursery rhyme as a rock song."),
  mild("m-slogan", "price", "{a}号给这张桌子想一句广告词，马上念出来。", "No. {a} makes up an ad slogan for this table, right now."),
  mild("m-jackpot", "drama", "{a}号不许出声，只用表情演“刚中了五百万”。", "No. {a} has just won five million dollars. Show it without a sound."),
  mild("m-march", "king", "{a}号站起来，向国王敬礼，原地踏步十秒，踏出气势。", "No. {a} stands, salutes the king and marches on the spot for ten seconds. With feeling."),
  mild("m-as-king", "undercover", "{a}号学国王说一句话，全桌打分。", "No. {a} says one line as the king. The table gives a score."),
  mild("m-takeout", "eat", "{a}号用方言或口音点一份外卖。", "No. {a} orders takeout in a dialect or an accent."),
  mild("m-sing-day", "tune", "{a}号把今天过得怎么样唱给大家听。", "No. {a} sings everyone how their day went."),
  mild("m-treasure", "superlatives", "{a}号拿起手边一样东西，当成国宝介绍二十秒。", "No. {a} picks up something nearby and presents it as a national treasure for twenty seconds."),
  mild("m-guide", "trip", "{a}号当导游，带大家参观这个房间。", "No. {a} is the tour guide. Show everyone round this room."),
  mild("m-draw-king", "draw", "{a}号用十秒画一张国王像，交给国王过目。", "No. {a} draws the king in ten seconds and hands it over for royal approval."),
  mild("m-body-name", "limbo", "{a}号用身体摆出自己名字里的一个字。", "No. {a} makes the first letter of their name with their whole body."),
  mild("m-good-each", "wish", "{a}号说出桌上每个人的一个优点。", "No. {a} says one good thing about everyone here."),
  mild("m-lost-phone", "drama", "{a}号演“手机找不到了”，越急越好。", "No. {a} acts out losing their phone. The more panic, the better."),
  mild("m-colours", "hide", "{a}号闭上眼睛，说出今晚谁穿了什么颜色。", "No. {a} closes their eyes and says who's wearing which colour tonight."),
  mild("m-chair", "drama", "{a}号对着一把椅子演一段依依不舍的告别。", "No. {a} says a heartbreaking goodbye to a chair."),
  mild("m-three-words", "wish", "{a}号用三个词形容今晚，全桌鼓掌。", "No. {a} sums up tonight in three words. Everyone applauds."),
  mild("m-no-i", "clock", "{a}号一分钟内不许说“我”，说一次就学一声鸡叫。", "No. {a} can't say “I” for one minute. Every slip costs one chicken impression."),
  mild("m-commentator", "superlatives", "{a}号当体育解说，解说国王接下来二十秒的一举一动。", "No. {a} gives live sports commentary on everything the king does for twenty seconds."),
  mild("m-statue", "freeze", "{a}号摆一个雕像姿势，定住二十秒，大家想办法逗笑他。", "No. {a} strikes a statue pose for twenty seconds. Everyone tries to make them laugh."),
  mild("m-superpower", "wish", "{a}号说一个最没用的超能力，当场表演。", "No. {a} names the most useless superpower they can think of, then shows it."),
  mild("m-grandma", "clock", "{a}号学长辈的口气，催大家早点睡觉。", "No. {a} tells everyone to go to bed, exactly the way a grandparent would."),

  mild("m-rhyme", "punchline", "{a}号说一个词，{b}号说一个押韵的，来回三次。", "No. {a} says a word, No. {b} says one that rhymes. Three times each way."),
  mild("m-stare-sing", "straightface", "{a}号和{b}号对视二十秒，先笑的人唱一句歌。", "Nos. {a} and {b} hold eye contact for twenty seconds. Laugh first and sing a line."),
  mild("m-swap-voices", "undercover", "{a}号学{b}号说话，{b}号学{a}号说话，聊三句。", "Nos. {a} and {b} chat for three lines, each talking like the other."),
  mild("m-compliments", "wish", "{a}号夸{b}号三句，不许重复，不许笑。", "No. {a} gives No. {b} three compliments. No repeats, no laughing."),
  mild("m-frog", "prompts", "{a}号和{b}号剪刀石头布，输的学三声青蛙叫。", "Nos. {a} and {b} play rock paper scissors. The loser croaks like a frog, three times."),
  mild("m-dub", "drama", "{b}号只动嘴不出声，{a}号给他配音。", "No. {b} moves their lips without a sound. No. {a} does the voice."),
  mild("m-king-animal", "king", "{a}号和{b}号同时说出国王最像哪种动物，不一样就重来。", "Nos. {a} and {b} say at the same time which animal the king is most like. No match? Go again."),
  mild("m-wrong-hand", "draw", "{a}号用不常用的那只手给{b}号画像。", "No. {a} draws No. {b} with the hand they don't write with."),
  mild("m-interview", "superlatives", "{a}号采访{b}号：“当选今晚最佳嘉宾，有什么感想？”", "No. {a} interviews No. {b}: “How does it feel to be voted Guest of the Night?”"),
  mild("m-step", "dance", "{a}号教{b}号一个舞步，两个人一起跳十秒。", "No. {a} teaches No. {b} a dance move. Do it together for ten seconds."),
  mild("m-five", "prompts", "{a}号和{b}号击掌十下，一下比一下快。", "Nos. {a} and {b} high-five ten times, faster every time."),
  mild("m-next-line", "tune", "{a}号唱上句，{b}号接下句，接不上就由{b}号另起一首。", "No. {a} sings a line, No. {b} sings the next. Stuck? No. {b} starts a new song."),
  mild("m-new-rule", "king", "{a}号当国王的发言人，{b}号当翻译，宣布一条新规矩，管到下一个国王出现。", "No. {a} speaks for the king and No. {b} interprets: announce one new rule that lasts until the next king."),
  mild("m-elevator", "drama", "{a}号和{b}号演十秒默片：电梯卡住了。", "Nos. {a} and {b} act out ten seconds of silent film: the elevator is stuck."),
  mild("m-title", "king", "{a}号给{b}号封一个宫里的头衔，大家叫到下一个国王出现。", "No. {a} gives No. {b} a royal title. Everyone uses it until the next king."),
  mild("m-charades", "drama", "{a}号只用动作比划一部电影，{b}号在三十秒内猜出来。", "No. {a} mimes a movie. No. {b} has thirty seconds to name it."),
  mild("m-one-fake", "truth", "{a}号说三件今天的事，其中一件是编的，{b}号来猜。", "No. {a} tells three things about today, one of them made up. No. {b} finds the fake."),
  mild("m-word-each", "punchline", "{a}号和{b}号一人一个字，轮流接成一句给国王的贺词。", "Nos. {a} and {b} congratulate the king one word at a time, taking turns."),
  mild("m-mirror", "freeze", "{a}号当镜子，{b}号做什么就跟着做什么，二十秒。", "No. {a} is a mirror. Copy everything No. {b} does for twenty seconds."),
  mild("m-no-blink", "straightface", "{a}号和{b}号比谁更久不眨眼。", "Nos. {a} and {b}: who can go longer without blinking?"),
  mild("m-sell", "price", "{a}号有三十秒，把{b}号推销给国王。", "No. {a} has thirty seconds to sell No. {b} to the king."),
  mild("m-first-class", "eat", "{a}号给{b}号递一样东西，服务要像头等舱。", "No. {a} hands No. {b} something, first-class cabin style."),
  mild("m-chopsticks", "eat", "{a}号和{b}号一人拿一根筷子，一起夹起一样东西。", "Nos. {a} and {b} take one chopstick each and pick something up together."),
  mild("m-poem", "draw", "{a}号给{b}号现编一首两句的诗。", "No. {a} makes up a two-line poem for No. {b} on the spot."),
  mild("m-language", "trip", "{a}号换一种语言，把{b}号介绍给大家。", "No. {a} introduces No. {b} to the table in another language."),
  mild("m-birthday", "tune", "{a}号给{b}号唱生日歌，不管今天是不是生日。", "No. {a} sings No. {b} happy birthday, whether it is or not."),

  mild("m-sync-dance", "dance", "{a}号、{b}号、{c}号站成一排，齐舞十秒。", "Nos. {a}, {b} and {c} line up and dance in sync for ten seconds."),
  mild("m-fairy-tale", "king", "{a}号、{b}号、{c}号一人一句，编一个关于国王的童话。", "Nos. {a}, {b} and {c} tell a fairy tale about the king, one sentence each."),
  mild("m-band", "freeze", "{a}号、{b}号、{c}号摆一张乐队海报的姿势，定住十秒。", "Nos. {a}, {b} and {c} pose for a band poster and hold it for ten seconds."),
  mild("m-live-report", "punchline", "{a}号和{b}号演新闻现场连线，{c}号当路过的群众。", "Nos. {a} and {b} do a live news report. No. {c} is the passer-by."),
  mild("m-riddle", "postit", "{a}号出一个脑筋急转弯，{b}号和{c}号抢答。", "No. {a} asks a riddle. Nos. {b} and {c} race to answer."),
  mild("m-hum", "tune", "{a}号哼一首歌，{b}号和{c}号抢着猜歌名。", "No. {a} hums a song. Nos. {b} and {c} race to name it."),
  mild("m-whispers", "undercover", "国王悄悄告诉{a}号一句话，{a}号传给{b}号，{b}号传给{c}号，{c}号大声说出来。", "The king whispers a line to No. {a}, who passes it to No. {b}, then to No. {c}, who says it out loud."),
  mild("m-train", "join", "{a}号、{b}号、{c}号当一列小火车，呜呜开十秒。", "Nos. {a}, {b} and {c} are a little train. Choo-choo for ten seconds."),

  /* ————————————————————— 辣 ————————————————————— */
  spicy("s-back", "prompts", "{a}号给{b}号捶背一分钟。", "No. {a} gives No. {b} a one-minute back massage."),
  spicy("s-linked-arms", "tip", "{a}号和{b}号喝一口交杯酒。", "Nos. {a} and {b} link arms and take a sip.", "{a}号和{b}号手臂挽着手臂，各吃一口东西。", "Nos. {a} and {b} link arms and each take a bite of something."),
  spicy("s-one-two", "tip", "{a}号喝一口，{b}号喝两口。", "No. {a} takes one sip. No. {b} takes two.", "{a}号受罚一次，{b}号受罚两次。", "No. {a} takes the penalty once. No. {b} takes it twice."),
  spicy("s-three-sip", "tip", "{a}号、{b}号、{c}号碰杯，一起喝一口。", "Nos. {a}, {b} and {c} clink glasses and take a sip together.", "{a}号、{b}号、{c}号一起受罚。", "Nos. {a}, {b} and {c} take the penalty together."),
  spicy("s-gentle-scold", "punchline", "{a}号用最温柔的声音骂{b}号十秒。", "No. {a} tells No. {b} off in the gentlest voice for ten seconds."),
  spicy("s-dialect-love", "drama", "{a}号用方言或口音跟{b}号表白。", "No. {a} confesses their love to No. {b} in a dialect or an accent."),
  spicy("s-feed", "eat", "{a}号喂{b}号吃一口东西。", "No. {a} feeds No. {b} a bite of something."),
  spicy("s-hold-hands", "prompts", "{a}号和{b}号手牵手，牵到下一个国王出现。", "Nos. {a} and {b} hold hands until the next king."),
  spicy("s-napkin", "limbo", "{a}号和{b}号用额头夹住一张纸巾，撑十秒。", "Nos. {a} and {b} hold a napkin between their foreheads for ten seconds."),
  spicy("s-embarrassing", "truth", "{a}号讲一件{b}号的糗事，讲不出就喝一口。", "No. {a} tells an embarrassing story about No. {b}. Can't think of one? Take a sip.", "{a}号讲一件{b}号的糗事，讲不出就受罚。", "No. {a} tells an embarrassing story about No. {b}. Can't think of one? Take the penalty."),
  spicy("s-waiter", "eat", "{a}号当{b}号的服务员，当到下一个国王出现。", "No. {a} is No. {b}'s waiter until the next king."),
  spicy("s-swap-seats", "join", "{a}号和{b}号换座位，坐到下一个国王出现。", "Nos. {a} and {b} swap seats until the next king."),
  spicy("s-best-look", "wish", "{a}号看着{b}号的眼睛，说他今晚哪里最好看。", "No. {a} looks No. {b} in the eye and says what looks best on them tonight."),
  spicy("s-back-to-back", "limbo", "{a}号和{b}号背靠背夹住一张纸巾，一起转一圈，掉了重来。", "Nos. {a} and {b} hold a napkin between their backs and turn all the way round. Drop it and start over."),
  spicy("s-answer-for", "truth", "大家问{b}号一个问题，{a}号替他回答，{b}号不许插嘴。", "The table asks No. {b} a question. No. {a} answers it, and No. {b} can't say a word."),
  spicy("s-king-massage", "king", "{a}号给国王按摩肩膀一分钟。", "No. {a} gives the king a one-minute shoulder massage."),
  spicy("s-tipsy", "drama", "{a}号演一下{b}号喝多了的样子。", "No. {a} acts out No. {b} after one drink too many.", "{a}号演一下{b}号困得不行的样子。", "No. {a} acts out No. {b} falling asleep on their feet."),
  spicy("s-last-photo", "undercover", "{a}号猜{b}号手机里最近一张照片拍了什么，猜错喝一口。", "No. {a} guesses the latest photo on No. {b}'s phone. Wrong? Take a sip.", "{a}号猜{b}号手机里最近一张照片拍了什么，猜错受罚。", "No. {a} guesses the latest photo on No. {b}'s phone. Wrong? Take the penalty."),
  spicy("s-best-of-three", "prompts", "{a}号和{b}号剪刀石头布，三局两胜，输的喝一口。", "Nos. {a} and {b} play rock paper scissors, best of three. Loser takes a sip.", "{a}号和{b}号剪刀石头布，三局两胜，输的受罚。", "Nos. {a} and {b} play rock paper scissors, best of three. Loser takes the penalty."),
  spicy("s-hair", "prompts", "{a}号帮{b}号理一理头发或者衣领。", "No. {a} fixes No. {b}'s hair or collar."),
  spicy("s-too-shy", "truth", "{a}号跟{b}号说一句平时不好意思说的话。", "No. {a} tells No. {b} something they'd normally be too shy to say."),
  spicy("s-boaster", "superlatives", "{a}号指出桌上最会吹牛的人，举一个例子。", "No. {a} names the biggest boaster here and gives one example."),
  spicy("s-secret", "truth", "{a}号说一个这桌人都不知道的秘密，不说就喝两口。", "No. {a} shares a secret nobody here knows, or takes two sips.", "{a}号说一个这桌人都不知道的秘密，不说就受罚两次。", "No. {a} shares a secret nobody here knows, or takes the penalty twice."),
  spicy("s-propose", "drama", "{a}号向{b}号求婚，{b}号必须有理有据地拒绝。", "No. {a} proposes to No. {b}, who has to say no and give good reasons."),
  spicy("s-quarrel", "drama", "{a}号和{b}号演一对刚吵完架的情侣，演三十秒。", "Nos. {a} and {b} play a couple who've just had a fight, for thirty seconds."),
  spicy("s-shoulders", "prompts", "{a}号给{b}号捏肩一分钟，{c}号在旁边监督质量。", "No. {a} gives No. {b} a one-minute shoulder massage. No. {c} checks the quality."),
  spicy("s-sip-each", "tip", "{a}号和{b}号互相喂对方喝一口。", "Nos. {a} and {b} give each other a sip.", "{a}号和{b}号互相喂对方吃一口东西。", "Nos. {a} and {b} feed each other a bite of something."),
  spicy("s-toast-round", "tip", "{a}号跟每个人碰一下杯，每人送一句不一样的话。", "No. {a} clinks glasses with everyone, with a different line for each.", "{a}号跟每个人碰一下拳，每人送一句不一样的话。", "No. {a} bumps fists with everyone, with a different line for each."),
  spicy("s-shadow", "hide", "{a}号当{b}号的影子：下一个国王出现之前，{b}号喝，{a}号也喝。", "No. {a} is No. {b}'s shadow until the next king: when No. {b} drinks, so does No. {a}.", "{a}号当{b}号的影子：下一个国王出现之前，{b}号受罚，{a}号也受罚。", "No. {a} is No. {b}'s shadow until the next king: when No. {b} takes a penalty, so does No. {a}."),
  spicy("s-crack-up", "straightface", "{a}号和{b}号互相逗，先笑的喝一口。", "Nos. {a} and {b} try to crack each other up. Laugh first and take a sip.", "{a}号和{b}号互相逗，先笑的受罚。", "Nos. {a} and {b} try to crack each other up. Laugh first and take the penalty."),
  spicy("s-stand-in", "prompts", "{a}号点一个人，替自己喝一口。", "No. {a} picks someone to take a sip for them.", "{a}号点一个人，替自己受罚一次。", "No. {a} picks someone to take one penalty for them."),
  spicy("s-ear", "punchline", "{a}号在{b}号耳边说一句悄悄话，{b}号只能点头或摇头。", "No. {a} whispers something in No. {b}'s ear. No. {b} may only nod or shake their head."),
  spicy("s-selfie", "freeze", "{a}号和{b}号合照一张，什么表情由国王定。", "Nos. {a} and {b} take a selfie. The king decides the faces."),
  spicy("s-flaws", "truth", "{a}号和{b}号各说对方一个小毛病，不许生气。", "Nos. {a} and {b} each name one small flaw in the other. No getting mad."),
  spicy("s-boss", "superlatives", "{a}号叫{b}号“老板”，叫到下一个国王出现，叫错喝一口。", "No. {a} calls No. {b} “boss” until the next king. Forget and take a sip.", "{a}号叫{b}号“老板”，叫到下一个国王出现，叫错受罚。", "No. {a} calls No. {b} “boss” until the next king. Forget and take the penalty."),
  spicy("s-point", "prompts", "数到三，{a}号、{b}号、{c}号一起指一个人，被指最多的喝一口。", "On three, Nos. {a}, {b} and {c} each point at someone. Whoever gets the most fingers takes a sip.", "数到三，{a}号、{b}号、{c}号一起指一个人，被指最多的受罚。", "On three, Nos. {a}, {b} and {c} each point at someone. Whoever gets the most fingers takes the penalty."),
  spicy("s-versus-king", "king", "{a}号和国王剪刀石头布，输的喝两口。", "No. {a} plays the king at rock paper scissors. Loser takes two sips.", "{a}号和国王剪刀石头布，输的受罚两次。", "No. {a} plays the king at rock paper scissors. Loser takes the penalty twice."),
  spicy("s-chorus", "tune", "{a}号和{b}号勾肩搭背，合唱一段副歌。", "Nos. {a} and {b} put their arms round each other and sing a chorus."),
  spicy("s-palm", "wheel", "{a}号给{b}号看手相，说出三件“命中注定”的事。", "No. {a} reads No. {b}'s palm and reveals three things written in the stars."),
  spicy("s-island", "trip", "{a}号说流落荒岛最想带这里的谁，为什么。", "No. {a} says who here they'd take to a desert island, and why."),
  spicy("s-hips", "dance", "{a}号用屁股写一个字，{b}号猜，猜错两个人都喝一口。", "No. {a} writes a word with their hips. If No. {b} guesses wrong, both take a sip.", "{a}号用屁股写一个字，{b}号猜，猜错两个人都受罚。", "No. {a} writes a word with their hips. If No. {b} guesses wrong, both take the penalty."),
  spicy("s-act-cute", "hide", "{a}号选一种动物，向{b}号撒娇十秒。", "No. {a} picks an animal and acts cute at No. {b} for ten seconds."),
  spicy("s-catchphrase", "undercover", "{a}号学{b}号最爱说的一句话，学到全桌都笑。", "No. {a} says the line No. {b} always says, until the whole table laughs."),
  spicy("s-back-writing", "draw", "{a}号用手指在{b}号背上写一个字，{b}号猜错喝一口。", "No. {a} writes a word on No. {b}'s back with a finger. Guess wrong and take a sip.", "{a}号用手指在{b}号背上写一个字，{b}号猜错受罚。", "No. {a} writes a word on No. {b}'s back with a finger. Guess wrong and take the penalty."),
  spicy("s-red-carpet", "superlatives", "{a}号牵着{b}号的手绕桌子走一圈，像走红毯。", "No. {a} leads No. {b} round the table by the hand, red-carpet style."),
  spicy("s-ex", "drama", "{a}号和{b}号演偶像剧告白，{c}号演突然出现的前任。", "Nos. {a} and {b} act out a TV-drama confession. No. {c} is the ex who walks in."),
  spicy("s-swap-item", "price", "{a}号和{b}号换一样身上戴的或穿的，换到下一个国王出现。", "Nos. {a} and {b} swap something they're wearing until the next king."),
  spicy("s-eyes-closed-feed", "eat", "{a}号闭着眼睛，喂{b}号吃一口东西。", "No. {a} closes their eyes and feeds No. {b} a bite."),
  spicy("s-last-cry", "truth", "{a}号说说上一次哭是什么时候，为什么。", "No. {a} says when they last cried, and why."),
  spicy("s-worst-date", "truth", "{a}号讲一次最尴尬的约会，没有就编一个。", "No. {a} tells the story of their most awkward date. Never had one? Make it up."),
  spicy("s-translate", "punchline", "{a}号当{b}号的翻译：下一个国王出现之前，{b}号说什么都要翻。", "No. {a} is No. {b}'s interpreter until the next king: translate everything they say."),
  spicy("s-headline", "postit", "{a}号给{b}号写一条明天的头条新闻，大声念出来。", "No. {a} writes tomorrow's headline about No. {b} and reads it out."),

  /* ————————————————————— 特辣 ————————————————————— */
  hot("h-hug", "wish", "{a}号和{b}号拥抱十秒。", "Nos. {a} and {b} hug for ten seconds."),
  hot("h-sweet-nothing", "punchline", "{a}号在{b}号耳边说一句情话。", "No. {a} whispers something romantic in No. {b}'s ear."),
  hot("h-pocky", "eat", "{a}号和{b}号从两头吃同一根百奇，剩得越短越厉害。", "Nos. {a} and {b} eat one Pocky from both ends. The shorter the leftover, the braver you are."),
  hot("h-last-chat", "punchline", "{a}号念出手机里最近一条聊天。", "No. {a} reads out the last chat message on their phone."),
  hot("h-cheek-selfie", "freeze", "{a}号和{b}号脸贴脸自拍一张。", "Nos. {a} and {b} take a selfie, cheek to cheek."),
  hot("h-vows", "drama", "{a}号单膝跪地，牵着{b}号的手说三句誓言。", "No. {a} kneels on one knee, takes No. {b}'s hand and makes three vows."),
  hot("h-knight", "king", "{a}号像骑士一样吻一下{b}号的手背。", "No. {a} kisses the back of No. {b}'s hand, like a knight."),
  hot("h-shoulder", "wish", "{a}号把头靠在{b}号肩膀上，靠到下一个国王出现。", "No. {a} rests their head on No. {b}'s shoulder until the next king."),
  hot("h-type", "undercover", "{a}号说说自己喜欢什么样的人，全桌猜像谁。", "No. {a} describes their type. The table guesses who it sounds like."),
  hot("h-slow-dance", "dance", "{a}号和{b}号跳二十秒慢舞，没有音乐也要跳。", "Nos. {a} and {b} slow-dance for twenty seconds, music or not."),
  hot("h-first-thought", "straightface", "{a}号看着{b}号的眼睛十秒，然后说出心里第一句话。", "No. {a} looks into No. {b}'s eyes for ten seconds, then says the first thing on their mind."),
  hot("h-miss-you", "punchline", "国王在{a}号的通讯录里挑一个人，{a}号给他发“我想你了”。", "The king picks someone from No. {a}'s contacts. No. {a} texts them “I miss you.”"),
  hot("h-boldest", "truth", "{a}号问{b}号一个最大胆的问题，{b}号不答就喝三口。", "No. {a} asks No. {b} the boldest question they dare. Don't answer, and it's three sips.", "{a}号问{b}号一个最大胆的问题，{b}号不答就受罚两次。", "No. {a} asks No. {b} the boldest question they dare. Don't answer, and it's the penalty twice."),
  hot("h-album", "undercover", "国王说一到二十里的一个数，{a}号给大家看相册里倒数第几张照片。", "The king says a number from one to twenty. No. {a} shows the table that photo, counting back from the latest."),
  hot("h-i-like-you", "straightface", "{a}号和{b}号十指相扣，轮流说“我喜欢你”，先笑的喝两口。", "Nos. {a} and {b} lace fingers and take turns saying “I like you.” Laugh first and take two sips.", "{a}号和{b}号十指相扣，轮流说“我喜欢你”，先笑的受罚。", "Nos. {a} and {b} lace fingers and take turns saying “I like you.” Laugh first and take the penalty."),
  hot("h-ad", "price", "{a}号用最撩人的声音，推销桌上任意一样东西。", "No. {a} sells anything on the table in the most seductive voice they have."),
  hot("h-first-kiss", "truth", "{a}号讲讲自己的初吻，不讲就喝三口。", "No. {a} tells the story of their first kiss, or takes three sips.", "{a}号讲讲自己的初吻，不讲就受罚两次。", "No. {a} tells the story of their first kiss, or takes the penalty twice."),
  hot("h-scent", "wish", "{a}号凑近闻一下{b}号，说说像什么味道。", "No. {a} leans in, smells No. {b} and says what it reminds them of."),
  hot("h-best-partner", "superlatives", "{a}号说这桌人里谁当对象最合适，为什么。", "No. {a} says who at this table would make the best partner, and why."),
  hot("h-one-fist", "straightface", "{a}号和{b}号凑到只隔一拳，对视二十秒。", "Nos. {a} and {b} lean in until they're a fist apart and hold eye contact for twenty seconds."),
  hot("h-phone-minute", "clock", "{b}号可以看{a}号的手机一分钟，聊天记录除外。", "No. {b} gets one minute with No. {a}'s phone. Private chats are off limits."),
  hot("h-reply", "punchline", "{a}号替{b}号回一条消息，{b}号看过才能发。", "No. {a} writes a reply to one of No. {b}'s messages. No. {b} approves it before it's sent."),
  hot("h-heartbeat", "wish", "{a}号说说上一次心动是什么时候，为了谁。", "No. {a} says when their heart last skipped a beat, and for whom."),
  hot("h-sexy", "undercover", "{a}号用三个证据证明{b}号很性感。", "No. {a} proves No. {b} is sexy with three pieces of evidence."),
  hot("h-gorgeous", "straightface", "{a}号和{b}号面对面，轮流说“你好美”，先躲开的喝两口。", "Face to face, Nos. {a} and {b} take turns saying “You're gorgeous.” Look away first and take two sips.", "{a}号和{b}号面对面，轮流说“你好美”，先躲开的受罚。", "Face to face, Nos. {a} and {b} take turns saying “You're gorgeous.” Look away first and take the penalty."),
  hot("h-sandwich", "join", "{a}号站中间，{b}号和{c}号从两边抱住他，抱五秒。", "No. {a} stands in the middle. Nos. {b} and {c} hug them from both sides for five seconds."),
  hot("h-bold-to-king", "king", "{a}号对国王说一句最大胆的话。", "No. {a} says the boldest thing they dare to the king."),
  hot("h-search", "undercover", "{a}号说出最近搜过的最尴尬的东西。", "No. {a} admits the most embarrassing thing they've searched for lately."),
  hot("h-couple", "wish", "{a}号和{b}号当一对情侣，当到下一个国王出现，要演得像。", "Nos. {a} and {b} are a couple until the next king. Make it convincing."),
  hot("h-wild-past", "truth", "{a}号、{b}号、{c}号各说一件自己做过的大胆事，最平淡的喝两口。", "Nos. {a}, {b} and {c} each confess something wild they've done. The tamest takes two sips.", "{a}号、{b}号、{c}号各说一件自己做过的大胆事，最平淡的受罚。", "Nos. {a}, {b} and {c} each confess something wild they've done. The tamest takes the penalty."),
  hot("h-lovesick", "drama", "{a}号用最深情的声音，朗读{b}号最近发的一条动态。", "No. {a} reads No. {b}'s latest social post aloud in their most lovesick voice."),
  hot("h-date-marry", "wheel", "{a}号从{b}号、{c}号和国王里选：和谁约会，和谁结婚，和谁当一辈子朋友。", "No. {a} chooses among No. {b}, No. {c} and the king: one to date, one to marry, one as a friend for life."),
  hot("h-pickup-line", "punchline", "{a}号对{b}号说三句土味情话，{b}号打分。", "No. {a} tries three pickup lines on No. {b}, who scores each one."),
  hot("h-hand-heart", "prompts", "{a}号摸着{b}号的手，猜他现在在想什么。", "No. {a} holds No. {b}'s hand and guesses what they're thinking."),
  hot("h-blind-date", "drama", "{a}号和{b}号第一次相亲，{c}号当介绍人，演一分钟。", "Nos. {a} and {b} are on a blind date set up by No. {c}. Act it out for one minute."),
  hot("h-dream", "truth", "{a}号说出这桌人里自己梦见过谁，梦到了什么。", "No. {a} says who at this table they've dreamed about, and what happened."),
];

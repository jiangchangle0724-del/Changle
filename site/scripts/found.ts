/**
 * What the pages for search engines say, one language each (changle.ca/en/…, changle.ca/zh/…): the words people look
 * for, how a round goes, a few of the cards, what people ask. scripts/postbuild.ts writes the pages, scripts/guide.ts
 * what stands under a card. Each language is written as its own, not translated.
 *
 * Only what is true of the game as it is now: its own rules sheet, `HOW` (src/games/how.ts) and the registry are the
 * sources. Whatever can be counted is counted here from the game's own cards, and how many can play comes from the
 * registry. A game that changes its rules changes its lines here too (tests/found.test.ts sees that every game has them,
 * and that none is too long for a search result).
 */
import { SCENES } from "../src/data/drama";
import { DRAW_WORDS } from "../src/data/drawGuess";
import { COMMANDS } from "../src/data/king";
import { HEADS_DECKS } from "../src/data/postit";
import { LIKELY, NEVER } from "../src/data/prompts";
import { PUNCH_NAMED, PUNCH_PROMPTS } from "../src/data/punchline";
import { RULES } from "../src/data/rogue13";
import { countWords, PASS_WORDS } from "../src/data/passphrase";
import { CARDS } from "../src/data/straightface";
import { TITLE_PACK, TITLES } from "../src/data/superlatives";
import { DARES, SECRETS, TRUTHS } from "../src/data/truthDare";
import { FESTIVE, WORLD } from "../src/data/truthFestive";
import { countries, LANDS } from "../src/data/truthWorld";
import { BANKS } from "../src/data/undercover";
import { PLAYS } from "../src/data/wheelPlays";
import { GAME_BY_ID, type GameId } from "../src/games/registry";
import type { Lang, T } from "../src/i18n";

type Said = {
  /** the page's title, the words people look for in it (the site's name comes after it) */
  title: string;
  /** what a search result says under it */
  about: string;
  /** how a round goes */
  steps: string[];
  /** what people ask, beside what they ask of every game (guide.tsx) */
  asks: [string, string][];
};
type Found = Record<Lang, Said> & {
  /** games to go on with */
  like: GameId[];
  /** a few of its cards, and how many there are */
  some?: { title: T; items: T[]; tail?: T };
};

const t = (zh: string, en: string): T => ({ zh, en });
/** 797 is "790 多" and "790+": a round number that stays true while the cards grow. */
const over = (n: number) => (n < 1000 ? Math.floor(n / 10) * 10 : Math.floor(n / 100) * 100);
const words = over(Object.values(BANKS).reduce((n, bank) => n + bank.length, 0));
const world = Object.values(WORLD).flat();
const lands = countries(Object.values(LANDS).map((l) => l.flag));
/** (what went round the internet comes from no country) */
const fromLands = world.filter((c) => c.from.flag !== LANDS.online.flag).length;
const warm = [...TRUTHS, ...DARES, ...SECRETS, ...world].filter((c) => c.warm);
/** a warm one that asks who here..., to show what they're like */
const kind = TRUTHS.find((c) => c.warm && c.heat === 1)!;
const questions = over(TRUTHS.length + DARES.length + SECRETS.length + world.length);
/** a card from elsewhere: what people do there, then what you do */
const abroad = (name: string): T => {
  const card = world.find((c) => c.from.name.en === name)!;
  return t(`${card.from.why.zh}${card.zh}`, `${card.from.why.en} ${card.en}`);
};
const festive = over(Object.values(FESTIVE).flat().length);
/** a mild truth of a feast's, to show what they're like */
const feasts = (season: "xmas" | "nye" | "cny", lang: Lang) => FESTIVE.truth.find((c) => c.season === season && c.heat === 1)![lang];
// (Christmas and Lunar New Year have a deck of their own, for as long as they last)
const decks = HEADS_DECKS.filter((deck) => !deck.season);
const heads = over(decks.reduce((n, deck) => n + deck.words.length, 0));
const prompts = over(PUNCH_PROMPTS.length + PUNCH_NAMED.length);
/** every so many of a list, so that a few of them show what it's like */
const few = <X>(list: readonly X[], n: number, from = 0) => Array.from({ length: n }, (_, i) => list[from + Math.floor((i * (list.length - from)) / n)]!);
/** The king calls other numbers each time. */
const called = (text: string, i: number) => ["{a}", "{b}", "{c}"].reduce((s, who, k) => s.replaceAll(who, String(((i * 3 + k * 2) % 6) + 1)), text);

const WORDS: Partial<Record<GameId, Found>> = {
  truth: {
    zh: {
      title: `真心话大冒险在线玩：转瓶子抽题，${questions} 多道`,
      about: `手机放桌子中间转瓶子，指到谁谁选真心话或大冒险。${questions} 多道题，温和、辣、特辣三档，还有 ${lands} 国玩法，每人都能关掉不想碰的。{min} 到 {max} 人，免费。`,
      steps: ["手机放桌子中间，用手拨一下瓶子。", "停在谁面前，谁就选真心话或者大冒险。选不出来，点「听天由命」。", "做到了，把卡往右滑；不想做，往左滑，认罚。每人每局能换一次题。", "刚才被指到的人转下一轮。"],
      asks: [
        ["有人不想玩太过的题怎么办？", "先选尺度：温和、辣、特辣，每档只抽自己这档的题。再点开「这桌的人」，替他关掉不想碰的那一类，轮到他就跳过。"],
        ["能加自己的题吗？", "能，自己写的题会放进牌堆，和别的题一起抽。"],
        ["有别的国家的玩法吗？", `有，${fromLands} 张，来自 ${lands} 个国家，卡片上贴着国旗，写着当地人怎么玩。像「${abroad("A nod means no").zh}」`],
        ["有没有走心的、能增进感情的题？", `有，${over(warm.length)} 多道，旁边有颗爱心，混在牌堆里。想只玩这种，点一下最上面的「走心」。像「${kind.zh}」`],
        ["圣诞、跨年、过年有应景的题吗？", `有，${festive} 多道，到日子自己混进牌堆，三张里有一张。圣诞（12 月 17 到 26 日）像「${feasts("xmas", "zh")}」，跨年（12 月 27 日到 1 月 3 日）像「${feasts("nye", "zh")}」，过年（除夕前九天到元宵节）像「${feasts("cny", "zh")}」`],
      ],
    },
    en: {
      title: `Truth or Dare online: spin the bottle, ${questions}+ cards`,
      about: `Put the phone in the middle and spin the bottle. The person it points to picks truth or dare. ${questions}+ cards, some from ${lands} countries. Free, no app, {min} to {max} players.`,
      steps: ["Put the phone in the middle of the table and flick the bottle.", "The person it points to picks truth or dare. Can't decide? Tap Surprise me.", "Did it? Swipe the card right. Don't want to? Swipe it left and take the penalty. Everyone can swap one card per game.", "The same person spins next."],
      asks: [
        ["What if someone doesn't want the bold cards?", "First choose the level: Mild, Spicy or Extreme. Each level has its own cards. Then open People and turn off the kinds of cards that person doesn't want."],
        ["Can we add our own cards?", "Yes. The cards you write are mixed in with the others."],
        ["Are there cards from other countries?", `Yes, ${fromLands} of them, from ${lands} countries. The card has the country's flag on it and says what people do there. For example: “${abroad("A nod means no").en}”`],
        ["Are there cards that bring friends closer?", `Yes, more than ${over(warm.length)}, mixed in with the others. They have a heart next to them. Want only these? Tap the heart at the top. For example: “${kind.en}”`],
        ["Are there Christmas and New Year's truth or dare questions?", `Yes, more than ${festive}. They only come up on those days, one card in three. Christmas, December 17 to 26: “${feasts("xmas", "en")}” New Year's, December 27 to January 3: “${feasts("nye", "en")}” And Lunar New Year, up to the Lantern Festival: “${feasts("cny", "en")}”`],
      ],
    },
    like: ["prompts", "king", "superlatives"],
    some: { title: t("抽到的题长这样", "What the cards are like"), items: [...few(TRUTHS.filter((q) => q.heat === 1), 3), ...few(DARES.filter((q) => q.heat === 1), 3), abroad("The cinnamon shower"), abroad("Air guitar")] },
  },

  rogue: {
    zh: {
      title: "流氓十三张：酒桌抽牌，A 到 K 每张的规矩",
      about: "轮流抽牌，抽到什么照着做：指定喝、陪酒、逛三园、逢七过、照相机、厕所票、神经病。一部手机就是一副牌，每张的玩法都能换成你们自己的。{min} 到 {max} 人，免费。",
      steps: ["轮到谁，谁从牌堆往下拉一张牌。", "A 到 K，每张一条规矩，抽到什么照着做。", "有几张能留着用：照相机和摸鼻子随时能喊一次，厕所票和神经病一直在你手里。", "一副牌抽完，这局结束。赶时间就开快局，只用 26 张。"],
      asks: [
        ["我们平时的玩法不一样怎么办？", "每张牌都能换：A 换成瀑布，K 换成国王杯，或者自己写一条。换好以后，这部手机下次还记得。"],
        ["没有扑克牌能玩吗？", "能，手机就是那副牌，放在桌子中间轮流抽。"],
      ],
    },
    en: {
      title: "Rogue Thirteen: a Kings Cup style card game",
      about: "Draw a card and do what it says: Drinking Buddy, Sevens, Camera, Bathroom Pass. The phone is the deck, and house rules are welcome. {min} to {max} players, free.",
      steps: ["On your turn, pull a card down from the deck.", "Ace to King, every card has a rule. Do what yours says.", "Some cards you keep. Camera and Nose are yours to call once, any time; the bathroom pass and the troublemaker stay in your hand.", "The game ends with the deck: 52 cards, or 26 in a hurry."],
      asks: [
        ["Is it the same as Kings Cup?", "It's the same family: one deck, and a rule for every rank. The house rules here come from the Chinese version of the game. Switch the king to King's Cup and the shared cup is back on the table."],
        ["We play it with different rules.", "Every card can be changed: Waterfall for the ace, King's Cup for the king, or a rule you write yourself. This phone remembers them for next time."],
      ],
    },
    like: ["dice", "king", "wheel"],
    some: {
      title: t("十三张牌，每张的规矩", "The thirteen rules"),
      items: RULES.map((r) => t(`${r.rank} ${r.title.zh}：${r.line.zh}`, `${r.rank}, ${r.title.en}: ${r.line.en}`)),
    },
  },

  trip: {
    zh: {
      title: "到此一游：掷骰子买城市，手机联机的环球桌游",
      about: "掷骰子绕地球一圈，买下 22 座真城市，盖民宿收租金，每座城都有自己的规矩。{min} 到 {max} 人，人不够就加电脑队，能投到电视上看棋盘。免费。",
      steps: ["分队：2 到 6 队，每队 1 到 3 人，不够就加电脑队。", "掷骰子往前走，停在没人买的城市，就能把它买下来。", "盖民宿。别人停在你的城市里，要付你租金。", "现金加城市先到 $3,500 的队赢。"],
      asks: [
        ["一个人能玩吗？", "能，电脑队陪你玩。"],
        ["每座城市的规矩是真的吗？", "都是从真实的事来的：威尼斯涨潮，租金减半；东京早高峰，把人挤到下一格。来源写在游戏里。"],
        ["一局要多久？", "大概 40 分钟。"],
      ],
    },
    en: {
      title: "Been There, Bought That: buy cities round the world",
      about: "Roll round the world, buy 22 real cities, build and collect rent. Every city has a rule from a real fact. {min} to {max} players, or against the computer. Free.",
      steps: ["Split into teams: 2 to 6 of them, 1 to 3 people each. Computer teams fill in.", "Roll, travel, and buy the city you land on if nobody has.", "Build there, and visitors pay you rent.", "The first team to $3,500 in cash and cities wins."],
      asks: [
        ["Can I play alone?", "Yes, against computer teams."],
        ["Are the city rules real?", "They come from real facts. Venice floods, and rent halves. Tokyo's rush hour shoves you on a space. The sources are listed in the game."],
        ["How long is a game?", "About 40 minutes."],
      ],
    },
    like: ["euchre", "hide", "hangon"],
  },

  superlatives: {
    zh: {
      title: "最佳称号：谁最可能……全桌投票颁奖",
      about: `「谁最可能」投票颁奖：${over(TITLES.length)} 多个称号，数到三一起指，或者悄悄投票再拆信封，拿奖的人上台。有职场、过年全家、温哥华的题库。{min} 到 {max} 人，免费，不用下载。`,
      steps: ["每轮一个称号，想好全桌谁最像。", "数到三，大家一起指。也可以手机传一圈悄悄投票，再一起拆信封。", "票最多的人上台领奖，喝一口，台下的人往台上扔花。", "最后拍一张大合照，每个人都带着一个称号回家。"],
      asks: [
        ["投了谁会公布吗？", "悄悄投票不会。不能投自己，谁投了谁也不公布。"],
        ["「偷偷问」是什么？", "一个人偷看题目，当众点名；被点的人喝一口，才能看是什么题。所有题目最后一起公布。"],
        ["公司年会能用吗？", "能，有职场的题库，年底还有年终盘点。辣的那一套要自己选才会出。"],
      ],
    },
    en: {
      title: "Superlatives: Most Likely To, with awards",
      about: `Who's most likely to? ${over(TITLES.length)}+ titles: point together on three, or vote in secret, and the winner takes the stage. Work and family packs. {min} to {max} players, free.`,
      steps: ["Each round has one title. Who at the table fits it best?", "On three, everyone points. Or pass the phone round, vote in secret and open the envelopes together.", "Most votes takes the stage, the trophy and a sip, while the rest throw flowers.", "It ends with a group photo, and everyone goes home with a title."],
      asks: [
        ["Will people see who I voted for?", "Not in a secret vote. You can't vote for yourself, and nobody ever learns who voted for whom."],
        ["Can we play Paranoia with it?", "Yes, it's one of the three ways to play. One person reads the title alone and names someone, who drinks to see it. Every title comes out at the end."],
        ["Is it all right for work?", "There's a Work pack, and a Year in Review every December. The spicy pack only comes out if you pick it."],
      ],
    },
    like: ["prompts", "truth", "punchline"],
    some: { title: t("称号长这样", "A few of the titles"), items: few(TITLES.filter((_, i) => TITLE_PACK[i] === "daily"), 8) },
  },

  king: {
    zh: {
      title: `国王游戏在线抽签：一部手机，${over(COMMANDS.length)} 多道指令`,
      about: `每人拔一支签，拔到皇冠的是国王，点号码下旨意，点到谁谁照做，不服可以造反。${over(COMMANDS.length)} 多道现成的指令分三档，也能自己说一道。{min} 到 {max} 人，免费，不用下载。`,
      steps: ["手机传一圈，每人拔一支签，按住才看得到，只给自己看。", "拔到皇冠的是国王，其他人是号码。", "国王从三道旨意里挑一道，或者自己说一道，然后点号。只点号码，不点名字。", "被点到的人照做。不做就喝一口，或者造反：抛一次皇冠，输的人喝两口。"],
      asks: [
        ["国王会点到自己吗？", "会。签比人多一支，多出来的那支是国王自己的号码，谁都不许看，国王也不行。"],
        ["指令会不会太过分？", "分温和、辣、特辣三档，开局前选好。不想做的，喝一口就行。"],
      ],
    },
    en: {
      title: "King's Game online: draw a stick, obey the king",
      about: `The crown is king and calls numbers; whoever is called obeys, drinks or revolts. ${over(COMMANDS.length)}+ orders in three heats, or your own. {min} to {max} players, one phone, free.`,
      steps: ["Pass the phone round. Everyone pulls a stick and holds it to look, alone.", "The crown is king. Everyone else has a number.", "The king picks one of three orders, or makes one up, then calls numbers. Numbers, never names.", "Whoever is called does it. Or takes a sip. Or revolts: the crown is tossed, and the loser drinks two."],
      asks: [
        ["Can the king call himself?", "Yes. There's one more stick than there are people, and the spare is the king's own number. Nobody may look at it, not even the king."],
        ["How wild do the orders get?", "That's your choice: mild, spicy or extra hot. And anyone can take a sip instead."],
      ],
    },
    like: ["truth", "rogue", "superlatives"],
    some: { title: t("国王的旨意", "A few of the king's orders"), items: few(COMMANDS.filter((c) => c.heat === 1 && !c.season), 8).map((c, i) => t(called(c.zh, i), called(c.en, i))) },
  },

  drama: {
    zh: {
      title: "戏精大赏：照着手机念的狗血短剧，找出坏人",
      about: `几个人上台照着手机念台词，演一出狗血剧，其中一个偷偷是坏人，台下猜是谁，再给演技打星。${over(SCENES.length)} 多个剧本：家庭、爱情、职场、探案、宫斗。不会演也能玩，免费。`,
      steps: ["几个人上台，每人一张只有自己能看的身份牌，其中一个偷偷是坏人。", "轮到谁，谁的台词就亮出来，照着念。", "念完数到三，大家一起指出坏人，再给演技打星。", "坏人被认出来，罚坏人；没认出来，罚被骗的人。星最少的也要罚。"],
      asks: [
        ["不会演戏怎么办？", "每句词都写好了，照着念就行。规则里还有五句，专门写给第一次演的人。"],
        ["能投到电视上演吗？", "能，把手机投到电视上当剧场，布景、音乐都在上面。"],
      ],
    },
    en: {
      title: "Drama Queens: read-aloud soap operas with a liar",
      about: `Read your lines off the phone. One of you is secretly the culprit, and everyone else points. ${over(SCENES.length)}+ soap opera scripts, no acting needed. Free, no app.`,
      steps: ["A few go on stage, each with a card only they can see. One of them is secretly the culprit.", "When it's your turn, your line lights up. Read it out.", "On three, everyone points at the culprit. Then stars for the acting.", "Caught, the culprit pays. Not caught, whoever they fooled pays. So does the actor with the fewest stars."],
      asks: [
        ["What if I can't act?", "Every line is written for you, so reading it out is enough. The rules have five tips for a first time on stage."],
        ["Can we put it on the TV?", "Yes. Mirror a phone to the TV and it becomes the theatre, with the sets and the music."],
      ],
    },
    like: ["undercover", "punchline", "superlatives"],
    some: { title: t("今晚演哪一出", "What's on tonight"), items: few(SCENES.filter((s) => s.level === "all"), 8).map((s) => s.title) },
  },

  postit: {
    zh: {
      title: `额头便利贴：举手机猜词、你比划我猜，${decks.length} 套题`,
      about: `手机举到额头上，大家看着词给提示，猜对低头，跳过仰头。也能分队只许比划，或者两个人面对面问是非题。${decks.length} 套题 ${heads} 多个词，免费，不用下载。`,
      steps: ["选一套词，手机给第一个人。", "把手机举到额头上，屏幕朝外，词会自己转正。", "其他人看着词给提示，可以说可以演，就是不能说出那个词。", "猜对了低头，想跳过就仰头。每人一轮，猜得最少的喝。"],
      asks: [
        ["你比划我猜怎么玩？", "开始前选「只比划」。分成几队，队友只能比划，谁说话那张就作废，一轮最多跳过三次，猜对最多的队赢。"],
        ["只有两个人能玩吗？", "能，选「面对面」。各看一眼对方头上的词，手机平放在两个人中间，轮流问只能答是或不是的问题，谁先说出自己头上是什么谁赢。有两部手机，扫个码，就各举一部在自己额头上。"],
        ["手机没反应怎么办？", "请旁边的人点屏幕：下半边算猜对，上半边算跳过。"],
        ["每人用自己的手机怎么玩？", "每个人额头上一张便利贴，别人都看得到，只有你看不到。轮流问是非题，看谁先猜出自己是谁。"],
      ],
    },
    en: {
      title: "Sticky Note: forehead guessing and charades",
      about: `Phone to your forehead while the room gives clues, charades in sides, or yes or no questions face to face. ${decks.length} decks, ${heads}+ words, free, no app.`,
      steps: ["Pick a deck, and give the phone to the first player.", "Hold it to your forehead, screen out. The word turns the right way up by itself.", "Everyone else gives clues. Talk or act it out, just don't say the word.", "Nod if you've got it, tip back to pass. One turn each, and the fewest right drinks."],
      asks: [
        ["Can we play charades with it?", "Yes. Pick Charades before you start and split into sides. Your side may only act the word out: if somebody talks, that word is void. Three passes a turn, and the side with the most right wins."],
        ["What can two people play?", "Face off. Each of you looks at the other's word, then the phone lies flat between you. Ask yes or no questions by turns, and whoever says their own word first wins. With two phones, one scans a code and you each hold one to your forehead."],
        ["What if the phone doesn't feel me nod?", "Let someone next to you tap the screen: the lower half for got it, the upper half to pass."],
        ["What happens when everyone uses their own phone?", "It becomes Who Am I: a note on every forehead that everyone sees except you, and you take turns asking yes or no questions."],
      ],
    },
    like: ["draw", "undercover", "tune"],
    some: { title: t("有这些词", "The decks"), items: decks.filter((deck) => deck.name.en !== "Spicy").map((deck) => deck.name) },
  },

  limbo: {
    zh: {
      title: "手机林波舞：测你往后仰了多少度",
      about: "手机贴在胸口往后仰，它测你仰了多少度，听声音就知道该再仰还是回来。横杆一轮比一轮低，不用真的杆子。{min} 到 {max} 人，免费，不用下载。",
      steps: ["先清出一块空地。手机竖着贴在胸口，屏幕朝外。", "往后仰，听声音：音往下掉是再仰一点，往上走是回来一点。", "到了横杆的角度，撑住一秒多就算过，手机传给下一个人。", "横杆每轮更低。没过的出局，最后剩下的人赢。"],
      asks: [
        ["安全吗？", "横杆低到 56° 以后，后面要站个人护着；一个人练，就在床或者沙发前面。腰背不舒服的别硬仰。"],
        ["老人、小孩、腰硬的能一起玩吗？", "能。开局前点一下他的小人，他的横杆就一直比别人高两格，每一杆少仰一截，能多玩几轮。"],
        ["有真的杆子怎么玩？", "两个人拉一根杆子或者绳子，手机放音乐、记分，裁判点谁过了。"],
        ["太简单，想更难？", "选「走过去」：先仰到横杆，再仰着往前走四步，手机贴在胸口数着，半路起来就碰杆。前面空出两米，后面站个人护着。"],
      ],
    },
    en: {
      title: "Limbo with a phone: it measures how far you lean",
      about: "Hold the phone to your chest and lean back: it measures the angle, and the bar drops every round. No pole needed. {min} to {max} players, free, no app.",
      steps: ["Clear some floor. Hold the phone upright on your chest, screen out.", "Lean back and listen: falling notes mean lower, rising notes mean come up a bit.", "Hold it at the bar's angle for a second and you're under. Pass the phone on.", "The bar drops every round. Miss it and you're out; the last one standing wins."],
      asks: [
        ["Is it safe?", "From the 56° bar on, have someone stand behind whoever leans. On your own, practise in front of a bed or a sofa. If your back complains, don't push it."],
        ["Can kids, grandparents and stiff backs join in?", "Yes. Tap their figure before the game and their bar stays two notches higher than everyone else's, so every bar asks less of them."],
        ["We have a real pole. Can we use it?", "Yes. Two people hold a pole or a rope, the phone plays the music and keeps score, and the judge taps who made it."],
        ["Too easy?", "Pick Walk under: lean back to the bar, then take four steps bent over backwards while the phone on your chest counts them. Come up on the way and you hit the bar. Clear two metres in front, with someone behind you."],
      ],
    },
    like: ["freeze", "dance", "wheel"],
  },

  prompts: {
    zh: {
      title: `我从来没有：${over(NEVER.length)} 多道题，还有谁最有可能`,
      about: `念一句「我曾经……」，做过的人喝。${over(NEVER.length)} 多句，还能切到「谁最有可能」，又有 ${over(LIKELY.length)} 多句。带爸妈小孩就开全家模式。{min} 到 {max} 人，免费。`,
      steps: ["念出卡片：我曾经……", "做过的人点一下自己的脸，喝一口。只有一个人做过，就请他讲讲。", "想换口味，切到「谁最有可能」，数到三一起指人。", "也能数手指：每人五根或者十根，喝一次弯一根，谁先弯完谁输。"],
      asks: [
        ["有适合全家的题吗？", "有。打开全家模式，题就是家里、小时候、过节、出门和上学上班这几类，也不用喝酒。"],
        ["有没有大胆一点的？", "有一类叫「辣」，成人题，选上才会出。"],
      ],
    },
    en: {
      title: `Never Have I Ever: ${over(NEVER.length)}+ cards, plus Most Likely To`,
      about: `Read “Never have I ever…”, and anyone who has, drinks. ${over(NEVER.length)}+ cards, ${over(LIKELY.length)}+ more for Most Likely To, and a family edition. One phone, {min} to {max} players, free.`,
      steps: ["Read the card out: Never have I ever…", "Anyone who has taps their face and drinks. If only one person has, they tell the story.", "For a change, switch to Most Likely To: on three, everyone points.", "Or count fingers: five or ten each, one down for every drink, and the first to run out loses."],
      asks: [
        ["Is there a version for the family?", "Yes. In Family mode the cards are about home, growing up, holidays, days out and school or work, and nobody has to drink."],
        ["Are there spicier ones?", "There's a Spicy category for adults. It's dealt only when you switch it on."],
      ],
    },
    like: ["truth", "superlatives", "rogue"],
    some: {
      title: t("卡片长这样", "What the cards are like"),
      items: [
        ...few(NEVER.filter((c) => (c.cat === "life" || c.cat === "awk") && !c.off), 5).map((c) => t(`我曾经${c.zh}`, `Never have I ever ${c.en}`)),
        ...few(LIKELY.filter((c) => c.cat === "life" && !c.off), 3).map((c) => t(`谁最有可能${c.zh}？`, `Who's most likely to ${c.en}?`)),
      ],
    },
  },

  euchre: {
    zh: {
      title: "尤克牌（Euchre）在线玩：跟朋友，或者跟电脑",
      about: "尤克牌网页版：四个人两队，每人五张牌，叫主、抢墩，先到 10 分赢。人不够电脑来坐，不会玩的话，轮到你时队友悄悄教你。免费，不用下载不用注册。",
      steps: ["四个人两队，对面是队友。每人五张牌。", "翻开一张牌，轮流说要不要让它的花色做主。都不要，就再转一圈叫别的花色。", "一人出一张，有同花色必须跟。最大的拿走这一墩，主牌压过别的牌。", "叫主的一队要拿到五墩里的三墩。先到 10 分的队赢。"],
      asks: [
        ["哪张牌最大？", "主牌的 J 最大，是大王；同颜色的另一张 J 排第二，是小王，也算主牌。再往下是 A、K、Q、10、9。"],
        ["怎么算分？", "叫主的一队拿三墩或四墩得 1 分，五墩全拿得 2 分，队友歇着自己一个人全拿得 4 分。不到三墩，对方得 2 分。"],
        ["第一次玩怎么学？", "直接开一局。轮到你时，队友会告诉你该出哪张、为什么。"],
      ],
    },
    en: {
      title: "Euchre online, free: friends or computer players",
      about: "Play euchre in the browser with friends, or with computers in the empty chairs. New to it? Your partner tells you what to play. Free, no app, no sign-up.",
      steps: ["Four players, two teams, your partner across from you. Five cards each.", "One card is turned up. Take its suit as trump, or pass. If nobody wants it, go round again and name another.", "Follow the suit that was led if you can. The highest card takes the trick, and trump beats everything else.", "The team that named trump needs three of the five tricks. First to 10 points wins."],
      asks: [
        ["What are the bowers?", "The jack of trump is the highest card, the right bower. The other jack of the same colour comes second, the left bower, and counts as trump too. Then ace, king, queen, 10 and 9."],
        ["How does the scoring work?", "For the team that named trump, three or four tricks is 1 point, all five is 2, and all five alone with your partner out is 4. Fewer than three and you're euchred: 2 points to the others."],
        ["Can I learn it here?", "Yes. Start a game against the computers, and on your turn your partner tells you what to play."],
      ],
    },
    like: ["trip", "tune", "undercover"],
  },

  dice: {
    zh: {
      title: "七八九：骰子喝酒游戏，骰子和公杯都在手机上",
      about: "七八九骰子玩法：掷到七往公杯里倒酒，八喝一半，九全喝，两个一点别人喝。手机就是骰子和酒杯，没有道具也能玩。{min} 到 {max} 人，免费，不用下载。",
      steps: ["中间是大家共用的一杯，轮流掷两颗骰子。", "掷到 7，往杯里倒酒，倒多少自己定；溢出来，自己喝光。", "掷到 8 喝一半，掷到 9 全喝。", "两个 1，点一个人喝光；别的对子，换个方向转。谁喝了谁接着掷。"],
      asks: [
        ["没有骰子和公杯能玩吗？", "能，都在手机上。轮到你喝，手机就是酒杯，像拿杯子一样往嘴边倒。满杯算 6 口，照着喝自己杯里的就行。"],
        ["对子怎么算？", "两个 1，你点一个人喝光。2+2、3+3、5+5、6+6，转的方向反过来。4+4 是 8，喝一半。"],
      ],
    },
    en: {
      title: "Seven Eight Nine: the dice drinking game",
      about: "How to play 7-8-9: a seven pours into the shared glass, eight drinks half, nine drinks it all. Dice and glass are on the phone. {min} to {max} players, free.",
      steps: ["One glass in the middle for everyone. Take turns throwing two dice.", "On a 7, pour into the glass, as much as you dare. Spill it and you drink it all.", "On an 8, drink half. On a 9, drink it all.", "Double ones: pick somebody to drink it all. Any other pair turns the order round. Whoever drank throws next."],
      asks: [
        ["Do we need dice, or a shared glass?", "No, both are on the phone. When it's your turn to drink, tip the phone like a glass. A full one counts as six sips, taken from your own."],
        ["What do doubles do?", "Double ones and you pick who drinks it all. 2+2, 3+3, 5+5 and 6+6 turn the order round. 4+4 is an eight, so drink half."],
      ],
    },
    like: ["rogue", "wheel", "king"],
  },

  freeze: {
    zh: {
      title: "木头人蹦迪：音乐一停不许动，手机能当裁判",
      about: "手机放音乐，大家跳，音乐突然一停，全变木头人。音乐自己会停，不用人按；没人想当裁判，就把手机立起来，让它看谁动了。{min} 到 {max} 人，小孩大人都能玩，免费。",
      steps: ["手机放音乐，大家跳。", "音乐会突然停。马上定住，你现在是木头。", "谁动了，拿手机的人就在屏幕上把谁推倒。", "从第二轮起，每轮多一个花样：定格造型、慢动作、假停。"],
      asks: [
        ["谁来按暂停？", "没有人，音乐自己停，谁也猜不到什么时候。"],
        ["谁当裁判？", "拿手机的人。没人想当，就点「手机当裁判」，把手机立起来对着大家，它自己看谁动了。画面只留在这部手机上，不上传。"],
      ],
    },
    en: {
      title: "Freeze Dance: the music stops, the phone judges",
      about: "The phone plays the music and stops it without warning. Freeze, or you're out. It can even be the judge. Kids and grown-ups, {min} to {max} players, free, no app.",
      steps: ["The phone plays the music. Everyone dances.", "It cuts out without warning. Freeze: you're wood now.", "Whoever holds the phone pushes over anyone who moved.", "From round two there's a new trick each time: strike a pose, slow motion, a fake stop."],
      asks: [
        ["Who stops the music?", "Nobody. It stops by itself, and nobody can tell when."],
        ["Who judges?", "Whoever holds the phone. If nobody wants to, tap Phone judges and stand it up facing everyone: it sees who moves. The picture stays on the phone and is never uploaded."],
      ],
    },
    like: ["spill", "limbo", "dance"],
  },

  wheel: {
    zh: {
      title: "命运转盘：聚会惩罚转盘，也能自己写",
      about: "轮到谁谁甩转盘，停在哪格就做哪格：真心话、全桌小游戏、管一整轮的规矩。六套现成的，玩过的格子会换成新的；也能自己写每一格。{min} 到 {max} 人，免费。",
      steps: ["挑一套现成的转盘，或者自己写。", "轮到谁，谁用手指把转盘甩起来。", "指针停在哪一格，就照那一格做。"],
      asks: [
        ["能自己做转盘吗？", "能，每一格自己写，做好了还能发给朋友。也可以选「大家来写」：手机传一圈，每人偷偷塞一格，转到了才知道是谁写的。"],
        ["一个转盘上有多少东西？", "摆出来的有 16 格，后面还有几十样：数七、逛三园、大小西瓜这些全桌小游戏，不许说「我」这样的规矩，还有要做的事。玩过一样，就换上一样新的。"],
        ["能不能作弊，慢慢拨到想要的那格？", "不行。轻轻一碰、慢慢拨都不算，要真的甩起来。"],
        ["有不喝酒的吗？", "有，清醒局、破冰和才艺秀一口酒都没有，输了就学一声猫叫、唱一句歌。"],
      ],
    },
    en: {
      title: "Spin the wheel for parties: ready made, or your own",
      about: "Fling the wheel, do what it lands on: a dare, a game for the whole table, a rule for a round. Six ready-made wheels, or write your own. {min} to {max} players, free.",
      steps: ["Pick a ready-made wheel, or write your own.", "On your turn, fling it with a finger.", "Do what the slice under the pointer says."],
      asks: [
        ["Can I make my own wheel?", "Yes. Write every slice, then send the wheel to friends. Or pass the phone round and let everyone sneak one in: whose it was comes out when the wheel stops on it."],
        ["How much is on one wheel?", "Sixteen slices at a time, and dozens more behind them: table games like Sevens and Big melon, rules like No saying I, and things to do. Once you've played one, a new one takes its place."],
        ["Can someone nudge it to the slice they want?", "No. A tap or a slow turn doesn't count, it has to be a real fling."],
        ["Is there one without drinking?", "Yes: Sober, Icebreaker and Showtime don't have a drop. Whoever loses meows like a cat or sings a line."],
      ],
    },
    like: ["truth", "rogue", "dice"],
    some: { title: t("转盘上的小游戏", "Some of the games on it"), items: PLAYS.filter((p) => p.kind === "game").slice(0, 16).map((p) => p.label) },
  },

  undercover: {
    zh: {
      title: "谁是卧底在线玩：一部手机发词，不用下载",
      about: `手机传一圈看词，卧底的词差一点点；轮流描述，一起投票把他找出来。${words} 多组词，也能自己出题。{min} 到 {max} 人，免费，不用下载不用注册。`,
      steps: ["手机传一圈，每人按住卡片看自己的词。大多数人的词一样，卧底的差一点点。", "轮流用一句话描述自己的词，不能说出词里的字。", "数三二一，一起指最可疑的人，被指最多的出局。平票就加赛一轮。", "卧底全部出局，平民赢；卧底人数追平平民，卧底赢。"],
      asks: [
        ["人多会不会玩很久？", "8 个人起默认玩快局：只说一圈，一起指一次，当场揭晓，12 个人大约 5 分钟，没人提前出局。想慢慢玩，发词前换成一轮抓一个的整局。"],
        ["放几个卧底合适？", "6 个人以内放 1 个，7 个人起放 2 个，10 个人以上玩整局放 3 个。发词前能改。"],
        ["卧底知道自己是卧底吗？", "不知道。每个人只看得到自己的词，要听别人怎么说，才猜得出自己是不是不一样的那个。"],
        ["白板是什么？", "没有词的人，跟卧底一伙。他出局的时候能猜一次平民的词，猜中就一个人赢。"],
      ],
    },
    en: {
      title: "Undercover: the imposter word game on one phone",
      about: `Everyone gets a secret word, and one person's is slightly different. Find them. ${words}+ word pairs, or write your own. One phone, {min} to {max} players, free, no app.`,
      steps: ["Pass the phone round. Everyone holds the card to see a word: most share the same one, the undercover's is a little off.", "Take turns describing your word in one sentence, without saying it.", "Three, two, one: everyone points at a suspect. Most fingers is out, and a tie means a run-off.", "All undercovers out and the civilians win. As many undercovers as civilians, and the undercovers win."],
      asks: [
        ["Is this the same as the imposter game?", "Nearly. There, the imposter gets no word at all. Here, the undercover gets one that's close to everyone else's and isn't told it's different. Add a blank and you have both: somebody with no word, who wins alone by guessing yours."],
        ["Does it drag on with a big group?", "From 8 players up it's a quick game unless you say otherwise: once round the table, everyone points once, and you see who it was. About 5 minutes with 12 people, and nobody is out early. The full game, one out each round, is a tap away."],
        ["How many undercovers should we have?", "One for up to 6 players, two from 7 up, three from 10 up in a full game. You can change it before the words are dealt."],
        ["Does the undercover know?", "No. You only ever see your own word, so everybody starts out wondering whether theirs is the odd one."],
      ],
    },
    like: ["straightface", "drama", "hide"],
    some: {
      title: t("几组词", "A few of the pairs"),
      items: few(BANKS.daily, 8).map(({ a, b }) => t(`${a.zh} / ${b.zh}`, `${a.en} / ${b.en}`)),
      tail: t(`一共 ${words} 多组，还有温哥华的和成人的。`, `There are ${words}+, with a Vancouver set and one for adults.`),
    },
  },

  shot: {
    zh: {
      title: "追着镜头跑：摆好动作追着手机入镜的团队拍照游戏",
      about: "对手给每人挑一个动作，再拿着手机到处走。全队摆着动作追着镜头跑，手机随时拍三张，没有倒数。{min} 到 {max} 人，一部手机就能玩，免费，照片不上传。",
      steps: ["分 2 到 4 队，每队 2 到 5 人。先把地上清空。", "轮到一队，对手给他们排好位置，每人挑一个动作。这一队有 10 秒记住。", "对手拿着手机，屏幕朝着他们，走 20 秒。全队摆着动作追着跑，手机随时拍，一共三张。", "看照片算分：入镜 1 分，动作对了再加 1 分，全队都对再加 3 分。拿不准的大家看照片定。"],
      asks: [
        ["照片会传到网上吗？", "不会。照片只在拍照的那部手机里，关掉页面就没了。想留就自己按存图。"],
        ["地方小能玩吗？", "能。开「原地版」，人站着不走，只有镜头左右转。"],
        ["手机怎么知道动作对不对？", "拍完以后手机在自己这里数人头、看胳膊的方向。拿不准的会标出来，大家看照片点一下就改。"],
        ["不想开摄像头行吗？", "行。手机只喊咔嚓，大家当场看谁对；也可以用系统相机拍了放进来。"],
      ],
    },
    en: {
      title: "In the Shot: a photo game that runs away",
      about: "The others pick your poses, then walk off with the camera. Hold them, run after it, get in the photo. {min} to {max} players, one phone, free.",
      steps: ["Make two to four squads of two to five, and clear the floor.", "When a squad is up, the others line them up and pick everybody a pose. The squad has 10 seconds to learn it.", "One of the others carries the phone around for 20 seconds, screen towards the squad. It takes three photos whenever it likes.", "Score each photo: one for being in it, one for the right pose, three more if the whole squad got both. If the phone isn't sure, you decide."],
      asks: [
        ["Do our photos go anywhere?", "No. They stay on the phone that took them and go when you close the page. There's a button if you want to keep one."],
        ["What if there isn't much room?", "Turn on On the spot. Nobody walks and only the camera turns."],
        ["How does it know who got the pose right?", "After the photo is taken, the phone counts people and looks at where their arms point. It says when it isn't sure, and you can change anything with a tap."],
        ["Can we play without the camera?", "Yes. The phone just clicks and the others judge on the spot, or you add photos from your own camera app."],
      ],
    },
    like: ["freeze", "topoff", "hide"],
  },

  saynext: {
    zh: {
      title: "接得上：成语接龙、叠词、首字母造句，引线烧完就输",
      about: "分两队，手机放中间，屏幕上一根引线在烧。说出下一个，拍一下手机，轮到对面。成语接龙、叠词、首字母造句三种题。{min} 到 {max} 人，一部手机就能玩，免费。",
      steps: ["分两队坐两边，手机放中间当话筒，点火。", "引线在谁那边，谁就大声接上，再拍一下手机。第一次 10 秒，越接越快，最短 4 秒。", "想点名就拍对面一个人的名字，这次只能由那个人接。", "觉得不对就喊不算，引线停住，大家来定。引线烧完在谁手里谁输这局，三局两胜。"],
      asks: [
        ["成语接龙要同一个字吗？", "默认同音也行，不管声调。想难一点，在设置里关掉同音。说的是不是成语有人不服，投票的时候可以查。"],
        ["首字母造句怎么玩？", "屏幕上出五个拼音首字母，像 s t y d s，说一句每个字都对上的话：上堂要抖擞。这种题时间多一倍。"],
        ["手机会听我说的对不对吗？", "不会，手机不录音。对不对由对面听，不服就全场投票。"],
        ["大家不在一起能玩吗？", "能。每人用自己的手机开一桌，开着语音说，轮到自己就拍自己的屏幕，还能投到电视上。"],
      ],
    },
    en: {
      title: "Say Next: a fast word game with a burning fuse",
      about: "Two teams, one phone, one fuse. Say the next word out loud and slap it over: Last Letter, Word Chain or Initials. {min} to {max} players, one phone, free.",
      steps: ["Split into two teams with the phone in the middle, and light the fuse.", "If it's on your side, say an answer out loud and slap the phone. You start with 10 seconds and it shrinks every time, down to 4.", "Want one person to sweat? Slap their name and only they may answer.", "Don't buy it? Stop the fuse and let everybody decide. If it burns out on your side you lose the round. Best of three."],
      asks: [
        ["What do you have to say?", "There are three kinds. In Last Letter each word starts with the letter the last one ended on. In Word Chain you reuse the second half: rainbow, bow tie, tie break. In Initials you get a few letters and make a sentence out of them."],
        ["Does the phone listen to us?", "No, nothing is recorded. The other team listens, and if they object the whole table votes."],
        ["Can we play from different places?", "Yes. Start a table, get on a call and slap your own screens. It works on a TV too."],
      ],
    },
    like: ["hangon", "passphrase", "prompts"],
  },

  strike: {
    zh: {
      title: "趁热打铁：打弹珠对战，最多 8 对 8，一部手机也能玩",
      about: "两座炉子，一条石道。按住屏幕打出烧红的铁珠，把铁饼撞进对面的炉子。五种玩法，一个人、两个人、{max} 个人都能开，扫码就进，不用下载，免费。",
      steps: ["按住屏幕就发射，手指到哪就打到哪。也可以左右倾斜手机来瞄准。", "珠子打空了就松手，从火里舀。等它烧白了再舀，打出去又快又重。", "把圆的「天」和方的「地」撞进对面的炉子，先进够的赢。", "人多就开一桌：每人用自己的手机扫码进来，分两边站，最多 8 对 8，空着的炉口由铺子里的人补上。"],
      asks: [
        ["一个人能玩吗？", "能。对手有三个：学徒、师傅、宗师。也能带着一队徒弟打 8 对 8。"],
        ["两个人只有一部手机呢？", "把手机平放在桌上，一人一头，按住自己那半边就打。"],
        ["五种玩法有什么不一样？", "抢天地是把铁饼撞进对面；推磨是两边对着推一块大磨盘；点灯是珠子碰到的灯归你，一分钟后灯多的赢；打年兽和五行是两边联手。"],
        ["大家不在一起能玩吗？", "能。手机和手机直接连，自己打的珠子马上就出去，不用等别人。连不上的那台走服务器，稍微慢一点。"],
      ],
    },
    en: {
      title: "Strike While Hot: a marble battle for up to 8 v 8",
      about: "Two forges and a stone lane. Fire red-hot beads and knock the iron into the other fire. Five ways to play, alone or up to {max} people, free, no app.",
      steps: ["Hold the screen to fire. The beads go where your finger is, or tilt the phone to aim.", "Out of beads? Let go to scoop more out of the fire. Wait until they glow white: they fly faster and hit harder.", "Knock Heaven, the round one, and Earth, the square one, into the other forge. First to enough goals wins.", "With a crowd, open a table: everyone scans in on their own phone and picks an end, up to 8 v 8. The house plays the spouts nobody stands at."],
      asks: [
        ["Can I play alone?", "Yes, against an apprentice, a smith or a master. Or lead a crew of them in an 8 v 8."],
        ["Two people and one phone?", "Lay it flat on the table, one of you at each end. Hold your own half to fire."],
        ["What are the five ways to play?", "Duel is iron into the other fire. Mill is one big stone pushed from both ends. In Lamps every lantern you hit is yours, most after a minute wins. In Nian and Five both ends work together."],
        ["Can we play from different homes?", "Yes. The phones talk straight to each other, and your own beads leave at once without waiting for anyone. A phone that can't be reached goes through the server, a touch slower."],
      ],
    },
    like: ["hangon", "spill", "crack"],
  },

  topoff: {
    zh: {
      title: "顶住了：手机当水杯顶在头上的接力游戏",
      about: "手机就是一杯水，平放在额头，不许扶，站起来走到终点，剩下的倒进自己队的桶。歪了就洒，桶更满的队赢。{min} 到 {max} 人，一部手机就能玩，免费。",
      steps: ["铺好垫子，清出大约 3 米的路。躺下，手机屏幕朝上平放在额头，手拿开。", "放稳以后手机数三下，喊「起！」。站起来，仰着头走到终点。", "歪了就洒，越歪越快。滴水声越急越危险。掉了、扶了、洒光了，这趟算 0。", "手碰到桌子，拿下手机点「到了」，一斜，水倒进自己队的桶。换下一个人，桶更满的队赢。"],
      asks: [
        ["要几部手机？", "一部就够，两队轮着来。每人有手机就开一桌，两队同时走，大屏上看两只桶。一个人也能玩，破自己的纪录。"],
        ["安全吗？", "地上要有垫子，路上别放东西，旁边站一个人护着。腰或脖子不舒服、怀孕、喝多了的人别躺着起，选「坐着起」或者当裁判。手机最好戴壳。"],
        ["走路会不会一直洒？", "走路的小颠簸不算。放稳那一刻的角度就是水平，偏得多了才洒。嫌难就选小杯。"],
      ],
    },
    en: {
      title: "Top It Off: a balance relay with your phone",
      about: "Your phone is a glass of water on your forehead. Get up, no hands, and pour what's left in your team's tub. {min} to {max} players, one phone, free.",
      steps: ["Put down a mat and clear about ten feet of floor. Lie down with the phone flat on your forehead, screen up, hands off.", "Once it's steady the phone counts three and says Up! Get to your feet and walk, face to the ceiling.", "Lean and it spills, faster the further you lean. Listen to the drips. Drop it, hold it or empty it and the trip is worth nothing.", "Touch the table, take the phone down, tap Made it and tip it over the tub. Next runner. The fuller tub wins."],
      asks: [
        ["How many phones?", "One is enough for a relay. With a phone each, start a table: both teams go at once and a TV can show the two tubs. You can also play alone against your own record."],
        ["Is it safe?", "Use a mat, keep the way clear and have someone walk alongside. With a bad back or neck, if you're pregnant or after a few drinks, start from a chair instead or be the referee. Keep a case on the phone."],
        ["Does every step spill it?", "No. Footsteps don't count, and however the phone lay when it settled is level. Lean well away from that and it runs. The small glass is the easiest."],
      ],
    },
    like: ["spill", "strike", "shot"],
  },

  crack: {
    zh: {
      title: "憋住别笑：忍笑挑战，手机当裁判，谁先笑谁输",
      about: "两个人对着手机坐好，其他人照提示来逗，谁先笑谁输，前置摄像头当裁判。画面不上传。{min} 到 {max} 人，一部手机就能玩，免费。",
      steps: ["手机立在桌上，两个人并排坐到镜头前，先板着脸三秒。", "其他人站到手机后面，照屏幕上的提示逗他们，每 15 秒换一条。", "头上的团子就是憋笑值，涨满算笑场。都没笑就对视 15 秒。", "赢的人守擂，下一个上来。连守三次封石头脸。"],
      asks: [
        ["摄像头的画面会传出去吗？", "不会。画面只在这部手机里看，不上传、不录音。笑场那一刻的照片只留在结束画面，要不要存由你自己按。"],
        ["手机冤枉人怎么办？", "笑场的那一刻会慢放，大家说没笑，就接着憋。说话、打哈欠、咳嗽不算笑。"],
        ["不想开摄像头能玩吗？", "能，找一个人当裁判，看到谁笑就点谁。"],
      ],
    },
    en: {
      title: "Don't Crack: a try not to laugh game, phone as judge",
      about: "Two people face the phone, the room tries to make them laugh, and the camera spots who goes first. Nothing is uploaded. {min} to {max} players, free.",
      steps: ["Stand the phone up. Two people sit side by side facing it and keep a straight face for three seconds.", "Everyone else stands behind the phone and does what it says. There's a new one every 15 seconds.", "The dumpling on each head shows how close they are. A full meter means they cracked. If nobody does, they stare at each other for 15 seconds.", "The winner keeps the chair and the next one sits down. Three in a row makes a Stone Face."],
      asks: [
        ["Does the camera picture go anywhere?", "No. It is looked at on this phone only: no upload, no sound. The photo of the moment somebody cracks stays on the last screen until you save it or leave."],
        ["What if the phone gets it wrong?", "It plays the moment back slowly. If the room says that was no laugh, the round goes on. Talking, yawning and coughing don't count."],
        ["Can we play without a camera?", "Yes. Pick somebody to judge, and they tap whoever laughs."],
      ],
    },
    like: ["straightface", "spill", "freeze"],
  },

  spill: {
    zh: {
      title: "端稳了：手机当碗的体感游戏，谁先洒谁输",
      about: "手机平放在掌心就是一碗快满出来的汤。音乐慢的时候动一点就洒，音乐快的时候去碰别人的手，最后一碗没洒的赢。{min} 到 {max} 人，不用下载，免费。",
      steps: ["每人用自己的手机进同一桌，点「端起来」，把手机平放在掌心。", "小火：音乐慢，动一点就洒，别动。", "大火：音乐快，可以快走，可以伸手去碰别人的手和小臂。不推人，不跑。", "洒了就出局，最后一碗没洒的赢。三局两胜。"],
      asks: [
        ["只有一部手机能玩吗？", "能，玩「传碗」：围着桌子传这碗汤，音乐停在谁手里，或者在谁手里洒了，就罚谁。两个人就能开。"],
        ["手机没反应怎么办？", "点「端起来」时手机会问能不能用动作感应，选允许。微信里拿不到，点右上角换到 Safari 或 Chrome 打开。"],
        ["会不会一走路就洒？", "不会。每部手机先量三秒自己的底噪，端平了慢慢走是够稳的；被人碰一下、手一抖才会洒。"],
      ],
    },
    en: {
      title: "Don't Spill: a motion party game for phones",
      about: "Your phone is a full bowl of soup. Hold still while the music is slow, bump the others when it is fast. Last full bowl wins. {min} to {max} players, free.",
      steps: ["Everyone joins the same table on their own phone, taps Pick it up and lays it flat on a palm.", "Simmer: the music is slow and one jolt spills it. Hold still.", "Boil: the music is fast. Walk, reach, and nudge other people's hands and forearms. No pushing, no running.", "Spill and you're out. The last full bowl wins the round, best of three."],
      asks: [
        ["Can we play with one phone?", "Yes, that's Pass the Bowl: send it round the table. If the music stops on you, or it spills on you, you pay. Two people are enough."],
        ["My phone doesn't react.", "It asks to use motion when you tap Pick it up: choose Allow. Inside WeChat it can't, so open the page in Safari or Chrome."],
        ["Does walking spill it?", "Not if you're careful. Each phone first measures its own noise for three seconds, and a level, steady walk is within the limit. A bump isn't."],
      ],
    },
    like: ["freeze", "topoff", "limbo"],
  },

  passphrase: {
    zh: {
      title: "接头暗号：特工主题的猜词对战，一个词加一个数字",
      about: `一栋楼 25 扇窗，窗后藏着红蓝两队的特工，只有队长知道谁是谁，他一次只能说一个词加一个数字。先找齐的赢，别敲到刺客。${countWords("zh")} 个中文词、${countWords("en")} 个英文词，{min} 到 {max} 人，免费。`,
      steps: ["分红蓝两队，每队一个队长。一栋楼 25 扇窗，每扇窗帘上写着一个词。", "只有队长看得到底牌。他说一个词加一个数字：「海边，3」就是有 3 个词跟海边有关。", "队员商量着敲窗。敲到自己人接着敲，敲到住户或对方的特工就换对方。", "先找齐自己特工的队赢。谁敲到刺客，整栋楼停电，那队当场输。"],
      asks: [
        ["几个人最好玩？", "6 到 8 个人，分两队。2 个人可以合作；3 个人可以合作，也可以两个队长对决，中间那个人两边都帮。"],
        ["要几部手机？", "一部就能玩：手机放桌子中间，两个队长扫一下码，底牌就在他们自己的手机上，队长想暗号的时候谁都不用转头。不扫也行，队长按住这一部看，松手就盖回去。人人都拿手机的话，整栋楼在每个人手里，还能投到电视上，有音乐有配音。"],
        ["有成人版吗？", `有，叫午夜场：整栋楼变成午夜旅馆，${PASS_WORDS.zh.night.length} 个中文词、${PASS_WORDS.en.night.length} 个英文词，都是约会、喝酒和床头那些事。默认关着，全家模式里不出现，都成年、都愿意才玩。`],
        ["能用英文词玩吗？", "能。开局选中文、英文，或者中英混合：每扇窗一种语言，两种各一半。界面是什么语言都行。"],
        ["暗号有什么规矩？", "只能是一个词，按意思来。中文不能有窗上词里的字，也不能用谐音；英文不能是窗上词的变形。手机会当场提醒，拿不准的由对方队长说了算。"],
      ],
    },
    en: {
      title: "Passphrase: a one-word clue spy game for two teams",
      about: `Twenty-five windows, agents hiding behind them, and one word to go on. Your captain knows who is who. ${countWords("en")} English words, {min} to {max} players, free, no app.`,
      steps: ["A red team and a blue, a captain each, and a building with twenty-five windows, a word on every blind.", 'Only the captains see the key. One word and one number: "Beach, 3" means three of your agents have to do with the beach.', "The team talks it over and knocks. Your own agent: go on. A neighbour or one of theirs: the turn goes over.", "The first team to find all its agents wins. Knock on the assassin's window and the lights go out: you lose on the spot."],
      asks: [
        ["How many people is best?", "Six to eight, in two teams. Two can play together; three can too, or be two captains with one agent guessing for both."],
        ["Do we need a phone each?", "One is enough. It lies on the table, and the two captains scan a code to get the key on their own phones, so nobody has to look away while they think. Or they hold a button on that one phone to see it. With a phone each, everyone has the building in hand, and it can go on a TV too, with a band and voices."],
        ["Is there an adult version?", `Yes, After dark: the building turns into a motel, and all the words are about dates, drinks and what happens after (${PASS_WORDS.en.night.length} in English). It is off until you turn it on, and never offered in family mode. Only for tables where everybody is an adult and wants to.`],
        ["Can we play in two languages?", "Yes: English words, Chinese words, or half and half. The buttons stay in each phone's own language."],
        ["What counts as a clue?", "One word, by its meaning. No form of a word on a blind and no compound with one inside. The phone checks as you type, and close calls go to the other captain."],
      ],
    },
    like: ["undercover", "draw", "postit"],
    some: {
      title: t("窗上的词", "Words on the blinds"),
      items: few(PASS_WORDS.zh.all, 8).map((w, i) => t(w, few(PASS_WORDS.en.all, 8)[i])),
      tail: t(`一共 ${countWords("zh")} 个，分日常、吃喝、玩乐、神话江湖、温哥华这些包。`, `${countWords("en")} of them, in sets: everyday, food, showbiz and sport, myths, Vancouver and more.`),
    },
  },

  straightface: {
    zh: {
      title: "一本正经：冷门词是什么意思，谁在瞎编",
      about: `一个没人听过的词，只有一个人的词典印了释义，别人都得现编，裁判来认谁是老实人。${CARDS.length} 个词：生僻字、方言、歇后语、中药名。{min} 到 {max} 人，免费。`,
      steps: ["每轮一个裁判，一个没人听过的词。", "其他人每人一本词典，只有一本印了释义，拿到它的是老实人。拿到空白的，现编一个。", "轮流上台，一本正经地解释。裁判可以追问，也可以给一个人贴问号。", "裁判落槌，说谁是老实人。被指到的人得分，不管他老不老实；指对了，裁判也得分。"],
      asks: [
        ["都是些什么词？", "中文的有生僻字、方言、成语典故、菜名来历、歇后语、中药名、老物件、粤语俚语，还有冷知识、动物和温哥华的。"],
        ["几个人最好玩？", "4 到 9 个人，3 个人也能开。一个人也行：三个人都说自己知道，只有一个没瞎编，你来当裁判，每天五个词。"],
      ],
    },
    en: {
      title: "In All Seriousness: the dictionary bluffing game",
      about: `One obscure word. One player has the real meaning, everyone else makes one up. Can the judge tell who's honest? ${CARDS.length} cards, {min} to {max} players, free, no app.`,
      steps: ["Each round has a judge, and a word nobody knows.", "Everyone else gets a dictionary. Only one has the meaning printed in it; the rest open a blank page and make one up.", "Take the stand in turn and explain it with a straight face. The judge may ask questions, and stick one question mark on a suspect.", "The judge names the honest one. Whoever is named scores, honest or not, and a judge who's right scores too."],
      asks: [
        ["What kind of words are they?", "Odd words, idioms, phobias, place names, slang and old jobs, with trivia, food, animals and a Vancouver set."],
        ["How many people is best?", "Four to nine, and three can play. On your own, you're the judge: three people swear they know, one really does, five words a day."],
      ],
    },
    like: ["passphrase", "crack", "punchline"],
  },

  tune: {
    zh: {
      title: "猜歌名：前奏一响就抢答，20 多张唱片",
      about: "挑一张唱片放上去，谁听出来就拍自己的团子，从四个歌名里点出对的，越早越值钱。KTV 必点、港乐、欧美、K-Pop 都有。一个人也能玩，免费。",
      steps: ["翻一翻，挑一张唱片，手机放桌子中间。", "歌响了，谁听出来就拍屏幕上自己的团子，唱片会停下。", "10 秒内，从四个歌名里点出对的。", "越早越值钱：唱针在外圈 3 分，中圈 2 分，里圈 1 分。答错喝一口，这首歌不能再抢。"],
      asks: [
        ["有哪些歌？", "二十多张唱片：人人会唱、KTV 必点、千禧金曲、港乐经典、爸妈金曲、欧美大热、K-Pop、日语和动漫、儿歌动画，还有歌手专场，两百位随你挑。"],
        ["「一人一首」怎么玩？", "三个人起。出一个题目，比如「今年单曲循环最多的一首」，手机传一圈，每人偷偷放一首。歌一响先抢歌名，答对的人再猜这首是谁放的：猜中加一分，没猜中，放歌的人加一分。最后有一张这桌人的歌单。"],
        ["一个人能玩吗？", "能。每天还有一张今日唱片，五首歌，全世界都一样，比比谁分高。"],
        ["没有网能玩吗？", "八音盒那张不用联网：生日快乐、茉莉花、欢乐颂。"],
      ],
    },
    en: {
      title: "Name That Tune online: hear it, slap, pick the title",
      about: "Know the song? Slap your dumpling and pick the title from four; sooner scores more. Pop, throwbacks, K-Pop, Mandopop, film and TV. Alone or with a room, free.",
      steps: ["Flip through the crate, put a record on, and leave the phone in the middle.", "Know the song? Slap your own dumpling on the screen, and the record stops.", "You have 10 seconds to pick the right one of four titles.", "Sooner is worth more: 3 points, then 2, then 1. Wrong is a sip, and you're out till the next song."],
      asks: [
        ["What songs are there?", "More than 20 records: pop hits, throwbacks from the 60s to the 90s, love songs, film and TV, K-Pop, J-Pop and anime, Mandopop and Cantopop. Or one singer all night, out of 200."],
        ["Can we play with our own songs?", "Yes: three or more of you, on the record called Our Mixtape. It asks for, say, your most-played song of the year; the phone goes round and everyone sneaks one in. Name the song first, then guess whose it is. At the end you have the whole table's playlist."],
        ["Can I play alone?", "Yes. There's a new Today's Record every day too: five songs, the same ones for everybody."],
        ["Does it work without internet?", "The Music Box record does. It plays tunes everyone knows by itself."],
      ],
    },
    like: ["dj", "draw", "postit"],
  },

  punchline: {
    zh: {
      title: "神回复：写最好笑的答案，全场投票",
      about: `每道题两个人偷偷写答案，亮出来不说是谁写的，其他人投票，票少的喝。${prompts} 多道题。一部手机传着写，或者投到电视上演。{min} 到 {max} 人，免费。`,
      steps: ["手机传一圈，每人偷偷写两道题。每道题有两个人写。", "答案一题一题亮出来，不说是谁写的。", "没写这题的人投票。票少的喝，拿走所有票就是神回复，再加分。", "最后一轮，所有人写同一道题，每人选三个最喜欢的。"],
      asks: [
        ["想不出来怎么办？", "掷骰子，有三句现成的可以挑，不过分数减半。"],
        ["能投到电视上吗？", "能，电视或电脑放整场演出，大家用自己的手机写和投票。"],
      ],
    },
    en: {
      title: "Punchline: write the funniest answer, then vote",
      about: `Two players answer the same prompt in secret, and everyone else votes for the funnier one. ${prompts}+ prompts. One phone or a big screen, {min} to {max} players, free.`,
      steps: ["The phone goes round, and everyone privately answers two prompts. Each prompt has two writers.", "The answers go up one prompt at a time, without names.", "Everyone who didn't write that one votes. Fewer votes drinks, and a clean sweep scores a bonus.", "In the last round everyone answers the same prompt and picks three favourites."],
      asks: [
        ["What if I can't think of anything?", "Throw the die for three stock answers. They score half."],
        ["Can we play it on the TV?", "Yes. A TV or a computer runs the whole show, while everyone writes and votes on their own phone."],
      ],
    },
    like: ["straightface", "draw", "superlatives"],
    some: { title: t("题目长这样", "A few of the prompts"), items: few(PUNCH_PROMPTS.filter((p) => p.in === "odd" || p.in === "work" || p.in === "home"), 8) },
  },

  draw: {
    zh: {
      title: "你画我猜网页版：一部手机就能玩",
      about: `三个词挑一个，一分钟画出来，谁猜中谁得分。${over(DRAW_WORDS.length)} 多个词分简单、中等、困难。一部手机传着玩，或者各用各的。{min} 到 {max} 人，免费，不用下载。`,
      steps: ["轮到的人掀开盖子，从三个词里点一个：简单 1 分，中等 2 分，困难 3 分。", "3、2、1，开始画。一分钟，不能说话，不能写字。", "谁猜中就点谁，画的人和猜中的人都得分。没人猜中，画的人喝。", "每人画一次算一圈。画完是一条下雨的霓虹街，挂着所有的画，能存成一张海报。"],
      asks: [
        ["画得很丑怎么办？", "画完一笔，手指停住不动，它会自己变直、变圆。两根手指一起点一下是撤销。"],
        ["朋友不在身边怎么玩？", "画给朋友猜：画好就是一条链接，发到微信里。朋友点开，看它一笔一笔亮起来，猜完画一幅发回来。"],
        ["一个人能玩吗？", "能，画给团子猜：六个词，每个 20 秒，它一边看一边猜。"],
      ],
    },
    en: {
      title: "Draw & Guess: a free drawing game in the browser",
      about: `Pick one of three words, draw it in a minute, and score if anyone gets it. ${over(DRAW_WORDS.length)}+ words, easy to hard. One phone or many, {min} to {max} players, free, no app.`,
      steps: ["The drawer lifts the lid and picks one of three words: easy is 1 point, medium 2, hard 3.", "Three, two, one, draw. One minute, no talking, no letters.", "Tap whoever guesses it, and you both score. Nobody? The drawer drinks.", "Once everyone has drawn, the drawings all hang in a neon street in the rain, and you can keep it as a poster."],
      asks: [
        ["What if I can't draw?", "Hold still at the end of a line, and it turns into a true line, circle or shape. Two fingers tapped together undo."],
        ["What if my friend isn't here?", "Draw for a friend: the drawing is a link you send. They watch it light up line by line, guess, and draw one back."],
        ["Can I play alone?", "Yes, draw for Dumpling: six words, 20 seconds each, and it guesses as you draw."],
      ],
    },
    like: ["punchline", "postit", "tune"],
    some: { title: t("要画的词", "Words to draw"), items: [1, 2, 3].flatMap((d) => few(DRAW_WORDS.filter((w) => w.d === d), 4)) },
  },

  dj: {
    zh: {
      title: "打碟：扫码点歌，电视放整首 MV",
      about: "电视或电脑打开 changle.ca/dj，大家扫码，在自己手机上点歌，电视一首接一首放整首 MV。没有电视，公用手机投屏也行。不用登录，免费。",
      steps: ["电视或电脑打开 changle.ca/dj。没有的话，拿一部公用手机投屏。", "大家用手机扫码进来，点一首，电视就放整首 MV。", "一首接一首，谁都能暂停、切歌。", "把表情往上一甩，它飞到电视上；大家一起甩满，全场沸腾。"],
      asks: [
        ["点歌要登录或者下载吗？", "都不用，扫码就能点。"],
        ["散场以后能留下什么？", "今晚放过的歌会压成一张唱片海报，每人存一张。"],
      ],
    },
    en: {
      title: "DJ Booth: scan in, pick a song, the TV plays it",
      about: "A jukebox for house parties: everyone scans in and picks songs on their own phone, and the TV plays the whole videos, one after another. No app, no sign-in.",
      steps: ["Open changle.ca/dj on a TV or a computer. No TV handy? Mirror a phone everyone shares.", "Everyone scans in. Tap a song, and the TV plays the whole video.", "They play one after another, and anyone can pause or skip.", "Flick a face up and it flies onto the TV. Fill the heat together and the whole stage goes off."],
      asks: [
        ["Do guests need an app, or to sign in?", "Neither. They scan the code and pick a song."],
        ["Do we get to keep the playlist?", "At the end of the night, the songs you played become one record poster for everyone to save."],
      ],
    },
    like: ["tune", "dance", "freeze"],
  },

  hide: {
    zh: {
      title: "藏在人群里：混进电脑路人，认出真人",
      about: "每人用自己的手机控制人群里的一个人，走得像电脑带的路人，别人就认不出你；认出对手就出拳。{min} 到 {max} 人都能玩，人不够电脑来补，电视上看全场。一个人能闯 32 关。免费。",
      steps: ["每人用自己的手机，控制人群里的一个人。", "走得像路人，别让人看出哪个是你。", "认出对手就出拳。打到路人，你会愣一下。", "淘汰挑战赛打 5 关，每关换一种玩法：混战、烫手团子、抢皇冠、木头人。"],
      asks: [
        ["一个人能玩吗？", "能，一台手机闯 32 关，越往后越难。"],
        ["人很多能一起玩吗？", "能，最多 15 个人。先一起走一关木头人，前 8 名过关；出局的人混在路人里当捣蛋鬼，骗到最多拳的还能复活。"],
        ["每天有新的吗？", "有。「今日一关」每天换一个，所有人都一样，过了可以把时间发给朋友，看谁更快。"],
        ["看电视会不会看出谁是真人？", "不会。电视上看得到整个人群，不标出谁是真人。"],
      ],
    },
    en: {
      title: "Hide in the Crowd: blend in, spot the real players",
      about: "Steer one person in a crowd of computer-run passers-by. Blend in, spot a rival, punch. {min} to {max} on their own phones, or 32 levels alone. Free, no app.",
      steps: ["Everyone steers one person in the crowd from their own phone.", "Walk like a passer-by, so nobody can tell which one is you.", "Spot a rival and punch. Hit a passer-by and you're stunned.", "The Gauntlet has five stages, each a different game: a brawl, a hot dumpling, a crown to grab, statues."],
      asks: [
        ["Can I play alone?", "Yes. On one phone there are 32 levels, harder as you go."],
        ["Can a big group play?", "Up to 15. Everyone walks Statues first and eight go on; whoever's out tricks them from the crowd, and the best trickster comes back."],
        ["Is there something new every day?", "Yes. Today's level changes every day and is the same for everyone. Send a friend your time to beat."],
        ["Does the TV give people away?", "No. It shows the whole crowd, and never marks who's human."],
      ],
    },
    like: ["undercover", "saynext", "trip"],
  },

  dance: {
    zh: {
      title: "一起跳：跟着 3D 老师跳热歌，一台手机就行",
      about: "电视或电脑当舞台，3D 老师先一段一段教，再跟着音乐一起跳，手里的手机知道你有没有踩在拍子上。没有电视，手机立起来用摄像头打分。零基础也能跳完一首。免费。",
      steps: ["电视或电脑当舞台，大家用手机扫码进来。只有一台手机，把它立起来就行。", "3D 老师先一段一段教动作。", "音乐响起，大家跟着跳，手机看你踩没踩在拍子上。", "跳完亮星星，看谁最多。"],
      asks: [
        ["没有电视能玩吗？", "能。手机立起来，摄像头给你打分。"],
        ["没跳过舞能玩吗？", "能，每一段都先教再跳。先从练习舞开始，再跳热歌。"],
      ],
    },
    en: {
      title: "Dance Along: a 3D coach, and your phone keeps score",
      about: "A 3D coach teaches a few easy moves, then everyone dances while the phone in your hand checks you're on the beat. On the TV, or just one phone. Free, no app.",
      steps: ["A TV or computer is the stage, and everyone scans in. Just the one phone? Stand it up.", "A 3D coach teaches the moves, a few at a time.", "The music starts and everyone dances. Your phone feels whether you're on the beat.", "Then come the stars. Who has the most?"],
      asks: [
        ["Can we play without a TV?", "Yes. Stand a phone up, and its camera scores you."],
        ["What if I've never danced?", "Every part is taught before you dance it. Start with a practice dance, then try a hit song."],
      ],
    },
    like: ["freeze", "spill", "limbo"],
  },

  hangon: {
    zh: {
      title: "抓紧了：1 到 6 人一起往上爬的合作游戏",
      about: "每人是一个糯米团，只有两只手：按住就抓，松开就放，全队都爬到顶才算过关。48 关，电视放画面，手机当手柄；没有电视也能玩。{min} 到 {max} 人，免费。",
      steps: ["电视或电脑放画面，大家扫码，手机就是手柄。没有电视，各用各的手机看。", "按住就抓，松开就放，摇杆管身体往哪边荡。", "拉着队友荡过去，或者把他丢过去。", "全队都到顶才过关。摔下去，会在存档点回来。"],
      asks: [
        ["一个人能玩吗？", "能，1 到 6 个人都行。"],
        ["除了合作还能怎么玩？", "开局前能选「比谁先」，先到顶的赢；或者「坐不住」，摔了不复活，最后还挂着的人赢。"],
      ],
    },
    en: {
      title: "Hang On: a co-op climbing game for 1 to 6",
      about: "Two arms and no jump: hold to grab, let go to drop, and get the whole team to the top. 48 levels, {min} to {max} players, phones as controllers. Free, no app.",
      steps: ["The game shows on a TV or computer, and phones are the controllers. No TV? Everyone plays on their own screen.", "Hold a button to grab, let go to drop. The stick swings your body.", "Swing a teammate across, or throw one.", "The whole team has to reach the top. Fall, and you come back at the last checkpoint."],
      asks: [
        ["Can I play alone?", "Yes, it works for 1 to 6 players."],
        ["Is it always co-op?", "No. Before you start you can pick Race, where the first to the top wins, or Last one hanging, with no second chances."],
      ],
    },
    like: ["strike", "hide", "dance"],
  },
};

/** How many can play is the registry's to say ({min}, {max}). */
export const FOUND = Object.fromEntries(
  Object.entries(WORDS).map(([id, f]) => {
    const g = GAME_BY_ID[id as GameId];
    const said = (lang: Lang) => ({ ...f[lang], about: f[lang].about.replace("{min}", `${g.minPlayers}`).replace("{max}", `${g.maxPlayers}`) });
    return [id, { ...f, zh: said("zh"), en: said("en") }];
  }),
) as typeof WORDS;

/** The pages that aren't a game's: a title, what a result says under it, and on a tool's page what people ask. */
export const PAGES: Record<string, Record<Lang, { title: string; about: string; asks?: [string, string][] }>> = {
  "/": {
    zh: { title: "聚会游戏：一部手机就能玩，免费不用下载", about: "谁是卧底、真心话大冒险、国王游戏、你画我猜……{n} 个聚会游戏，一部手机传着玩，也能各用各的手机，还能投到电视上。中文英文都有，不用下载，不用注册。" },
    en: { title: "Free party games for one phone, or everyone's", about: "{n} party games in your browser: Truth or Dare, Undercover, King's Game, Draw & Guess and more. One phone, everyone's own, or the TV. No app, no sign-up." },
  },
  "/tools": {
    zh: { title: "生活小工具：单价、汇率、世界时间、AA 记账", about: "哪个更划算、加元人民币汇率、温哥华和北京的时差、一起出去玩怎么 AA，还有今天吃什么。打开网页就能用，免费，不用下载。" },
    en: { title: "Everyday tools: unit price, currency, time zones", about: "Which is the better buy, what it costs in your money, what time it is there, who owes whom, and what to eat tonight. Free, in the browser, nothing to install." },
  },
  // (the sums are checked against the tools' own: tests/found.test.ts)
  "/tools/price": {
    zh: {
      title: "单价计算器：两样东西哪个更划算，磅、公斤、斤",
      about: "照着价签打数字，马上知道买哪个、省多少。磅、公斤、斤、每 100 克、每升都能比；常买的记一次价，下次看到特价就知道是不是真便宜。免费，不用下载。",
      asks: [
        ["一磅是多少公斤、多少斤？", "1 磅是 0.4536 公斤，也就是 0.907 斤。反过来，1 公斤是 2.205 磅，1 斤是 1.102 磅。"],
        ["每磅的价钱怎么换成每公斤？", "乘以 2.205。$4.99 一磅，就是 $11.00 一公斤。"],
        ["每 100 克的价钱怎么换成每磅？", "乘以 4.536。$1.29 每 100 克，就是 $5.85 一磅。"],
        ["大包装一定更划算吗？", "不一定，有时候小的单价反而低。把两张价签的价钱和分量打进去，看一眼就知道。"],
      ],
    },
    en: {
      title: "Unit price calculator: which is the better buy?",
      about: "Type two price tags and see which is cheaper, and by how much. Per lb, kg, 100 g, litre or item. Note what you usually pay, and spot a real sale. Free.",
      asks: [
        ["How do I turn a price per pound into a price per kilogram?", "Multiply by 2.205. $4.99 a pound is $11.00 a kilogram."],
        ["And a price per 100 grams into a price per pound?", "Multiply by 4.536. $1.29 per 100 g is $5.85 a pound."],
        ["Is the bigger pack always cheaper?", "No. Sometimes the small one costs less for the same amount. Type in both tags, price and size, and you'll see at a glance."],
        ["What is a jin?", "The pound of a Chinese market: 500 grams, or 1.102 lb."],
      ],
    },
  },
  "/tools/currency": {
    zh: {
      title: "汇率换算：加元、人民币、美元，能加税和小费",
      about: "加元、人民币、美元、港元一起换算，实时汇率；能把税和小费加进去，也能看一年的走势。打开就能用，免费。",
      asks: [
        ["刷卡、换汇为什么和这里不一样？", "这里是市场中间价。银行和换汇的店会加一点差价，信用卡在外币消费上一般再收一笔手续费，加拿大的卡常见的是 2.5%。"],
        ["BC 买东西要加多少税？", "大多数东西加 12%：5% 的 GST 和 7% 的 PST。餐馆的饭菜只加 5%，酒另算。点「税和小费」，自动帮你加上。"],
        ["小费按税前还是税后算？", "一般按税前的价钱算，这里也是。"],
      ],
    },
    en: {
      title: "Currency converter with tax and tip: CAD, USD, CNY",
      about: "Canadian and US dollars, yuan, Hong Kong dollars and more at live rates. Add tax and tip to see what you'll really pay, and look back over a year. Free.",
      asks: [
        ["Why does my card or the bank give a different rate?", "This is the mid-market rate. Banks and exchange shops add a margin, and most credit cards charge a fee on top for foreign currency, often 2.5% on a Canadian one."],
        ["How much tax is there in B.C.?", "12% on most things: 5% GST and 7% PST. Restaurant meals are 5%, and alcohol is taxed differently. Tap Tax and tip, and it's added for you."],
        ["Is the tip worked out before or after tax?", "Before tax, as is usual, and that's how it's done here."],
      ],
    },
  },
  "/tools/clock": {
    zh: {
      title: "世界时间：温哥华和北京时差，找大家都醒着的时间",
      about: "每个城市一扇窗，看得到那边的时间、天气和灯。拖一下，全世界一起转；一键找出大家都醒着的时间，还能发给朋友投票。免费。",
      asks: [
        ["温哥华和北京差几个小时？", "15 个小时，全年都一样：温哥华早上 9 点，是北京第二天的零点。BC 从 2026 年 11 月起不再调回冬令时，写着「冬天差 16 个小时」的是以前的说法。"],
        ["温哥华和多伦多差几个小时？", "冬天 2 个小时，夏天 3 个小时，多伦多早。安大略还在换夏令时，BC 不换了。"],
        ["手机上的温哥华时间怎么慢了一个小时？", "旧一点的手机还以为 BC 冬天会把钟调回去，更新一下系统就好。这一页已经按新的算。"],
      ],
    },
    en: {
      title: "World clock and meeting planner: Vancouver, Beijing…",
      about: "A window on every city's time, weather and lights. Drag to turn the whole world, find the hours when everyone is awake, and let friends vote on one. Free.",
      asks: [
        ["What's the time difference between Vancouver and Beijing?", "15 hours, all year round: 9 in the morning in Vancouver is midnight in Beijing, where the next day begins. B.C. stopped setting its clocks back in November 2026, so a page that says 16 hours in winter is out of date."],
        ["And between Vancouver and Toronto?", "2 hours in winter and 3 in summer, with Toronto ahead. Ontario still changes its clocks, B.C. no longer does."],
        ["Why is my phone an hour behind in winter?", "An older phone still expects B.C. to set its clocks back. An update to the phone puts it right, and this page has it right already."],
      ],
    },
  },
  "/split": {
    zh: { title: "两清：一起出去玩怎么 AA，最少几笔转账", about: "谁付的都记一笔，最后用最少几笔转账两清。不用下载，不用注册，一天记几笔都行，Splitwise 的账本能整本搬过来。" },
    en: { title: "Split bills with friends: no sign-up, no daily limit", about: "Note who paid for what, and settle up in the fewest transfers. No app, no sign-up, as many entries a day as you like, and Splitwise groups can move in. Free." },
  },
  "/nye": {
    zh: { title: "跨年倒计时：电视大屏倒数、放烟花、今晚玩什么", about: "点一下天空，放一朵烟花。今晚玩的游戏已经挑好，零点在电视上一起倒数。打开网页就行，免费。" },
    en: { title: "New Year's Eve countdown for the TV, and party games", about: "Tap the sky for fireworks, pick tonight's games, and count down to midnight together on the big screen. In the browser, free." },
  },
  "/cny": {
    zh: { title: "年夜饭玩什么：过年全家游戏、放鞭炮、除夕倒计时", about: "点一下，放一挂鞭炮，接住红包看看写了什么。年夜饭的游戏已经挑好，老人小孩都能玩，零点在电视上一起倒数。免费。" },
    en: { title: "Lunar New Year 2027: family games and a countdown", about: "Light the firecrackers, catch a red envelope, and play games picked for the family dinner. Then count down to midnight together on the TV. Free." },
  },
  "/games/nianhui": {
    zh: { title: "年会游戏、团建游戏：手机和大屏就能玩", about: "公司年会、团建、聚餐玩什么：一部手机或者一块大屏就能开，不用下载，不用注册，十几二十个人一起玩。每个游戏怎么玩，都写在这一页。" },
    en: { title: "Office party and team building games, no app", about: "Games for the office party or a team day: one phone or one big screen, nothing to install, and a whole room playing together. How each one goes is on this page." },
  },
  "/games/family": {
    zh: { title: "全家一起玩的游戏：过年、周末、家庭聚会", about: "老人小孩都能玩，没有喝酒，不用看说明，一部手机打开就开始。每个游戏怎么玩，都写在这一页。免费，不用下载。" },
    en: { title: "Family party games for all ages, on one phone", about: "For grandparents and kids alike: no drinking, no rules to read first, and one phone is enough. How each game goes is on this page. Free, no app." },
  },
  "/games/drinking": {
    zh: { title: "酒桌游戏、喝酒游戏：一部手机就能玩", about: "朋友喝一杯的时候玩什么：真心话大冒险、国王游戏、十三张、七八九、转盘。一部手机传着玩，罚什么可以自己定。每个怎么玩，都写在这一页。" },
    en: { title: "Drinking games on one phone, no cards or dice", about: "Truth or Dare, King's Game, a Kings Cup style deck, 7-8-9 dice and a wheel, all on one phone. Swap the drink for a penalty of your own. How each one goes." },
  },
  "/games/icebreaker": {
    zh: { title: "破冰游戏：第一次见面也不尴尬", about: "新同学、新同事、第一次见面玩什么：几分钟就熟起来，谁都能接得上。一部手机就够，每个怎么玩，都写在这一页。免费，不用下载。" },
    en: { title: "Icebreaker games for new groups, on one phone", about: "First meetings, new classmates, new teammates: a few minutes and everyone's talking. One phone is enough, and how each one goes is on this page. Free, no app." },
  },
};

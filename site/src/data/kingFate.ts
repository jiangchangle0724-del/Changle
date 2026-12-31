/*
 * King's Game, 天意: orders that don't say what they are until the ones called have been found. Then two or three
 * reels turn on every screen, and what they stop at is the order: "3号学恐龙打电话请假，激动得要哭。" Twelve of them
 * come out some two and a half thousand ways, so a king can give one again and it's another one.
 *
 * `tease` is what the king's card says, and the edict till they're found; `order` is what it turns out to be, with
 * {x} {y} {z} for the reels. Whatever the reels stop at has to make sense and stay within its heat (kingHot.ts says
 * how far that is): tests/king.test.ts reads every one of them out.
 */
import type { Heat } from "./kingKit";

type Reel = readonly (readonly [zh: string, en: string])[];
export type FateRow = { id: string; heat: Heat; toy: string; tease: readonly [string, string]; order: readonly [string, string]; reels: readonly Reel[] };

export const FATE: FateRow[] = [
  /* ————————————————————— 温和 ————————————————————— */
  {
    id: "f-act",
    heat: 1,
    toy: "wheel",
    tease: ["{a}号听天由命当演员：学谁、做什么、怎么做，转出来才知道。", "No. {a} is an actor. As who, doing what, and how? Spin and see."],
    order: ["{a}号学{x}{y}，{z}。", "Like {x}, No. {a} {y}, {z}."],
    reels: [
      [["猫", "a cat"], ["机器人", "a robot"], ["皇帝", "an emperor"], ["恐龙", "a dinosaur"], ["外星人", "an alien"], ["健身教练", "a gym coach"], ["新闻主播", "a newsreader"], ["百岁老人", "a very old person"]],
      [["自我介绍", "introduces themselves"], ["点外卖", "orders takeout"], ["卖桌上的东西", "sells something on the table"], ["唱生日歌", "sings the birthday song"], ["介绍国王", "introduces the king"], ["打电话请假", "calls in sick"], ["找手机", "looks for their phone"]],
      [["全程慢动作", "all in slow motion"], ["越来越快", "faster and faster"], ["不许笑", "without laughing"], ["一边跳舞", "while dancing"], ["小声得像说秘密", "in a tiny voice"], ["激动得要哭", "nearly in tears"]],
    ],
  },
  {
    id: "f-draw",
    heat: 1,
    toy: "draw",
    tease: ["{a}号听天由命画一张画，{b}号来猜：画什么、怎么画，转出来才知道。", "No. {a} draws and No. {b} guesses. What, and how? Spin and see."],
    order: ["{a}号{x}画{y}，{b}号来猜。", "No. {a} draws {y} {x}. No. {b} guesses what it is."],
    reels: [
      [["闭着眼睛", "with their eyes closed"], ["用不常用的那只手", "with their other hand"], ["十秒之内", "in ten seconds"], ["一笔不断地", "without lifting the pen"], ["把纸顶在头上", "with the paper on their head"], ["用两只手握着笔", "with both hands on the pen"]],
      [["一种动物", "an animal"], ["一道菜", "a dish"], ["一部电影", "a movie"], ["一个国家", "a country"], ["一种运动", "a sport"], ["这桌的一个人", "someone at this table"]],
    ],
  },
  {
    id: "f-praise",
    heat: 1,
    toy: "megaphone",
    tease: ["{a}号听天由命夸{b}号：夸哪里、怎么夸，转出来才知道。", "No. {a} praises No. {b}. For what, and how? Spin and see."],
    order: ["{a}号{x}夸{b}号的{y}，{z}。", "No. {a} praises No. {b}'s {y} {x}, {z}."],
    reels: [
      [["用一首诗", "in a poem"], ["用说唱", "in a rap"], ["像拍广告一样", "like a commercial"], ["像播新闻一样", "like the news"], ["用唱的", "in a song"], ["像古人一样", "like a medieval knight"]],
      [["发型", "hair"], ["笑声", "laugh"], ["衣服", "clothes"], ["名字", "name"], ["眼睛", "eyes"], ["胃口", "appetite"], ["手机壳", "phone case"]],
      [["夸满十秒", "for ten seconds"], ["夸三句", "in three lines"], ["夸到他笑", "until they laugh"], ["一句比一句夸张", "bigger every time"], ["不许笑", "without laughing"]],
    ],
  },

  /* ————————————————————— 辣 ————————————————————— */
  {
    id: "f-voice",
    heat: 2,
    toy: "mic",
    tease: ["{a}号听天由命对{b}号说话：用什么声音、说什么、怎么说，转出来才知道。", "No. {a} talks to No. {b}. In what voice, and saying what? Spin and see."],
    order: ["{a}号用{x}的声音向{b}号{y}，{z}。", "In the voice of {x}, No. {a} {y} No. {b}, {z}."],
    reels: [
      [["播音员", "a newsreader"], ["机器人", "a robot"], ["霸道总裁", "a bossy millionaire"], ["导航", "a GPS"], ["古代大侠", "a hero in an old movie"], ["刚睡醒的人", "someone half asleep"], ["菜市场老板", "a market seller"]],
      [["表白", "confesses their love to"], ["求婚", "proposes to"], ["道歉", "says sorry to"], ["撒娇", "acts cute with"], ["吹牛", "brags to"], ["诉苦", "complains to"], ["推销自己", "tries to sell themselves to"]],
      [["三句话说完", "in three sentences"], ["一边转圈", "while turning around"], ["说完鞠一躬", "with a bow at the end"], ["一句比一句小声", "quieter with every line"], ["不许笑", "without laughing"], ["说到他脸红", "until they blush"]],
    ],
  },
  {
    id: "f-pair",
    heat: 2,
    toy: "crack",
    tease: ["{a}号和{b}号听天由命合体：怎么连着、做什么，转出来才知道。", "Nos. {a} and {b} become a team. Joined how, and doing what? Spin and see."],
    order: ["{a}号和{b}号{x}，{y}，一起{z}。", "Nos. {a} and {b}, {x} and {y}, {z}."],
    reels: [
      [["手牵着手", "hand in hand"], ["背靠着背", "back to back"], ["勾着小拇指", "little fingers locked"], ["额头碰额头", "forehead to forehead"], ["勾肩搭背", "arms around each other"]],
      [["闭着眼睛", "with closed eyes"], ["单脚站着", "on one foot"], ["半蹲着", "half squatting"], ["踮着脚", "on tiptoe"], ["全程慢动作", "in slow motion"]],
      [["唱一段副歌", "sing a chorus"], ["数到二十", "count to twenty"], ["转三圈", "turn around three times"], ["给国王喊加油", "cheer for the king"], ["绕桌子走一圈", "go once around the table"], ["说一段祝福", "make a little speech"]],
    ],
  },
  {
    id: "f-boss",
    heat: 2,
    toy: "king",
    tease: ["到下一个国王出现之前，{a}号听天由命伺候{b}号：当什么、怎么当，转出来才知道。", "Until the next king, No. {a} works for No. {b}. As what, and how? Spin and see."],
    order: ["到下一个国王出现之前，{a}号当{b}号的{x}，{y}。", "Until the next king, No. {a} is No. {b}'s {x}, {y}."],
    reels: [
      [["管家", "butler"], ["保镖", "bodyguard"], ["头号粉丝", "biggest fan"], ["翻译", "translator"], ["影子", "shadow"], ["经纪人", "manager"]],
      [["每句话都要鞠躬", "bowing with every sentence"], ["说话只能用唱的", "and may only sing"], ["开口就叫陛下", "calling them “Your Majesty”"], ["一步都不许离开", "and never leaves their side"], ["他笑就要鼓掌", "clapping whenever they laugh"], ["只能小声说话", "and may only whisper"]],
    ],
  },

  /* ————————————————————— 特辣 ————————————————————— */
  {
    id: "f-touch",
    heat: 3,
    toy: "fire",
    tease: ["{a}号对{b}号听天由命：做什么、碰哪里、多久，转出来才知道。", "No. {a} does something to No. {b}. What, where, and for how long? Spin and see."],
    order: ["{a}号{x}{b}号的{y}，{z}。", "No. {a} {x} No. {b}'s {y} {z}."],
    reels: [
      [["亲", "kisses"], ["轻轻咬", "gently bites"], ["舔", "licks"], ["慢慢摸", "slowly strokes"], ["闻", "smells"], ["用鼻尖蹭", "rubs their nose on"], ["用嘴唇碰", "touches their lips to"], ["用一根手指划", "runs one finger over"]],
      [["耳垂", "earlobe"], ["手心", "palm"], ["手腕", "wrist"], ["脖子", "neck"], ["锁骨", "collarbone"], ["脸颊", "cheek"], ["指尖", "fingertips"], ["额头", "forehead"], ["肩膀", "shoulder"]],
      [["三秒", "for three seconds"], ["五秒", "for five seconds"], ["十秒", "for ten seconds"], ["连着三下", "three times"], ["全程慢动作", "in slow motion"], ["国王喊停才停", "until the king says stop"], ["眼睛不许离开他", "looking them in the eye"]],
    ],
  },
  {
    id: "f-dance",
    heat: 3,
    toy: "dance",
    tease: ["{a}号和{b}号听天由命跳一支舞：什么舞、怎么跳、怎么收尾，转出来才知道。", "Nos. {a} and {b} dance. Which dance, how, and how does it end? Spin and see."],
    order: ["{a}号和{b}号{x}跳{y}，{z}。", "Nos. {a} and {b} do {y}, {x}, {z}."],
    reels: [
      [["脸贴着脸", "cheek to cheek"], ["背靠着背", "back to back"], ["额头顶着额头", "forehead to forehead"], ["闭着眼睛", "eyes closed"], ["十指相扣", "fingers laced"], ["腰贴着腰", "hip to hip"], ["用慢动作", "in slow motion"]],
      [["慢舞", "a slow dance"], ["探戈", "a tango"], ["机器人舞", "the robot"], ["肚皮舞", "a belly dance"], ["广场舞", "a park line dance"], ["恰恰", "a cha-cha"], ["芭蕾", "a ballet"], ["没有钢管的钢管舞", "a pole dance with no pole"]],
      [["跳十秒", "for ten seconds"], ["跳二十秒", "for twenty seconds"], ["跳到国王喊停", "until the king says stop"], ["最后亲一下脸", "and end with a cheek kiss"], ["最后抱在一起", "and end in a hug"], ["最后定住五秒", "and freeze for five seconds"]],
    ],
  },
  {
    id: "f-scene",
    heat: 3,
    toy: "drama",
    tease: ["{a}号和{b}号听天由命演一场戏：演谁、在哪里、怎么演，转出来才知道。", "Nos. {a} and {b} act out a scene. Who, where and how? Spin and see."],
    order: ["{a}号和{b}号演{x}，在{y}，{z}。", "Nos. {a} and {b} play {x} {y}, {z}."],
    reels: [
      [["刚分手的恋人", "two exes"], ["新婚夫妻", "newlyweds"], ["第一次约会的人", "two people on a first date"], ["偷偷约会的人", "secret lovers"], ["失散多年的初恋", "long-lost first loves"], ["互相暗恋的同事", "coworkers in love"], ["正在吵架的情侣", "a couple in a fight"]],
      [["电梯里", "in an elevator"], ["大雨里", "in the rain"], ["别人的婚礼上", "at someone else's wedding"], ["机场", "at the airport"], ["医院里", "in a hospital"], ["末班车上", "on the last bus"], ["酒店大堂", "in a hotel lobby"], ["超市里", "in a supermarket"]],
      [["一句话都不许说", "without a word"], ["只能用唱的", "singing every line"], ["全程慢动作", "all in slow motion"], ["最后要亲一下", "ending with a kiss"], ["最后抱在一起哭", "ending in tears and a hug"], ["只能小声说", "only whispering"], ["只能三个字三个字说", "three words at a time"]],
    ],
  },
  {
    id: "f-truth",
    heat: 3,
    toy: "truth",
    tease: ["{a}号听天由命说真话：说哪一次、怎么说，转出来才知道。", "No. {a} tells the truth. About what, and how? Spin and see."],
    order: ["{a}号说说自己{x}的一次{y}，{z}。", "No. {a} tells us about their {x} {y}, {z}."],
    reels: [
      [["最疯狂", "wildest"], ["最尴尬", "most awkward"], ["最浪漫", "most romantic"], ["最短", "shortest"], ["最意外", "most unexpected"], ["最好笑", "funniest"], ["最难忘", "most unforgettable"]],
      [["接吻", "kiss"], ["约会", "date"], ["表白", "“I like you” moment"], ["分手", "breakup"], ["心动", "crush"], ["旅途艳遇", "holiday romance"], ["吃醋", "jealous moment"]],
      [["一句话讲完", "in one sentence"], ["不许笑", "without laughing"], ["像讲鬼故事一样", "like a ghost story"], ["像体育解说一样", "like a sports commentator"], ["用最性感的声音", "in their sexiest voice"], ["像播新闻一样", "like the evening news"]],
    ],
  },
  {
    id: "f-feed",
    heat: 3,
    toy: "eat",
    tease: ["{a}号听天由命喂{b}号吃一口：怎么喂、边喂边做什么，转出来才知道。", "No. {a} feeds No. {b} a bite. How, and doing what? Spin and see."],
    order: ["{a}号喂{b}号吃一口，{x}，{y}。", "No. {a} feeds No. {b} a bite {x}, {y}."],
    reels: [
      [["用嘴叼着", "from their own lips"], ["用手指拿着", "with their fingers"], ["闭着眼睛", "with their eyes closed"], ["坐在他腿上", "sitting on their lap"], ["从背后抱着他", "hugging them from behind"], ["跪在他面前", "kneeling in front of them"]],
      [["眼睛不许离开他", "looking them in the eye"], ["喂完亲一下", "then kisses them"], ["喂完帮他擦嘴", "then wipes their lips"], ["叫他一声宝贝", "calling them “baby”"], ["先逗一逗他再给", "after teasing them first"], ["说一句情话", "with a line of sweet talk"]],
    ],
  },
  {
    id: "f-cozy",
    heat: 3,
    toy: "cozy",
    tease: ["{a}号听天由命挨着{b}号：怎么挨、挨着做什么，转出来才知道。", "No. {a} gets close to No. {b}. How, and doing what? Spin and see."],
    order: ["{a}号{x}{b}号，{y}。", "No. {a} {x} No. {b} and {y}."],
    reels: [
      [["抱着", "hugs"], ["从背后搂着", "back-hugs"], ["靠着", "leans on"], ["牵着", "holds hands with"], ["脸贴脸挨着", "goes cheek to cheek with"], ["枕着", "lays their head on"]],
      [["唱一句情歌", "sings a line of a love song"], ["说三句情话", "says three sweet things"], ["讲一个秘密", "shares a secret"], ["假装说梦话", "talks in their sleep"], ["从十慢慢数到一", "counts down from ten"], ["播报明天的天气", "reads the weather report"], ["说一个今晚的愿望", "says one wish for tonight"]],
    ],
  },
];

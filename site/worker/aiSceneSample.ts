import type { Dress, Place } from "../src/data/dramaSets";
import type { T } from "../src/i18n";

/**
 * 现编一出: what good looks like, as scripts (`aiScene.ts`): one scene for three and one for four, written
 * for this. The lines are short and each answers the one before; everyone has a clue that looks bad for
 * them and explains it worse; the jokes come round again; and every line can be said by its role, guilty
 * or not. (Two of them, nothing alike: with only one, its ending turned up in every scene.)
 */
const t = (zh: string, en: string): T => ({ zh, en });
const turn = (who: string, say: T, to: string, ask: T) => ({ who, say, to, ask });

export const SAMPLE_IDEAS = { zh: ["会叫的古董", "第一天上班", "一百万"], en: ["an antique that quacks", "first day on the job", "a million dollars"] };

export const SAMPLE = {
  plan: {
    zh: {
      story: "博物馆开幕前，古玉雕被换成一只橡皮鸭，一碰就叫。真玉雕好好的在储物柜里，是有人想证明展柜太好开。捐助人偏偏看上了鸭子。",
      clues: ["馆长一直用后背挡着展柜旁的说明牌 → 年代写错了", "安保员鞋上有亮片，说明离开过 → 去练舞了", "志愿者说不清展柜钥匙在哪 → 挂到纪念品架上了"],
      gag: "嘎一声就露馅；先抢着撇清，一听值一百万又抢着认，最后还得接着撇清",
    },
    en: {
      story: "Just before a museum opens, its ancient jade has been swapped for a rubber duck that quacks. The real one is safe in a locker: somebody wanted to prove how easy the case is to open. And the big donor falls for the duck.",
      clues: ["the curator keeps their back against the label by the case → the date on it is wrong", "the guard has glitter on their shoes, so they did leave the room → they were practising the opening dance", "the volunteer can't say where the key to the case is → it's hanging on the gift shop rack"],
      gag: "one quack gives the game away; they all deny it, then fight to take the credit once it's worth a million, then have to deny it all over again",
    },
  },
  texts: {
    TITLE: t("展柜里的鸭子叫了", "The Exhibit Quacked"),
    SETUP: t("离开幕还有一小时，展柜里的古玉雕「嘎」地叫了一声。里面躺着的，是一只绿色橡皮鸭。", "An hour before the museum opens, the ancient jade carving goes “quack”. What's in the case is a green rubber duck."),
    CULPRIT: t("放鸭子的人", "The duck swapper"),
    QUESTION: t("鸭子是谁放的？", "Who put the duck in?"),
    DEED: t("鸭子是你放的。真玉雕锁在储物柜里，你想让大家看看这展柜有多好开。柜号写在你手心，别让人看见。", "You put the duck in. The real jade is safe in a locker: you wanted to show how easy that case is to open. The locker number is on your palm. Don't let anyone see."),
    TWIST: t("捐助人打来电话：他在直播里看见了鸭子，愿意出一百万买下来！", "The museum's biggest donor calls: they've seen the duck on the livestream, and they'll pay a million for it!"),
    "SLIP 2": t("第二步有人说到「钥匙」，你就抢着说：「那种锁，一掰就开！」", "In step 2, when somebody says “key”, jump in: “That lock? It practically opens itself!”"),
    "SLIP 3": t("第三步大家谈价钱，你飞快看一眼自己的手心，再握紧。", "In step 3, while they talk money, sneak a look at your palm and close it tight."),
  },
  roles: [
    { name: t("馆长", "Curator"), dress: "teacher" as Dress, brief: t("全城最要面子的人", "The proudest person in town"), secret: t("你把说明牌上的年代写错了一百年，正用后背挡着。", "You got the date on the label wrong by a hundred years. You're hiding it with your back."), habit: t("说话前先清嗓子，口头禅「成何体统！」", "Clear your throat before you speak. Catchphrase: “This is a museum!”") },
    { name: t("安保员", "Guard"), dress: "security guard" as Dress, brief: t("说自己一秒都没离开过", "Swears they never left the room"), secret: t("你溜去休息室练开幕舞了，鞋上还粘着亮片。", "You slipped off to practise the opening dance. There's still glitter on your shoes."), habit: t("一紧张就立正敬礼，喊「报告！」", "Snap to attention and salute when you're nervous: “Reporting!”") },
    { name: t("志愿者", "Volunteer"), dress: "young man" as Dress, brief: t("第一天来，负责擦玻璃", "First day. In charge of the glass"), secret: t("你把展柜钥匙挂到了纪念品架上，差点卖出去。", "You hung the key to the case on the souvenir rack and nearly sold it."), habit: t("手里一直在擦东西，口头禅「我不知道啊」", "Never stop polishing something. Catchphrase: “Nobody told me!”") },
  ],
  kind: "crime",
  place: "museum" as Place,
  steps: [
    {
      beat: t("鸭子叫了，三个人都说自己没碰过展柜。", "The duck quacks, and all three swear they never touched the case."),
      turns: [
        turn("馆长", t("（清嗓子）各位贵宾，这件三千年的古玉……嘎？成何体统！", "(clears throat) Ladies and gentlemen, this three-thousand-year-old jade... quack? This is a museum!"), "安保员", t("安保员，你不是说一秒都没离开过吗？", "Guard, didn't you say you never left this room?")),
        turn("安保员", t("报告！我一直钉在这儿，连只蚊子都没飞进去，更别说鸭子！", "Reporting! I was nailed to this spot. Not one mosquito got in, never mind a duck!"), "志愿者", t("志愿者，展柜钥匙是你领的，钥匙呢？", "Volunteer, you signed for the key to that case. Where is it?")),
        turn("志愿者", t("我不知道啊！我就擦了擦玻璃，擦的时候它还没有嘴呢！", "Nobody told me! I only polished the glass, and it didn't have a beak when I started!"), "馆长", t("馆长，您干嘛一直贴着墙站？", "Curator, why is your back glued to the wall?")),
      ],
    },
    {
      beat: t("互相盘问，每个人身上都有一处对不上。", "They grill each other, and nobody's story adds up."),
      turns: [
        turn("馆长", t("我在给说明牌挡光！年代这种小事，就不用细看了！", "I'm shading the label! No need to look too closely at the date!"), "安保员", t("安保员，你鞋上一闪一闪的是什么？", "Guard, what's that sparkling on your shoes?")),
        turn("安保员", t("报告！是地板蜡！绝对不是跳舞的亮片。谁跳舞了？", "Reporting! Floor wax! Definitely not dance glitter. Who said anything about dancing?"), "志愿者", t("志愿者，你说钥匙挂好了，挂哪儿了？", "Volunteer, you said you hung the key up. Hung it up where?")),
        turn("志愿者", t("就……挂在好多钥匙扣中间，标价九块九，没卖掉！", "On a rack... with a lot of other key rings. $9.99. It didn't sell!"), "馆长", t("馆长，三千年减一百年，还算古董吗？", "Curator, take a hundred years off: is it still an antique?")),
      ],
    },
    {
      beat: t("鸭子值一百万，忽然人人都想说是自己的主意。", "The duck is worth a million, and suddenly everyone wants the credit."),
      turns: [
        turn("馆长", t("一百万？咳！这只鸭子，正是本馆筹备三年的当代艺术！", "A million? Ahem! This duck is the contemporary piece we've spent three years preparing!"), "安保员", t("安保员，快告诉他，这件作品叫什么？", "Guard, quick, tell them what it's called!")),
        turn("安保员", t("报告！叫《寂静》！……嘎。它今天比较激动。", "Reporting! It's called “Silence”! ...Quack. It's having an emotional day."), "志愿者", t("志愿者，人家要看证书，你倒是写一张啊！", "Volunteer, they want a certificate. Well? Write one!")),
        turn("志愿者", t("我不知道啊！可鸭子是我擦亮的，一百万我能分多少？", "Nobody told me! But I'm the one who made it shine. What's my cut?"), "馆长", t("馆长，那真玉雕呢，也一起卖吗？", "Curator, what about the real jade? Is that extra?")),
      ],
    },
    {
      beat: t("开门了，对着镜头，最后一次证明自己清白。", "The doors open. One last chance to look innocent for the cameras."),
      turns: [
        turn("馆长", t("玉雕不见了，鸭子不能卖，我的面子……也没了！成何体统！", "The jade's missing, the duck's not for sale, and my dignity is gone! This is a museum!"), "安保员", t("安保员，你敢把两只手举起来给大家看吗？", "Guard, dare to put both hands up where we can see them?")),
        turn("安保员", t("（立正）举就举！干干净净，除了一点点……亮片！", "(at attention) There! Perfectly clean, apart from a tiny bit of... glitter!"), "志愿者", t("志愿者，该你了，别擦了，手心翻过来！", "Your turn, Volunteer. Stop polishing. Palms up!")),
        turn("志愿者", t("我不知道啊！我手上只有玻璃水，柠檬味的，你闻！", "Nobody told me! It's just glass cleaner. Lemon. Smell it!"), "大家", t("大家看好了，谁先把手缩回去，就是谁！", "Everybody watch: whoever pulls their hand back first did it!")),
      ],
    },
  ],
};

export const SAMPLE_4_IDEAS = { zh: ["外卖", "第一次见家长", "奶奶的麦克风"], en: ["takeout", "meeting the parents", "Grandma's microphone"] };

export const SAMPLE_4 = {
  plan: {
    zh: {
      story: "第一次见家长的晚饭，奶奶的麦克风变成了一根黄瓜：有人怕她一唱就是两小时。没有麦克风，奶奶决定清唱。",
      clues: ["妈妈的围裙口袋沙沙响 → 菜全是叫的外卖", "男朋友死护着那盘红烧肉 → 求婚戒指藏在里面", "爸爸死活不肯站起来 → 裤子绷开线了", "小姨老往桌子底下看 → 在偷偷直播"],
      gag: "所有人都对着那根黄瓜说话，还对着它发誓；奶奶越拦越要唱，最后轮到大家唱",
    },
    en: {
      story: "At the first dinner with the parents, Grandma's karaoke mic has turned into a cucumber: somebody couldn't face two hours of her singing. So she decides to sing without it.",
      clues: ["Mom's apron pocket rustles → the whole dinner is takeout", "the boyfriend guards the braised pork with his life → the engagement ring is in it", "Dad won't stand up → his pants have split", "Auntie keeps looking under the table → she's secretly livestreaming"],
      gag: "everybody talks to the cucumber and ends up swearing on it; the more they stop Grandma, the more she wants to sing, until the whole room has to",
    },
  },
  texts: {
    TITLE: t("麦克风变成黄瓜了", "Who Cucumbered the Mic?"),
    SETUP: t("第一次见家长的晚饭，奶奶正要唱歌，麦克风不见了。充电座上插着的，是一根黄瓜。", "First dinner with the parents. Grandma is about to sing when her karaoke mic goes missing. In its stand is a cucumber."),
    CULPRIT: t("换麦克风的人", "The mic swapper"),
    QUESTION: t("麦克风是谁换走的？", "Who took the mic?"),
    DEED: t("麦克风是你换走的。奶奶一唱就是两小时，你的耳朵受不了了。麦克风用餐巾包着，塞在你袖子里，千万别让它出声。", "You took the mic. When Grandma sings it's two hours, and your ears can't take it. It's wrapped in a napkin up your sleeve. Don't let it squeak."),
    TWIST: t("奶奶在里屋宣布：没有麦克风，她就清唱，一共十二首！", "Grandma calls from the next room: no mic, no problem. She'll sing without it. All twelve songs!"),
    "SLIP 2": t("第二步有人说到「麦克风」，你就抢着说：「那个麦克风，包紧了就没声音！」", "In step 2, when somebody says “mic”, jump in: “Wrap it up tight and you won't hear a thing!”"),
    "SLIP 3": t("第三步奶奶要开唱，你飞快捂一下自己的袖子，再往后缩一缩。", "In step 3, when Grandma is about to sing, grab your sleeve and shrink back."),
  },
  roles: [
    { name: t("妈妈", "Mom"), dress: "mom" as Dress, brief: t("说这桌菜做了一整天", "Says she cooked all day"), secret: t("这桌菜全是叫的外卖，包装袋塞在你围裙口袋里。", "The whole dinner is takeout. The bags are stuffed in your apron pocket."), habit: t("一说话就给人夹菜，口头禅「多吃点！」", "Keep serving people food while you talk. Catchphrase: “Eat, eat!”") },
    { name: t("男朋友", "Boyfriend"), dress: "young man" as Dress, brief: t("第一次上门，紧张得不行", "First visit. Very nervous"), secret: t("你把求婚戒指藏进了那盘红烧肉，正怕被人夹走。", "You hid an engagement ring in the braised pork, and you're terrified someone will eat it."), habit: t("一开口先鞠躬，喊「叔叔阿姨好！」", "Bow before you say anything: “So nice to meet you!”") },
    { name: t("爸爸", "Dad"), dress: "dad" as Dress, brief: t("开饭以后就没站起来过", "Hasn't stood up since dinner began"), secret: t("你的裤子绷开线了，正坐在那道口子上。", "Your pants have split, and you're sitting on the evidence."), habit: t("刚想站起来又坐回去，口头禅「我不用起来！」", "Start to get up, sit right back down: “I'm fine right here!”") },
    { name: t("小姨", "Auntie"), dress: "young woman" as Dress, brief: t("手机从来不离手", "Never off her phone"), secret: t("你在桌子底下偷偷直播这顿饭，已经有三千人在看。", "You're secretly livestreaming this dinner from under the table. Three thousand people are watching."), habit: t("说什么都像在直播，口头禅「家人们」", "Talk like you're on a livestream: “Hey guys!”") },
  ],
  kind: "family",
  place: "home dining table" as Place,
  steps: [
    {
      beat: t("麦克风变成了黄瓜，四个人都说没碰过。", "The mic has turned into a cucumber, and all four swear they never touched it."),
      turns: [
        turn("妈妈", t("多吃点……哎？妈的麦克风呢？这儿怎么插着一根黄瓜！", "Eat, eat... wait. Where's Mom's mic? Why is there a cucumber in the stand?!"), "男朋友", t("小伙子，你坐得离它最近吧？", "Young man, you're sitting right next to it, aren't you?")),
        turn("男朋友", t("（鞠躬）叔叔阿姨好！我一直看着这盘红烧肉，别的什么都没看见！", "(bows) So nice to meet you! I was only looking at the braised pork. I saw nothing else!"), "爸爸", t("叔叔，您不是第一个坐下的吗？", "Sir, weren't you the first one at the table?")),
        turn("爸爸", t("我不用起来！我坐下以后一动没动，连醋都是别人递的！", "I'm fine right here! I haven't moved since I sat down. Somebody else passed me the vinegar!"), "小姨", t("她小姨，你老往桌子底下看什么？", "And what do you keep looking at under the table?")),
        turn("小姨", t("家人们，我在桌子底下找麦克风啊！这叫帮忙！", "Hey guys, I'm looking for the mic down there! It's called helping!"), "妈妈", t("姐，你围裙口袋怎么沙沙响？", "Sis, why is your apron rustling?")),
      ],
    },
    {
      beat: t("围裙、红烧肉、椅子、手机，谁都说不清。", "The apron, the pork, the chair, the phone: nobody can explain theirs."),
      turns: [
        turn("妈妈", t("那是……香菜！新鲜的香菜就是会响！多吃点，少说话！", "That's... cilantro! Fresh cilantro rustles! Eat, eat, less talking!"), "男朋友", t("小伙子，给你夹块肉，你拦我干嘛？", "Young man, I'm giving you some pork. Why are you blocking me?")),
        turn("男朋友", t("阿姨好！这盘肉太好看了，谁都别动，让它再美一会儿！", "So nice to meet you! It's just too beautiful. Nobody touch it. Let it have its moment!"), "爸爸", t("叔叔，您站起来帮我挡一下行吗？", "Sir, could you stand up and help me guard it?")),
        turn("爸爸", t("我不用起来！我这个人坐着最精神，一站起来就……就漏风！", "I'm fine right here! I do my best work sitting. If I stand up, there's a... a draft!"), "小姨", t("你刚才跟谁说「点个赞」呢？", "Who were you just telling to “hit like”?")),
        turn("小姨", t("跟……跟黄瓜说的！家人们，这根黄瓜长得多精神啊！", "The... the cucumber! Hey guys, isn't that a handsome cucumber?"), "妈妈", t("姐，咱家盘子上怎么印着饭店的名字？", "Sis, why do our plates have a restaurant's name on them?")),
      ],
    },
    {
      beat: t("奶奶要清唱十二首，四个人抢着拦，越拦越乱。", "Grandma wants to sing all twelve, and everything they do to stop her makes it worse."),
      turns: [
        turn("妈妈", t("十二首？！上回她唱到第三首，楼下就搬家了！多吃点，好有力气跑！", "All twelve?! Last time the neighbours moved out by song three! Eat, eat, you'll need the strength to run!"), "男朋友", t("小伙子，你嘴甜，快进去劝劝？", "Young man, you're the charming one. Go and stop her?")),
        turn("男朋友", t("奶奶好！您先别唱，您一唱，这盘肉……我是说，我就要哭了！", "So nice to meet you, Grandma! Please don't. If you sing, the pork... I mean, I'll cry!"), "爸爸", t("叔叔，您离门最近，关一下门好吗？", "Sir, you're nearest the door. Could you close it?")),
        turn("爸爸", t("我不用起来！我用脚……够不着。那我用气势关！关！", "I'm fine right here! I'll use my foot... can't reach. Then by willpower! Close!"), "小姨", t("你怎么还鼓起掌来了？", "Why on earth are you clapping?")),
        turn("小姨", t("三千……三位家人都想听嘛！十二首算什么，再来一首！", "Three thou... all three of us want to hear it! Twelve's nothing. Encore!"), "妈妈", t("姐，要不把黄瓜递给她，先拖一会儿？", "Sis, what if we hand her the cucumber and buy some time?")),
      ],
    },
    {
      beat: t("奶奶开始清嗓子了，每个人对着黄瓜发誓。", "Grandma is clearing her throat. One by one, they swear on the cucumber."),
      turns: [
        turn("妈妈", t("（举手）我对着黄瓜发誓，这桌菜……这个麦克风，真不是我叫的！", "(hand up) I swear on this cucumber: I did not order the food... I mean, take the mic!"), "男朋友", t("小伙子，你敢吃块红烧肉再发誓吗？", "Young man, dare to swear it with a mouthful of pork?")),
        turn("男朋友", t("叔叔阿姨好！我发誓！可这块肉不能吃，它……它对我有意义！", "So nice to meet you! I swear! But nobody can eat that piece. It... means a lot to me!"), "爸爸", t("叔叔，发誓得站着，您先请？", "Sir, you have to stand up to swear. After you?")),
        turn("爸爸", t("我不用起来！我坐得端、行得正……行就先免了！", "I'm fine right here! I'm an upright man... just not right now!"), "小姨", t("该你了，先把手机放下！", "Your turn. Phone down first!")),
        turn("小姨", t("家人们，我要是拿了，就罚我一辈子没人点赞！", "Hey guys, if I took it, may I never get another like as long as I live!"), "大家", t("大家一起唱一句！谁跑调，谁心虚！", "Everybody sing one line! Whoever's off-key is guilty!")),
      ],
    },
  ],
};

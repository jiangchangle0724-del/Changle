import type { Dress, Place } from "../src/data/dramaSets";
import type { T } from "../src/i18n";

/**
 * 现编一出: what good looks like, on the writer's own form (`aiScene.ts`): one scene for three, written for
 * this. Its lines are short and each answers the one before; everyone has a clue that looks bad for
 * them and explains it worse; the jokes come round again; and every line can be said by its role,
 * guilty or not.
 */
const t = (zh: string, en: string): T => ({ zh, en });
type Turn = { who: string; say: T; ask: T };
const turn = (who: string, say: T, ask: T): Turn => ({ who, say, ask });

export const SAMPLE_IDEAS = ["会叫的古董", "第一天上班", "一百万"];

export const SAMPLE = {
  plan: {
    story: "博物馆开幕前，古玉雕被换成一只橡皮鸭，一碰就叫。真玉雕好好的在储物柜里，是有人想证明展柜太好开。捐助人偏偏看上了鸭子。",
    clues: ["馆长一直用后背挡着展柜旁的说明牌 → 年代写错了", "安保员鞋上有亮片，说明离开过 → 去练舞了", "志愿者说不清展柜钥匙在哪 → 挂到纪念品架上了"],
    gag: "嘎一声就露馅；先抢着撇清，一听值一百万又抢着认，最后还得接着撇清",
  },
  title: t("展柜里的鸭子叫了", "The Exhibit Quacked"),
  setup: t("离开幕还有一小时，展柜里的古玉雕「嘎」地叫了一声。里面躺着的，是一只绿色橡皮鸭。", "An hour before the museum opens, the ancient jade carving goes “quack”. What's in the case is a green rubber duck."),
  culprit: t("放鸭子的人", "The duck swapper"),
  ask: t("鸭子是谁放的？", "Who put the duck in?"),
  deed: t("鸭子是你放的。真玉雕锁在储物柜里，你想让大家看看这展柜有多好开。柜号写在你手心，别让人看见。", "You put the duck in. The real jade is safe in a locker: you wanted to show how easy that case is to open. The locker number is on your palm. Don't let anyone see."),
  roles: {
    role1: { name: t("馆长", "Curator"), dress: "teacher" as Dress, brief: t("全城最要面子的人", "The proudest person in town"), secret: t("你把说明牌上的年代写错了一百年，正用后背挡着。", "You got the date on the label wrong by a hundred years. You're hiding it with your back."), habit: t("说话前先清嗓子，口头禅「成何体统！」", "Clear your throat before you speak. Catchphrase: “This is a museum!”") },
    role2: { name: t("安保员", "Guard"), dress: "security guard" as Dress, brief: t("说自己一秒都没离开过", "Swears they never left the room"), secret: t("你溜去休息室练开幕舞了，鞋上还粘着亮片。", "You slipped off to practise the opening dance. There's still glitter on your shoes."), habit: t("一紧张就立正敬礼，喊「报告！」", "Snap to attention and salute when you're nervous: “Reporting!”") },
    role3: { name: t("志愿者", "Volunteer"), dress: "young man" as Dress, brief: t("第一天来，负责擦玻璃", "First day. In charge of the glass"), secret: t("你把展柜钥匙挂到了纪念品架上，差点卖出去。", "You hung the key to the case on the souvenir rack and nearly sold it."), habit: t("手里一直在擦东西，口头禅「我不知道啊」", "Never stop polishing something. Catchphrase: “Nobody told me!”") },
  },
  kind: "crime",
  place: "museum" as Place,
  twist: t("捐助人打来电话：他在直播里看见了鸭子，愿意出一百万买下来！", "The museum's biggest donor calls: they've seen the duck on the livestream, and they'll pay a million for it!"),
  step1: {
    beat: t("鸭子叫了，三个人都说自己没碰过展柜。", "The duck quacks, and all three swear they never touched the case."),
    role1_to_role2: turn("馆长", t("（清嗓子）各位贵宾，这件三千年的古玉……嘎？成何体统！", "(clears throat) Ladies and gentlemen, this three-thousand-year-old jade... quack? This is a museum!"), t("安保员，你不是说一秒都没离开过吗？", "Guard, didn't you say you never left this room?")),
    role2_to_role3: turn("安保员", t("报告！我一直钉在这儿，连只蚊子都没飞进去，更别说鸭子！", "Reporting! I was nailed to this spot. Not one mosquito got in, never mind a duck!"), t("志愿者，展柜钥匙是你领的，钥匙呢？", "Volunteer, you signed for the key to that case. Where is it?")),
    role3_to_role1: turn("志愿者", t("我不知道啊！我就擦了擦玻璃，擦的时候它还没有嘴呢！", "Nobody told me! I only polished the glass, and it didn't have a beak when I started!"), t("馆长，您干嘛一直贴着墙站？", "Curator, why is your back glued to the wall?")),
  },
  step2: {
    beat: t("互相盘问，每个人身上都有一处对不上。", "They grill each other, and nobody's story adds up."),
    role1_to_role2: turn("馆长", t("我在给说明牌挡光！年代这种小事，就不用细看了！", "I'm shading the label! No need to look too closely at the date!"), t("安保员，你鞋上一闪一闪的是什么？", "Guard, what's that sparkling on your shoes?")),
    role2_to_role3: turn("安保员", t("报告！是地板蜡！绝对不是跳舞的亮片。谁跳舞了？", "Reporting! Floor wax! Definitely not dance glitter. Who said anything about dancing?"), t("志愿者，你说钥匙挂好了，挂哪儿了？", "Volunteer, you said you hung the key up. Hung it up where?")),
    role3_to_role1: turn("志愿者", t("就……挂在好多钥匙扣中间，标价九块九，没卖掉！", "On a rack... with a lot of other key rings. $9.99. It didn't sell!"), t("馆长，三千年减一百年，还算古董吗？", "Curator, take a hundred years off: is it still an antique?")),
  },
  step3: {
    beat: t("鸭子值一百万，忽然人人都想说是自己的主意。", "The duck is worth a million, and suddenly everyone wants the credit."),
    role1_to_role2: turn("馆长", t("一百万？咳！这只鸭子，正是本馆筹备三年的当代艺术！", "A million? Ahem! This duck is the contemporary piece we've spent three years preparing!"), t("安保员，快告诉他，这件作品叫什么？", "Guard, quick, tell them what it's called!")),
    role2_to_role3: turn("安保员", t("报告！叫《寂静》！……嘎。它今天比较激动。", "Reporting! It's called “Silence”! ...Quack. It's having an emotional day."), t("志愿者，人家要看证书，你倒是写一张啊！", "Volunteer, they want a certificate. Well? Write one!")),
    role3_to_role1: turn("志愿者", t("我不知道啊！可鸭子是我擦亮的，一百万我能分多少？", "Nobody told me! But I'm the one who made it shine. What's my cut?"), t("馆长，那真玉雕呢，也一起卖吗？", "Curator, what about the real jade? Is that extra?")),
  },
  step4: {
    beat: t("开门了，对着镜头，最后一次证明自己清白。", "The doors open. One last chance to look innocent for the cameras."),
    role1_to_role2: turn("馆长", t("玉雕不见了，鸭子不能卖，我的面子……也没了！成何体统！", "The jade's missing, the duck's not for sale, and my dignity is gone! This is a museum!"), t("安保员，你敢把两只手举起来给大家看吗？", "Guard, dare to put both hands up where we can see them?")),
    role2_to_role3: turn("安保员", t("（立正）举就举！干干净净，除了一点点……亮片！", "(at attention) There! Perfectly clean, apart from a tiny bit of... glitter!"), t("志愿者，该你了，别擦了，手心翻过来！", "Your turn, Volunteer. Stop polishing. Palms up!")),
    role3_to_everyone: turn("志愿者", t("我不知道啊！我手上只有玻璃水，柠檬味的，你闻！", "Nobody told me! It's just glass cleaner. Lemon. Smell it!"), t("大家看好了，谁先把手缩回去，就是谁！", "Everybody watch: whoever pulls their hand back first did it!")),
  },
  slips: {
    step2: t("第二步有人说到「钥匙」，你就抢着说：「那种锁，一掰就开！」", "In step 2, when somebody says “key”, jump in: “That lock? It practically opens itself!”"),
    step3: t("第三步大家谈价钱，你飞快看一眼自己的手心，再握紧。", "In step 3, while they talk money, sneak a look at your palm and close it tight."),
  },
};

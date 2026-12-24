/**
 * 客厅日报 (戏精大赏, Dec 22): what the paper has to say about an act. The front page is put together in
 * party/drama/frontPage.ts; this is only its words, loaded when the first paper comes out.
 *
 * {n} the name in the headline, {c} what the culprit is called, {r} the part, {v} votes, {l} who really did
 * it, {f} roses, {t} tomatoes. In 不 NG 挑战: {g} the team that won, {s} its time, {b} the one that came last, {k} how many
 * takes that took and {m} how many NGs. Every list is gone through in turn, so a night doesn't read the same joke twice.
 * Nobody's looks, age or accent, nothing a grandparent or a boss at the table would mind: it's their acting
 * that gets it, and only as badly as friends would.
 */
import type { T } from "../i18n";

const t = (zh: string, en: string): T => ({ zh, en });

export const PAPER = t("客厅日报", "The Living Room Times");
export const EXTRA = t("今晚头条，新鲜出炉！", "Extra! Extra!");

/** What happened, by what the front page is about. */
export type Beat = "caught" | "escaped" | "framed" | "quiet" | "guessed" | "kept" | "pk" | "tie" | "classic" | "read" | "polite" | "ng" | "ngOne" | "ngNone";

export const HEADS: Record<Beat, T[]> = {
  // the culprit, found out
  caught: [
    t("「{c}」当场落网！{n}：我可以解释", "Caught! {n}: “I Can Explain”"),
    t("{n} 演技败露，「{c}」归案", "{n} Unmasked as {c}"),
    t("全桌火眼金睛，{n} 在劫难逃", "The Whole Room Points at {n}"),
    t("「{c}」就是 {n}！群众：早看出来了", "It Was {n}! “We Knew,” Says Everyone"),
    t("{n} 落网，临走还想把词说完", "{n} Arrested, Asks to Finish the Scene"),
  ],
  // the culprit, away with it
  escaped: [
    t("「{c}」逍遥法外！{n} 骗过一桌人", "{n} Gets Away With It"),
    t("惊！坐你旁边的 {n}，竟是「{c}」", "Shock: {n} Was {c} All Along"),
    t("全场指错人，{n} 憋笑憋出内伤", "Wrong Suspect! {n} Tries Not to Laugh"),
    t("完美犯罪：{n} 连自己都快信了", "The Perfect Crime, by {n}"),
    t("{n} 全身而退，还谢了个幕", "{n} Walks Free, Takes a Bow"),
  ],
  // an innocent, with most of the votes
  framed: [
    t("冤！{n} 被指 {v} 票，真凶在旁边点头", "Innocent! {n} Takes the Blame, {v} Votes"),
    t("好人难做：{n} 说的全是真话", "{n} Told the Truth. Nobody Bought It"),
    t("{n} 蒙冤，{l} 带头指认", "{n} Framed; {l} Nods Along"),
    t("{n}：我真没有！全桌：就是你", "“It Wasn't Me,” Says {n}. It Wasn't"),
  ],
  // the truth came out with nobody asked
  quiet: [t("真相大白：「{c}」是 {n}", "The Truth Comes Out: It Was {n}"), t("没人投票，{n} 自己招了", "No Votes, So {n} Confesses")],
  // a monologue: the secret was guessed, or it wasn't
  guessed: [t("秘密守不住：{n} 当场被看穿", "{n}'s Secret Is Out"), t("{n} 一开口，全场就懂了", "One Line In, the Room Knew")],
  kept: [t("{n} 守口如瓶，全场猜错", "{n} Keeps a Straight Face"), t("至今没人知道 {n} 哪句是真的", "{n}'s Secret Is Safe")],
  pk: [
    t("一句台词，{n} 赢下全场", "One Line. {n} Wins"),
    t("同一句话，{n} 说成了三集连续剧", "Same Words, but {n} Made It a Trilogy"),
    t("影坛新星？{n} 一句话封神", "A Star Is Born, and It's {n}"),
  ],
  tie: [t("难分高下！评委申请加赛", "Dead Heat! Judges Demand a Rematch"), t("平手！两位戏精互不相让", "A Draw! Neither Would Leave the Stage")],
  classic: [
    t("重演名场面，{n} 险胜原版", "{n} Remakes a Classic. Nobody Asked, Everybody Clapped"),
    t("导演看了沉默，{n} 看了鼓掌", "The Director Is Silent. {n} Is Applauding"),
    t("{n} 入戏太深，叫不回来", "{n} Won't Come Out of Character"),
  ],
  read: [t("{n} 开口，全场安静", "{n} Reads. The Room Goes Quiet"), t("{n} 读完，隔壁来敲门问还有没有", "{n} Finishes. The Neighbours Ask for More")],
  polite: [t("{n} 读完了。大家都很礼貌", "{n} Finishes Reading. Everyone Is Very Polite"), t("{n}：是灯光的问题", "“It Was the Lighting,” Says {n}")],
  // 不 NG 挑战: the quickest; without a single NG; and when nobody got to the end
  ng: [
    t("{g} {s} 收工，{b} 还在第 {k} 条", "{g} Wrap in {s}. {b} Are on Take {k}"),
    t("{b} NG {m} 次，{g} 坐着就赢了", "{m} Cuts for {b}, and {g} Win Sitting Down"),
    t("{g} {s} 拍完，盒饭还没到", "{g} Done in {s}. Lunch Isn't Even Here"),
    t("全城最快剧组：{g}，{s}", "Fastest Crew in Town: {g}, {s}"),
  ],
  ngOne: [t("一条过！{g} {s} 收工，导演愣在原地", "One Take! {g} Wrap in {s}, Director Stunned"), t("没有花絮可剪：{g} 一次拍完", "No Bloopers: {g} Get It in One")],
  ngNone: [t("谁都没拍完，导演先回家了", "Nobody Finishes. Director Goes Home"), t("拍了一晚上，正片零分钟", "All Night on Set, Zero Minutes of Film")],
};

/** What the critic says. The culprit and the wrongly accused have their own; for the rest it goes by the stars. */
export type Verdict = "caught" | "escaped" | "framed" | "five" | "four" | "less" | "roses" | "tomatoes" | "ng" | "ngNone";

export const QUOTES: Record<Verdict, T[]> = {
  caught: [
    t("第一句台词就露馅了，第二句是来补刀的。", "The first line gave it away. The second one confirmed it."),
    t("{n} 的心虚，从门口就能看见。", "You could see the guilt from the hallway."),
    t("演得很投入，可惜投案更快。", "A committed performance, and an even quicker confession."),
    t("说「不是我」的时候，眼睛看着作案现场。", "Said “it wasn't me” while looking straight at the evidence."),
    t("这个{r}只有一个破绽：全部。", "This {r} had only one flaw: all of it."),
  ],
  escaped: [
    t("撒谎的时候，睫毛都没动一下。亲友们以后借钱请谨慎。", "Not one eyelash moved. Friends, think twice before you lend them money."),
    t("全桌看着 {n} 的脸说「肯定不是 TA」。就是 TA。", "Everyone looked at {n} and said “definitely not.” Definitely yes."),
    t("记者问作案动机，{n} 反问：「什么作案？」记者又信了一遍。", "Asked for a motive, {n} said “what crime?” and our reporter believed it. Again."),
    t("建议重新核实 {n} 上周说的每一句话。", "We advise double-checking everything {n} told you last week."),
    t("演好人演得太好，好人都有点不好意思。", "So good at being innocent that the innocent felt bad."),
  ],
  framed: [
    t("什么都没干，就是长了一张干了的脸。", "Didn't do a thing. Just has one of those faces."),
    t("全程说真话，全桌没一个人信。本报深表同情，并且笑出了声。", "The truth, start to finish, and not one taker. Our sympathies, between laughs."),
    t("越解释越像，最后自己也开始怀疑自己。", "The more they explained, the guiltier they looked. By the end even they had doubts."),
    t("问题出在表情：太像在想往哪儿跑。", "The trouble was the face. It looked like it was planning an escape route."),
  ],
  five: [
    t("演得我差点当真，出门还检查了一下钱包。", "So convincing that I checked my wallet on the way out."),
    t("一开口，隔壁桌都安静了。", "One line, and the next table went quiet."),
    t("本报影评人连夜交了辞职信：没什么可挑的了。", "Our critic has resigned. There was nothing left to complain about."),
    t("建议把「性格内向」从简历上删掉。", "Time to take “shy” off the résumé."),
    t("看完只想问一句：平时也这样吗？", "We have just one question. Are you always like this?"),
    t("这不是演{r}，这是{r}来串门了。", "That wasn't someone playing the {r}. That was the {r}, dropping by."),
  ],
  four: [
    t("前半段像{r}，后半段像下了班的{r}。", "First half: the {r}. Second half: the {r}, off the clock."),
    t("只笑场了一次。一次，从头笑到尾。", "Only broke character once. Once, from start to finish."),
    t("三分演技，三分胆量，还有四分是被推上去的。", "Three parts talent, three parts nerve, four parts pushed on stage by friends."),
    t("台词都记得，就是偶尔忘了自己是谁。", "Knew every line, and only sometimes forgot who they were."),
    t("稳。像隔夜的米饭一样稳。", "Solid. Like day-old rice."),
  ],
  less: [
    t("把{r}演成了一位路过的观众。", "Played the {r} as someone who'd wandered in."),
    t("{n} 说这叫「留白」。本报尊重这个说法。", "{n} calls it “leaving space.” We respect that."),
    t("台词是对的，表情在请假。", "The lines were right. The face was on vacation."),
    t("最精彩的是下台那几步，走得很快。", "The best part was the exit. Very brisk."),
    t("有进步空间。空间很大，能停一辆车。", "Room to grow. You could park a car in it."),
  ],
  roses: [t("收到 {f} 朵玫瑰，花店老板正在打听这是谁。", "{f} roses. The florist would like a name."), t("{f} 朵玫瑰，本报记者一朵都没捞着。", "{f} roses, and not one of them for our reporter.")],
  // (不 NG 挑战 goes by the clock, not the stars)
  ng: [
    t("连停顿都对上了。原片导演要求核对身份证。", "Even the pauses matched. The original director has asked to see some ID."),
    t("演得比台词还快，嘴差点没跟上。", "So fast that the mouths were still catching up."),
    t("对词用了两分钟，本报写稿用了两天。", "They learned it in two minutes. This review took two days."),
    t("跟原片放在一起，本报一时分不清哪个是客厅。", "Side by side with the original, we couldn't tell which one was the living room."),
  ],
  ngNone: [t("片尾花絮比正片长。", "The blooper reel is longer than the film."), t("导演喊停喊哑了嗓子，正在喝热水。", "The director lost their voice shouting “cut,” and is having some tea.")],
  tomatoes: [t("收获番茄 {t} 个，够炒一盘鸡蛋了。", "{t} tomatoes. That's a salad."), t("观众用番茄投了票：{t} 票。", "The house voted with tomatoes. {t} of them.")],
};

/** Under the photograph. */
export const CAPTIONS: Record<"caught" | "escaped" | "framed" | "best" | "other", T[]> = {
  caught: [t("{n}，落网瞬间", "{n}, moments after"), t("{n}，要求见律师", "{n} asks for a lawyer")],
  escaped: [t("{n}，案发后神态自若", "{n}, looking relaxed"), t("{n}，拒绝置评", "{n} declined to comment")],
  framed: [t("{n}，至今没想通", "{n}, still processing"), t("{n}，要求道歉", "{n} wants an apology")],
  best: [t("{n}，谢幕时", "{n}, taking a bow"), t("{n}，被影迷包围", "{n}, mobbed by fans")],
  other: [t("{n}，下台时", "{n}, leaving the stage")],
};

export const CRITICS: T[] = [t("沙发土豆", "Couch Potato"), t("爆米花", "Popcorn"), t("前排观众", "Front Row"), t("遥控器", "The Remote")];

/** Along the bottom, as in any paper. */
export const FILLERS: T[] = [
  t("天气：今晚客厅局部有笑声，夜里转鼾声。", "WEATHER: laughter in the living room, snoring later."),
  t("寻物启事：谁拿了遥控器，自首从宽。", "LOST: the remote. Own up and we'll go easy."),
  t("广告：番茄大降价，扔完包退。", "FOR SALE: tomatoes, lightly thrown."),
  t("更正：「不会演戏」，应为「真的不会演戏」。", "CORRECTION: for “can't act,” read “really can't.”"),
  t("招聘：急招群众演员，会点头就行。", "HELP WANTED: extras. Must be able to nod."),
  t("星座：今晚说谎的人，明天洗碗。", "STARS: whoever lied tonight does the dishes."),
  t("交通：厨房方向拥堵，请绕行冰箱。", "TRAFFIC: kitchen jammed. Go round by the fridge."),
  t("连载：《谁动了我的充电器》，明晚继续。", "SERIAL: “Who Took My Charger?” More tomorrow."),
  t("健康：笑到肚子疼属于正常现象。", "HEALTH: laughing till it hurts is normal."),
  t("启事：捡到假胡子一副，请失主自己长出来。", "FOUND: one fake moustache. Owner may grow another."),
];

/* The whole page (party/drama/bigPage.ts): what the rest of it says. */
export const ACT = t("第 {k} 幕", "Act {k}");
export const MOTTO = t("免费赠阅 看完传给下一位", "Free. Read it, then pass it on.");
export const STAMP = t("号外", "EXTRA");
export const REVIEW = t("影评", "REVIEW");
export const STORY = t("剧情", "THE STORY");
export const BY = t("影评人 {x}", "{x}, critic");
/** under the photograph: who's in it, and who took it */
export const FROM_LEFT = t("左起：{x}。", "From left: {x}.");
export const AS = t("{n} 饰 {r}", "{n} as {r}");
export const PHOTO_BY = t("（本报记者 冰箱贴 摄）", "(Photo: F. Magnet)");
export const TWIST = t("后来：{x}", "Then: {x}");
export const VOTES = t("投票：{x}", "Votes: {x}");
export const STARS = t("演技：{x}", "Acting: {x}");
export const TIMES = t("成绩：{x}", "Times: {x}");
export const DUEL = t("同一句台词，谁演得更像", "One line, two takes");
export const DUEL_LINE = t("台词是「{x}」。", "The line: “{x}”.");
export const DUEL_STYLE = t("{n} 演「{x}」", "{n}: “{x}”");
export const ALOUD = t("一个人，一张纸，全场听着。", "One person, one page, and the whole room listening.");
export const SCAN = t("扫码，来客厅演一出", "Scan it. Put on a show.");

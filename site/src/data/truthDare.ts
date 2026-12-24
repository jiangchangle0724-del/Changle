import type { T } from "../i18n";

export type Heat = 1 | 2 | 3;
/** `custom`: the card when the table plays for its own penalty instead of drinks. */
export type Prompt = T & { heat: Heat; custom?: T };

/*
 * Each card is written in both languages, the way people at a party would say it, not translated
 * word for word: a WeChat Moments post in Chinese can be a social post in English. A phone shows
 * one language, its own. Mild deals only mild cards and spicy only spicy ones (the wheel of fate
 * deals the mild ones too, so no mild card mentions drinking or the next person's pick). A dare
 * that touches someone names who, by seat: across from you, on your left or next to you (对面、
 * 左边、旁边; Steve, 2026-12-12: "willing" was too hard to pin down). The card says underneath that
 * they can say no, and then it moves to the next person on the left (SAY_NO). A time in a dare ("20 秒" /
 * "20 seconds") puts a countdown under it, so both languages name the same time
 * (tests/duration.test.ts), and no truth names one.
 *
 * 特辣 (extreme, heat 3, 2026-12-02): bolder than spicy, still nothing anyone at the table would be
 * hurt by. Whoever a dare touches can say no; a no moves the dare to the next person on the left or
 * puts the penalty on the one doing it, never on the one who said no. No private parts, nobody undressed past one
 * layer, nothing about how sex goes, no ages, nobody who isn't at the table (no calls or messages
 * to them), no public posts, nothing that mocks looks, bodies, who someone loves or where they come
 * from. Each card asks something none of the spicy ones already does.
 */
const mild = (zh: string, en: string): Prompt => ({ zh, en, heat: 1 });
const spicy = (zh: string, en: string, custom?: T): Prompt => ({ zh, en, heat: 2, ...(custom ? { custom } : {}) });
const extreme = (zh: string, en: string, custom?: T): Prompt => ({ zh, en, heat: 3, ...(custom ? { custom } : {}) });

/** A card in the words of the table's penalty: drinking, or the host's own. */
export function promptText(p: Prompt, custom: boolean): T {
  return custom && p.custom ? p.custom : { zh: p.zh, en: p.en };
}

export const TRUTHS: Prompt[] = [
  mild("你手机里最近一次搜索的是什么？当场给大家看。", "What's the last thing you searched on your phone? Show everyone."),
  mild("你最近一次撒谎骗了谁？骗的什么？", "Who's the last person you lied to, and what about?"),
  mild("在座谁给你的第一印象和现在差别最大？", "Who here turned out the most different from your first impression of them?"),
  mild("你做过最社死的一件事是什么？", "What's the most embarrassing thing you've ever done in public?"),
  mild("有什么东西大家都爱，你却偷偷受不了？", "What's something everyone loves that you secretly can't stand?"),
  mild("你做过最离奇的梦是什么？", "What's the weirdest dream you've ever had?"),
  mild("你现在卡里大概有多少钱？说个范围就行。", "Roughly how much is in your bank account right now? A ballpark is fine."),
  mild("如果能和在座一个人互换人生一天，你选谁？", "If you could swap lives with someone here for a day, who would it be?"),
  mild("你小时候信过最离谱的一件事是什么？", "What's the most ridiculous thing you believed as a kid?"),
  mild("你上一次装病请假，是为了躲什么？", "The last time you faked being sick, what were you trying to get out of?"),
  mild("你经历过最尬的一次约会是什么样的？", "What's the most awkward date you've ever been on?"),
  mild("你相册里最奇怪的一张照片是什么？讲讲来历。", "What's the weirdest photo in your camera roll, and what's the story behind it?"),
  mild("你有什么怪癖是在座的人都不知道的？", "What's a weird habit of yours that nobody here knows about?"),
  mild("如果今晚必须删掉一个微信好友，你删谁？", "If you had to delete one contact from your phone tonight, who would go?"),
  mild("你最近一次认错人是什么情况？", "When did you last mistake a stranger for someone you knew? What happened?"),
  mild("你花过最冤枉的一笔钱是买了什么？", "What's the dumbest thing you've ever spent money on?"),
  mild("你一个人在家时会干什么幼稚的事？", "What's the most childish thing you do when nobody's around?"),
  mild("有什么事你打死都不想让爸妈知道？", "What's one thing your parents must never find out?"),
  mild("你上次假笑是在应付谁？", "Who's the last person you had to fake a smile for?"),
  mild("你上次说“我在路上了”的时候，其实在干嘛？", "The last time you said “I'm on my way,” what were you actually doing?"),
  mild("你最想撤回的一条消息是什么？", "What's the one message you wish you could unsend?"),
  mild("你屏蔽过谁的朋友圈？为什么？", "Who have you muted on social media, and why?"),
  mild("你最近一次被人当面拒绝是什么时候？", "When were you last turned down to your face?"),
  mild("有什么事你其实不会，却一直装作很会？", "What's something you pretend to be good at but really aren't?"),
  mild("你最拿不出手的爱好是什么？", "What's a guilty pleasure you'd never admit to in public?"),
  mild("你手机里用得最多的 App 是哪个？打开屏幕使用时间给大家看。", "Which app tops your screen time? Pull up the stats and show everyone."),
  mild("在座谁最可能出名？谁最可能进局子？", "Who here is most likely to get famous, and who's most likely to end up in jail?"),
  mild("你最长多少天没洗澡？", "What's the longest you've gone without a shower?"),
  mild("你最近一次在背后吐槽谁？吐槽了什么？", "Who's the last person you complained about behind their back, and what did you say?"),
  mild("在座谁的哪个习惯你最受不了？", "Who here has a habit that drives you up the wall? What is it?"),
  mild("你和爸妈最近一次吵架是为了什么？", "What was your last fight with your parents about?"),
  mild("你上班或上课时摸鱼最过分的一次，是在干嘛？", "What's the most shameless slacking off you've ever gotten away with at work or school?"),
  mild("你跟人报过假名字吗？为什么？", "Have you ever given someone a fake name? Why?"),
  mild("你手机里最舍不得删的一张截图是什么？", "What's the one screenshot on your phone you'll never delete?"),
  mild("你哭得最没出息的一次是因为什么？", "What's the silliest thing that's ever made you cry?"),
  mild("你最怂的一次是怎么回事？", "What's the biggest thing you've ever chickened out of?"),
  mild("你最常撒的小谎是什么？", "What's the white lie you tell most often?"),
  mild("你到现在还记着谁的仇？为了什么事？", "Who are you still holding a grudge against, and over what?"),
  mild("你偷吃过别人的东西吗？比如室友的外卖、同事的零食。", "Have you ever secretly eaten someone else's food? A roommate's takeout, a coworker's snacks?"),
  mild("你最近一次在网上和陌生人吵架，是为了什么？", "What was your last online argument with a stranger about?"),
  mild("你发过最后悔的一条朋友圈是什么？", "What's the post you most regret putting online?"),
  mild("描述一下你最不想让在座的人看到的那张自拍。", "Describe the one selfie you'd least want anyone here to see."),
  mild("你故意已读不回过谁？为什么？", "Who have you left on read on purpose, and why?"),
  mild("你最近一次在别人面前放屁是什么情况？", "When did you last fart in front of someone? What happened?"),
  mild("你追星或者为爱好做过最疯狂的事是什么？", "What's the most over-the-top thing you've ever done as a fan?"),
  mild("你说过最尴尬的一次口误是什么？", "What's your most embarrassing slip of the tongue?"),
  mild("你手机里谁的备注名最奇怪？念出来。", "Who's saved in your phone under the weirdest name? Read it out."),
  mild("你有没有暗中跟谁较劲，对方却一点都不知道？", "Have you ever had a secret rivalry with someone who had no idea?"),
  mild("你上一次被老板或老师当场抓包，是在干什么？", "What were you doing the last time a boss or teacher caught you red-handed?"),
  mild("你发朋友圈最装的一次是什么？", "What's the most staged thing you've ever posted?"),
  mild("你小时候最丢人的外号是什么？", "What was your most embarrassing nickname as a kid?"),
  mild("你上学时闯过最大的祸是什么？被叫家长了吗？", "What's the worst trouble you got into at school? Did your parents get called in?"),
  mild("你考试作过弊吗？用的什么招？", "Have you ever cheated on a test? How'd you pull it off?"),
  mild("现在谁还欠你钱？欠多少？", "Who owes you money right now, and how much?"),
  mild("你吹过最大的牛是什么？", "What's the biggest thing you've ever bragged about that wasn't true?"),
  mild("在座谁最适合当你的室友？谁最不适合？", "Who here would be your best roommate, and who would be the worst?"),
  mild("在座谁的手机你最想翻一翻？", "Whose phone here would you most like to snoop through?"),
  mild("在座谁最可能半夜三点打电话找你救急？", "Who here is most likely to call you at 3 a.m. needing to be rescued?"),
  mild("你相亲遇到过最奇葩的人是什么样？", "Who's the strangest person you've ever been set up with?"),
  mild("你最近一次心软，答应了什么不该答应的事？", "What's the last thing you said yes to that you really should've said no to?"),
  mild("认识在座的人之前，你有没有偷偷上网搜过谁？", "Did you secretly look anyone here up online before you met them?"),
  mild("你说过最违心的一句夸奖是什么？", "What's the most insincere compliment you've ever given?"),
  mild("你谈过最短的一段恋爱有多久？为什么分？", "What's your shortest relationship ever, and what ended it?"),
  mild("你说过最肉麻的一句情话是什么？", "What's the cheesiest thing you've ever said to someone you liked?"),
  mild("你见对象父母时，最尴尬的瞬间是什么？", "What's your most awkward moment meeting a partner's parents?"),
  mild("你收到过最难忘的一次表白是怎样的？", "What's the most memorable way someone's told you they liked you?"),
  mild("你在恋爱里做过最作的一件事是什么？", "What's the most dramatic thing you've ever done in a relationship?"),
  mild("你为了约会撒过谎吗？比如身高、工作？", "Have you ever lied to get a date? Height, job, anything?"),
  mild("你最长暗恋过一个人多久？TA 知道吗？", "What's the longest you've ever had a crush on someone? Did they ever find out?"),

  spicy("在座的人里，你最想亲谁？", "Who here would you most like to kiss?"),
  spicy("你的初吻是和谁？在哪儿？", "Who was your first kiss, and where did it happen?"),
  spicy("你最多同时和几个人暧昧过？", "What's the most people you've juggled at once?"),
  spicy("你劈过腿吗？或者被劈过？", "Have you ever cheated, or been cheated on?"),
  spicy("你有过一夜情吗？", "Have you ever had a one-night stand?"),
  spicy("你跟人亲热过最离谱的地方是哪儿？", "What's the most unexpected place you've ever hooked up?"),
  spicy("什么最能让你有感觉？", "What's your biggest turn-on?"),
  spicy("什么会让你瞬间下头？", "What's an instant turn-off for you?"),
  spicy("你撩人最大胆的一次，是怎么撩的？", "What's the boldest move you've ever made on someone?"),
  spicy("如果必须和在座一个人约会，你选谁？", "If you had to go on a date with someone here, who would it be?"),
  spicy("你觉得在座谁最像海王？", "Who here do you think is the biggest player?"),
  spicy("你最近一次偷看前任的朋友圈是什么时候？", "When did you last stalk your ex's socials?"),
  spicy("你和前任分手的真正原因是什么？", "What's the real reason you and your ex broke up?"),
  spicy("如果前任现在发消息说想复合，你会回吗？", "If your ex texted right now asking to get back together, would you reply?"),
  spicy("你最喜欢别人亲你哪里？", "Where do you love being kissed?"),
  spicy("给你上一次接吻打个分，满分十分。", "Rate your last kiss out of ten."),
  spicy("你喜欢过朋友的对象吗？", "Have you ever had feelings for a friend's partner?"),
  spicy("你暗恋过在座的谁吗？现在呢？", "Have you ever had a crush on someone here? What about now?"),
  spicy("你发过绝对不能让爸妈看到的照片吗？", "Have you ever sent a photo your parents must never see?"),
  spicy("你上一次被撩到脸红是什么时候？", "When did someone last make you blush?"),
  spicy("你用交友软件见网友，最离谱的一次是什么样？", "What's your wildest dating-app meetup story?"),
  spicy("你身上哪个部位最让你自信？", "What part of your body are you proudest of?"),
  spicy("你觉得在座谁最性感？", "Who's the sexiest person here?"),
  spicy("你对伴侣撒过最大的谎是什么？", "What's the biggest lie you've ever told a partner?"),
  spicy("你偷偷翻过对象的手机吗？发现了什么？", "Have you ever gone through a partner's phone? What did you find?"),
  spicy("你心里有没有一个忘不掉的白月光？是谁？", "Is there someone you've never quite gotten over? Who?"),
  spicy("你被分手的时候说过最卑微的一句话是什么？", "What's the most desperate thing you've ever said while getting dumped?"),
  spicy("你喝醉后给谁发过最后悔的消息？", "Who got the drunk text you regret the most?", {
    zh: "你深夜给谁发过最后悔的消息？",
    en: "Who got the late-night text you regret the most?",
  }),
  spicy("你睡觉穿什么？", "What do you wear to bed?"),
  spicy("如果能和一个明星过一夜，还不算出轨，你选谁？", "If you could spend one night with any celebrity and it didn't count as cheating, who would it be?"),
  spicy("你做过最冲动的一次表白是什么样的？", "What's the most impulsive confession you've ever made?"),
  spicy("你亲热的时候被人撞见过吗？怎么收场的？", "Have you ever been walked in on? How did that go?"),
  spicy("你能接受开放式关系吗？", "Could you ever be in an open relationship?"),
  spicy("你一晚上最多亲过几个人？", "What's the most people you've kissed in one night?"),
  spicy("你手机里有隐藏相册吗？里面大概是什么？", "Got a hidden album on your phone? What's roughly in it?"),
  spicy("如果今晚必须和在座一个人一起回家，你选谁？", "If you had to go home with someone here tonight, who would you pick?"),
  spicy("你对在座谁有过不该有的想法？", "Have you ever had thoughts about someone here that you shouldn't have?"),
  spicy("你最近一次在别人家过夜是什么时候？", "When did you last spend the night at someone's place?"),
  spicy("你有没有跟朋友越界过，事后又装作什么都没发生？", "Have you ever crossed the line with a friend, then acted like nothing happened?"),
  spicy("如果在座必须有一个人是你的前任，你选谁？", "If someone here had to be your ex, who would you pick?"),
  spicy("有什么事你绝对不想让现任或下一任知道？", "What's one thing you'd never want a current or future partner to find out?"),
  spicy("你和前任分手以后还亲热过吗？", "Have you ever hooked up with an ex after the breakup?"),
  spicy("你搜索记录里最见不得人的是什么？", "What's the most embarrassing thing in your search history?"),
  spicy("你有没有吊着过一个人？为什么？", "Have you ever led someone on? Why?"),
  spicy("你最后悔亲过谁？", "Who do you most regret kissing?"),
  spicy("你觉得在座谁接吻技术最好？你怎么知道的？", "Who here do you think is the best kisser? And how would you know?"),
  spicy("在座谁最像你的前任？", "Who here reminds you most of an ex?"),
  spicy("你在感情里当过备胎吗？或者把别人当过备胎？", "Have you ever been someone's backup plan? Or kept someone on the back burner?"),
  spicy("你能原谅出轨吗？", "Could you ever forgive cheating?"),
  spicy("你和没在一起的人做过最暧昧的事是什么？", "What's the flirtiest thing you've done with someone you weren't dating?"),
  spicy("你谈过不敢让朋友知道的恋爱吗？", "Have you ever dated someone you hid from your friends?"),
  spicy("对方穿什么你最没抵抗力？", "What's the one thing someone can wear that you just can't resist?"),
  spicy("你梦到过在座的谁吗？什么梦？", "Have you ever dreamed about someone here? What kind of dream?"),
  spicy("你觉得自己什么时候最性感？", "When do you feel sexiest?"),
  spicy("你和谁有过“差一点就在一起”的故事？", "Who's your “almost,” the one that nearly happened?"),
  spicy("你最近一次心动是什么时候，对谁？", "Who last gave you butterflies, and when?"),
  spicy("说实话，你更看重脸还是身材？", "Honestly, what matters more to you: face or body?"),
  spicy("你喝醉后做过最出格的事是什么？", "What's the wildest thing you've ever done drunk?", {
    zh: "你半夜做过最出格的事是什么？",
    en: "What's the wildest thing you've ever done after midnight?",
  }),
  spicy("你给在座的谁发过暧昧消息吗？", "Have you ever sent a flirty text to someone here?"),
  spicy("你身上有没有只有亲密的人才见过的纹身或胎记？在哪儿？", "Got a tattoo or birthmark only someone close has ever seen? Where?"),
  spicy("你最近一次被人搭讪，最后发展到哪一步？", "When did someone last hit on you, and how far did it go?"),
  spicy("在座谁要不是太熟，你早就下手了？", "Who here would you have made a move on if you weren't already friends?"),
  spicy("你有没有还不知道对方名字就先亲上了？", "Have you ever kissed someone before you even knew their name?"),
  spicy("你有没有在聚会上和人偷偷溜走过？", "Have you ever snuck off with someone at a party?"),
  spicy("你有没有玩真心话大冒险，玩着玩着就和人亲上了？", "Has a game of truth or dare ever ended with you kissing someone?"),
  spicy("你有没有和不该暧昧的人暧昧，还差点被抓包？", "Have you ever flirted with someone you shouldn't have and nearly gotten caught?"),

  // 特辣 (extreme): bolder than spicy, nothing anyone at the table would be hurt by
  extreme("你一共和几个人上过床？只说数字，不说是谁。", "How many people have you slept with? Just the number, no names."),
  extreme("你最近一次和人亲热是什么时候？对方是你什么人？", "When did you last get intimate with someone, and who were they to you?"),
  extreme("跟你亲热过的人里，有几个你已经想不起名字了？", "How many people you've hooked up with can't you even name anymore?"),
  extreme("你有没有跟一个人在一起，只是因为 TA 有钱或者对你有用？", "Have you ever been with someone just because they had money or could do something for you?"),
  extreme("你和人亲热过后，最快多久就把对方拉黑了？", "What's the fastest you've ever blocked someone after hooking up?"),
  extreme("你最荒唐的一次一夜情（或者差点发生的那次）是怎么开始的？", "How did your wildest one-night stand, or near miss, begin?"),
  extreme("你最近一次说“我爱你”是对谁说的？是真心的吗？", "Who did you last say “I love you” to, and did you mean it?"),
  extreme("你有没有偷偷录过音或者截过图，留着对付一个人？", "Have you ever secretly recorded or screenshotted someone to use against them?"),
  extreme("你偷偷打量过在座谁的身材？", "Whose body here have you secretly checked out?"),
  extreme("如果在座的人都出现在你的交友软件上，你会右滑谁？", "If everyone here popped up on your dating app, who would you swipe right on?"),
  extreme("满分十分，你给自己在床上打几分？", "Out of ten, how would you rate yourself in bed?"),
  extreme("你有没有在亲热的时候叫错过名字？", "Have you ever said the wrong name in the heat of the moment?"),
  extreme("你瞒着爸妈做过最出格的事是什么？", "What's the wildest thing you've done behind your parents' backs?"),
  extreme("你报复过前任吗？怎么报复的？", "Have you ever gotten back at an ex? How?"),
  extreme("为了让一个人留下来过夜，你找过最离谱的借口是什么？", "What's the most ridiculous excuse you've used to get someone to stay the night?"),
  extreme("你为了见一个人，做过最疯狂的事是什么？", "What's the craziest thing you've done just to see someone?"),
  extreme("你最想重来的一晚是哪一晚？那晚发生了什么？", "Which night would you most like to do over, and what happened?"),
  extreme("你有没有因为一个人长得好看，就原谅了 TA 很过分的事？", "Have you ever let someone off the hook for something awful just because they were hot?"),
  extreme("你做过最缺德的一件事是什么？", "What's the shadiest thing you've ever done?"),
  extreme("你追过已经有对象的人吗？后来怎么样了？", "Have you ever gone after someone who was taken? How did it end?"),
  extreme("你最想删掉的一段聊天记录是和谁的？为什么？", "Whose chat history would you most like to wipe, and why?"),
  extreme("你说过最狠的一句分手的话是什么？", "What's the cruelest breakup line you've ever used?"),
  extreme("你用小号做过什么不敢用大号做的事？", "What have you done on an alt account that you'd never do on your main?"),
  extreme("你离被警察带走最近的一次是什么时候？", "When did you come closest to being taken away by the police?"),
  extreme("你为了钱做过最不像你的事是什么？", "What's the most out-of-character thing you've done for money?"),
  extreme("你做过最让自己羞耻的一件事是什么？", "What's the thing you've done that you're most ashamed of?"),
  extreme("你有没有在朋友最需要你的时候放过 TA 鸽子？", "Have you ever bailed on a friend when they really needed you?"),
  extreme("你有没有为了合群，跟着别人一起欺负过谁？", "Have you ever gone along with picking on someone just to fit in?"),
  extreme("你有没有假装喜欢过一个人？为了什么？", "Have you ever faked being into someone? What for?"),
  extreme("你吃过最大的一次醋，是因为谁、为了什么？", "When were you the most jealous you've ever been, and over who?"),
  extreme("你在约会时说过最假的一句话是什么？", "What's the fakest thing you've ever said on a date?"),
  // 特辣, second batch (2026-12-12)
  extreme("说一件你做过、到现在只有一个人知道的事。", "Tell us something you did that only one person knows about."),
  extreme("你有没有在约会的时候，心里一直在想另一个人？想的是谁？", "Have you ever been on a date while thinking about someone else the whole time? Who was it?"),
  extreme("你偷偷嫉妒过在座的谁？嫉妒 TA 什么？", "Who here have you secretly been jealous of, and what for?"),
  extreme("要是在座的人能随便翻你手机里的一个 App，你最怕哪个？为什么？", "If everyone here could go through one app on your phone, which would you dread most, and why?"),
  extreme("你有没有差一点出轨过？最后是什么拦住了你？", "Have you ever come close to cheating? What stopped you?"),
  extreme("你在感情里做过最渣的一件事是什么？对方到现在知道吗？", "What's the worst thing you've ever done to someone you were seeing, and do they know to this day?"),
  extreme("你和人过夜以后，第二天早上最尴尬的一次是什么样？", "What's the most awkward morning after you've ever had?"),
  extreme("你最想对前任说、却一直没说出口的话是什么？现在说。", "What have you always wanted to say to an ex but never did? Say it now."),
  extreme("你偷过最贵的东西是什么？现在还在你手上吗？", "What's the most expensive thing you've ever stolen, and do you still have it?"),
  extreme("你追一个人花过最多的钱是多少？最后追到手了吗？", "What's the most money you've spent chasing someone, and did you get them in the end?"),
  extreme("你经历过最难看的一次分手是什么样？", "What's the ugliest breakup you've ever been through?"),
  extreme("你有没有为了一个暗恋的人，和好朋友闹翻过？", "Have you ever fallen out with a close friend over someone you had a crush on?"),
  extreme("你最想对在座谁说一声对不起？为什么？", "Who here do you most owe an apology, and what for?"),
];

export const DARES: Prompt[] = [
  mild("接下来一分钟，说什么都得唱出来。", "For the next minute, sing everything you say."),
  mild("模仿在座一个人，直到有人猜出是谁。", "Do an impression of someone here until somebody guesses who it is."),
  mild("给左边的人捏肩一分钟。", "Give the person on your left a one-minute shoulder rub."),
  mild("跳 15 秒舞，不许笑。", "Dance for 15 seconds without cracking a smile."),
  mild("用方言或外语讲一个笑话。", "Tell a joke in another language or dialect."),
  mild("和对面的人交换一件衣服或配饰，到下一轮为止。", "Swap a piece of clothing or an accessory with the person across from you until the next round."),
  mild("面无表情地念完一段绕口令。", "Get through a tongue twister with a completely straight face."),
  mild("让大家给你改一个微信昵称，保留到明天。", "Let everyone pick a new display name for you. Keep it until tomorrow."),
  mild("做 10 个俯卧撑，大家一起数。", "Do 10 push-ups while everyone counts."),
  mild("用 30 秒向大家推销你手边的一样东西。", "Pick something within arm's reach and sell it to everyone in 30 seconds."),
  mild("学三种动物叫，让大家猜。", "Make three animal noises and let everyone guess."),
  mild("让左边的人自拍一张丑照，设成你的锁屏，今晚不许换。", "The person on your left takes their ugliest selfie. It's your lock screen for the rest of the night."),
  mild("真诚地夸在座每个人一句。", "Give everyone here one sincere compliment."),
  mild("无实物表演吃一碗特别烫的面。", "Mime eating a bowl of noodles that's way too hot."),
  mild("用最温柔的声音骂一个人十秒。", "Roast someone for 10 seconds in the sweetest voice you've got."),
  mild("和一个人对视 20 秒，谁先笑谁输。", "Lock eyes with someone for 20 seconds. First to laugh loses."),
  mild("接下来三轮，说话前都要先举手。", "For the next three rounds, raise your hand before you speak."),
  mild("用屁股在空中写出你的名字。", "Write your name in the air with your butt."),
  mild("学主播开播，跟大家打个招呼。", "Say hi to everyone like an influencer going live."),
  mild("闭着眼给右边的人画一张像。", "Draw the person on your right with your eyes closed."),
  mild("用新闻联播的腔调，念出你最近发的一条朋友圈。", "Read your latest post out loud in your best news-anchor voice."),
  mild("给通讯录第三个人打电话，只说一句“我想你了”就挂。", "Call the third person in your contacts, say “I miss you,” and hang up."),
  mild("你指定一个人，右边的人用你的手机给 TA 发条消息，你能否决一次。", "You pick who. The person on your right texts them from your phone. You get one veto."),
  mild("给大家看你相册里最新的一张照片，不许挑。", "Show everyone the latest photo in your camera roll. No skipping."),
  mild("给左边的人编一段八卦，三句话讲完。", "Make up some juicy gossip about the person on your left. Three sentences, tops."),
  mild("平板支撑 30 秒。", "Hold a plank for 30 seconds."),
  mild("用脚趾夹起一样东西。", "Pick something up with your toes."),
  mild("给在座每个人起一个外号。", "Give everyone here a nickname."),
  mild("像走秀一样走一圈，让大家打分。", "Strut around the room like it's a runway and let everyone score you."),
  mild("把一首儿歌唱成摇滚。", "Sing a nursery rhyme like a rock star."),
  mild("用最性感的声音，念出手边任意一样东西的配料表。", "Read the ingredients on something nearby in your sexiest voice."),
  mild("不出声，演一个经典电影片段，让大家猜。", "Act out a famous movie scene without a word. Everyone guesses."),
  mild("放你最近听的一首歌，跟着唱副歌。", "Play the last song you listened to and sing along to the chorus."),
  mild("当一回导游，热情地介绍一下这个房间。", "Give everyone a tour of this room like a way-too-excited tour guide."),
  mild("学婴儿哭十秒。", "Cry like a baby for 10 seconds."),
  mild("单脚站 30 秒，不许扶东西。", "Stand on one leg for 30 seconds. No holding on to anything."),
  mild("用身体摆出一个英文字母，让大家猜。", "Make a letter of the alphabet with your body and let everyone guess."),
  mild("给大家看你最近发过的三个表情包。", "Show everyone the last three stickers or emojis you sent."),
  mild("用说唱介绍一下你自己。", "Introduce yourself in a rap."),
  mild("给家里人发一条语音，说“我爱你”。", "Send a family member a voice message saying “I love you.”"),
  mild("讲一个冷笑话，有人笑了才算过。", "Tell a corny joke. It only counts if someone laughs."),
  mild("用最夸张的演技，假装刚中了五百万。", "Act like you just won the lottery. Go all out."),
  mild("学《动物世界》的解说，讲讲在座一个人在干嘛。", "Narrate what someone here is doing like a nature documentary."),
  mild("学家里长辈打电话的样子。", "Do an impression of a parent or grandparent on the phone."),
  mild("只用表情，把你今天一整天演一遍。", "Act out your entire day using only your face."),
  mild("闭上眼，让别人递给你一样东西，只能用手摸，猜是什么。", "Close your eyes while someone hands you something. Guess what it is by touch alone."),
  mild("接下来一轮，你是全场的服务员，随叫随到。", "For the next round, you're everyone's waiter. Whoever calls, you come running."),
  mild("让右边的人用笔在你手臂上画个纹身，今晚不许洗。", "Let the person on your right draw a tattoo on your arm with a pen. It stays on all night."),
  mild("给大家看你最近一次网购的东西。", "Show everyone the last thing you ordered online."),
  mild("用三种不同的语气说“我没生气”。", "Say “I'm not mad” in three completely different tones."),
  mild("用一首歌的调子，把在座每个人的名字唱一遍。", "Sing everyone's name here to the tune of one song."),
  mild("单膝跪地，向右边的人深情求婚。", "Get down on one knee and propose to the person on your right. Make it heartfelt."),
  mild("让大家帮你写一段交友软件的自我介绍，你大声念出来。", "Let everyone write your dating profile, then read it out loud."),
  mild("用 30 秒给在座一个人写首情诗，然后深情朗读。", "Write a love poem for someone here in 30 seconds, then read it with feeling."),
  mild("用 30 秒说服大家，你是最理想的约会对象。", "You've got 30 seconds to convince everyone you're the ultimate catch."),

  spicy("挑一个人，看着 TA 的眼睛说一句情话。", "Pick someone, look them in the eye, and say something romantic."),
  spicy("坐在左边的人腿上，直到下一轮。", "Sit on the lap of the person on your left until the next round."),
  spicy("亲一下旁边那个人的脸颊。", "Kiss the person next to you on the cheek."),
  spicy("和对面的人亲一下嘴，两个人都点头才算。", "Kiss the person across from you on the lips, if you both say yes."),
  spicy("对左边的人说土味情话，直到 TA 笑出来。", "Hit the person on your left with cheesy pickup lines until they crack up."),
  spicy("跳 20 秒你最性感的舞。", "Do your sexiest dance for 20 seconds."),
  spicy("给对面的人跳一段 30 秒的大腿舞。", "Give the person across from you a 30-second lap dance."),
  spicy("邀请一个人跳 30 秒慢舞。", "Ask someone for a 30-second slow dance."),
  spicy("自己拿着手机，从最新的照片往前划一分钟，大家围观，不许跳过。", "Scroll back through your own camera roll for one minute while everyone watches. No skipping."),
  spicy("喂左边的人吃一口东西，全程对视。", "Feed the person on your left a bite of something, holding eye contact the whole time."),
  spicy("给前任发一条：“睡了吗？”", "Text an ex: “u up?”"),
  spicy("发一条朋友圈：“求脱单，要求如下”，写上三条，今晚不许删。", "Post to your story: “Looking for love. Must-haves:” and list three. It stays up all night."),
  spicy("给旁边的人一个 10 秒的拥抱。", "Give the person next to you a 10-second hug."),
  spicy("用最撩人的声音，念出你最近的一条聊天记录。", "Read your last text out loud in your most seductive voice."),
  spicy("当着大家的面，给你暗恋过的人最新的动态点个赞。", "Like the latest post from someone you've had a crush on. Right now, in front of everyone."),
  spicy("对着在座一个人，跳一段动物求偶舞。", "Do an animal mating dance for someone here."),
  spicy("脱掉一件衣服，首饰、袜子也算，到下一轮再穿回来。", "Take off one item of clothing until the next round. Socks and jewellery count."),
  spicy("给在座每个人打个约会分，满分十分。", "Rate everyone here as a date, out of ten."),
  spicy("打开你最常用的社交软件，让大家看你的搜索记录。", "Open your most-used social app and show everyone your recent searches."),
  spicy("不说名字，用三句话夸在座一个人最有魅力的地方，让大家猜是谁。", "Describe what's attractive about someone here in three sentences, no names. Everyone guesses who."),
  spicy("和左边的人十指相扣，直到下一轮。", "Hold hands with the person on your left, fingers laced, until the next round."),
  spicy("你说三个名字，左边的人挑一个，用你的手机给 TA 发“我喜欢你很久了”。", "Name three people. The person on your left picks one and texts them from your phone: “I've liked you for ages.”"),
  spicy("扭着胯，写出你暗恋对象的名字缩写。", "Spell out your crush's initials with your hips."),
  spicy("贴着对面那个人的耳朵慢慢数到十，要多撩有多撩。", "Slowly count to ten in the ear of the person across from you, as seductively as you can."),
  spicy("给大家看你最近一次发给别人的自拍，说出发给了谁。", "Show everyone the last selfie you sent someone, and say who got it."),
  spicy("给最近和你最暧昧的人发一句“想你了”。", "Text whoever you've been flirting with lately: “thinking about you.”"),
  spicy("用最勾人的眼神盯着一个人 10 秒，不许笑。", "Give someone your most seductive stare for 10 seconds. No laughing."),
  spicy("和旁边的人用嘴传一张纸巾，不许用手。", "Pass a napkin mouth to mouth with the person next to you. No hands."),
  spicy("和对面的人用情侣的语气聊一分钟。", "Talk to the person across from you like a couple for one minute."),
  spicy("温柔地给左边的人按摩手 30 秒。", "Give the person on your left a gentle 30-second hand massage."),
  spicy("闭上眼，大家悄悄选一个人来牵你的手，猜是谁。", "Close your eyes while the table quietly picks someone to hold your hand. Guess who."),
  spicy("大家投票谁和你最配，TA 同意的话，拍张情侣照设成锁屏，今晚不许换。", "Everyone votes for your best match here. If they say yes, take a couple selfie. It's your lock screen tonight."),
  spicy("现在拍一张你最性感的自拍，给大家看。", "Take your sexiest selfie right now and show everyone."),
  spicy("和旁边的人交换上衣，穿到游戏结束。", "Swap tops with the person next to you and wear theirs until the game's over."),
  spicy("让左边的人用手指在你背上写一个词，你来猜。", "Have the person on your left trace a word on your back with their finger. Guess the word."),
  spicy("用一句话把一个人夸到脸红，不许说“好看”。", "Make someone blush with one compliment. You can't say “hot” or “pretty.”"),
  spicy("用最撩的语气，对在座每个人说一句“晚安”。", "Say “good night” to everyone here in your most seductive voice."),
  spicy("用自己的手，演一段偶像剧里的吻戏。", "Act out a dramatic movie kiss with your own hand."),
  spicy("和对面的人额头贴额头，坚持 15 秒不笑。", "Press foreheads with the person across from you for 15 seconds without laughing."),
  spicy("和旁边的人喝交杯酒。", "Link arms with the person next to you and drink together like newlyweds.", {
    zh: "和旁边的人挽着手臂，像新人一样对 TA 说一句誓言。",
    en: "Link arms with the person next to you like newlyweds and say a vow to them.",
  }),
  spicy("给大家看你手机里暗恋对象的备注名。", "Show everyone what your crush is saved as in your phone."),
  spicy("和左边的人搭戏，演第一次约会结束、在门口道晚安的那一幕。", "With the person on your left, act out the goodnight at the door after a perfect first date."),
  spicy("选一个人，把你一直想对 TA 说却没说的话说出来。", "Pick someone and tell them something you've always wanted to say but never have."),
  spicy("让大家看你和最近暧昧对象的最后五条聊天。", "Show everyone your last five messages with whoever you've been flirting with."),
  spicy("坐到你觉得在座最好看的人旁边，待到游戏结束。", "Move next to the best-looking person here and stay there until the game's over."),
  spicy("给对面的人来个壁咚，再说一句霸道总裁的台词。", "Hand on the wall, K-drama style: corner the person across from you and give them your smoothest line."),
  spicy("慢动作脱掉外套或卫衣，演成脱衣舞，只脱这一件。", "Take off your jacket or hoodie in slow motion, striptease-style. Just that one layer."),
  spicy("从背后抱着旁边的人，摆出《泰坦尼克号》船头的经典姿势，坚持 10 秒。", "Hold the person next to you from behind and strike the Titanic “I'm flying” pose for 10 seconds."),
  spicy("大家指定一个人，你用一句话约 TA，TA 当场答应或拒绝。", "Everyone picks someone. Ask them out in one line. They say yes or no on the spot."),

  // 特辣 (extreme): whoever a dare touches is named by seat; a no moves it left, and only the one who drew it pays
  extreme("从你左边开始数，找到第一个单身的人，亲一下 TA 的脸颊。TA 不愿意就接着往左找下一个单身的；一个都没有，你认罚。", "Count to your left to the first single person and kiss their cheek. If they'd rather not, keep going left to the next single person; if nobody's up for it, take the penalty."),
  extreme("让左边的人在你脸上亲一个口红印（没有口红就用笔画一个），留到游戏结束。", "Have the person on your left kiss a lipstick mark onto your cheek (no lipstick? draw one) and keep it till the game ends."),
  extreme("公主抱对面的人走五步。没把握就直接认罚。", "Carry the person across from you five steps, bridal style. Not sure you can? Take the penalty instead."),
  extreme("和旁边的人玩百奇游戏：一根百奇（或者薯条）两人各咬一头往中间吃。TA 随时可以松口，不罚；你先松口，你认罚。", "Play the Pocky game with the person next to you: each of you bites one end of a Pocky stick (or a fry) and eats toward the middle. They can let go any time, no penalty. If you let go first, you take it."),
  extreme("闭上眼，在座的人想亲就亲你的脸颊一下，不想就不亲。睁眼猜有几个人亲了，猜错认罚，正确答案大家保密。", "Close your eyes. Anyone who wants to can kiss your cheek, or not. Open your eyes and guess how many did. Guess wrong and take the penalty; nobody tells you the real number."),
  extreme("用最撩的声音对右边的人说“今晚别走了”，TA 必须接一句。", "In your most seductive voice, tell the person on your right “Stay tonight.” They have to answer."),
  extreme("让对面的人用两根手指按住你脖子侧边，数一数你十秒心跳几下，然后报出数字。", "Have the person across from you press two fingers to the side of your neck, count your pulse for ten seconds and say the number."),
  extreme("背起左边的人，做五个深蹲。没把握就直接认罚。", "Give the person on your left a piggyback and do five squats. Not sure you can? Take the penalty instead."),
  extreme("和对面的人只用嘴传一块冰，来回三次，掉了你认罚。", "Pass an ice cube mouth to mouth with the person across from you, three times back and forth. Drop it and you take the penalty."),
  extreme("用嘴喂旁边的人吃一颗葡萄（或者一颗软糖）。", "Feed the person next to you a grape (or a gummy) with your mouth."),
  extreme("只用嘴，从左边第一个戴着皮筋（或者手链）的人手腕上把它取下来，套到你自己手腕上。", "Mouth only: take the hair tie (or bracelet) off the wrist of the first person on your left who's wearing one, and get it onto your own."),
  extreme("对着旁边的人的脖子轻轻吹气十秒。TA 笑了你赢，没笑你认罚。", "Blow softly on the neck of the person next to you for ten seconds. If they laugh, you win; if not, take the penalty."),
  extreme("让对面的人躺下，你撑在 TA 上方，脸对脸做十秒平板支撑。撑不住就往旁边倒，认罚。", "Have the person across from you lie down, then hold a plank above them, face to face, for ten seconds. Starting to drop? Roll aside and take the penalty."),
  extreme("在手腕内侧放一颗糖（或者一点奶油），让左边的人不用手吃掉，全程看着你的眼睛。", "Put a candy (or a dab of whipped cream) on your inner wrist. The person on your left eats it off, no hands, eyes on yours the whole time."),
  extreme("闭上眼，大家悄悄挑一个人站到你面前，你只能摸 TA 的脸来猜是谁，猜错认罚。", "Close your eyes while the table quietly picks someone to stand in front of you. Guess who it is by touching only their face; guess wrong and take the penalty."),
  extreme("和旁边的人搭戏演一段吻戏：各说一句台词，两个人慢慢靠近，鼻尖贴鼻尖，坚持十秒。", "Act out a kiss scene with the person next to you: say a line each, lean in slowly and hold it nose to nose for ten seconds."),
  extreme("在座每个人你都要亲一下，亲哪儿由 TA 指：脸颊、额头或者手背。TA 摇头就跳过。", "Kiss everyone here, wherever they point: cheek, forehead or the back of the hand. A head shake means skip them."),
  extreme("让对面的人闻一下你的脖子（或者手腕），然后只能用最撩的词形容你的味道。", "Let the person across from you smell your neck (or wrist), then describe your scent in the most flattering words they can."),
  extreme("闭上眼，让左边的人用一根手指从你的额头慢慢划到下巴，你不许笑，笑了认罚。", "Close your eyes while the person on your left slowly traces one finger from your forehead down to your chin. Laugh and you take the penalty."),
  extreme("贴着旁边的人的耳朵，小声说出你今晚最想和 TA 做的一件事（说得出口的那种），TA 决定要不要公开。", "Whisper in the ear of the person next to you the one thing you'd most like to do with them tonight (something you could say out loud). They decide whether the table hears it."),
  extreme("让对面的人用笔在你的锁骨（或者手臂）上签 TA 的名字，留到游戏结束。", "Have the person across from you sign their name on your collarbone (or your arm) in pen, and keep it till the game ends."),
  extreme("三十秒内，想办法让对面的人脸红：可以说话、可以靠近，就是不许碰到。TA 没脸红，你认罚。", "You have thirty seconds to make the person across from you blush: talk, lean in, just no touching. If they don't blush, you take the penalty."),
  extreme("左边的人决定你要对 TA 做什么：抱一下、亲一下脸颊，或者牵手一轮。你不许讨价还价。", "The person on your left chooses what you do to them: a hug, a kiss on the cheek, or holding hands for a round. No haggling."),
  extreme("给对面的人写一张欠条：欠 TA 一个吻（脸颊或者手背），游戏结束前 TA 随时可以来讨。", "Write an IOU to the person across from you: you owe them one kiss (cheek or back of the hand), and they can cash it in any time before the game ends."),
  extreme("和旁边的人猜拳，三局两胜。你输了，就回答 TA 问的任何一个问题，不想答就认罚。", "Play rock-paper-scissors with the person next to you, best two out of three. Lose, and you answer any one question they ask, or take the penalty."),
  extreme("和左边的人比对视，谁先眨眼谁输，输的人被赢的人亲一下脸颊。", "Have a staring contest with the person on your left. First to blink loses, and the winner kisses the loser on the cheek."),
  extreme("在座每个人用一个词形容你撩人的样子，你只能点头。", "Everyone gives one word for what you're like when you flirt. You just nod."),
  extreme("和对面的人演一段“分手多年后街头重逢”的戏，一分钟，或者等大家喊停。", "With the person across from you, act out running into each other years after a breakup. One minute, or until the table calls it."),
  extreme("给旁边的人涂一次口红（或者润唇膏），涂出界你认罚。", "Put lipstick (or lip balm) on the person next to you. Go outside the lines and you take the penalty."),
  extreme("演一遍你喝醉以后（或者假装喝醉）撩人的样子，三十秒。", "Show everyone how you flirt when you're drunk (or how you would). Thirty seconds."),
  extreme("抱住左边的人，一直抱到下一次瓶子停下来。", "Hug the person on your left and don't let go until the bottle next stops spinning."),
  // 特辣, second batch (2026-12-12)
  extreme("让对面的人亲一下你的脖子，或者只是假装亲，由 TA 决定。", "Let the person across from you kiss your neck, or just pretend to. Their call."),
  extreme("和旁边的人跳十秒探戈，最后把 TA 往后放倒做个下腰。没把握就直接认罚。", "Tango with the person next to you for ten seconds and finish by dipping them. Not sure you can? Take the penalty instead."),
  extreme("牵起左边的人的手，用最慢的速度从指尖一路吻到手腕，到手腕为止。", "Take the hand of the person on your left and kiss your way from their fingertips to their wrist, as slowly as you can. The wrist is where it stops."),
  extreme("大家当面用桌上吃的东西（不放饮料）给你调一勺“黑暗料理”，你一口吃掉。先说你对什么过敏、不吃什么，每样你都能喊停。", "Right in front of you, the table mixes a spoonful of “mystery food” from the food here (no drinks), and you eat it in one go. Name your allergies and what you don't eat first; you can veto anything."),
  extreme("用最慢、最撩的方式，解开对面的人外套（或者袖口）上的一颗扣子，再扣好，全程看着 TA。", "As slowly and seductively as you can, undo one button on the jacket (or cuff) of the person across from you, then do it back up, eyes on theirs the whole time."),
  extreme("和旁边的人背对背站好，大家问三个关于你们俩的问题（比如“谁更会撩”），你们同时指答案；对不上一题，你认罚。", "Stand back to back with the person next to you. The table asks three questions about you two (like “Who's the bigger flirt?”) and you both point at once. One mismatch and you take the penalty."),
  extreme("让左边的人轻轻咬一下你的耳垂（戴耳环先摘），然后老实说心动了没有。", "Let the person on your left give your earlobe a gentle bite (earrings out first), then admit whether your heart skipped."),
  extreme("当着大家，演一段你被甩时的样子，演到有人心疼你为止，最多一分钟。", "Act out what you were like when you got dumped, until someone here feels sorry for you. One minute, max."),
  extreme("让对面的人把一块冰从你后背的衣领放进去，你不许出声，出声了你认罚。", "Let the person across from you drop an ice cube down the back of your collar. Not a sound; make one and you take the penalty."),
  extreme("用你最诚恳的语气，对旁边的人说“我们分手吧”，TA 有三十秒挽留你，你心软了就认罚。", "In your most sincere voice, tell the person next to you “I think we should break up.” They get thirty seconds to win you back; cave and you take the penalty."),
  extreme("让左边的人握住你的手腕当“测谎仪”，大家问你三个关于感情的问题（不问床上的细节）。TA 判你说谎两次，或者你有一题不答，你认罚。", "The person on your left holds your wrist as your “lie detector” while the table asks three questions about your love life (nothing about what happens in bed). Get called a liar twice, or skip a question, and you take the penalty."),
];

/**
 * 悄悄话 (whispers, the party game Paranoia): the one picked reads a question no one else sees, about
 * the people at the table, and answers out loud with just a name. A coin decides whether the table
 * gets to hear the question. Each one is answered with someone at the table, so it asks 在座谁 /
 * "Who here". Mild ones stay off love lives except gently; spicy ones are flirty, never explicit,
 * and none mentions drinking.
 */
export const SECRETS: Prompt[] = [
  mild("在座谁最可能在群里潜水，从来不说话？", "Who here lurks in the group chat and never says a word?"),
  mild("在座谁最可能迟到一个小时，还发“快到了”？", "Who here is most likely to be an hour late and still text “almost there”?"),
  mild("在座谁最可能半夜三点还在刷手机？", "Who here is most likely still scrolling at 3 a.m.?"),
  mild("在座谁最会装淡定？", "Who here is best at looking calm while panicking inside?"),
  mild("在座谁最可能看动画片看哭？", "Who here is most likely to cry at a cartoon?"),
  mild("在座谁最可能为了打折买一堆用不上的东西？", "Who here is most likely to buy a pile of stuff they don't need because it was on sale?"),
  mild("在座谁去 KTV 最可能抢麦不放？", "Who here hogs the mic at karaoke?"),
  mild("在座谁最可能忘记好朋友的生日？", "Who here is most likely to forget a best friend's birthday?"),
  mild("在座谁最适合去当演员？", "Who here missed their calling as an actor?"),
  mild("在座谁在荒岛上能活最久？", "Who here would last the longest on a desert island?"),
  mild("在座谁说的话你最不敢全信？", "Who here would you trust least to tell it straight?"),
  mild("在座谁最可能突然辞职去环游世界？", "Who here is most likely to quit their job and travel the world?"),
  mild("在座谁最可能一不小心成了网红？", "Who here is most likely to go viral by accident?"),
  mild("在座谁最可能把自己锁在门外？", "Who here is most likely to lock themselves out?"),
  mild("在座谁最可能开会开着开着睡着？", "Who here is most likely to nod off in a meeting?"),
  mild("在座谁最怕鬼？", "Who here is the most scared of ghosts?"),
  mild("在座谁砍价最狠？", "Who here is the toughest haggler?"),
  mild("在座谁能一个人吃完一整个披萨？", "Who here could finish a whole pizza alone?"),
  mild("在座谁最可能把秘密说漏嘴？", "Who here is most likely to let a secret slip?"),
  mild("在座谁以后最可能当老板？", "Who here is most likely to end up the boss?"),
  mild("在座谁最可能老了养一屋子猫？", "Who here is most likely to end up with a house full of cats?"),
  mild("在座谁最爱发又长又深沉的朋友圈？", "Who here posts the longest, deepest captions?"),
  mild("在座谁最可能在旅行时把护照弄丢？", "Who here is most likely to lose their passport on a trip?"),
  mild("在座谁最记仇？", "Who here holds a grudge the longest?"),
  mild("在座谁做饭最好吃？猜的也算。", "Who here is the best cook? A guess counts."),
  mild("在座谁最可能在家偷偷练舞？", "Who here secretly practises dance moves at home?"),
  mild("在座谁最可能明天就把今晚的事讲给所有人听？", "Who here will have told everyone about tonight by tomorrow?"),
  mild("在座谁最可能去参加真人秀？", "Who here is most likely to go on a reality show?"),
  mild("在座谁最可能在超市试吃区吃饱？", "Who here is most likely to make a meal out of free samples?"),
  mild("在座谁看恐怖片最可能一直捂着眼睛？", "Who here watches horror movies through their fingers?"),
  mild("在座谁的笑点最低？", "Who here laughs at literally anything?"),
  mild("在座谁最可能手机屏幕碎了还接着用一年？", "Who here would keep using a cracked phone screen for a year?"),
  mild("在座谁最可能和陌生人聊成朋友？", "Who here could make friends with any stranger?"),
  mild("在座谁最可能半夜突然想吃火锅？", "Who here is most likely to crave hot pot at midnight?"),
  mild("在座谁最可能最早结婚？", "Who here will get married first?"),
  mild("在座谁在婚礼上最可能扑过去抢捧花？", "Who here would dive for the bouquet at a wedding?"),

  spicy("在座谁最可能和前任复合？", "Who here is most likely to get back with an ex?"),
  spicy("在座谁最可能有一段谁都不知道的感情？", "Who here most likely has a relationship nobody knows about?"),
  spicy("在座谁最会说情话？", "Who here is the smoothest talker when it comes to romance?"),
  spicy("在座谁最可能第一次约会就去了对方家？", "Who here is most likely to go home with someone after a first date?"),
  spicy("在座谁最可能偷偷喜欢过在座的人？", "Who here has most likely had a crush on someone at this table?"),
  spicy("在座谁最可能半夜给前任发消息？", "Who here is most likely to text an ex at midnight?"),
  spicy("在座谁最可能在交友软件上同时聊好几个？", "Who here is most likely juggling several dating-app chats at once?"),
  spicy("在座谁最可能先说“我爱你”？", "Who here is most likely to say “I love you” first?"),
  spicy("在座谁的恋爱史最精彩？", "Who here has the wildest love life?"),
  spicy("在座谁最可能和同事谈恋爱？", "Who here is most likely to date a coworker?"),
  spicy("在座谁最可能为了爱情搬去另一个城市？", "Who here would move to another city for love?"),
  spicy("在座谁最可能被前任拉黑过？", "Who here has most likely been blocked by an ex?"),
  spicy("在座谁最可能有过一夜情？", "Who here has most likely had a one-night stand?"),
  spicy("在座谁今天穿得最性感？", "Who here is dressed the sexiest tonight?"),
  spicy("如果要和在座一个人被困在电梯里一整晚，你选谁？", "If you had to be stuck in an elevator overnight with someone here, who would it be?"),
  spicy("在座谁最可能偷看对象的手机？", "Who here is most likely to go through their partner's phone?"),
  spicy("在座谁最常被搭讪？", "Who here gets hit on the most?"),
  spicy("在座谁最可能和刚认识的人亲上？", "Who here is most likely to kiss someone they just met?"),
  spicy("在座谁的眼神最勾人？", "Who here has the most dangerous eyes?"),
  spicy("在座谁最可能在别人看不到的地方有纹身？", "Who here most likely has a tattoo where no one can see it?"),
  spicy("在座谁最可能把暧昧对象说成“普通朋友”？", "Who here is most likely to call a situationship “just a friend”?"),
  spicy("在座谁的约会翻车故事你最想听？", "Whose worst-date story do you most want to hear?"),
  spicy("在座谁最可能在派对上和陌生人贴身跳舞？", "Who here is most likely to dance up close with a stranger at a party?"),
  spicy("在座谁分手后最可能马上无缝衔接？", "Who here is most likely to jump straight into the next relationship after a breakup?"),
  spicy("在座谁最可能整晚被对象查岗？", "Whose partner is most likely checking up on them all night?"),
  spicy("在座谁最可能还留着前任送的东西？", "Who here most likely still keeps something an ex gave them?"),
  spicy("在座你最想看谁谈恋爱的样子？", "Who here would you most like to see head over heels?"),
  spicy("在座谁最可能主动追人？", "Who here is most likely to make the first move?"),
  spicy("在座谁的前任最多？", "Who here has the most exes?"),
  spicy("在座谁的身材你最羡慕？", "Whose body here are you most jealous of?"),
  spicy("在座谁最可能先提分手？", "Who here is most likely to be the one who ends it?"),
  spicy("在座谁最可能有过一段说不出口的暗恋？", "Who here has most likely had a crush they could never tell anyone about?"),

  // 特辣 (extreme): flirty and bold, never cruel
  extreme("如果在座的人里只能和一个人上床，你选谁？", "If you could sleep with only one person here, who would it be?"),
  extreme("在座你最想让谁为你吃醋？", "Who here would you most like to make jealous?"),
  extreme("你觉得在座谁在床上最厉害？", "Who here do you think is best in bed?"),
  extreme("在座谁最可能和你一起做一件疯狂到不能告诉别人的事？", "Who here is most likely to do something with you so wild you'd never tell a soul?"),
  extreme("在座谁最可能已经偷偷喜欢你很久了？", "Who here has most likely had a thing for you for ages?"),
  extreme("在座你最不想被谁看到你的聊天记录？", "Who here would you least want reading your chats?"),
  extreme("在座你最想让谁今晚坐在你腿上？", "Who here would you most like sitting on your lap tonight?"),
  extreme("在座谁最可能把今晚的事全都说出去？", "Who here is most likely to tell everyone about tonight?"),
  extreme("在座谁最可能偷偷翻过你的朋友圈很多遍？", "Who here has most likely scrolled all the way through your profile?"),
  extreme("如果必须和在座一个人结婚，你选谁？", "If you had to marry someone here, who would it be?"),
  extreme("在座谁的前任你最好奇？", "Whose ex are you most curious about?"),
  extreme("在座谁最可能在你耳边说一句话就让你脸红？", "Who here could make you blush with one line in your ear?"),
  extreme("在座谁让你最想犯一次错？", "Who here would be your favourite mistake?"),
  extreme("在座谁最可能让你今晚心动到睡不着？", "Who here is most likely to keep you up tonight?"),
  extreme("在座谁最可能梦到过和你亲热？", "Who here has most likely dreamed about hooking up with you?"),
  extreme("在座谁最可能已经在心里给你打过分？", "Who here has most likely already rated you in their head?"),
  // 特辣, second batch (2026-12-12)
  extreme("在座谁最可能在这局结束后和你单独待着？", "Who here is most likely to stay behind with you once the game's over?"),
  extreme("在座谁最能让你在感情里破例？", "Who here could make you break your own dating rules?"),
  extreme("在座谁的嘴唇看起来最适合接吻？", "Who here has the most kissable lips?"),
  extreme("在座你最愿意当谁的备胎？", "Who here would you happily be a backup for?"),
  extreme("在座你最可能和谁躲进洗手间亲上？", "Who here are you most likely to end up making out with in the bathroom?"),
  extreme("在座谁最可能和你亲热完，第二天装作不认识你？", "Who here is most likely to hook up with you and act like they don't know you the next day?"),
  extreme("在座谁最可能成为你下一个暧昧对象？", "Who here is most likely to be your next situationship?"),
];

/**
 * A player's own limits (每人底线): cards they'd rather skip. `mild` deals them mild cards even at a
 * spicy table; the others are read off a card's words, so a card the table writes itself is
 * checked the same way.
 */
export type Limit = "touch" | "phone" | "love" | "mild" | "hot";
/** `hot` (不要特辣) deals spicy cards at an extreme table; `mild` deals mild ones at any table. */
export const LIMITS: Limit[] = ["touch", "phone", "love", "hot", "mild"];

/** The hottest cards a player with these limits is dealt, at a table of this heat. */
export function heatFor(table: Heat, limits: readonly Limit[]): Heat {
  if (limits.includes("mild")) return 1;
  if (limits.includes("hot") && table === 3) return 2;
  return table;
}

/** A dare that touches someone: kisses, hugs, hands, laps, lips, necks and ears, feeding, carrying, a
 * slow dance or a tango. The cards name who by seat (2026-12-12), so it reads the touch itself. */
const TOUCH =
  /慢舞|探戈|拥抱|抱(?!怨|歉)|吻(?!戏)|亲(?!爱|自|口|身|戚|人|手|近|的人)|牵|挽着|十指|按摩|捏肩|揉|摸(?![，。])|喂(?![，？！。\s])|咬|贴着|额头贴|鼻尖|坐在.{0,6}腿上|大腿舞|背起|背对背|背上写|壁咚|交杯|用嘴|嘴传|蝴蝶结|同一条围巾|的人脱掉|扶着|口袋|吹气|闻一下|手指|口红|签.{0,6}名|锁骨|心跳|脖子|耳垂|耳朵|衣领|扣子|手腕|下巴|撑在|手臂上画|\b(kiss|hug|cuddle|lap|massage|hold hands|slow dance|touch)/i;
/** (a kiss blown across the room touches nobody. No `(?<!飞)` in the pattern itself: an iPhone before
 * iOS 16.4 can't read one, and then none of the game loads) */
const touches = (text: string) => TOUCH.test(text.replace(/飞吻|相亲/g, ""));
/** Showing, reading out or sending something from your phone. */
const PHONE = /手机|相册|微信|朋友圈|通讯录|锁屏|自拍|聊天|社交软件|搜索记录|表情包|发一[条句]|发消息|给[^，。]{0,10}打电话|语音|备注|动态|网购|\b(phone|text|selfie|camera roll|photos?|instagram|wechat|screen time|post)\b/i;
/** A truth only uses the phone when it says to show it or read from it. */
const SHOW = /给大家看|念出来|打开/;
/** Love lives: exes, crushes, dates, kisses, flirting and what goes with them. */
const LOVE =
  /前任|初恋|初吻|暗恋|恋爱|感情|爱情|爱你|爱上|约会|相亲|上床|上过床|床上|一张床|被甩|想要一个人|吃[^，。？]{0,8}醋|亲爱的|一夜情|难追|追到手|有对象|下一任|分手|犯一次错|偷偷看你|梦到过你|单独待|单身|口红印|吻|表白|情话|情诗|情侣|对象|伴侣|现任|下一任|亲热|亲你|亲过|亲谁|亲上|亲嘴|亲一下|接吻|吻|一夜情|暧昧|劈.?腿|出轨|吊着|主动追|贴身|看不到的地方|困在(?:电梯|小木屋)|床头|绯闻|亲手拆|亲错|亲不亲|桃花|断干净|牵着在座|发生点什么|不只做朋友|催婚|带.{0,2}回家过年|520|新婚|单独给谁|海王|性感|撩|勾人|心动|下头|有感觉|过夜|第一次|白月光|备胎|开放式|越界|在一起|分手|复合|喜欢过|喜欢你|求婚|脱单|交友软件|网友|搭讪|下手|不该有的想法|梦到|腿上|一起回家|身材|穿什么|亲密|溜走|魅力|求偶|大腿舞|脱衣|壁咚|脸红|最好看|结婚|捧花|约 TA|\b(ex|exes|crush|date|dating|kiss|flirt|sexy|romance|romantic|relationship|hook up|one-night|in love)\b/i;

/** Under a dare that touches someone it names by seat: they can say no, and then it moves left. */
export const SAY_NO: T = {
  zh: "TA 不想，就问左边下一个；都不想，你认罚。",
  en: "If they say no, ask the next person on your left. Nobody? Take the penalty.",
};
const SEAT = /左边|右边|对面|旁边|\b(left|right|across|next to)\b/i;
/** Whether a dare shows SAY_NO: it touches someone it names by seat, and doesn't say itself what a no does. */
export function saysNo(text: string): boolean {
  return touches(text) && SEAT.test(text) && !/不愿意|摇头|不想就/.test(text);
}

/** Which limits a card runs into. Built-in cards are read in Chinese; the table's own in whatever it wrote. */
export function limitsOf(text: string, kind: "truth" | "dare" | "secret"): Limit[] {
  const out: Limit[] = [];
  if (kind === "dare" && touches(text)) out.push("touch");
  if (kind !== "secret" && PHONE.test(text) && (kind === "dare" || SHOW.test(text))) out.push("phone");
  if (LOVE.test(text)) out.push("love");
  return out;
}

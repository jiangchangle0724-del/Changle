import type { T } from "../i18n";

export type Heat = 1 | 2 | 3;
/** `custom`: the card when the table plays for its own penalty instead of drinks. */
export type Prompt = T & { heat: Heat; custom?: T };

/*
 * Each card is written in both languages, the way people at a party would say it, not translated
 * word for word: a WeChat Moments post in Chinese can be a social post in English. The English says
 * what the Chinese says, no more and no less, and is easy the first time it's heard: everyday words,
 * short sentences, one thing in each, no idioms, and the same few words for the same thing every time
 * ("take the penalty", "on your left", "across from you", "next to you"). It's read out loud in a noisy
 * room (Steve, 2026-12-25: the English before this was inaccurate and hard to follow). A phone shows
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
  mild("你手机里最近一次搜索的是什么？当场给大家看。", "What was the last thing you searched for on your phone? Show everyone now."),
  mild("你最近一次撒谎骗了谁？骗的什么？", "Who did you last lie to? What was the lie?"),
  mild("在座谁给你的第一印象和现在差别最大？", "Who here turned out to be the most different from what you first thought?"),
  mild("你做过最社死的一件事是什么？", "What's the most embarrassing thing you've ever done in front of other people?"),
  mild("有什么东西大家都爱，你却偷偷受不了？", "What's something everyone loves but you secretly hate?"),
  mild("你做过最离奇的梦是什么？", "What's the strangest dream you've ever had?"),
  mild("你现在卡里大概有多少钱？说个范围就行。", "About how much money is in your bank account right now? A rough number is fine."),
  mild("如果能和在座一个人互换人生一天，你选谁？", "If you could trade lives with someone here for one day, who would you pick?"),
  mild("你小时候信过最离谱的一件事是什么？", "What's the craziest thing you believed when you were little?"),
  mild("你上一次装病请假，是为了躲什么？", "The last time you pretended to be sick, what were you trying to avoid?"),
  mild("你经历过最尬的一次约会是什么样的？", "What was your most awkward date like?"),
  mild("你相册里最奇怪的一张照片是什么？讲讲来历。", "What's the strangest photo on your phone? Tell us the story behind it."),
  mild("你有什么怪癖是在座的人都不知道的？", "What strange habit do you have that nobody here knows about?"),
  mild("如果今晚必须删掉一个微信好友，你删谁？", "If you had to delete one friend from your phone tonight, who would it be?"),
  mild("你最近一次认错人是什么情况？", "When did you last mistake someone for another person? What happened?"),
  mild("你花过最冤枉的一笔钱是买了什么？", "What have you bought that was the biggest waste of money?"),
  mild("你一个人在家时会干什么幼稚的事？", "What childish things do you do when you're home alone?"),
  mild("有什么事你打死都不想让爸妈知道？", "What's one thing you never want your parents to find out?"),
  mild("你上次假笑是在应付谁？", "Who did you last give a fake smile to?"),
  mild("你上次说“我在路上了”的时候，其实在干嘛？", "The last time you said “I'm on my way,” what were you really doing?"),
  mild("你最想撤回的一条消息是什么？", "Which message do you most wish you could take back?"),
  mild("你屏蔽过谁的朋友圈？为什么？", "Whose posts have you blocked or muted? Why?"),
  mild("你最近一次被人当面拒绝是什么时候？", "When did someone last say no to you, right to your face?"),
  mild("有什么事你其实不会，却一直装作很会？", "What do you pretend to be good at, even though you're not?"),
  mild("你最拿不出手的爱好是什么？", "Which of your hobbies are you most embarrassed to talk about?"),
  mild("你手机里用得最多的 App 是哪个？打开屏幕使用时间给大家看。", "Which app do you use the most? Open your screen time and show everyone."),
  mild("在座谁最可能出名？谁最可能进局子？", "Who here is most likely to become famous? Who is most likely to get arrested?"),
  mild("你最长多少天没洗澡？", "What's the most days in a row you've gone without a shower?"),
  mild("你最近一次在背后吐槽谁？吐槽了什么？", "Who did you last complain about behind their back? What did you say?"),
  mild("在座谁的哪个习惯你最受不了？", "Who here has the habit that annoys you the most? What is it?"),
  mild("你和爸妈最近一次吵架是为了什么？", "What was your last fight with your parents about?"),
  mild("你上班或上课时摸鱼最过分的一次，是在干嘛？", "What's the worst thing you've done at work or in class when you should have been working?"),
  mild("你跟人报过假名字吗？为什么？", "Have you ever given someone a fake name? Why?"),
  mild("你手机里最舍不得删的一张截图是什么？", "Which screenshot on your phone could you never delete?"),
  mild("你哭得最没出息的一次是因为什么？", "What's the silliest thing you've ever cried about?"),
  mild("你最怂的一次是怎么回事？", "When were you the biggest coward? What happened?"),
  mild("你最常撒的小谎是什么？", "What small lie do you tell the most often?"),
  mild("你到现在还记着谁的仇？为了什么事？", "Who are you still angry with after all this time? What did they do?"),
  mild("你偷吃过别人的东西吗？比如室友的外卖、同事的零食。", "Have you ever secretly eaten someone else's food, like a roommate's takeout or a coworker's snacks?"),
  mild("你最近一次在网上和陌生人吵架，是为了什么？", "What was your last fight with a stranger online about?"),
  mild("你发过最后悔的一条朋友圈是什么？", "Which social media post do you regret the most?"),
  mild("描述一下你最不想让在座的人看到的那张自拍。", "Describe the selfie you least want anyone here to see."),
  mild("你故意已读不回过谁？为什么？", "Whose message did you read and not answer on purpose? Why?"),
  mild("你最近一次在别人面前放屁是什么情况？", "When did you last fart in front of someone? What happened?"),
  mild("你追星或者为爱好做过最疯狂的事是什么？", "What's the craziest thing you've done for a celebrity or a hobby you love?"),
  mild("你说过最尴尬的一次口误是什么？", "What's the most embarrassing thing you've ever said by mistake?"),
  mild("你手机里谁的备注名最奇怪？念出来。", "Who is saved in your phone under the strangest name? Read it out loud."),
  mild("你有没有暗中跟谁较劲，对方却一点都不知道？", "Have you ever secretly competed with someone who had no idea?"),
  mild("你上一次被老板或老师当场抓包，是在干什么？", "The last time your boss or teacher caught you, what were you doing?"),
  mild("你发朋友圈最装的一次是什么？", "What's the most you've ever shown off in a post?"),
  mild("你小时候最丢人的外号是什么？", "What was your most embarrassing nickname when you were little?"),
  mild("你上学时闯过最大的祸是什么？被叫家长了吗？", "What's the worst trouble you got into at school? Did they call your parents?"),
  mild("你考试作过弊吗？用的什么招？", "Have you ever cheated on a test? How did you do it?"),
  mild("现在谁还欠你钱？欠多少？", "Who owes you money right now? How much?"),
  mild("你吹过最大的牛是什么？", "What's the biggest lie you've told to make yourself look good?"),
  mild("在座谁最适合当你的室友？谁最不适合？", "Who here would be your best roommate? Who would be the worst?"),
  mild("在座谁的手机你最想翻一翻？", "Whose phone here do you most want to look through?"),
  mild("在座谁最可能半夜三点打电话找你救急？", "Who here is most likely to call you for help at 3 a.m.?"),
  mild("你相亲遇到过最奇葩的人是什么样？", "Who's the weirdest person you've met on a blind date?"),
  mild("你最近一次心软，答应了什么不该答应的事？", "What did you last say yes to when you should have said no?"),
  mild("认识在座的人之前，你有没有偷偷上网搜过谁？", "Did you secretly look up anyone here online before you met them?"),
  mild("你说过最违心的一句夸奖是什么？", "What's the biggest compliment you've given that you didn't mean?"),
  mild("你谈过最短的一段恋爱有多久？为什么分？", "How long was your shortest relationship? Why did it end?"),
  mild("你说过最肉麻的一句情话是什么？", "What's the cheesiest romantic thing you've ever said?"),
  mild("你见对象父母时，最尴尬的瞬间是什么？", "What was your most awkward moment with a partner's parents?"),
  mild("你收到过最难忘的一次表白是怎样的？", "What's the most unforgettable way someone told you they liked you?"),
  mild("你在恋爱里做过最作的一件事是什么？", "What's the most dramatic thing you've done in a relationship?"),
  mild("你为了约会撒过谎吗？比如身高、工作？", "Have you ever lied to get a date? About your height or your job, for example?"),
  mild("你最长暗恋过一个人多久？TA 知道吗？", "How long was your longest secret crush? Did that person know?"),

  spicy("在座的人里，你最想亲谁？", "Who here do you most want to kiss?"),
  spicy("你的初吻是和谁？在哪儿？", "Who was your first kiss with? Where were you?"),
  spicy("你最多同时和几个人暧昧过？", "What's the most people you've flirted with at the same time?"),
  spicy("你劈过腿吗？或者被劈过？", "Have you ever cheated on someone? Has anyone ever cheated on you?"),
  spicy("你有过一夜情吗？", "Have you ever had a one-night stand?"),
  spicy("你跟人亲热过最离谱的地方是哪儿？", "Where's the craziest place you've ever hooked up with someone?"),
  spicy("什么最能让你有感觉？", "What turns you on the most?"),
  spicy("什么会让你瞬间下头？", "What turns you off right away?"),
  spicy("你撩人最大胆的一次，是怎么撩的？", "What's the boldest thing you've done to flirt with someone?"),
  spicy("如果必须和在座一个人约会，你选谁？", "If you had to go on a date with someone here, who would you pick?"),
  spicy("你觉得在座谁最像海王？", "Who here looks like they date a lot of people at the same time?"),
  spicy("你最近一次偷看前任的朋友圈是什么时候？", "When did you last secretly look at your ex's social media?"),
  spicy("你和前任分手的真正原因是什么？", "What's the real reason you and your ex broke up?"),
  spicy("如果前任现在发消息说想复合，你会回吗？", "If your ex texted you now and wanted you back, would you answer?"),
  spicy("你最喜欢别人亲你哪里？", "Where do you most like to be kissed?"),
  spicy("给你上一次接吻打个分，满分十分。", "Give your last kiss a score out of ten."),
  spicy("你喜欢过朋友的对象吗？", "Have you ever liked a friend's boyfriend or girlfriend?"),
  spicy("你暗恋过在座的谁吗？现在呢？", "Have you ever had a crush on someone here? What about now?"),
  spicy("你发过绝对不能让爸妈看到的照片吗？", "Have you ever sent a photo your parents must never see?"),
  spicy("你上一次被撩到脸红是什么时候？", "When did someone last flirt with you and make you blush?"),
  spicy("你用交友软件见网友，最离谱的一次是什么样？", "What's your craziest story of meeting someone from a dating app?"),
  spicy("你身上哪个部位最让你自信？", "Which part of your body are you most confident about?"),
  spicy("你觉得在座谁最性感？", "Who here do you think is the sexiest?"),
  spicy("你对伴侣撒过最大的谎是什么？", "What's the biggest lie you've ever told a partner?"),
  spicy("你偷偷翻过对象的手机吗？发现了什么？", "Have you ever secretly checked your partner's phone? What did you find?"),
  spicy("你心里有没有一个忘不掉的白月光？是谁？", "Is there someone from your past you still can't forget? Who?"),
  spicy("你被分手的时候说过最卑微的一句话是什么？", "What's the most desperate thing you've said when someone broke up with you?"),
  spicy("你喝醉后给谁发过最后悔的消息？", "Which drunk text do you regret the most? Who did you send it to?", {
    zh: "你深夜给谁发过最后悔的消息？",
    en: "Who got the late-night text you regret the most?",
  }),
  spicy("你睡觉穿什么？", "What do you wear to bed?"),
  spicy("如果能和一个明星过一夜，还不算出轨，你选谁？", "If you could spend one night with a celebrity and it didn't count as cheating, who would you pick?"),
  spicy("你做过最冲动的一次表白是什么样的？", "When did you tell someone you liked them without thinking first? What happened?"),
  spicy("你亲热的时候被人撞见过吗？怎么收场的？", "Has anyone ever walked in while you were hooking up? What happened next?"),
  spicy("你能接受开放式关系吗？", "Could you be in an open relationship?"),
  spicy("你一晚上最多亲过几个人？", "What's the most people you've kissed in one night?"),
  spicy("你手机里有隐藏相册吗？里面大概是什么？", "Do you have a hidden album on your phone? What's in it, roughly?"),
  spicy("如果今晚必须和在座一个人一起回家，你选谁？", "If you had to go home with someone here tonight, who would you pick?"),
  spicy("你对在座谁有过不该有的想法？", "Who here have you thought about in a way you shouldn't?"),
  spicy("你最近一次在别人家过夜是什么时候？", "When did you last spend the night at someone else's place?"),
  spicy("你有没有跟朋友越界过，事后又装作什么都没发生？", "Have you ever done more with a friend than friends should, then acted like nothing happened?"),
  spicy("如果在座必须有一个人是你的前任，你选谁？", "If someone here had to be your ex, who would you pick?"),
  spicy("有什么事你绝对不想让现任或下一任知道？", "What do you never want your partner, now or in the future, to find out?"),
  spicy("你和前任分手以后还亲热过吗？", "Have you ever hooked up with an ex after you broke up?"),
  spicy("你搜索记录里最见不得人的是什么？", "What's the most embarrassing thing in your search history?"),
  spicy("你有没有吊着过一个人？为什么？", "Have you ever let someone think they had a chance with you when they didn't? Why?"),
  spicy("你最后悔亲过谁？", "Who do you most regret kissing?"),
  spicy("你觉得在座谁接吻技术最好？你怎么知道的？", "Who here do you think is the best kisser? How do you know?"),
  spicy("在座谁最像你的前任？", "Who here is the most like your ex?"),
  spicy("你在感情里当过备胎吗？或者把别人当过备胎？", "Have you ever been someone's second choice in love? Have you ever done that to someone?"),
  spicy("你能原谅出轨吗？", "Could you forgive a partner who cheated on you?"),
  spicy("你和没在一起的人做过最暧昧的事是什么？", "What's the most couple-like thing you've done with someone you weren't dating?"),
  spicy("你谈过不敢让朋友知道的恋爱吗？", "Have you ever hidden a relationship from your friends?"),
  spicy("对方穿什么你最没抵抗力？", "What can someone wear that you can't resist?"),
  spicy("你梦到过在座的谁吗？什么梦？", "Have you ever had a dream about someone here? What kind of dream?"),
  spicy("你觉得自己什么时候最性感？", "When do you feel the sexiest?"),
  spicy("你和谁有过“差一点就在一起”的故事？", "Who did you almost end up dating? What happened?"),
  spicy("你最近一次心动是什么时候，对谁？", "When did someone last make your heart beat faster? Who was it?"),
  spicy("说实话，你更看重脸还是身材？", "Be honest: what matters more to you, face or body?"),
  spicy("你喝醉后做过最出格的事是什么？", "What's the craziest thing you've done when you were drunk?", {
    zh: "你半夜做过最出格的事是什么？",
    en: "What's the wildest thing you've ever done after midnight?",
  }),
  spicy("你给在座的谁发过暧昧消息吗？", "Have you ever sent a flirty text to someone here?"),
  spicy("你身上有没有只有亲密的人才见过的纹身或胎记？在哪儿？", "Do you have a tattoo or birthmark that only someone very close to you has seen? Where is it?"),
  spicy("你最近一次被人搭讪，最后发展到哪一步？", "When did a stranger last flirt with you? How far did it go?"),
  spicy("在座谁要不是太熟，你早就下手了？", "Who here would you have asked out if you weren't already friends?"),
  spicy("你有没有还不知道对方名字就先亲上了？", "Have you ever kissed someone before you knew their name?"),
  spicy("你有没有在聚会上和人偷偷溜走过？", "Have you ever secretly left a party with someone?"),
  spicy("你有没有玩真心话大冒险，玩着玩着就和人亲上了？", "Have you ever ended up kissing someone while playing truth or dare?"),
  spicy("你有没有和不该暧昧的人暧昧，还差点被抓包？", "Have you ever flirted with someone you shouldn't have and almost got caught?"),

  // 特辣 (extreme): bolder than spicy, nothing anyone at the table would be hurt by
  extreme("你一共和几个人上过床？只说数字，不说是谁。", "How many people have you slept with? Just say the number, no names."),
  extreme("你最近一次和人亲热是什么时候？对方是你什么人？", "When did you last hook up with someone? Who were they to you?"),
  extreme("跟你亲热过的人里，有几个你已经想不起名字了？", "How many people have you hooked up with whose names you've forgotten?"),
  extreme("你有没有跟一个人在一起，只是因为 TA 有钱或者对你有用？", "Have you ever dated someone only because they had money or were useful to you?"),
  extreme("你和人亲热过后，最快多久就把对方拉黑了？", "What's the fastest you've ever blocked someone after hooking up with them?"),
  extreme("你最荒唐的一次一夜情（或者差点发生的那次）是怎么开始的？", "How did your craziest one-night stand start? One that almost happened counts too."),
  extreme("你最近一次说“我爱你”是对谁说的？是真心的吗？", "Who did you last say “I love you” to? Did you mean it?"),
  extreme("你有没有偷偷录过音或者截过图，留着对付一个人？", "Have you ever secretly kept a recording or a screenshot to use against someone?"),
  extreme("你偷偷打量过在座谁的身材？", "Whose body here have you secretly looked at?"),
  extreme("如果在座的人都出现在你的交友软件上，你会右滑谁？", "If everyone here was on your dating app, who would you swipe right on?"),
  extreme("满分十分，你给自己在床上打几分？", "How good are you in bed? Give yourself a score out of ten."),
  extreme("你有没有在亲热的时候叫错过名字？", "Have you ever said the wrong name while hooking up with someone?"),
  extreme("你瞒着爸妈做过最出格的事是什么？", "What's the craziest thing you've done that your parents don't know about?"),
  extreme("你报复过前任吗？怎么报复的？", "Have you ever taken revenge on an ex? How?"),
  extreme("为了让一个人留下来过夜，你找过最离谱的借口是什么？", "What's the craziest excuse you've made to get someone to stay the night?"),
  extreme("你为了见一个人，做过最疯狂的事是什么？", "What's the craziest thing you've done just to see someone?"),
  extreme("你最想重来的一晚是哪一晚？那晚发生了什么？", "Which night do you most wish you could do over? What happened that night?"),
  extreme("你有没有因为一个人长得好看，就原谅了 TA 很过分的事？", "Have you ever forgiven someone for something terrible just because they were good-looking?"),
  extreme("你做过最缺德的一件事是什么？", "What's the meanest thing you've ever done?"),
  extreme("你追过已经有对象的人吗？后来怎么样了？", "Have you ever gone after someone who already had a partner? What happened?"),
  extreme("你最想删掉的一段聊天记录是和谁的？为什么？", "Which chat on your phone do you most want to delete? Who is it with, and why?"),
  extreme("你说过最狠的一句分手的话是什么？", "What's the cruelest thing you've said when you broke up with someone?"),
  extreme("你用小号做过什么不敢用大号做的事？", "What have you done on a secret account that you'd never do on your real one?"),
  extreme("你离被警察带走最近的一次是什么时候？", "When did you come closest to being taken away by the police?"),
  extreme("你为了钱做过最不像你的事是什么？", "What have you done for money that wasn't like you at all?"),
  extreme("你做过最让自己羞耻的一件事是什么？", "Of everything you've done, what are you the most ashamed of?"),
  extreme("你有没有在朋友最需要你的时候放过 TA 鸽子？", "Have you ever not shown up when a friend really needed you?"),
  extreme("你有没有为了合群，跟着别人一起欺负过谁？", "Have you ever joined others in bullying someone, just to fit in?"),
  extreme("你有没有假装喜欢过一个人？为了什么？", "Have you ever pretended to like someone? What for?"),
  extreme("你吃过最大的一次醋，是因为谁、为了什么？", "When were you the most jealous? Who was it about, and why?"),
  extreme("你在约会时说过最假的一句话是什么？", "What's the fakest thing you've ever said on a date?"),
  // 特辣, second batch (2026-12-12)
  extreme("说一件你做过、到现在只有一个人知道的事。", "Tell us something you did that only one other person knows about."),
  extreme("你有没有在约会的时候，心里一直在想另一个人？想的是谁？", "Have you ever been on a date but kept thinking about someone else? Who was it?"),
  extreme("你偷偷嫉妒过在座的谁？嫉妒 TA 什么？", "Who here have you secretly been jealous of? What for?"),
  extreme("要是在座的人能随便翻你手机里的一个 App，你最怕哪个？为什么？", "If people here could look through one app on your phone, which one would scare you the most? Why?"),
  extreme("你有没有差一点出轨过？最后是什么拦住了你？", "Have you ever almost cheated on someone? What stopped you?"),
  extreme("你在感情里做过最渣的一件事是什么？对方到现在知道吗？", "What's the worst thing you've done to someone you were dating? Do they know about it now?"),
  extreme("你和人过夜以后，第二天早上最尴尬的一次是什么样？", "After a night with someone, what was your most awkward morning like?"),
  extreme("你最想对前任说、却一直没说出口的话是什么？现在说。", "What have you always wanted to say to an ex but never did? Say it now."),
  extreme("你偷过最贵的东西是什么？现在还在你手上吗？", "What's the most expensive thing you've ever stolen? Do you still have it?"),
  extreme("你追一个人花过最多的钱是多少？最后追到手了吗？", "What's the most money you've spent trying to win someone's heart? Did it work?"),
  extreme("你经历过最难看的一次分手是什么样？", "What was your ugliest breakup like?"),
  extreme("你有没有为了一个暗恋的人，和好朋友闹翻过？", "Have you ever had a big fight with a good friend over someone you had a crush on?"),
  extreme("你最想对在座谁说一声对不起？为什么？", "Who here do you most want to say sorry to? Why?"),
];

export const DARES: Prompt[] = [
  mild("接下来一分钟，说什么都得唱出来。", "For the next minute, sing everything you say."),
  mild("模仿在座一个人，直到有人猜出是谁。", "Copy someone here until somebody guesses who it is."),
  mild("给左边的人捏肩一分钟。", "Give the person on your left a shoulder massage for one minute."),
  mild("跳 15 秒舞，不许笑。", "Dance for 15 seconds. Don't laugh."),
  mild("用方言或外语讲一个笑话。", "Tell a joke in a dialect or a foreign language."),
  mild("和对面的人交换一件衣服或配饰，到下一轮为止。", "Swap one piece of clothing or jewellery with the person across from you until the next round."),
  mild("面无表情地念完一段绕口令。", "Say a whole tongue twister with no expression on your face."),
  mild("让大家给你改一个微信昵称，保留到明天。", "Let everyone choose a new profile name for you. Keep it until tomorrow."),
  mild("做 10 个俯卧撑，大家一起数。", "Do 10 push-ups while everyone counts."),
  mild("用 30 秒向大家推销你手边的一样东西。", "Pick up something near you. You have 30 seconds to sell it to everyone."),
  mild("学三种动物叫，让大家猜。", "Make the sounds of three animals. Everyone guesses what they are."),
  mild("让左边的人自拍一张丑照，设成你的锁屏，今晚不许换。", "The person on your left takes an ugly selfie. Make it your lock screen for the rest of tonight."),
  mild("真诚地夸在座每个人一句。", "Say one nice thing to each person here, and mean it."),
  mild("无实物表演吃一碗特别烫的面。", "Pretend to eat a bowl of very, very hot noodles."),
  mild("用最温柔的声音骂一个人十秒。", "Insult someone for 10 seconds in your sweetest voice."),
  mild("和一个人对视 20 秒，谁先笑谁输。", "Look into someone's eyes for 20 seconds. The first one to laugh loses."),
  mild("接下来三轮，说话前都要先举手。", "For the next three rounds, raise your hand before you speak."),
  mild("用屁股在空中写出你的名字。", "Write your name in the air with your butt."),
  mild("学主播开播，跟大家打个招呼。", "Say hi to everyone like a streamer starting a live show."),
  mild("闭着眼给右边的人画一张像。", "Close your eyes and draw the person on your right."),
  mild("用新闻联播的腔调，念出你最近发的一条朋友圈。", "Read your latest social media post out loud like a TV news reader."),
  mild("给通讯录第三个人打电话，只说一句“我想你了”就挂。", "Call the third person in your contacts. Say only “I miss you,” then hang up."),
  mild("你指定一个人，右边的人用你的手机给 TA 发条消息，你能否决一次。", "Pick someone in your contacts. The person on your right texts them from your phone. You can say no to one message."),
  mild("给大家看你相册里最新的一张照片，不许挑。", "Show everyone the newest photo on your phone. You can't pick a different one."),
  mild("给左边的人编一段八卦，三句话讲完。", "Make up some gossip about the person on your left. Use three sentences."),
  mild("平板支撑 30 秒。", "Hold a plank for 30 seconds."),
  mild("用脚趾夹起一样东西。", "Pick something up with your toes."),
  mild("给在座每个人起一个外号。", "Give everyone here a nickname."),
  mild("像走秀一样走一圈，让大家打分。", "Walk around the room like a fashion model. Everyone gives you a score."),
  mild("把一首儿歌唱成摇滚。", "Sing a children's song like a rock star."),
  mild("用最性感的声音，念出手边任意一样东西的配料表。", "Find something nearby with an ingredients list. Read it out loud in your sexiest voice."),
  mild("不出声，演一个经典电影片段，让大家猜。", "Act out a famous movie scene without making a sound. Everyone guesses the movie."),
  mild("放你最近听的一首歌，跟着唱副歌。", "Play the last song you listened to and sing along with the chorus."),
  mild("当一回导游，热情地介绍一下这个房间。", "Be a very excited tour guide. Show everyone around this room."),
  mild("学婴儿哭十秒。", "Cry like a baby for 10 seconds."),
  mild("单脚站 30 秒，不许扶东西。", "Stand on one leg for 30 seconds. Don't hold on to anything."),
  mild("用身体摆出一个英文字母，让大家猜。", "Make a letter of the alphabet with your body. Everyone guesses which one."),
  mild("给大家看你最近发过的三个表情包。", "Show everyone the last three stickers or memes you sent."),
  mild("用说唱介绍一下你自己。", "Introduce yourself with a rap."),
  mild("给家里人发一条语音，说“我爱你”。", "Send a voice message to someone in your family. Say “I love you.”"),
  mild("讲一个冷笑话，有人笑了才算过。", "Tell a bad joke. It only counts if someone laughs."),
  mild("用最夸张的演技，假装刚中了五百万。", "Pretend you just won five million dollars. Overact as much as you can."),
  mild("学《动物世界》的解说，讲讲在座一个人在干嘛。", "Talk like the voice in a nature documentary. Describe what someone here is doing."),
  mild("学家里长辈打电话的样子。", "Act like an older person in your family talking on the phone."),
  mild("只用表情，把你今天一整天演一遍。", "Act out your whole day today using only your face."),
  mild("闭上眼，让别人递给你一样东西，只能用手摸，猜是什么。", "Close your eyes. Someone hands you something. Feel it with your hands and guess what it is."),
  mild("接下来一轮，你是全场的服务员，随叫随到。", "For the next round, you are everyone's waiter. Come whenever they call you."),
  mild("让右边的人用笔在你手臂上画个纹身，今晚不许洗。", "The person on your right draws a tattoo on your arm with a pen. Don't wash it off tonight."),
  mild("给大家看你最近一次网购的东西。", "Show everyone the last thing you bought online."),
  mild("用三种不同的语气说“我没生气”。", "Say “I'm not angry” in three different tones of voice."),
  mild("用一首歌的调子，把在座每个人的名字唱一遍。", "Pick a tune you know and sing everyone's name to it."),
  mild("单膝跪地，向右边的人深情求婚。", "Get down on one knee and propose to the person on your right. Make it romantic."),
  mild("让大家帮你写一段交友软件的自我介绍，你大声念出来。", "Everyone writes a dating app profile for you. Read it out loud."),
  mild("用 30 秒给在座一个人写首情诗，然后深情朗读。", "Take 30 seconds to write a love poem for someone here. Then read it out loud with feeling."),
  mild("用 30 秒说服大家，你是最理想的约会对象。", "You have 30 seconds to convince everyone that you are the perfect date."),

  spicy("挑一个人，看着 TA 的眼睛说一句情话。", "Pick someone. Look into their eyes and say something romantic."),
  spicy("坐在左边的人腿上，直到下一轮。", "Sit on the lap of the person on your left until the next round."),
  spicy("亲一下旁边那个人的脸颊。", "Kiss the person next to you on the cheek."),
  spicy("和对面的人亲一下嘴，两个人都点头才算。", "Kiss the person across from you on the lips, but only if you both say yes."),
  spicy("对左边的人说土味情话，直到 TA 笑出来。", "Use cheesy pickup lines on the person on your left until they laugh."),
  spicy("跳 20 秒你最性感的舞。", "Do your sexiest dance for 20 seconds."),
  spicy("给对面的人跳一段 30 秒的大腿舞。", "Give the person across from you a lap dance for 30 seconds."),
  spicy("邀请一个人跳 30 秒慢舞。", "Ask someone to slow dance with you for 30 seconds."),
  spicy("自己拿着手机，从最新的照片往前划一分钟，大家围观，不许跳过。", "Hold your phone and scroll back through your photos for one minute while everyone watches. Don't skip any."),
  spicy("喂左边的人吃一口东西，全程对视。", "Feed the person on your left one bite of food. Look into each other's eyes the whole time."),
  spicy("给前任发一条：“睡了吗？”", "Text your ex: “Are you asleep?”"),
  spicy("发一条朋友圈：“求脱单，要求如下”，写上三条，今晚不许删。", "Post this on social media: “I'm looking for love. I want someone who…” and list three things. Don't delete it tonight."),
  spicy("给旁边的人一个 10 秒的拥抱。", "Hug the person next to you for 10 seconds."),
  spicy("用最撩人的声音，念出你最近的一条聊天记录。", "Read out the last message in your chats in your sexiest voice."),
  spicy("当着大家的面，给你暗恋过的人最新的动态点个赞。", "In front of everyone, like the newest post of someone you've had a crush on."),
  spicy("对着在座一个人，跳一段动物求偶舞。", "Pick someone here. Dance for them like an animal looking for a mate."),
  spicy("脱掉一件衣服，首饰、袜子也算，到下一轮再穿回来。", "Take off one thing you're wearing until the next round. Jewellery and socks count."),
  spicy("给在座每个人打个约会分，满分十分。", "Imagine a date with each person here. Give everyone a score out of ten."),
  spicy("打开你最常用的社交软件，让大家看你的搜索记录。", "Open the social app you use the most. Show everyone your search history."),
  spicy("不说名字，用三句话夸在座一个人最有魅力的地方，让大家猜是谁。", "Don't say who. In three sentences, say what is attractive about someone here. Everyone guesses who it is."),
  spicy("和左边的人十指相扣，直到下一轮。", "Hold hands with the person on your left, with your fingers locked, until the next round."),
  spicy("你说三个名字，左边的人挑一个，用你的手机给 TA 发“我喜欢你很久了”。", "Say three names from your contacts. The person on your left picks one and texts them from your phone: “I've liked you for a long time.”"),
  spicy("扭着胯，写出你暗恋对象的名字缩写。", "Move your hips to write the initials of your crush."),
  spicy("贴着对面那个人的耳朵慢慢数到十，要多撩有多撩。", "Get close to the ear of the person across from you and slowly count to ten. Be as sexy as you can."),
  spicy("给大家看你最近一次发给别人的自拍，说出发给了谁。", "Show everyone the last selfie you sent to someone. Say who you sent it to."),
  spicy("给最近和你最暧昧的人发一句“想你了”。", "Who have you been flirting with the most lately? Text them: “I miss you.”"),
  spicy("用最勾人的眼神盯着一个人 10 秒，不许笑。", "Give someone your sexiest look for 10 seconds. Don't laugh."),
  spicy("和旁边的人用嘴传一张纸巾，不许用手。", "Pass a napkin to the person next to you, mouth to mouth. No hands."),
  spicy("和对面的人用情侣的语气聊一分钟。", "Talk with the person across from you for one minute as if you were a couple."),
  spicy("温柔地给左边的人按摩手 30 秒。", "Gently massage the hand of the person on your left for 30 seconds."),
  spicy("闭上眼，大家悄悄选一个人来牵你的手，猜是谁。", "Close your eyes. The others quietly choose someone to hold your hand. Guess who it is."),
  spicy("大家投票谁和你最配，TA 同意的话，拍张情侣照设成锁屏，今晚不许换。", "Everyone votes for your best match here. If that person says yes, take a couple photo together. Keep it as your lock screen tonight."),
  spicy("现在拍一张你最性感的自拍，给大家看。", "Take your sexiest selfie right now and show everyone."),
  spicy("和旁边的人交换上衣，穿到游戏结束。", "Swap tops with the person next to you. Keep them on until the game ends."),
  spicy("让左边的人用手指在你背上写一个词，你来猜。", "The person on your left writes a word on your back with one finger. Guess the word."),
  spicy("用一句话把一个人夸到脸红，不许说“好看”。", "Make someone blush with one compliment. You can't say “good-looking.”"),
  spicy("用最撩的语气，对在座每个人说一句“晚安”。", "Say “good night” to each person here in your sexiest voice."),
  spicy("用自己的手，演一段偶像剧里的吻戏。", "Act out a kiss from a romantic TV show. Kiss your own hand."),
  spicy("和对面的人额头贴额头，坚持 15 秒不笑。", "Put your forehead against the forehead of the person across from you for 15 seconds. Don't laugh."),
  spicy("和旁边的人喝交杯酒。", "Link arms with the person next to you and drink together, like a couple on their wedding day.", {
    zh: "和旁边的人挽着手臂，像新人一样对 TA 说一句誓言。",
    en: "Link arms with the person next to you like newlyweds and say a vow to them.",
  }),
  spicy("给大家看你手机里暗恋对象的备注名。", "Show everyone the name you gave your crush in your phone."),
  spicy("和左边的人搭戏，演第一次约会结束、在门口道晚安的那一幕。", "Act with the person on your left: your first date is over, and you are saying good night at the door."),
  spicy("选一个人，把你一直想对 TA 说却没说的话说出来。", "Pick someone. Tell them something you've always wanted to say to them but never did."),
  spicy("让大家看你和最近暧昧对象的最后五条聊天。", "Who have you been flirting with lately? Show everyone your last five messages with them."),
  spicy("坐到你觉得在座最好看的人旁边，待到游戏结束。", "Sit next to the best-looking person here. Stay there until the game ends."),
  spicy("给对面的人来个壁咚，再说一句霸道总裁的台词。", "Put one hand on the wall beside the person across from you, like in a TV romance. Then say a bossy, romantic line."),
  spicy("慢动作脱掉外套或卫衣，演成脱衣舞，只脱这一件。", "Take off your jacket or hoodie in slow motion, like a stripper. Only that one thing."),
  spicy("从背后抱着旁边的人，摆出《泰坦尼克号》船头的经典姿势，坚持 10 秒。", "Hold the person next to you from behind, like the famous scene on the ship in “Titanic.” Stay like that for 10 seconds."),
  spicy("大家指定一个人，你用一句话约 TA，TA 当场答应或拒绝。", "Everyone picks a person for you. Ask that person out in one sentence. They say yes or no right away."),

  // 特辣 (extreme): whoever a dare touches is named by seat; a no moves it left, and only the one who drew it pays
  extreme("从你左边开始数，找到第一个单身的人，亲一下 TA 的脸颊。TA 不愿意就接着往左找下一个单身的；一个都没有，你认罚。", "Start on your left and find the first single person. Kiss them on the cheek. If they say no, go on to the next single person. If nobody says yes, take the penalty."),
  extreme("让左边的人在你脸上亲一个口红印（没有口红就用笔画一个），留到游戏结束。", "The person on your left puts on lipstick and kisses your cheek. No lipstick? They draw the lips with a pen. Keep it until the game ends."),
  extreme("公主抱对面的人走五步。没把握就直接认罚。", "Pick up the person across from you in both arms and walk five steps. Not sure you can? Take the penalty."),
  extreme("和旁边的人玩百奇游戏：一根百奇（或者薯条）两人各咬一头往中间吃。TA 随时可以松口，不罚；你先松口，你认罚。", "You and the person next to you each bite one end of a Pocky stick or a fry and eat toward the middle. They can stop any time. If you stop first, take the penalty."),
  extreme("闭上眼，在座的人想亲就亲你的脸颊一下，不想就不亲。睁眼猜有几个人亲了，猜错认罚，正确答案大家保密。", "Close your eyes. Anyone who wants to can kiss your cheek. Then guess how many people did it. If you're wrong, take the penalty. Nobody tells you the right number."),
  extreme("用最撩的声音对右边的人说“今晚别走了”，TA 必须接一句。", "In your sexiest voice, tell the person on your right: “Don't go home tonight.” They have to answer."),
  extreme("让对面的人用两根手指按住你脖子侧边，数一数你十秒心跳几下，然后报出数字。", "The person across from you puts two fingers on the side of your neck. They count your heartbeats for ten seconds and say the number."),
  extreme("背起左边的人，做五个深蹲。没把握就直接认罚。", "Carry the person on your left on your back and do five squats. Not sure you can? Take the penalty."),
  extreme("和对面的人只用嘴传一块冰，来回三次，掉了你认罚。", "Pass an ice cube back and forth three times with the person across from you. Use only your mouths. If it falls, take the penalty."),
  extreme("用嘴喂旁边的人吃一颗葡萄（或者一颗软糖）。", "Use your mouth to feed the person next to you a grape or a gummy candy."),
  extreme("只用嘴，从左边第一个戴着皮筋（或者手链）的人手腕上把它取下来，套到你自己手腕上。", "Find the first person on your left with a hair tie or a bracelet on their wrist. Use only your mouth to take it off and put it on your own wrist."),
  extreme("对着旁边的人的脖子轻轻吹气十秒。TA 笑了你赢，没笑你认罚。", "Blow softly on the neck of the person next to you for ten seconds. If they laugh, you win. If they don't, take the penalty."),
  extreme("让对面的人躺下，你撑在 TA 上方，脸对脸做十秒平板支撑。撑不住就往旁边倒，认罚。", "The person across from you lies down. Hold a plank over them, face to face, for ten seconds. If you can't hold it, fall to the side and take the penalty."),
  extreme("在手腕内侧放一颗糖（或者一点奶油），让左边的人不用手吃掉，全程看着你的眼睛。", "Put a candy or some whipped cream on the inside of your wrist. The person on your left eats it with no hands and looks into your eyes the whole time."),
  extreme("闭上眼，大家悄悄挑一个人站到你面前，你只能摸 TA 的脸来猜是谁，猜错认罚。", "Close your eyes. The others quietly choose someone to stand in front of you. Touch only their face and guess who it is. If you're wrong, take the penalty."),
  extreme("和旁边的人搭戏演一段吻戏：各说一句台词，两个人慢慢靠近，鼻尖贴鼻尖，坚持十秒。", "Act out a kissing scene with the person next to you. Say one line each, slowly move closer, and stay nose to nose for ten seconds."),
  extreme("在座每个人你都要亲一下，亲哪儿由 TA 指：脸颊、额头或者手背。TA 摇头就跳过。", "Kiss everyone here. They point to the place: cheek, forehead or the back of the hand. If someone shakes their head, skip them."),
  extreme("让对面的人闻一下你的脖子（或者手腕），然后只能用最撩的词形容你的味道。", "The person across from you smells your neck or your wrist. Then they tell everyone how you smell, using only the sexiest words they know."),
  extreme("闭上眼，让左边的人用一根手指从你的额头慢慢划到下巴，你不许笑，笑了认罚。", "Close your eyes. The person on your left slowly moves one finger from your forehead down to your chin. If you laugh, take the penalty."),
  extreme("贴着旁边的人的耳朵，小声说出你今晚最想和 TA 做的一件事（说得出口的那种），TA 决定要不要公开。", "Whisper to the person next to you the one thing you most want to do with them tonight. It has to be something you can say out loud. They decide if everyone gets to hear it."),
  extreme("让对面的人用笔在你的锁骨（或者手臂）上签 TA 的名字，留到游戏结束。", "The person across from you signs their name on your collarbone or your arm with a pen. Keep it until the game ends."),
  extreme("三十秒内，想办法让对面的人脸红：可以说话、可以靠近，就是不许碰到。TA 没脸红，你认罚。", "You have thirty seconds to make the person across from you blush. You can talk and get close, but you can't touch them. If they don't blush, take the penalty."),
  extreme("左边的人决定你要对 TA 做什么：抱一下、亲一下脸颊，或者牵手一轮。你不许讨价还价。", "The person on your left chooses what you do to them: a hug, a kiss on the cheek, or holding hands for one round. You can't argue."),
  extreme("给对面的人写一张欠条：欠 TA 一个吻（脸颊或者手背），游戏结束前 TA 随时可以来讨。", "Write a note to the person across from you: “I owe you one kiss.” On the cheek or the hand is fine. They can ask for it any time before the game ends."),
  extreme("和旁边的人猜拳，三局两胜。你输了，就回答 TA 问的任何一个问题，不想答就认罚。", "Play rock-paper-scissors with the person next to you, best of three. If you lose, answer any question they ask, or take the penalty."),
  extreme("和左边的人比对视，谁先眨眼谁输，输的人被赢的人亲一下脸颊。", "Look into the eyes of the person on your left. The first one to blink loses. The winner kisses the loser on the cheek."),
  extreme("在座每个人用一个词形容你撩人的样子，你只能点头。", "Everyone here uses one word to describe how you flirt. You can only nod."),
  extreme("和对面的人演一段“分手多年后街头重逢”的戏，一分钟，或者等大家喊停。", "Act with the person across from you: you broke up years ago, and now you meet again on the street. Keep going for one minute, or until everyone says stop."),
  extreme("给旁边的人涂一次口红（或者润唇膏），涂出界你认罚。", "Put lipstick or lip balm on the person next to you. If you go outside their lips, take the penalty."),
  extreme("演一遍你喝醉以后（或者假装喝醉）撩人的样子，三十秒。", "Show everyone how you flirt when you're drunk. You can just pretend. Do it for thirty seconds."),
  extreme("抱住左边的人，一直抱到下一次瓶子停下来。", "Hug the person on your left. Don't let go until the next time the bottle stops."),
  // 特辣, second batch (2026-12-12)
  extreme("让对面的人亲一下你的脖子，或者只是假装亲，由 TA 决定。", "The person across from you kisses your neck, or only pretends to. They decide."),
  extreme("和旁边的人跳十秒探戈，最后把 TA 往后放倒做个下腰。没把握就直接认罚。", "Dance the tango with the person next to you for ten seconds. At the end, hold them and lean them back. Not sure you can? Take the penalty."),
  extreme("牵起左边的人的手，用最慢的速度从指尖一路吻到手腕，到手腕为止。", "Take the hand of the person on your left. Kiss it very slowly from the fingertips to the wrist. Stop at the wrist."),
  extreme("大家当面用桌上吃的东西（不放饮料）给你调一勺“黑暗料理”，你一口吃掉。先说你对什么过敏、不吃什么，每样你都能喊停。", "First say what you're allergic to and what you don't eat. Then everyone mixes you a spoonful of weird food from what's on the table, no drinks. You can say no to anything they add. Eat it in one bite."),
  extreme("用最慢、最撩的方式，解开对面的人外套（或者袖口）上的一颗扣子，再扣好，全程看着 TA。", "Very slowly, open one button on the jacket or sleeve of the person across from you, then close it again. Be as sexy as you can. Look at them the whole time."),
  extreme("和旁边的人背对背站好，大家问三个关于你们俩的问题（比如“谁更会撩”），你们同时指答案；对不上一题，你认罚。", "Stand back to back with the person next to you. Everyone asks three questions about you two, like “Who flirts better?” You both point at the same time. If you don't agree on one, take the penalty."),
  extreme("让左边的人轻轻咬一下你的耳垂（戴耳环先摘），然后老实说心动了没有。", "Take off any earrings. The person on your left gently bites your earlobe. Then be honest: did your heart beat faster?"),
  extreme("当着大家，演一段你被甩时的样子，演到有人心疼你为止，最多一分钟。", "Act out how you were when someone broke up with you. Keep going until somebody feels sorry for you, for one minute at most."),
  extreme("让对面的人把一块冰从你后背的衣领放进去，你不许出声，出声了你认罚。", "The person across from you drops an ice cube down the back of your shirt. If you make a sound, take the penalty."),
  extreme("用你最诚恳的语气，对旁边的人说“我们分手吧”，TA 有三十秒挽留你，你心软了就认罚。", "Say to the person next to you, as seriously as you can: “Let's break up.” They have thirty seconds to change your mind. If they do, take the penalty."),
  extreme("让左边的人握住你的手腕当“测谎仪”，大家问你三个关于感情的问题（不问床上的细节）。TA 判你说谎两次，或者你有一题不答，你认罚。", "The person on your left holds your wrist. They are the lie detector. Everyone asks you three questions about love, but none about sex. If they catch you lying twice, or you don't answer a question, take the penalty."),
];

/**
 * 悄悄话 (whispers, the party game Paranoia): the one picked reads a question no one else sees, about
 * the people at the table, and answers out loud with just a name. A coin decides whether the table
 * gets to hear the question. Each one is answered with someone at the table, so it asks 在座谁 /
 * "Who here". Mild ones stay off love lives except gently; spicy ones are flirty, never explicit,
 * and none mentions drinking.
 */
export const SECRETS: Prompt[] = [
  mild("在座谁最可能在群里潜水，从来不说话？", "Who here reads the group chat but never says anything?"),
  mild("在座谁最可能迟到一个小时，还发“快到了”？", "Who here is most likely to be an hour late and still text “almost there”?"),
  mild("在座谁最可能半夜三点还在刷手机？", "Who here is most likely to still be on their phone at 3 a.m.?"),
  mild("在座谁最会装淡定？", "Who here is the best at pretending to be calm?"),
  mild("在座谁最可能看动画片看哭？", "Who here is most likely to cry at a cartoon?"),
  mild("在座谁最可能为了打折买一堆用不上的东西？", "Who here is most likely to buy a lot of things they don't need, just because they're on sale?"),
  mild("在座谁去 KTV 最可能抢麦不放？", "Who here is most likely to never give up the microphone at karaoke?"),
  mild("在座谁最可能忘记好朋友的生日？", "Who here is most likely to forget a good friend's birthday?"),
  mild("在座谁最适合去当演员？", "Who here would make the best actor?"),
  mild("在座谁在荒岛上能活最久？", "Who here would live the longest on a desert island?"),
  mild("在座谁说的话你最不敢全信？", "Whose words here do you trust the least?"),
  mild("在座谁最可能突然辞职去环游世界？", "Who here is most likely to suddenly quit their job and travel the world?"),
  mild("在座谁最可能一不小心成了网红？", "Who here is most likely to become internet famous by accident?"),
  mild("在座谁最可能把自己锁在门外？", "Who here is most likely to lock themselves out of their home?"),
  mild("在座谁最可能开会开着开着睡着？", "Who here is most likely to fall asleep in the middle of a meeting?"),
  mild("在座谁最怕鬼？", "Who here is the most afraid of ghosts?"),
  mild("在座谁砍价最狠？", "Who here is the best at getting a lower price?"),
  mild("在座谁能一个人吃完一整个披萨？", "Who here could eat a whole pizza alone?"),
  mild("在座谁最可能把秘密说漏嘴？", "Who here is most likely to tell a secret by accident?"),
  mild("在座谁以后最可能当老板？", "Who here is most likely to be the boss one day?"),
  mild("在座谁最可能老了养一屋子猫？", "Who here is most likely to have a house full of cats when they're old?"),
  mild("在座谁最爱发又长又深沉的朋友圈？", "Who here writes the longest, deepest social media posts?"),
  mild("在座谁最可能在旅行时把护照弄丢？", "Who here is most likely to lose their passport on a trip?"),
  mild("在座谁最记仇？", "Who here stays angry with people the longest?"),
  mild("在座谁做饭最好吃？猜的也算。", "Who here is the best cook? You can guess."),
  mild("在座谁最可能在家偷偷练舞？", "Who here is most likely to dance alone at home in secret?"),
  mild("在座谁最可能明天就把今晚的事讲给所有人听？", "Who here is most likely to tell everyone about tonight by tomorrow?"),
  mild("在座谁最可能去参加真人秀？", "Who here is most likely to go on a reality TV show?"),
  mild("在座谁最可能在超市试吃区吃饱？", "Who here is most likely to get full on free samples at the supermarket?"),
  mild("在座谁看恐怖片最可能一直捂着眼睛？", "Who here is most likely to cover their eyes through a whole horror movie?"),
  mild("在座谁的笑点最低？", "Who here laughs the most easily?"),
  mild("在座谁最可能手机屏幕碎了还接着用一年？", "Who here is most likely to keep using a phone with a broken screen for a year?"),
  mild("在座谁最可能和陌生人聊成朋友？", "Who here is most likely to turn a stranger into a friend?"),
  mild("在座谁最可能半夜突然想吃火锅？", "Who here is most likely to suddenly want hot pot in the middle of the night?"),
  mild("在座谁最可能最早结婚？", "Who here is most likely to get married first?"),
  mild("在座谁在婚礼上最可能扑过去抢捧花？", "Who here is most likely to run for the bride's flowers at a wedding?"),

  spicy("在座谁最可能和前任复合？", "Who here is most likely to get back together with an ex?"),
  spicy("在座谁最可能有一段谁都不知道的感情？", "Who here is most likely to have a relationship nobody knows about?"),
  spicy("在座谁最会说情话？", "Who here is the best at saying romantic things?"),
  spicy("在座谁最可能第一次约会就去了对方家？", "Who here is most likely to go home with someone on the first date?"),
  spicy("在座谁最可能偷偷喜欢过在座的人？", "Who here is most likely to have secretly liked someone in this room?"),
  spicy("在座谁最可能半夜给前任发消息？", "Who here is most likely to text an ex in the middle of the night?"),
  spicy("在座谁最可能在交友软件上同时聊好几个？", "Who here is most likely to chat with several people on a dating app at the same time?"),
  spicy("在座谁最可能先说“我爱你”？", "Who here is most likely to say “I love you” first?"),
  spicy("在座谁的恋爱史最精彩？", "Who here has had the most interesting love life?"),
  spicy("在座谁最可能和同事谈恋爱？", "Who here is most likely to date someone from work?"),
  spicy("在座谁最可能为了爱情搬去另一个城市？", "Who here is most likely to move to another city for love?"),
  spicy("在座谁最可能被前任拉黑过？", "Who here is most likely to have been blocked by an ex?"),
  spicy("在座谁最可能有过一夜情？", "Who here is most likely to have had a one-night stand?"),
  spicy("在座谁今天穿得最性感？", "Who here is wearing the sexiest outfit today?"),
  spicy("如果要和在座一个人被困在电梯里一整晚，你选谁？", "If you had to be stuck in an elevator all night with someone here, who would you pick?"),
  spicy("在座谁最可能偷看对象的手机？", "Who here is most likely to secretly look through their partner's phone?"),
  spicy("在座谁最常被搭讪？", "Who here do strangers flirt with the most?"),
  spicy("在座谁最可能和刚认识的人亲上？", "Who here is most likely to kiss someone they just met?"),
  spicy("在座谁的眼神最勾人？", "Who here has the sexiest eyes?"),
  spicy("在座谁最可能在别人看不到的地方有纹身？", "Who here is most likely to have a tattoo where nobody can see it?"),
  spicy("在座谁最可能把暧昧对象说成“普通朋友”？", "Who here is most likely to say “we're just friends” when it's more than that?"),
  spicy("在座谁的约会翻车故事你最想听？", "Whose worst date do you most want to hear about?"),
  spicy("在座谁最可能在派对上和陌生人贴身跳舞？", "Who here is most likely to dance very close with a stranger at a party?"),
  spicy("在座谁分手后最可能马上无缝衔接？", "Who here is most likely to start dating someone new right after a breakup?"),
  spicy("在座谁最可能整晚被对象查岗？", "Who here is most likely to have a partner checking on them all night?"),
  spicy("在座谁最可能还留着前任送的东西？", "Who here is most likely to still have a gift from an ex?"),
  spicy("在座你最想看谁谈恋爱的样子？", "Who here would you most like to see in love?"),
  spicy("在座谁最可能主动追人？", "Who here is most likely to ask someone out first?"),
  spicy("在座谁的前任最多？", "Who here has the most exes?"),
  spicy("在座谁的身材你最羡慕？", "Whose body here do you most wish you had?"),
  spicy("在座谁最可能先提分手？", "Who here is most likely to be the one who ends a relationship?"),
  spicy("在座谁最可能有过一段说不出口的暗恋？", "Who here is most likely to have had a crush they could never talk about?"),

  // 特辣 (extreme): flirty and bold, never cruel
  extreme("如果在座的人里只能和一个人上床，你选谁？", "If you could sleep with only one person here, who would it be?"),
  extreme("在座你最想让谁为你吃醋？", "Who here do you most want to make jealous?"),
  extreme("你觉得在座谁在床上最厉害？", "Who here do you think is the best in bed?"),
  extreme("在座谁最可能和你一起做一件疯狂到不能告诉别人的事？", "Who here is most likely to do something so crazy with you that you could never tell anyone?"),
  extreme("在座谁最可能已经偷偷喜欢你很久了？", "Who here is most likely to have secretly liked you for a long time?"),
  extreme("在座你最不想被谁看到你的聊天记录？", "Who here do you least want to see your chats?"),
  extreme("在座你最想让谁今晚坐在你腿上？", "Who here do you most want to sit on your lap tonight?"),
  extreme("在座谁最可能把今晚的事全都说出去？", "Who here is most likely to tell other people everything that happened tonight?"),
  extreme("在座谁最可能偷偷翻过你的朋友圈很多遍？", "Who here is most likely to have secretly looked through all your posts many times?"),
  extreme("如果必须和在座一个人结婚，你选谁？", "If you had to marry someone here, who would you pick?"),
  extreme("在座谁的前任你最好奇？", "Whose ex are you most curious about?"),
  extreme("在座谁最可能在你耳边说一句话就让你脸红？", "Who here could make you blush by whispering one sentence in your ear?"),
  extreme("在座谁让你最想犯一次错？", "Who here makes you want to do something you shouldn't, just once?"),
  extreme("在座谁最可能让你今晚心动到睡不着？", "Who here is most likely to make your heart beat so fast that you can't sleep tonight?"),
  extreme("在座谁最可能梦到过和你亲热？", "Who here is most likely to have dreamed about hooking up with you?"),
  extreme("在座谁最可能已经在心里给你打过分？", "Who here is most likely to have already given you a score in their head?"),
  // 特辣, second batch (2026-12-12)
  extreme("在座谁最可能在这局结束后和你单独待着？", "Who here is most likely to stay alone with you after this game?"),
  extreme("在座谁最能让你在感情里破例？", "Who here could make you break your own rules about love?"),
  extreme("在座谁的嘴唇看起来最适合接吻？", "Whose lips here look the best for kissing?"),
  extreme("在座你最愿意当谁的备胎？", "If you had to be someone's second choice, who here would you want it to be?"),
  extreme("在座你最可能和谁躲进洗手间亲上？", "Who here are you most likely to end up kissing in the bathroom?"),
  extreme("在座谁最可能和你亲热完，第二天装作不认识你？", "Who here is most likely to hook up with you, then act like they don't know you the next day?"),
  extreme("在座谁最可能成为你下一个暧昧对象？", "Who here is most likely to be the next person you flirt with?"),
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
  en: "If they say no, ask the next person on your left. If everyone says no, take the penalty.",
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

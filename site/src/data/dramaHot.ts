import type { T } from "../i18n";
import type { DramaRole, DramaScene } from "./dramaKit";

/**
 * 戏精大赏 · 辣 (Dec 2): soap-opera scandal for grown-ups. Steve played 微辣 and said "一点感觉都没有";
 * he wanted "辣一点、成人一点、狗血的剧情". What 辣 allows is in `drama.ts` (the scene type's notes):
 * affairs, exes, hookups and the morning after (implied, never described), secret children,
 * paternity tests, wills, fake heiresses, dating shows; never sex or bodies described, anyone under
 * 18 in anything romantic, sexual violence, slurs or real people.
 *
 * The rules of `drama.ts` and `dramaCasts.ts` hold here: anyone can turn out to be the culprit, so
 * the culprit's card fits whoever gets it; every innocent's `alibi` is a little secret of its own;
 * the twist turns it up for everyone without pointing at anyone; a big scene's roles past `min`
 * join only when there are more actors, so nothing leans on them; a monologue has three secrets,
 * the true one first. They're added at the end of `SCENES`, so the scenes before keep their places.
 */

const t = (zh: string, en: string): T => ({ zh, en });
const role = (name: T, brief: T, alibi: T = t("", "")): DramaRole => ({ name, brief, alibi });

export const HOT_SCENES: DramaScene[] = [
  /* ---------------------------------------------------------------- two actors */
  {
    id: "love-hotel-welcome-back",
    kind: "love",
    level: "spicy",
    diff: "hard",
    title: t("前台说「欢迎回来」", "“Welcome Back”"),
    setup: t(
      "一对夫妻来酒店过结婚纪念日。前台笑着递上房卡：「欢迎回来，还是上周那间吗？」可两个人都说，他们是第一次来。",
      "A married couple checks into a hotel for their anniversary. The receptionist beams: “Welcome back! Same room as last week?” They both swear it's their first time here.",
    ),
    roles: [
      role(t("老公", "Husband"), t("房间是他订的，说是朋友推荐的酒店", "Booked the room; says a friend recommended the place"), t("你上周确实来过这家酒店，是来面试酒店经理的。你想辞职，还没告诉老婆", "You were here last week, interviewing for the hotel manager's job. You want to quit and haven't told your wife")),
      role(t("老婆", "Wife"), t("一路拍照发朋友圈，要过一个完美的纪念日", "Has posted photos the whole way here; wants the perfect anniversary"), t("你在这家酒店的水疗中心办了一张年卡，花了五千块，一直没敢说", "You bought a $5,000 annual pass at this hotel's spa and never dared mention it")),
    ],
    culprit: t("上周和别人来过的人", "The one who was here last week with someone else"),
    culpritCard: t(
      "上周你确实来过，和你的「私人教练」。前台认出的就是你。咬死说她认错人了，再反问对方：「她看的是你吧？」",
      "You were here last week, with your “personal trainer”. The receptionist recognised you. Insist she's got the wrong person, then turn it round: “She was looking at YOU, wasn't she?”",
    ),
    ask: t("上周和别人来过这家酒店的是谁？", "Who was here last week with someone else?"),
    twist: t("前台又追出来：「对了，您上周落在房间的东西，我们帮您收好了。」纸袋里是一双情侣拖鞋，只有一只。", "The receptionist runs after them: “Oh, you left something in the room last week. We kept it for you.” The bag holds one half of a pair of his-and-hers slippers."),
  },
  {
    id: "family-paternity-at-the-party",
    kind: "family",
    level: "spicy",
    diff: "easy",
    title: t("满月酒上的亲子鉴定", "The Paternity Test at the Baby Party"),
    setup: t(
      "宝宝的满月酒上，快递员送来一个信封：奶奶偷偷寄去的亲子鉴定结果。信封还没拆，爸爸和他最好的兄弟都白了脸。",
      "At the baby's one-month party, a courier delivers an envelope: a paternity test Grandma secretly sent off. It's still sealed, and both the dad and his best friend have gone pale.",
    ),
    roles: [
      role(t("宝宝的爸爸", "The baby's dad"), t("今天的主人，抱着宝宝挨桌敬酒", "The host, carrying the baby from table to table"), t("你的大学文凭是花钱买的，一看到「鉴定」「证书」这种字就心虚", "Your university degree was bought online. Anything that says “certified” makes you sweat")),
      role(t("爸爸最好的兄弟", "The dad's best friend"), t("宝宝的干爹，红包包得最大", "The baby's godfather; gave the biggest red envelope"), t("你暗恋宝宝的妈妈很多年，红包里还夹着一封没寄出去的信", "You've been quietly in love with the baby's mom for years, and there's an unsent letter in your red envelope")),
    ],
    culprit: t("偷换了鉴定样本的人", "The one who swapped the sample"),
    culpritCard: t(
      "寄去鉴定的头发，是你偷偷换掉的。为什么换，你心里清楚，绝不能让人知道。拆信封前想办法把它拿到手，或者让大家相信这种鉴定根本不准。",
      "You secretly swapped the hair that was sent off for the test, and you know exactly why. Nobody can find out. Get hold of the envelope before it's opened, or convince everyone these tests are never accurate.",
    ),
    ask: t("谁偷换了鉴定的样本？", "Who swapped the sample?"),
    twist: t("奶奶等不及，自己拆了信封，愣了三秒：「这上面说……宝宝和咱家的狗，是亲生的？」", "Grandma can't wait and tears it open herself. Three seconds of silence: “It says... the baby is a match with... the DOG?”"),
  },
  {
    id: "office-shared-screen-babe",
    kind: "office",
    level: "spicy",
    diff: "hard",
    title: t("投屏弹出来的「宝贝」", "The Pop-Up During the Presentation"),
    setup: t(
      "两个同事用一台电脑给全公司做年度汇报。投屏投到一半，右下角弹出一条消息：「宝贝，昨晚你走以后我一直睡不着。」发信人：已婚的王副总。",
      "Two colleagues are presenting the annual plan to the whole company from one laptop. Halfway through, a message pops up in the corner of the big screen: “Babe, couldn't sleep after you left last night.” From: Greg, the VP. Who is married.",
    ),
    roles: [
      role(t("汇报的组长", "The team lead presenting"), t("今天要在全公司面前讲年度方案", "Presenting the annual plan to the whole company"), t("你的方案有一半是抄竞争对手的，最怕屏幕上多出任何东西", "Half your plan is copied from a competitor; you dread anything unexpected on that screen")),
      role(t("负责翻页的同事", "The colleague on the slides"), t("电脑是借给组长用的，自己负责翻页", "Lent the laptop for the talk and is running the slides"), t("你在偷偷找新工作，电脑上还开着三个招聘网站", "You're secretly job hunting, and three job sites are open on that laptop")),
    ],
    culprit: t("和王副总有一腿的人", "The one carrying on with Greg"),
    culpritCard: t(
      "那条消息是发给你的。你和王副总好了半年，昨晚刚从他那里出来。说电脑登的不是你的账号，或者说他叫谁都叫「宝贝」，连他的猫都是。",
      "That message was for you. You've been seeing Greg for six months, and last night you'd only just left his place. Say it's not your account on that laptop, or that Greg calls everyone “babe”, even his cat.",
    ),
    ask: t("谁和王副总有一腿？", "Who's carrying on with Greg?"),
    twist: t("屏幕上又弹出一条：「对了，我老婆下午也来开会。」话音刚落，会议室的门开了。", "Another message pops up: “Btw my wife's coming to the 3 o'clock.” At that moment, the meeting room door opens."),
  },

  /* ---------------------------------------------------------------- three actors */
  {
    id: "love-knock-on-the-brides-door",
    kind: "love",
    level: "spicy",
    diff: "easy",
    title: t("婚礼前夜的敲门声", "A Knock the Night Before"),
    setup: t(
      "婚礼前一晚，新娘说半夜有人敲她的房门，隔着门问了一句：「你真的想好了吗？」她没开门。明天一早就要接亲了。",
      "The night before the wedding, the bride says someone knocked on her hotel door at midnight and whispered, “Are you really sure about this?” She didn't open it. The ceremony is tomorrow morning.",
    ),
    roles: [
      role(t("新郎", "The groom"), t("单身派对上喝得最多，说自己十一点就睡了", "Drank the most at the bachelor party; says he was asleep by eleven"), t("你昨晚偷偷给前任打了电话，哭着说「最后一晚了」", "Last night you secretly called your ex and sobbed, “It's my last night”")),
      role(t("伴郎", "The best man"), t("负责保管婚戒，说昨晚一直在房间里", "In charge of the rings; says he never left his room"), t("你把婚戒弄丢了，昨晚把酒店每一层都找遍了", "You lost the wedding ring and spent the night searching every floor of the hotel")),
      role(t("伴娘", "The maid of honour"), t("住在新娘隔壁，说整晚都在敷面膜", "Staying next door to the bride; says she spent the night doing face masks"), t("你昨晚偷偷溜去了单身派对，跳了一支舞就跑了", "You snuck into the bachelor party last night, did one dance and fled")),
    ],
    culprit: t("半夜敲门的人", "The midnight knocker"),
    culpritCard: t(
      "敲门的就是你。有句话你憋了很久，昨晚喝多了，非要最后问她一次。现在你后悔得要死。装作什么都不知道，把话题往别人身上引。",
      "That was you. Something's been eating at you for a long time, and last night, a few drinks in, you had to ask her one last time. Now you'd give anything to take it back. Act clueless and steer the talk onto someone else.",
    ),
    ask: t("谁半夜去敲了新娘的门？", "Who knocked on the bride's door?"),
    twist: t("新娘发来消息：「那个声音我听出来了。婚礼照常，但那个人得在婚宴上，当着所有人给我唱一首情歌。」", "The bride texts the group: “I recognised the voice. The wedding's still on. But whoever it was is singing me a love song at the reception. In front of everyone.”"),
  },
  {
    id: "show-villa-two-kisses",
    kind: "show",
    level: "spicy",
    diff: "hard",
    title: t("恋综别墅的两个吻", "Two Kisses in the Villa"),
    setup: t(
      "恋爱综艺的最后一晚，泳池边的监控拍到有人一晚上吻了两位嘉宾，偏偏没拍清脸。明天就要公布最终配对。",
      "It's the last night of the dating show. The poolside camera caught someone kissing two different contestants in one night, but never got a clear shot of the face. The final couples are announced tomorrow.",
    ),
    roles: [
      role(t("人气第一的嘉宾", "The fan favourite"), t("观众投票第一，说自己整晚都在房间里", "Voted number one by viewers; says they were in their room all night"), t("你和节目组签了合同，最后选谁早就定好了", "You signed a deal with the producers: your final pick was decided weeks ago")),
      role(t("最晚进别墅的嘉宾", "The late arrival"), t("第三周才进来，被说是「来抢人的」", "Arrived in week three; everyone says they came to steal someone"), t("你上节目只是为了涨粉，手机里还藏着一个真正的对象", "You're only here for followers, and there's a real partner hidden in your phone")),
      role(t("别墅里的老好人", "The nice one"), t("谁都安慰，谁都不选", "Comforts everyone, picks no one"), t("你是导演安排进来的托，每天晚上要给导演汇报", "You're a plant: the director put you in, and you report back every night")),
    ],
    culprit: t("一晚上吻了两个人的嘉宾", "The one who kissed two people in one night"),
    culpritCard: t(
      "泳池边的就是你。十点吻了一个，十一点吻了另一个，因为两边你都想留着。现在两边都在找你。咬定是灯太暗，监控拍错了人。",
      "That was you by the pool. You kissed one at ten and the other at eleven, because you wanted to keep both. Now they're both looking for you. Insist the lighting was terrible and the camera caught the wrong person.",
    ),
    ask: t("谁一晚上吻了两个人？", "Who kissed two people in one night?"),
    twist: t("导演宣布：被吻的那两位嘉宾刚刚互相告白，决定一起退出节目。", "The director announces: the two contestants who got kissed have just confessed their feelings for each other, and they're leaving the show together."),
  },
  {
    id: "palace-left-handed-consort",
    kind: "palace",
    level: "spicy",
    diff: "easy",
    title: t("左撇子贵妃", "The Left-Handed Consort"),
    setup: t(
      "皇上起了疑心：每晚来侍寝的贵妃，有时候用左手给他斟酒，有时候用右手。他把贵妃宫里的人都叫来问话。",
      "The Emperor has grown suspicious: the consort who visits him each night pours his wine with her left hand some nights and her right hand others. He has summoned everyone from her palace.",
    ),
    roles: [
      role(t("贵妃", "The consort"), t("最受宠，坚称自己一直是右撇子", "His favourite; insists she's always been right-handed"), t("你每晚偷偷溜出宫吃夜宵，回来晚了就让人替你顶一会儿", "You sneak out of the palace for late-night snacks, and when you're late back, someone covers for you")),
      role(t("贵妃的贴身宫女", "The consort's maid"), t("从小跟着贵妃，学贵妃说话学得最像", "Has served the consort since childhood; does her voice better than anyone"), t("你偷偷给一个侍卫写情书，每次换岗时塞给他", "You've been slipping love letters to a guard at every change of watch")),
      role(t("敬事房太监", "The keeper of the bedchamber records"), t("每晚记录谁去侍寝", "Writes down who visits the Emperor each night"), t("你收了好几位妃子的银子，帮她们把牌子摆在最上面", "You've taken silver from several consorts to put their names at the top of the pile")),
    ],
    culprit: t("安排替身侍寝的人", "The one behind the stand-in"),
    culpritCard: t(
      "「替身侍寝」是你一手安排的，你从中得了好处：银子、恩宠，或者见到皇上的机会。皇上查出来，就是满门抄斩。咬定皇上是累糊涂了，再把疑点推给身边的人。",
      "The stand-in was your idea, and it's paid off: silver, favour, or nights with the Emperor himself. If he finds out, it's the end of your whole family. Swear His Majesty is simply tired and muddled, and shift the doubt onto whoever is beside you.",
    ),
    ask: t("谁在背后安排了替身侍寝？", "Who's been arranging the stand-in?"),
    twist: t("太医来报：贵妃有喜了。皇上掐指一算，那一晚，斟酒用的是左手。", "The royal physician brings news: the consort is with child. The Emperor counts back. That night, the wine was poured left-handed."),
  },

  /* ---------------------------------------------------------------- four actors */
  {
    id: "family-will-last-page",
    kind: "family",
    level: "spicy",
    diff: "hard",
    title: t("遗嘱的最后一页", "The Last Page of the Will"),
    setup: t(
      "富豪老爷子的遗嘱念到最后一页，全场炸了：别墅、公司、存款，全部留给照顾了他三年的保姆。律师又发现，最后一页的纸，和前面几页不一样。",
      "The tycoon's will is read, and the last page stuns the room: the mansion, the company, the savings, all of it goes to the nanny who cared for him for three years. Then the lawyer notices the last page is printed on different paper.",
    ),
    roles: [
      role(t("大儿子", "The eldest son"), t("接管公司十年，以为一切都是自己的", "Has run the company for ten years and assumed it was all his"), t("你把公司的钱挪去炒币，亏了一大半", "You moved company money into crypto and lost most of it")),
      role(t("小女儿", "The youngest daughter"), t("常年在国外，葬礼前一天才回来", "Lives overseas; flew in the day before the funeral"), t("你在国外早就结婚了，嫁的是老爷子生前最讨厌的人", "You married abroad years ago, to the man your father hated most")),
      role(t("年轻的后妈", "The young stepmother"), t("嫁过来才两年，比大儿子还小五岁", "Married him two years ago; five years younger than the eldest son"), t("你签过婚前协议，一分钱也拿不到，这几个月一直在偷偷往外搬古董", "Your prenup leaves you nothing, so for months you've been quietly moving antiques out of the house")),
      role(t("老管家", "The old butler"), t("跟了老爷子四十年，什么都知道", "Served the old man for forty years and knows everything"), t("你和保姆偷偷好了两年，就住在后院的小屋里", "You and the nanny have been secretly seeing each other for two years, in the cottage out back")),
    ],
    culprit: t("偷换了最后一页的人", "The one who swapped the last page"),
    culpritCard: t(
      "最后一页是你偷偷换的。你本来写的是自己的名字，可半夜摸黑，从老爷子书桌上拿错了一张草稿。现在钱全归保姆了。打死不认，谁先提到「纸」，就指谁。",
      "You swapped the last page. You'd written your own name, but you grabbed the wrong draft off the old man's desk in the dark. Now the nanny gets everything. Deny it to the end, and point at whoever brings up “the paper” first.",
    ),
    ask: t("谁偷换了遗嘱的最后一页？", "Who swapped the last page?"),
    twist: t("保姆推门进来，摘下围裙：「各位，我是他的亲生女儿。遗嘱，我也带了一份。」", "The nanny walks in and takes off her apron: “Everyone. I'm his daughter. And I brought my own copy of the will.”"),
  },
  {
    id: "love-two-boyfriends-one-birthday",
    kind: "love",
    level: "spicy",
    diff: "easy",
    title: t("生日派对来了两个男朋友", "Two Boyfriends, One Birthday"),
    setup: t(
      "小美的生日派对上，两个男人同时捧着花进门，都说自己是小美的男朋友，还都说是收到请柬才来的。小美说，她一个都没请。",
      "At Mia's birthday party, two men walk in with flowers at the same moment. Each says he's Mia's boyfriend, and each says he was invited. Mia says she invited neither of them.",
    ),
    roles: [
      role(t("寿星小美", "Mia, the birthday girl"), t("说自己单身，两个都只是「聊得来」", "Says she's single; they're both just “people she talks to”"), t("两个人送的礼物你都收了，一个包，一部手机，一个都没退", "You've kept gifts from both: a designer bag and a new phone. Returned neither")),
      role(t("闺蜜", "The best friend"), t("派对是她张罗的，请柬也是她发的", "Organised the party and sent the invitations"), t("你偷偷和其中一个男人约会过一次，还没告诉小美", "You went on one date with one of the men and haven't told Mia")),
      role(t("室友", "The roommate"), t("和小美合租三年，说今晚的事和自己无关", "Has shared a flat with Mia for three years; says tonight has nothing to do with her"), t("你偷拿小美的手机给其中一个男人回过消息，回的是「想你了」", "You once used Mia's phone to answer one of them. You wrote “miss you”")),
      role(t("小美的前任", "Mia's ex"), t("不请自来，说只是路过送个蛋糕", "Turned up uninvited; says he's just dropping off a cake"), t("你今晚是来求复合的，蛋糕里藏着一枚戒指", "You're here to win her back. There's a ring baked into the cake")),
    ],
    culprit: t("故意把两个人都请来的人", "The one who invited both on purpose"),
    culpritCard: t(
      "两份请柬都是你发的。你就是要让这件事今晚当众有个了断，你有你的理由。装得比谁都吃惊，第一个问「到底是谁请的」。",
      "You sent both invitations. You wanted this settled tonight, in front of everyone, and you have your reasons. Act more shocked than anyone and be the first to ask, “Who invited them?”",
    ),
    ask: t("谁故意把两个男朋友都请来了？", "Who invited both boyfriends on purpose?"),
    twist: t("两个男人一对手机，发现跟他们聊天的那个「小美」，头像是同一张网图。", "The two men compare phones. The “Mia” who's been texting them both is using the same stock photo."),
  },
  {
    id: "office-raffle-hotel-receipt",
    kind: "office",
    level: "spicy",
    diff: "hard",
    title: t("年会抽奖抽出了酒店发票", "The Hotel Receipt in the Raffle"),
    setup: t(
      "公司年会抽奖，老板从箱子里抽出来的不是奖券，是一张酒店发票：上周五，大床房，入住两位。开票的部门写着：市场部。",
      "At the company holiday party, the boss draws the next raffle ticket and pulls out a hotel receipt instead: last Friday, one king room, two guests. The department on it: Marketing.",
    ),
    roles: [
      role(t("市场部经理", "The marketing manager"), t("已婚，老婆今晚也在年会上", "Married; his wife is at the party tonight"), t("你上周五确实在那家酒店，是去竞争对手那里面试", "You were at that hotel last Friday, interviewing with a competitor")),
      role(t("实习生", "The intern"), t("才来三个月，人见人爱", "Three months in, everybody's favourite"), t("你简历上的名校是编的", "The fancy university on your résumé is made up")),
      role(t("财务派来的同事", "The colleague from Accounts"), t("管报销，所有发票都要经她的手", "Handles expenses; every receipt goes through her"), t("你一直在偷偷报销自己的美甲", "You've been expensing your manicures")),
      role(t("设计师", "The designer"), t("说上周五在家改稿改到天亮", "Says they were up all Friday night finishing designs"), t("你上周五在那家酒店楼下的酒吧相亲，相亲对象是老板的女儿", "Last Friday you were on a blind date in that hotel's bar. With the boss's daughter")),
    ],
    culprit: t("上周五开房的人", "The one who checked in last Friday"),
    culpritCard: t(
      "发票是你的。上周五你和一个不该约的人去了酒店，第二天还想报销，就夹在一沓发票里交了，结果被当成奖券投进了抽奖箱。死不承认，说是有人塞进你包里的。",
      "The receipt is yours. Last Friday you went to that hotel with someone you shouldn't have, then tried to expense it inside a stack of receipts. It ended up in the raffle box. Deny everything, and say someone slipped it into your bag.",
    ),
    ask: t("上周五开房的是谁？", "Who checked into that hotel last Friday?"),
    twist: t("老板把发票翻过来，脸色变了：签单的，是他老婆的名字。", "The boss turns the receipt over and goes white. It's signed with his wife's name."),
  },

  /* ---------------------------------------------------------------- five or six actors */
  {
    id: "family-two-lost-heiresses",
    kind: "family",
    level: "spicy",
    diff: "easy",
    title: t("认亲来了两个真千金", "Two Long-Lost Heiresses"),
    setup: t(
      "富豪在发布会上宣布找回了失散二十年的亲生女儿，可台下同时站起来两个女孩，手里举着同一张胎记照片。",
      "At a press conference, a tycoon announces he's found the daughter he lost twenty years ago. Two young women stand up at once, holding the same photo of the same birthmark.",
    ),
    roles: [
      role(t("富豪", "The tycoon"), t("找了女儿二十年，眼泪已经在打转", "Has searched for twenty years; already tearing up"), t("当年孩子走丢那天，你其实在商场里和秘书约会", "The day the baby went missing, you were on a date with your secretary at the mall")),
      role(t("富豪夫人", "The tycoon's wife"), t("二十年来每年都去庙里求签", "Has prayed for her daughter's return every year for twenty years"), t("你偷偷做过一次亲子鉴定，结果一直没敢拆开看", "You secretly had a DNA test done years ago and never dared open the results")),
      role(t("老管家", "The old butler"), t("当年抱着孩子去商场的就是他", "He was the one holding the baby at the mall that day"), t("那天在商场，你偷偷去买了张彩票，中了一百块，一直没敢说", "That day at the mall you slipped off to buy a lottery ticket, and won $100. You never told a soul")),
      role(t("富豪的弟弟", "The tycoon's brother"), t("公司的二把手，侄女回来了，继承权就没他的份", "Number two at the company; if his niece is back, he's out of the inheritance"), t("你在外面还有一个家，孩子都五岁了", "You've got a whole second family on the side. The kid is five")),
      role(t("秘书", "The secretary"), t("跟了富豪二十五年，什么都记在本子上", "Has worked for the tycoon for twenty-five years; writes everything down"), t("你暗恋富豪夫人二十年了", "You've been in love with the tycoon's wife for twenty years")),
      role(t("发布会主持人", "The press conference host"), t("公关公司请来的，只想按流程走完", "Hired by the PR firm; just wants to stick to the run sheet"), t("你偷偷把发布会的直播卖给了八卦号", "You've secretly sold the livestream to a gossip channel")),
    ],
    min: 4,
    culprit: t("二十年前抱走孩子的人", "The one who took the baby twenty years ago"),
    culpritCard: t(
      "二十年前那个下午，孩子是你抱走的。你有你的理由，嫉妒、钱，或者一时糊涂，后来把她送到了一户好人家。两个「千金」哪个是真的，只有你知道。一直说两个都像，再把怀疑引到最紧张的那个人身上。",
      "Twenty years ago, you're the one who took the baby. You had your reasons: jealousy, money, or one terrible moment. You left her with a good family. Only you know which “heiress” is real. Keep saying they both look like her, and steer suspicion toward whoever looks most nervous.",
    ),
    ask: t("二十年前，是谁抱走了孩子？", "Who took the baby twenty years ago?"),
    twist: t("两个「千金」当场对质，一掏手机：她们是同一家经纪公司签的，合同上写着「出演认亲，日薪两百」。", "The two “heiresses” confront each other and pull out their phones. Same talent agency. The contract reads: “Role: long-lost heiress. $200 a day.”"),
  },
  {
    id: "love-who-objected",
    kind: "love",
    level: "spicy",
    diff: "hard",
    title: t("婚礼上有人喊了「我反对」", "Someone Objected"),
    setup: t(
      "主持人刚问完「有没有人反对这门婚事」，礼堂里就有人喊了一声「我反对」，声音闷闷的，像是捂着嘴喊的。所有人回头的时候，没人站着。",
      "The officiant has just asked if anyone objects when someone shouts, “I object!” It's muffled, as if through a hand. By the time everyone turns round, nobody is standing.",
    ),
    roles: [
      role(t("新郎", "The groom"), t("站在台上，手一直在抖", "On stage; his hands haven't stopped shaking"), t("你昨晚偷偷去算了命，算命的说这门亲事「有三劫」", "Last night you secretly saw a fortune teller, who said this marriage has “three disasters” coming")),
      role(t("新娘", "The bride"), t("婚纱是借的，说今天是她这辈子最幸福的一天", "Her dress is borrowed; says today's the happiest day of her life"), t("你的婚纱里藏着一张去巴厘岛的单程机票", "There's a one-way ticket to Bali tucked inside your dress")),
      role(t("伴娘", "The maid of honour"), t("新娘最好的朋友，哭得比谁都凶", "The bride's best friend; crying harder than anyone"), t("你和新郎是在交友软件上认识的，比新娘还早", "You met the groom on a dating app, before the bride ever did")),
      role(t("新郎的妈妈", "The groom's mother"), t("坐在第一排，从头到尾没笑过", "Front row; hasn't smiled once"), t("你偷偷请私家侦探查过新娘，花了六千块", "You hired a private investigator to look into the bride. It cost you $6,000")),
      role(t("新娘的前任", "The bride's ex"), t("坐在最后一排，说是陪朋友来的", "Back row; says he came with a friend"), t("你今天是来要回当年借给新娘的四千块的", "You're here to collect the $4,000 you lent the bride years ago")),
      role(t("婚礼摄像师", "The videographer"), t("一直在拍，镜头扫过了每一个人", "Has been filming the whole time; the camera has swept past everyone"), t("你在偷偷给另一家婚庆公司拍素材", "You're secretly shooting footage for a rival wedding company")),
    ],
    min: 4,
    culprit: t("喊「我反对」的人", "The objector"),
    culpritCard: t(
      "「我反对」是你喊的，捂着嘴喊的。你有一个不能当众说的理由：你爱着台上的某个人，或者你知道这门亲事背后的秘密。现在后悔了，打死不认，第一个说「是不是音响串音了」。",
      "You shouted it, through your hand. You have a reason you can't say out loud: you're in love with someone up there, or you know the secret behind this marriage. Now you regret it. Deny it to the end, and be the first to say, “Was that the sound system?”",
    ),
    ask: t("是谁喊了「我反对」？", "Who shouted “I object”?"),
    twist: t("现场录像回放：喊的那一刻，画面只拍到一只手，手上戴着和新郎一模一样的婚戒。", "The video plays back. At that moment, the camera caught only a hand, wearing a ring identical to the groom's."),
  },
  {
    id: "show-the-top-tipper",
    kind: "show",
    level: "spicy",
    diff: "easy",
    title: t("直播间的榜一大哥", "The Top Tipper"),
    setup: t(
      "女主播直播到一半，榜一大哥刷了一百万的礼物，留言：「老婆，下播去老地方。」她说根本不认识这个人。可这个账号，是用屋里某个人的手机号注册的。",
      "Mid-livestream, the stream's top tipper sends a million coins in gifts with a message: “Babe, the usual place after the stream.” She swears she doesn't know who it is. But the account was registered with the phone number of someone in this room.",
    ),
    roles: [
      role(t("女主播", "The streamer"), t("人设是「单身甜妹」", "Her whole brand is “sweet and single”"), t("你的「素颜直播」开了三层滤镜，关了美颜你连门都不敢开", "Your “no makeup” streams run three filters; without them you won't even answer the door")),
      role(t("主播的老公", "The streamer's husband"), t("在镜头外递水，从来不能出镜", "Hands her water off camera; never allowed to be seen"), t("你偷偷用小号给别的女主播刷礼物", "You secretly tip other streamers from a burner account")),
      role(t("经纪人", "The manager"), t("签了她五年，抽成五成", "Signed her five years ago; takes fifty percent"), t("你一直在偷偷少报她的收入", "You've been underreporting her earnings")),
      role(t("运营小哥", "The tech guy"), t("管账号、管设备、管刷数据", "Runs the accounts, the gear and the fake numbers"), t("你给直播间买了五千个假粉丝", "You bought her five thousand fake followers")),
      role(t("主播的妈妈", "The streamer's mom"), t("来送饭，顺便看女儿直播", "Dropped by with dinner and stayed to watch"), t("你每晚都用小号在直播间夸女儿漂亮", "Every night you hype your daughter in her own chat from a burner account")),
    ],
    min: 4,
    culprit: t("榜一大哥背后的人", "The person behind the top tipper"),
    culpritCard: t(
      "榜一大哥的账号是你在用，一百万是真金白银。你有你的目的：炒热度、试探谁，或者真的有个「老地方」。你的手机快没电了，千万别让人看到屏幕。",
      "You're behind the top tipper's account, and the million coins are real money. You have your reasons: hype, a test of someone's loyalty, or there really is a “usual place”. Your phone's nearly dead. Don't let anyone see the screen.",
    ),
    ask: t("谁是榜一大哥背后的人？", "Who's behind the top tipper?"),
    twist: t("榜一大哥又发来一条：「老婆别装了，你左边那个人刚才也给我点了赞。」", "The top tipper posts again: “Babe, stop pretending. The person on your left just liked my message too.”"),
  },

  /* ---------------------------------------------------------------- one actor */
  {
    id: "solo-paternity-results",
    kind: "family",
    level: "spicy",
    diff: "easy",
    title: t("当众念亲子鉴定", "Reading Out the Paternity Results"),
    setup: t(
      "家庭聚餐上，爸爸当着全家人的面，拆开刚寄到的亲子鉴定报告，开始一句一句地念。",
      "At a family dinner, Dad opens the paternity test that just arrived and starts reading it out to everyone, line by line.",
    ),
    roles: [role(t("爸爸", "Dad"), t("说自己从来没怀疑过，做鉴定只是「图个安心」", "Says he never had a doubt; the test is just “for peace of mind”"))],
    secrets: [t("他偷偷换过寄去的样本", "He secretly swapped the sample he sent in"), t("结果他三天前就看过了", "He already saw the results three days ago"), t("他刚发现自己才是被领养的", "He's just found out he's the one who was adopted")],
    culprit: t("爸爸的秘密", "Dad's secret"),
    culpritCard: t(
      "你偷偷换过寄去的样本。念的时候要有两次停太久，还要说一次「这种东西也不一定准」。为了打掩护，装作结果你早就知道了，让大家以为那才是你的秘密。",
      "You secretly swapped the sample you sent in. While reading, pause far too long twice, and say once, “These things aren't always accurate.” To throw them off, act as if you've known the results for days, so they think that's your secret.",
    ),
    ask: t("爸爸藏着哪个秘密？", "What's Dad hiding?"),
    twist: t("奶奶在饭桌那头举起手：「其实，样本是我寄的。」", "Grandma raises her hand at the other end of the table: “Actually, I'm the one who mailed the samples.”"),
  },
  {
    id: "solo-bachelorette-speech",
    kind: "love",
    level: "spicy",
    diff: "hard",
    title: t("伴娘在单身派对上的致辞", "The Maid of Honour's Bachelorette Toast"),
    setup: t(
      "新娘的单身派对上，伴娘举着酒杯站起来致辞。她和新娘认识二十年，可今晚一提到新郎，她就有点不对劲。",
      "At the bachelorette party, the maid of honour stands with her glass raised. She's known the bride for twenty years, but every time the groom comes up tonight, something is a little off.",
    ),
    roles: [role(t("伴娘", "The maid of honour"), t("派对是她一手操办的，说今晚是新娘最后的狂欢", "Planned the whole party; says tonight is the bride's last hurrah"))],
    secrets: [t("她在新娘之前和新郎好过一个夏天", "She dated the groom for a summer, before the bride did"), t("派对预算被她花掉了一半", "She's blown half the party budget"), t("她明天不打算去婚礼", "She isn't planning to go to the wedding tomorrow")],
    culprit: t("伴娘的秘密", "The maid of honour's secret"),
    culpritCard: t(
      "你在新娘之前和新郎好过一个夏天。致辞时要不小心叫一次他的小名「兔兔」，再赶紧改口；还要说漏一件只有枕边人才知道的事，比如他睡觉只睡右边。为了打掩护，一直为派对的装饰道歉，让大家以为你是把预算花超了。",
      "You dated the groom for a summer, before the bride did. During the toast, call him by his pet name, “Bunny”, by accident once and quickly correct yourself, and let slip something only a girlfriend would know, like how he only sleeps on the right side. To throw them off, keep apologising for the decorations, so they think you blew the budget.",
    ),
    ask: t("伴娘藏着哪个秘密？", "What's the maid of honour hiding?"),
    twist: t("新娘接起一个电话，脸色一变：「新郎说，他想在婚礼上跟你单独说几句话。」", "The bride takes a call and her face changes: “The groom says he wants a word with you. Alone. At the wedding.”"),
  },
  {
    id: "solo-splitting-the-assets",
    kind: "family",
    level: "spicy",
    diff: "hard",
    title: t("离婚财产分割宣言", "Splitting the Assets"),
    setup: t(
      "律师事务所里，一位刚离婚的人站起来，当着律师的面，一件一件宣布家里的东西归谁。",
      "At the lawyer's office, someone who's just been divorced stands up and announces, item by item, who gets what from the house.",
    ),
    roles: [role(t("刚离婚的人", "The newly divorced"), t("说自己已经彻底放下了，今天只想分清楚", "Says they're completely over it and just want everything settled"))],
    secrets: [t("其实想复合", "They want to get back together"), t("已经有了新欢", "They're already seeing someone new"), t("偷偷转走了一笔存款", "They've quietly moved some savings out")],
    culprit: t("刚离婚的人的秘密", "The secret"),
    culpritCard: t(
      "你其实想复合。分东西的时候，为那些不值钱的拼命争，情侣杯、两个人一起养的狗、那件旧卫衣；还要有一次把「我」说成「我们」。为了打掩护，一提到存款就含糊其辞，让大家以为你转走了钱。",
      "You want them back. While dividing things up, fight hardest over the worthless stuff: the matching mugs, the dog you raised together, that old hoodie. And once, say “we” instead of “I”. To throw them off, go vague every time the savings come up, so they think you've hidden money.",
    ),
    ask: t("这个人藏着哪个秘密？", "What's this person hiding?"),
    twist: t("律师清了清嗓子：「另外，您前任刚刚打电话来，说那只狗……他也不要了，送给您。」", "The lawyer clears her throat: “Also, your ex just called. About the dog... they said you can keep it.”"),
  },
  {
    id: "solo-ceo-surprise-wedding",
    kind: "office",
    level: "spicy",
    diff: "easy",
    title: t("霸总宣布闪婚", "The CEO's Surprise Wedding"),
    setup: t(
      "全公司大会上，向来不近女色的霸总突然宣布：他昨天结婚了。底下的员工都看着他，等他说下去。",
      "At the all-hands meeting, the CEO, famously married to his work, suddenly announces he got married yesterday. The whole company stares at him, waiting for more.",
    ),
    roles: [role(t("霸总", "The CEO"), t("向来冷着脸，今天居然笑了三次", "Never smiles; has smiled three times already today"))],
    secrets: [t("这是一场为了遗产的契约婚姻", "It's a contract marriage, for his grandfather's inheritance"), t("新娘是他的前任", "The bride is his ex"), t("公司其实已经快破产了", "The company is about to go under")],
    culprit: t("霸总的秘密", "The CEO's secret"),
    culpritCard: t(
      "这是一场契约婚姻，为了拿到爷爷的遗产。讲话时要叫错一次新娘的名字，还要掏出手机看两次「条款」。为了打掩护，一提到钱就打哈哈，让大家以为公司要破产。",
      "It's a contract marriage, for your grandfather's inheritance. During your speech, get your new wife's name wrong once, and check your phone for “the terms” twice. To throw them off, dodge every question about money, so they think the company's going under.",
    ),
    ask: t("霸总藏着哪个秘密？", "What's the CEO hiding?"),
    twist: t("秘书冲进来：「总裁，夫人在楼下，说合同上的「一年」，她想改成「一辈子」。」", "His assistant bursts in: “Sir, your wife's downstairs. The contract says ‘one year’, and she'd like it changed to ‘forever’.”"),
  },
];

import type { T } from "../i18n";

/** The packs the titles come in: the table picks which are in play (at least one). `year` is a season's (below). */
export const PACKS = ["year", "daily", "table", "vancouver", "work", "family", "love", "spicy", "extreme"] as const;
export type Pack = (typeof PACKS)[number];
export const PACK_NAMES: Record<Pack, T> = {
  year: { zh: "年终盘点", en: "Year in Review" },
  daily: { zh: "日常", en: "Everyday" },
  table: { zh: "饭桌", en: "At the Table" },
  vancouver: { zh: "温村", en: "Vancouver" },
  work: { zh: "职场", en: "Work" },
  family: { zh: "过年全家", en: "Family" },
  love: { zh: "恋爱", en: "Love Life" },
  spicy: { zh: "辣 18+", en: "Spicy 18+" },
  extreme: { zh: "特辣 18+", en: "Extreme 18+" },
};
/**
 * The 18+ packs, called what the site's other games call theirs. 辣 is one-night stands, beds and exes; 特辣 (Steve,
 * 2026-12-24: 还是不够狂野，不要太保守，越刺激越好) says what they get up to there. Both are jokes grown-ups make about
 * grown-ups who said yes: nobody young, nobody made to or too drunk to choose, nobody filmed who didn't know, nothing
 * that mocks a body or whom somebody loves, and no act described (tests/superlatives-titles.test.ts).
 */
export const HOT: readonly Pack[] = ["spicy", "extreme"];
export const isHot = (p: string): boolean => (HOT as readonly string[]).includes(p);
/** Not for a family table. 恋爱 has nothing 18+ in it, but nobody wants to be the two-timer in front of their mother-in-law. */
const NOT_FAMILY: readonly Pack[] = ["love", ...HOT];
/** How hot a night is, by its packs: the lights go by it. */
export const heatOf = (packs: readonly string[]): 0 | 2 | 3 => (packs.includes("extreme") ? 3 : packs.includes("spicy") ? 2 : 0);
/** What a table starts with: the packs that suit any night out (work, family, love and the 18+ packs are picked on purpose). */
export const DEFAULT_PACKS: Pack[] = ["daily", "table", "vancouver"];
export const isPack = (p: unknown): p is Pack => typeof p === "string" && (PACKS as readonly string[]).includes(p);

/** `drinks`: about drinking, so a family table never meets it */
type Title = T & { pack: Pack; drinks: boolean; prove?: Prove };
const s = (zh: string, en: string, pack: Pack, drinks = false): Title => ({ zh, en, pack, drinks });
/** What whoever wins a 特辣 title can do on the spot instead of drinking. `other`: it takes somebody else, who can say no. */
export type Prove = T & { other: boolean };
const x = (zh: string, en: string, doZh: string, doEn: string, other = false): Title => ({ zh, en, pack: "extreme", drinks: false, prove: { zh: doZh, en: doEn, other } });

/**
 * Award titles, each in its pack. Everyone votes for who deserves it; the winner takes the award (and the
 * drink). The first 94 keep their places (a game saved before the packs deals on by place), new ones go
 * at the end.
 */
const ALL: Title[] = [
  s("年度戏精奖", "The Drama Award", "daily"),
  s("最佳气氛组", "Life of the Party", "table"),
  s("迟到大王", "Fashionably Late Award", "daily"),
  s("最会撩", "Smoothest Talker", "love"),
  s("明天最可能断片", "Most Likely to Forget Tonight", "table", true),
  s("千杯不醉奖", "Iron Liver Award", "table", true),
  s("自拍冠军", "Selfie Champion", "daily"),
  s("未来网红", "Future Influencer", "daily"),
  s("最容易被骗", "Most Gullible", "daily"),
  s("最可能第一个结婚", "First to Get Married", "love"),
  s("购物狂", "Shopaholic of the Year", "daily"),
  s("最佳段子手", "Class Clown", "daily"),
  s("最佳路痴", "Worst Sense of Direction", "daily"),
  s("凌晨三点还在线", "Night Owl Award", "daily"),
  s("厨神", "Master Chef", "table"),
  s("最可能把手机掉进马桶", "Most Likely to Drop Their Phone in the Toilet", "daily"),
  s("KTV 麦霸", "Karaoke Hog", "table"),
  s("最可能在婚礼上哭", "Most Likely to Cry at a Wedding", "love"),
  s("社交达人", "Talks to Every Stranger", "daily"),
  s("最会忘记别人生日", "Forgets Every Birthday", "daily"),
  s("最佳捧场王", "Best Hype Person", "table"),
  s("半夜点外卖冠军", "Midnight Snack Champion", "table"),
  s("砍价王", "Haggling Champion", "daily"),
  s("最可能上综艺", "Future Reality TV Star", "daily"),
  s("睡神", "Champion Napper", "daily"),
  s("最容易笑场", "First to Crack Up", "table"),
  s("最可能养一屋子猫", "Future Cat Collector", "daily"),
  s("群里的家长", "Group Mom or Dad", "daily"),
  s("八卦中心", "Gossip Central", "daily"),
  s("最可能一个人去环游世界", "Most Likely to Travel the World Solo", "daily"),
  s("御用摄影师", "Official Photographer", "daily"),
  s("未来大老板", "Future Boss", "work"),
  s("舞王", "Dance Floor Royalty", "table"),
  s("情绪价值担当", "Best Vibes", "daily"),
  s("偷吃最后一块的人", "Takes the Last Slice", "table"),
  s("现在就想回家", "Already Wants to Go Home", "table"),
  s("最会装醉", "Best Fake Drunk", "table", true),
  s("最可能半夜给前任发消息", "Most Likely to Text an Ex at 2 a.m.", "love"),
  s("酒后金句王", "Best Drunk Quotes", "table", true),
  s("最可能抢着买单", "Grabs the Bill First", "table"),
  s("躺平大师", "Master of Chill", "daily"),
  s("最可能上热搜", "Most Likely to Go Viral", "daily"),
  s("永远准时", "Always On Time", "daily"),
  s("最佳倾听者", "Best Shoulder to Cry On", "daily"),
  s("最可能中彩票", "Most Likely to Win the Lottery", "daily"),
  s("最可能被外星人带走", "First to Be Abducted by Aliens", "daily"),
  s("最佳游戏搭子", "Best Gaming Partner", "daily"),
  s("恋爱脑", "Hopeless Romantic", "love"),
  s("最会讲鬼故事", "Best Ghost Story Teller", "table"),
  s("最可能成为明星", "Most Likely to Become Famous", "daily"),
  s("健身狂魔", "Gym Rat of the Year", "daily"),
  s("最会做 PPT", "PowerPoint Wizard", "work"),
  s("最可能迷上新爱好又放弃", "Starts a New Hobby Every Month", "daily"),
  s("表情包之王", "Meme Lord", "daily"),
  s("最佳旅伴", "Best Travel Buddy", "daily"),
  s("最可能在聚会上睡着", "Most Likely to Fall Asleep at the Party", "table"),
  s("最会安排行程", "Best Trip Planner", "daily"),
  s("最可能被宠物欺负", "Bossed Around by Their Pet", "daily"),
  s("永远在减肥", "Always Starting a Diet Tomorrow", "daily"),
  s("最佳辩手", "Wins Every Argument", "daily"),
  s("群里永远不回消息", "Leaves Everyone on Read", "daily"),
  s("群里语音 60 秒", "Sends 60-Second Voice Notes", "daily"),
  s("抢红包手速王", "Red Packet Ninja", "daily"),
  s("朋友圈美食博主", "Posts Every Meal", "daily"),
  s("最会点菜", "Orders Best for the Table", "table"),
  s("点菜永远点多", "Always Over-Orders", "table"),
  s("奶茶续命", "Runs on Bubble Tea", "table"),
  s("最能吃辣", "Spice Champion", "table"),
  s("冰箱清道夫", "Fridge Raider", "table"),
  s("最佳酒友", "Best Drinking Buddy", "table", true),
  s("今晚最佳司机", "Designated Driver of the Year", "table"),
  s("聚会最后一个走", "Last to Leave the Party", "table"),
  s("人形导航", "Human GPS", "daily"),
  s("找不到车停哪了", "Loses the Car Every Time", "daily"),
  s("最可能把自己锁在门外", "Locks Themselves Out", "daily"),
  s("最可能错过航班", "Most Likely to Miss a Flight", "daily"),
  s("下雨从不带伞", "Never Carries an Umbrella", "daily"),
  s("排队王", "Will Queue for Anything", "daily"),
  s("最可能穿睡衣出门", "Pajamas in Public", "daily"),
  s("最可能认错人", "Waves at the Wrong Person", "daily"),
  s("下次一定", "Next Time, I Promise", "daily"),
  s("拖延症晚期", "Procrastinator of the Year", "daily"),
  s("卷王", "Hustle Champion", "work"),
  s("最会装忙", "Looks Busiest Doing Nothing", "work"),
  s("最会编借口", "Best Excuse Maker", "daily"),
  s("嘴最硬", "Never Admits They're Wrong", "daily"),
  s("密码永远记不住", "Forgets Every Password", "daily"),
  s("最可能忘关灯", "Leaves Every Light On", "daily"),
  s("植物杀手", "Serial Plant Killer", "daily"),
  s("最会省钱", "Savings Champion", "daily"),
  s("冷笑话之王", "Dad Joke Champion", "daily"),
  s("剧透大王", "Spoiler Alert", "daily"),
  s("最可能和 Siri 吵架", "Argues with Siri", "daily"),
  s("猫狗见了都亲", "Every Pet's Favorite Human", "daily"),
  // table
  s("最会调酒", "House Bartender", "table", true),
  s("最可能偷偷换成水", "Secretly Switches to Water", "table"),
  s("吃完就困", "Food Coma Champion", "table"),
  // vancouver
  s("最像温村本地人", "Most Vancouver Local", "vancouver"),
  s("列治文排队两小时", "Will Queue Two Hours in Richmond", "vancouver"),
  s("雨天穿人字拖", "Flip-Flops in the Rain", "vancouver"),
  s("一年四季 Lululemon", "Lululemon All Year Round", "vancouver"),
  s("最可能被加拿大鹅追", "Most Likely to Be Chased by a Goose", "vancouver"),
  s("周末必去 Whistler", "Whistler Every Weekend", "vancouver"),
  s("Costco 囤货王", "Costco Hoarder", "vancouver"),
  s("最会找免费停车位", "Finds Free Parking Anywhere", "vancouver"),
  s("最可能搬去多伦多", "Most Likely to Move to Toronto", "vancouver"),
  s("海堤跑步必发朋友圈", "Runs the Seawall for the Photos", "vancouver"),
  s("天车睡过站", "Sleeps Past Their SkyTrain Stop", "vancouver"),
  s("滑雪第一天就摔", "Wipes Out on Day One of Ski Season", "vancouver"),
  s("为一杯咖啡开车四十分钟", "Drives 40 Minutes for a Coffee", "vancouver"),
  s("最懂温村哪家好吃", "Knows Every Good Restaurant in Town", "vancouver"),
  s("最爱抱怨房价", "Complains About Housing Prices the Most", "vancouver"),
  s("大统华买一整车", "Fills a Whole Cart at T&T", "vancouver"),
  s("周一还在聊加人队", "Still Talking About the Canucks on Monday", "vancouver"),
  s("薯条被海鸥抢走", "Loses Their Fries to a Seagull", "vancouver"),
  s("夏天必去钓螃蟹", "Crabbing Every Summer", "vancouver"),
  s("夜市吃到撑", "Eats Their Way Through the Night Market", "vancouver"),
  // work
  s("什么都回“收到”", "Replies \"Noted\" to Everything", "work"),
  s("开会总要补充一点", "Always Has One More Point in Meetings", "work"),
  s("周五下午人间蒸发", "Vanishes on Friday Afternoon", "work"),
  s("老板的心腹", "The Boss's Favorite", "work"),
  s("带薪上厕所冠军", "Paid Bathroom Break Champion", "work"),
  s("咖啡当水喝", "Runs on Coffee", "work"),
  s("邮件永远不读", "Never Reads the Email", "work"),
  s("最可能创业", "Most Likely to Start a Company", "work"),
  s("最可能跳槽", "Most Likely to Switch Jobs", "work"),
  s("年会抽奖锦鲤", "Office Raffle Lucky Charm", "work"),
  s("开会忘记关麦", "Forgets to Mute on Calls", "work"),
  s("开会最爱走神", "Daydreams in Every Meeting", "work"),
  s("周报写成小作文", "Weekly Report Poet", "work"),
  s("加班到最后一个", "Last One in the Office", "work"),
  s("茶水间情报站", "Break Room Newsroom", "work"),
  s("最可能提前退休", "First to Retire Early", "work"),
  // family
  s("最会包饺子", "Best Dumpling Folder", "family"),
  s("春晚看一半睡着", "Falls Asleep During the Gala", "family"),
  s("最会发红包", "Most Generous with Red Packets", "family"),
  s("最会哄长辈开心", "Grandma's Favorite", "family"),
  s("总被催着多吃点", "Always Told to Eat More", "family"),
  s("记不住亲戚称呼", "Can't Keep the Relatives Straight", "family"),
  s("家里的开心果", "The Family Clown", "family"),
  s("全家福闭眼王", "Blinks in Every Family Photo", "family"),
  s("麻将桌上的赢家", "Mahjong Table Champion", "family"),
  s("年夜饭主厨", "New Year's Eve Dinner Chef", "family"),
  s("带一箱特产回来", "Brings Back a Suitcase of Snacks", "family"),
  s("最会讲家里老故事", "Keeper of the Family Stories", "family"),
  s("一回家就躺平", "Collapses on the Couch at Home", "family"),
  s("抢着洗碗", "First to Volunteer for the Dishes", "family"),
  s("最可能被亲戚追问近况", "Grilled by Every Relative", "family"),
  s("最会挑水果", "Picks the Best Fruit", "family"),
  s("家里的 IT 客服", "The Family's Tech Support", "family"),
  s("压岁钱一天花光", "Spends the Red Packet Money in a Day", "family"),
  s("爸妈的小棉袄", "Mom and Dad's Favorite", "family"),
  // spicy
  s("最可能酒后表白", "Confesses Feelings After a Few Drinks", "love", true),
  s("最可能偷看前任朋友圈", "Still Checks the Ex's Posts", "love"),
  s("最可能暗恋在场的人", "Secretly Crushing on Someone Here", "love"),
  s("最可能同时聊三个人", "Talking to Three People at Once", "love"),
  s("相亲次数最多", "Most Blind Dates", "love"),
  s("最可能一见钟情", "Falls in Love at First Sight", "love"),
  s("近水楼台先得月", "Dates Within the Friend Group", "love"),
  s("最可能夜不归宿", "Most Likely to Stay Out All Night", "love"),
  s("最会眼神拉丝", "Most Flirtatious Eyes", "love"),
  s("最可能被搭讪", "Gets Hit On the Most", "love"),
  s("最可能主动搭讪", "Makes the First Move", "love"),
  s("最可能闪婚", "Most Likely to Elope", "love"),
  s("最可能为爱搬城市", "Moves Cities for Love", "love"),
  s("最会吃醋", "Gets Jealous Fastest", "love"),
  s("藏着最大的秘密", "Keeping the Biggest Secret", "love"),
  s("喝多了就唱情歌", "Sings Love Songs When Drunk", "love", true),
  // spicy, 18+
  s("最可能有一夜情", "Most Likely to Have a One-Night Stand", "spicy"),
  s("婚礼上最可能有艳遇", "Hooks Up at a Wedding", "spicy"),
  s("床上最吵", "Loudest in Bed", "spicy"),
  s("技术最好（你懂的）", "Best in Bed (Allegedly)", "spicy"),
  s("最可能看小电影被抓包", "Caught Watching Porn", "spicy"),
  s("最可能第一次约会就上床", "Sleeps Together on the First Date", "spicy"),
  s("最可能在车里做过", "Has Done It in a Car", "spicy"),
  s("最可能有一抽屉情趣用品", "Owns a Drawer of Toys", "spicy"),
  s("最可能有个秘密炮友", "Has a Secret Friend with Benefits", "spicy"),
  s("最可能留个备胎", "Keeps a Backup Lover", "love"),
  s("最可能脚踏两条船", "The Two-Timer", "love"),
  s("前任最多", "Most Exes", "love"),
  s("最可能被所有前任拉黑", "Blocked by Every Ex", "love"),
  s("最可能和前任复合又分手", "Gets Back with the Ex, Again", "love"),
  s("最可能把暧昧消息发错人", "Sends the Spicy Text to the Wrong Person", "spicy"),
  s("黄段子发错家族群", "Posts the Dirty Joke in the Family Chat", "spicy"),
  s("最可能喝多了亲错人", "Kisses the Wrong Person When Drunk", "spicy", true),
  s("最可能和同事有一腿", "The Office Romance", "spicy"),
  s("最可能被爸妈撞见", "Walked In On by the Parents", "spicy"),
  s("公共场合亲热冠军", "PDA Champion", "spicy"),
  s("最可能裸奔", "Most Likely to Streak", "spicy"),
  s("最可能偷看对象的手机", "Snoops Through Their Partner's Phone", "love"),
  s("交友软件常驻居民", "Lives on the Dating Apps", "love"),
  s("最可能网恋奔现", "Meets the Online Date in Real Life", "love"),
  s("有个没人见过的纹身", "Has a Tattoo Nobody Has Seen", "spicy"),
  s("最可能开房忘带证件", "Forgets ID at the Hotel Check-In", "spicy"),
  s("最可能谈姐弟恋", "Dates Much Younger", "love"),
  s("酒后给暗恋对象打电话", "Drunk-Dials Their Crush", "love", true),
  // year: what this one was like, and what the next will be
  s("今年变化最大", "Changed the Most This Year", "year"),
  s("今年鸽了最多次", "Cancelled the Most Plans This Year", "year"),
  s("今年花钱最狠", "Biggest Spender of the Year", "year"),
  s("今年飞得最多", "Frequent Flyer of the Year", "year"),
  s("年初的 flag 全倒了", "Broke Every New Year's Resolution", "year"),
  s("健身卡只用了一月份", "Only Used the Gym in January", "year"),
  s("今年最拼", "Worked the Hardest This Year", "year"),
  s("今年有半年找不到人", "Went Missing for Half the Year", "year"),
  s("今年追剧最多", "Watched the Most Shows This Year", "year"),
  s("今年请客次数最多", "Treated Everyone the Most This Year", "year"),
  s("今年笑得最大声", "Loudest Laugh of the Year", "year"),
  s("今年最需要放个假", "Most in Need of a Vacation", "year"),
  s("今年运气最好", "Luckiest of the Year", "year"),
  s("今年最倒霉，明年转运", "Worst Luck This Year, Best Luck Next", "year"),
  s("今年跟 AI 聊得最多", "Talked to AI the Most This Year", "year"),
  s("今年一有事就找 TA", "Everyone's First Call This Year", "year"),
  s("今年买的东西最没用", "Bought the Most Useless Thing This Year", "year"),
  s("年度最佳逆袭", "Comeback of the Year", "year"),
  s("年度最佳饭搭子", "Dinner Buddy of the Year", "year"),
  s("年度名场面制造机", "Gave Us the Best Stories This Year", "year"),
  s("今年熬夜总冠军", "Stayed Up the Latest All Year", "year"),
  s("今年外卖下单第一名", "Most Takeout Orders of the Year", "year"),
  s("今年认识的新朋友最多", "Made the Most New Friends This Year", "year"),
  s("今年手机摔得最惨", "Most Cracked Phone of the Year", "year"),
  s("今年终于学会做饭了", "Finally Learned to Cook This Year", "year"),
  s("今年拍了一堆照片没发", "Took a Thousand Photos, Posted None", "year"),
  s("今年搬家最折腾", "Toughest Move of the Year", "year"),
  s("看世界杯喊破嗓子", "Lost Their Voice at the World Cup", "year"),
  s("黑五买到手软", "Black Friday Champion", "year"),
  s("今年最该谢谢的人", "The One We Should All Thank This Year", "year"),
  s("跨年倒数前就睡着", "Asleep Before the Countdown", "year"),
  s("零点准时群发祝福", "Mass-Texts Everyone at Midnight", "year"),
  s("明年最可能发大财", "Most Likely to Get Rich Next Year", "year"),
  s("明年最可能有大消息", "Most Likely to Have Big News Next Year", "year"),
  s("明年最可能换城市", "Most Likely to Move Away Next Year", "year"),
  s("明年还是老样子", "Won't Change a Bit Next Year", "year"),
  // 辣 (2026-12-24)
  s("群发“睡了吗”", "Sends \"You Up?\" to Ten People", "spicy"),
  s("睡完就跑", "Gone Before Breakfast", "spicy"),
  s("酒店前台都认识", "The Hotel Front Desk Knows Them", "spicy"),
  s("在家从来不穿衣服", "Never Dressed at Home", "spicy"),
  s("光着身子开过门", "Answered the Door Naked", "spicy"),
  s("快递不敢当面拆", "Has Parcels They Won't Open in Public", "spicy"),
  s("大夏天穿高领", "Turtleneck in July", "spicy"),
  s("手机永远扣着放", "Phone Always Face Down", "spicy"),
  s("接吻技术最好", "Best Kisser Here", "spicy"),
  s("一个眼神就能把人脱光", "Undresses You with One Look", "spicy"),
  s("沙滩上布料最少", "Least Fabric on the Beach", "spicy"),
  s("从“你好”到回家只要一小时", "From Hello to Home in an Hour", "spicy"),
  s("和前任再睡“最后一次”", "\"One Last Time\" with the Ex", "spicy"),
  s("只约宵夜，从来不约晚饭", "Never Dinner, Always a Nightcap", "spicy"),
  s("“上来喝杯水吗？”", "\"Want to Come Up for Some Water?\"", "spicy"),
  s("洗澡从来不一个人", "Never Showers Alone", "spicy"),
  s("情侣酒店测评专家", "Has Reviewed Every Love Hotel", "spicy"),
  s("一周换一个暧昧对象", "A New Situationship Every Week", "spicy"),
  s("去健身房只为了看人", "Goes to the Gym for the View", "spicy"),
  s("内衣天天成套，以防万一", "Matching Underwear, Just in Case", "spicy"),
  s("床单换得特别勤", "Changes the Sheets Suspiciously Often", "spicy"),
  s("温哥华一下雨就寂寞", "Lonely When It Rains (So, Always)", "spicy"),
  s("圣诞节把自己包成礼物", "Gift-Wraps Themselves for Christmas", "spicy"),
  s("亲完就失联", "Kiss and Ghost", "spicy"),
  s("昨晚那身衣服穿去上班", "Last Night's Outfit at Work", "spicy"),
  s("室友常备耳塞", "Their Roommate Owns Earplugs", "spicy"),
  s("微信里存了三个“宝贝”", "Has Three Contacts Saved as \"Babe\"", "spicy"),
  s("把炮友存成“水电师傅”", "Saved Their Fling as \"Plumber\"", "spicy"),
  s("深夜给十年前的泳照点赞", "Liked a Ten-Year-Old Beach Photo", "spicy"),
  s("一年四季裸睡", "Sleeps Naked, Winter Included", "spicy"),
  s("三杯下肚就开始脱", "Clothes Come Off After Three Drinks", "spicy", true),
  // 特辣 (2026-12-24): each with what whoever wins it can do about it
  x("叫床天花板", "World-Class Moaner", "现场来一声，全桌打分，满分十分。", "One moan, right now. The table scores it out of ten."),
  x("一晚上能来四次", "Good for Four Rounds a Night", "做十个深蹲，让大家看看体力。", "Ten squats, right now. Let's see that stamina."),
  x("三分钟就交差", "Done in Three Minutes", "30 秒，替那三分钟辩护。", "You have 30 seconds to defend those three minutes."),
  x("全场最持久", "Lasts the Longest", "平板支撑 30 秒，中途塌了不算。", "Hold a plank for 30 seconds. No collapsing early."),
  x("前戏大师", "Foreplay Grandmaster", "用一根手指，从对面的人的手腕慢慢划到手肘，划满 10 秒。", "One finger, wrist to elbow, on the person across from you. Make it last 10 seconds.", true),
  x("从来没有前戏", "Never Heard of Foreplay", "给左边的人补上：10 秒甜言蜜语，不许停。", "Make up for it: 10 seconds of sweet talk to the person on your left, no pauses.", true),
  x("姿势解锁最多", "Has Unlocked Every Position", "用两根筷子摆一个出来，让大家起名字。", "Show us one with two chopsticks. The table names it."),
  x("嘴上功夫一流", "Very Good with That Mouth", "不用手，吃掉桌上一样东西，全程看着对面的人。", "No hands: eat something off the table, eyes on the person across from you."),
  x("手指最灵活", "Magic Fingers", "给左边的人按 10 秒肩膀，让 TA 如实打分。", "10 seconds of shoulder rub for the person on your left. They score it, honestly.", true),
  x("睡塌过一张床", "Has Broken a Bed", "30 秒讲讲那张床是怎么没的。没塌过就现编。", "You have 30 seconds: how did the bed die? If it never did, make it up."),
  x("关键时刻笑场", "Cracks Up at the Worst Moment", "和对面的人对视 10 秒，不许笑。", "10 seconds of eye contact with the person across from you. Don't laugh.", true),
  x("完事三十秒就打呼", "Snoring Thirty Seconds Later", "演一遍：从结束，到打第一声呼噜。", "Act it out, from the finish to the first snore."),
  x("奥斯卡级假高潮", "Oscar-Worthy Fake Orgasm", "现场演一段，演到有人信为止。", "Perform it until somebody believes you."),
  x("喊错过名字", "Moaned the Wrong Name", "10 秒内叫出在座每个人的名字，错一个就算输。", "Say everyone's name in 10 seconds. One slip and you lose."),
  x("做的时候不脱袜子", "Keeps the Socks On", "脱一只袜子，举过头顶甩三圈。", "One sock off. Swing it over your head three times."),
  x("必须开着灯", "Lights On, Every Time", "站起来慢慢转一圈，让大家看清楚。", "Stand up and give us one slow turn. We want to see."),
  x("最爱对着镜子", "Likes a Mirror in the Room", "打开前置镜头，撩自己 10 秒。", "Open the front camera and seduce yourself for 10 seconds."),
  x("早上那次最凶", "Wildest Before Breakfast", "用刚睡醒的声音，跟右边的人说早安。", "In your just-woke-up voice, say good morning to the person on your right."),
  x("床上自动切换语言", "Switches Languages in Bed", "用你的另一种语言，说一句床上常用语。", "Say one bedroom line in your other language."),
  x("最后关头爆粗口", "Swears at the Finish Line", "就那一个词，用当时的语气。", "Just the one word, in exactly that tone."),
  x("做到一半接过电话", "Took a Call in the Middle of It", "演一遍那通电话：“喂？没事，我在跑步。”", "Act out the call: \"Hey! No, nothing. Just jogging.\""),
  x("一边做一边想明天的会", "Planning Tomorrow's Meeting During", "用开会的语气，总结一下上次的表现。", "In your meeting voice, give us the performance review."),
  x("有一张专用歌单", "Has a Playlist for It", "现在放第一首，外放。", "Play track one. Out loud. Now."),
  x("第二天走路都不对劲", "Walking Funny the Next Day", "站起来，走两步给大家看。", "Get up and show us the walk."),
  x("种草莓专业户", "Certified Hickey Artist", "在自己手臂上种一个，全桌验收。", "Give your own arm one. The table inspects it."),
  x("背上常年有抓痕", "Scratch Marks All Year Round", "让左边的人用手指在你背上写一个字，猜中才算。", "The person on your left writes a word on your back with one finger. Guess it.", true),
  x("连床都等不到", "Never Makes It as Far as the Bed", "从门口往里走，演一遍你平时停在哪。", "Walk in from the front door. Stop where you usually stop."),
  x("做完必点外卖", "Orders Food Right After", "气还没喘匀，给餐厅打电话点单。演。", "Still out of breath, phone in the order. Act it out."),
  x("为了躲过去装睡", "Fakes Being Asleep to Get Out of It", "有人在戳你，你“睡着了”。演 10 秒。", "Somebody's poking you. You're \"asleep\". Hold it for 10 seconds."),
  x("天生是 S", "Natural Dom", "给左边的人下一道命令，一句话，不许笑。", "Give the person on your left one order. One sentence, no smiling.", true),
  x("天生是 M", "Natural Sub", "让左边的人给你下一道命令，当场做得完的。照做。", "The person on your left gives you one order you can carry out right here. Obey."),
  x("最想被绑起来", "Wants to Be Tied Up", "双手背到身后，让右边的人喂你吃一口。", "Hands behind your back. The person on your right feeds you one bite.", true),
  x("床头柜里有手铐", "Handcuffs in the Nightstand", "和旁边的人十指相扣，扣到下一个奖颁完。", "Lock fingers with the person next to you until the next award is over.", true),
  x("打屁股爱好者", "Into a Good Spanking", "拍自己一下，要全桌都听得见。", "Give yourself one. The whole table has to hear it."),
  x("安全词早就想好了", "Already Has a Safe Word", "大声宣布你的安全词。今晚谁喊，谁的题就跳过。", "Announce your safe word. Tonight, whoever says it gets to skip."),
  x("喜欢蒙着眼睛", "Loves a Blindfold", "闭上眼，大家派一个人过来。闻一闻，猜是谁。", "Eyes shut. The table sends someone over. Guess who by smell.", true),
  x("骚话十级", "Fluent in Filth", "凑到右边的人耳边说一句最骚的，TA 脸红就算你赢。", "Whisper your filthiest line to the person on your right. If they blush, you win.", true),
  x("喜欢被人看着", "Wouldn't Mind an Audience", "当着大家，慢慢解开一颗扣子，再慢慢扣上。", "With all of us watching, slowly undo one button. Then slowly do it up."),
  x("更喜欢在旁边看", "Would Rather Watch", "指定两个人对视 10 秒，你来解说。", "Pick two people to hold eye contact for 10 seconds. You do the commentary.", true),
  x("想试试三个人", "Up for a Threesome", "不许说话，用眼神选出另外两个人。", "No talking. Pick the other two with your eyes."),
  x("三个人的早就试过了", "Already Had the Threesome", "只说一个词：那晚谁最忙？", "One word: who was busiest that night?"),
  x("最可能办换伴派对", "Would Host the Key Party", "把你的钥匙扔到桌子中间，放到下一个奖颁完。", "Your keys in the middle of the table until the next award is over."),
  x("鲜奶油不是买来做蛋糕的", "That Whipped Cream Isn't for Cake", "舔一下自己的手指，要多慢有多慢。", "Lick your own finger. As slowly as you can."),
  x("角色扮演从不出戏", "Never Breaks Character in Bed", "你是来修水管的，右边的人刚开门。演 15 秒。", "You're here about the pipes and the person on your right just opened the door. Play it for 15 seconds.", true),
  x("衣柜里藏着一套皮衣", "Leather Outfit in the Closet", "从头到脚，形容一下那一套。", "Describe the outfit, head to toe."),
  x("看到制服就走不动", "Weak for a Uniform", "用最撩的声音，向对面的人报案。", "In your sexiest voice, report a crime to the person across from you.", true),
  x("资深足控", "Definitely a Foot Person", "夸一夸对面的人的鞋，越肉麻越好。", "Compliment the shoes across from you. Make it weird.", true),
  x("充电线比别人多一根", "Has One Charger Nobody Asks About", "模仿它的声音，从一档到三档。", "Do the sound it makes. Settings one to three."),
  x("成人用品店 VIP", "VIP at the Sex Shop", "用带货主播的语气推荐一样，10 秒。", "Sell us one item like a livestream host. You have 10 seconds."),
  x("退过情趣用品", "Tried to Return a Sex Toy", "演一遍那通客服电话。", "Act out that call to customer service."),
  x("包里永远有套", "Never Without a Condom", "现在拿出来。拿得出来就算你赢。", "Produce it. If you can, you win."),
  x("床头那瓶不是护手霜", "That Isn't Hand Cream by the Bed", "给它编一句广告词。", "Give it an advertising slogan."),
  x("单人项目纪录保持者", "Solo Event Record Holder", "拍桌子 10 秒，越快越好，全桌帮你数。", "Drum the table for 10 seconds, as fast as you can. We're counting."),
  x("办公室里做过", "Did It at the Office", "用开会的语气说：“这个需求，我们再深入一下。”", "In your meeting voice: \"Let's circle back and go deeper on this.\""),
  x("试衣间事故当事人", "The Fitting Room Incident", "衣服卡在头上，外面有人敲门。演。", "Your shirt is stuck over your head and someone's knocking. Act it out."),
  x("飞机洗手间占用最久", "Mile High Club Member", "用机长广播的声音，宣布这件事。", "Announce it in your captain's voice."),
  x("全营地就它在晃的帐篷", "The Only Tent That Was Moving", "隔壁营地的人过来问了。你怎么解释？", "The campsite next door comes over to ask. Explain."),
  x("Cypress 山顶起雾的那辆车", "The Foggy Car at Cypress Lookout", "有人拿手电敲窗。你的第一句话是？", "A flashlight taps on the window. What's your first line?"),
  x("Wreck Beach 全裸常客", "Full Nude at Wreck Beach", "用三个词，形容那天的风。", "Describe the breeze in three words."),
  x("在朋友家的床上做过", "Used a Friend's Bed", "看着今晚的主人，发誓不是这一家。", "Look tonight's host in the eye and swear it wasn't here."),
  x("热水缸头号嫌疑人", "Prime Suspect in the Hot Tub", "你正泡着，有人想进来。只用表情劝退 TA。", "You're in the tub and somebody wants to join. Scare them off with your face alone."),
  x("洗澡滑倒，不是因为洗澡", "Slipped in the Shower, Not Washing", "向急诊医生解释你是怎么摔的。", "Explain to the ER doctor how you fell."),
  x("看电影永远坐最后一排", "Always the Back Row at the Movies", "上一部电影讲了什么？给你 10 秒。", "So what was the last film about? You have 10 seconds."),
  x("手机相册十八禁", "Camera Roll Rated R", "手机解锁，扣在桌子中间，放到下一个奖颁完。谁都不许碰。", "Unlock your phone and leave it face down in the middle until the next award is over. Nobody touches it."),
  x("裸照构图一流", "Takes Award-Winning Nudes", "穿着衣服，示范一下那个角度。", "Fully dressed, show us the angle."),
  x("有个没人知道的 OnlyFans", "Secret OnlyFans Account", "给频道起个名字，念一句开场白。", "Name the channel and say your opening line."),
  x("床上拍过小电影", "There's a Tape Somewhere", "起个片名，配一句预告片旁白。", "Give it a title and one line of trailer voiceover."),
  x("看片口味最重", "Wildest Taste in Porn", "说出一个搜索词，允许消音一个字。", "Give us one search term. You may bleep one word."),
  x("小电影连上过客厅音箱", "Played Porn on the Living Room Speaker", "声音响起来的那一刻，你是什么表情？演。", "Your face at the very moment it started playing. Show us."),
  x("文爱写成长篇连载", "Sexts in Chapters", "口述一条，发给空气。", "Dictate one out loud. Send it to nobody."),
  x("睡过在座的人", "Has Slept with Someone Here", "找 TA 碰个杯。没有就随便找一个，让大家猜。", "Clink glasses with them. If there's nobody, pick anyone and let us wonder."),
  x("今晚全场最想睡的人", "The One Everyone Wants Tonight", "起立谢幕，给每个方向一个飞吻。", "Take a bow and blow a kiss in every direction."),
  x("今晚会带一个人走", "Not Leaving Alone Tonight", "看一圈，眼神停在一个人身上，什么都别说。", "Look round the table, let your eyes stop on someone, and say nothing."),
  x("在心里已经把人脱光了", "Has Mentally Undressed Someone Here", "说出 TA 今天穿的颜色，不说是谁。", "Name the colour they're wearing. Not who."),
  x("现在里面什么都没穿", "Nothing On Under There Right Now", "就一个字：真，还是假？", "One word: true or false?"),
  x("里面穿得最野", "Wildest Underwear Tonight", "只说颜色和布料。", "Colour and fabric only."),
  x("亲起来一定很上头", "Would Be the Best Kiss Here", "亲自己的手背 5 秒，要走心。", "Kiss the back of your own hand for 5 seconds, like you mean it."),
  x("最佳炮友人选", "Ideal Friend with Benefits", "30 秒面试：你能给这个岗位带来什么？", "A 30-second interview: what would you bring to the role?"),
  x("大腿舞冠军", "Lap Dance Champion", "对着一把空椅子跳 10 秒。", "Give the empty chair 10 seconds. It's your customer."),
  x("脱衣舞能开巡演", "Could Tour as a Stripper", "踩着节奏脱掉一件，袜子、手表都算。", "Take one thing off, on the beat. A sock or a watch counts."),
  x("钢管舞隐藏高手", "Secretly Great on a Pole", "门框就是你的钢管，10 秒。", "That door frame is your pole. You have 10 seconds."),
  x("睡过的人数全场最高", "Highest Body Count Here", "在桌子底下比个数，只给左边的人看。", "Show the number under the table. Only the person on your left gets to see.", true),
  x("一晚赶过两场", "Two Beds in One Night", "30 秒讲清楚：中间你洗澡了没有？", "You have 30 seconds for the logistics. Did you shower in between?"),
  x("事后要五星好评", "Asks for a Five-Star Review After", "给自己写一条差评，念出来。", "Write yourself a one-star review and read it out."),
  x("看着正经，其实最野", "Looks Innocent. Is Not.", "用最正经的表情，说一句最不正经的话。", "Straightest face you've got, filthiest sentence you've got."),
  x("为了睡一个人学过外语", "Learned a Language to Get Laid", "说一句，现在。", "Say something in it. Now."),
  x("给睡过的人打过分", "Keeps a Scorecard", "用同样的标准，给桌上的菜打分。", "Score the food on this table by the same standards."),
  x("情趣内衣买了没敢穿", "Bought the Lingerie, Lost the Nerve", "用三个词形容它。", "Describe it in three words."),
];

/** The titles, as the engine and the one-phone game draw them: by place in this list. */
export const TITLES: T[] = ALL.map(({ zh, en }) => ({ zh, en }));
/** Which pack each place in TITLES belongs to. */
export const TITLE_PACK: Pack[] = ALL.map((t) => t.pack);
const BY_WORDS = new Map(ALL.map((t) => [t.zh, t]));
/** A title from an 18+ pack (one the table wrote itself isn't known to be). */
export const isHotTitle = (t: T): boolean => isHot(BY_WORDS.get(t.zh)?.pack ?? "");
/** What the winner of this title can do on the spot, if it is one of those. */
export const proveOf = (t: T): Prove | null => BY_WORDS.get(t.zh)?.prove ?? null;
/**
 * 年终盘点 is for the turn of the year: a table can pick it from the first of December to the end of the
 * Lunar New Year's visits (February 20), and starts with it from the middle of December to the first
 * weekend of January. `now` in ms; B.C. is UTC-7 all year round.
 */
export function yearTurns(now: number): "" | "offered" | "on" {
  const d = new Date(now - 7 * 3600_000);
  const day = (d.getUTCMonth() + 1) * 100 + d.getUTCDate();
  return day >= 1215 || day <= 110 ? "on" : day >= 1201 || day <= 220 ? "offered" : "";
}
/** The packs a table can pick from: in family mode, not 恋爱 or the 18+ ones; the year's only around its end. */
export const packsFor = (family: boolean, now = Date.now()): Pack[] => PACKS.filter((p) => (NOT_FAMILY.includes(p) ? !family : p === "year" ? yearTurns(now) !== "" : true));
/** What a table starts with (in family mode, the family pack too; at the turn of the year, the year's in place of the everyday one). */
export const defaultPacks = (family: boolean, now = Date.now()): Pack[] => {
  const usual: Pack[] = family ? ["family", "daily", "table"] : DEFAULT_PACKS;
  return yearTurns(now) === "on" ? usual.map((p) => (p === "daily" ? "year" : p)) : usual;
};
/**
 * The places in TITLES that the packs in play cover (none picked: every one but the 18+ ones). In family mode
 * nothing from the packs above and nothing about drinking, whatever is picked.
 */
export function deckFor(packs: readonly string[], family = false): number[] {
  const on = packs.filter(isPack);
  const places = TITLES.map((_, i) => i).filter((i) => !family || (!ALL[i].drinks && !NOT_FAMILY.includes(TITLE_PACK[i])));
  const picked = places.filter((i) => (on.length ? on.includes(TITLE_PACK[i]) : !isHot(TITLE_PACK[i])));
  return picked.length ? picked : places.filter((i) => !isHot(TITLE_PACK[i]));
}
/**
 * The packs whose titles come every other time, the first one too: the 18+ ones a table has picked, else 年终盘点.
 * (Left to chance, a table that turned 辣 on beside its usual packs met one really hot title in three games.)
 */
export const leads = (packs: readonly string[]): string[] => (packs.some(isHot) ? packs.filter(isHot) : ["year"]);
/** A shuffled deck, dealt from its end, with the `leading` ones every other time. */
export function inTurn<X>(deck: X[], leading: (x: X) => boolean): X[] {
  const first = deck.filter(leading);
  const rest = deck.filter((x) => !leading(x));
  const pairs: X[] = [];
  while (first.length && rest.length) pairs.unshift(rest.pop()!, first.pop()!);
  return [...first, ...rest, ...pairs];
}
/**
 * A shuffled deck, dealt from its end, for people who have played before: what they met lately (`met`, the latest
 * last) goes to the bottom, the latest deepest, so another night starts with titles nobody has seen yet.
 */
export function freshFirst(deck: readonly number[], met: readonly number[]): number[] {
  const when = new Map(met.map((i, at) => [i, at]));
  return [...deck].sort((a, b) => (when.get(b) ?? -1) - (when.get(a) ?? -1));
}
/** How many titles the packs in play hold. */
export const countFor = (packs: readonly string[], family = false) => deckFor(packs, family).length;

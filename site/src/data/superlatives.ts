import type { T } from "../i18n";

/** The packs the titles come in: the table picks which are in play (at least one). `year` is a season's (below). */
export const PACKS = ["year", "daily", "table", "vancouver", "work", "family", "spicy"] as const;
export type Pack = (typeof PACKS)[number];
export const PACK_NAMES: Record<Pack, T> = {
  year: { zh: "年终盘点", en: "Year in Review" },
  daily: { zh: "日常", en: "Everyday" },
  table: { zh: "饭桌", en: "At the Table" },
  vancouver: { zh: "温村", en: "Vancouver" },
  work: { zh: "职场", en: "Work" },
  family: { zh: "过年全家", en: "Family" },
  spicy: { zh: "辣一点 18+", en: "Spicy 18+" },
};
/** What a table starts with: the packs that suit any night out (work, family and the 18+ pack are picked on purpose). */
export const DEFAULT_PACKS: Pack[] = ["daily", "table", "vancouver"];
export const isPack = (p: unknown): p is Pack => typeof p === "string" && (PACKS as readonly string[]).includes(p);

/** `drinks`: about drinking, so a family table never meets it */
const s = (zh: string, en: string, pack: Pack, drinks = false): T & { pack: Pack; drinks: boolean } => ({ zh, en, pack, drinks });

/**
 * Award titles, each in its pack. Everyone votes for who deserves it; the winner takes the award (and the
 * drink). The first 94 keep their places (a game saved before the packs deals on by place), new ones go
 * at the end.
 */
const ALL = [
  s("年度戏精奖", "The Drama Award", "daily"),
  s("最佳气氛组", "Life of the Party", "table"),
  s("迟到大王", "Fashionably Late Award", "daily"),
  s("最会撩", "Smoothest Talker", "spicy"),
  s("明天最可能断片", "Most Likely to Forget Tonight", "table", true),
  s("千杯不醉奖", "Iron Liver Award", "table", true),
  s("自拍冠军", "Selfie Champion", "daily"),
  s("未来网红", "Future Influencer", "daily"),
  s("最容易被骗", "Most Gullible", "daily"),
  s("最可能第一个结婚", "First to Get Married", "spicy"),
  s("购物狂", "Shopaholic of the Year", "daily"),
  s("最佳段子手", "Class Clown", "daily"),
  s("最佳路痴", "Worst Sense of Direction", "daily"),
  s("凌晨三点还在线", "Night Owl Award", "daily"),
  s("厨神", "Master Chef", "table"),
  s("最可能把手机掉进马桶", "Most Likely to Drop Their Phone in the Toilet", "daily"),
  s("KTV 麦霸", "Karaoke Hog", "table"),
  s("最可能在婚礼上哭", "Most Likely to Cry at a Wedding", "spicy"),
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
  s("最可能半夜给前任发消息", "Most Likely to Text an Ex at 2 a.m.", "spicy"),
  s("酒后金句王", "Best Drunk Quotes", "table", true),
  s("最可能抢着买单", "Grabs the Bill First", "table"),
  s("躺平大师", "Master of Chill", "daily"),
  s("最可能上热搜", "Most Likely to Go Viral", "daily"),
  s("永远准时", "Always On Time", "daily"),
  s("最佳倾听者", "Best Shoulder to Cry On", "daily"),
  s("最可能中彩票", "Most Likely to Win the Lottery", "daily"),
  s("最可能被外星人带走", "First to Be Abducted by Aliens", "daily"),
  s("最佳游戏搭子", "Best Gaming Partner", "daily"),
  s("恋爱脑", "Hopeless Romantic", "spicy"),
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
  s("最可能酒后表白", "Confesses Feelings After a Few Drinks", "spicy", true),
  s("最可能偷看前任朋友圈", "Still Checks the Ex's Posts", "spicy"),
  s("最可能暗恋在场的人", "Secretly Crushing on Someone Here", "spicy"),
  s("最可能同时聊三个人", "Talking to Three People at Once", "spicy"),
  s("相亲次数最多", "Most Blind Dates", "spicy"),
  s("最可能一见钟情", "Falls in Love at First Sight", "spicy"),
  s("近水楼台先得月", "Dates Within the Friend Group", "spicy"),
  s("最可能夜不归宿", "Most Likely to Stay Out All Night", "spicy"),
  s("最会眼神拉丝", "Most Flirtatious Eyes", "spicy"),
  s("最可能被搭讪", "Gets Hit On the Most", "spicy"),
  s("最可能主动搭讪", "Makes the First Move", "spicy"),
  s("最可能闪婚", "Most Likely to Elope", "spicy"),
  s("最可能为爱搬城市", "Moves Cities for Love", "spicy"),
  s("最会吃醋", "Gets Jealous Fastest", "spicy"),
  s("藏着最大的秘密", "Keeping the Biggest Secret", "spicy"),
  s("喝多了就唱情歌", "Sings Love Songs When Drunk", "spicy", true),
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
  s("最可能留个备胎", "Keeps a Backup Lover", "spicy"),
  s("最可能脚踏两条船", "The Two-Timer", "spicy"),
  s("前任最多", "Most Exes", "spicy"),
  s("最可能被所有前任拉黑", "Blocked by Every Ex", "spicy"),
  s("最可能和前任复合又分手", "Gets Back with the Ex, Again", "spicy"),
  s("最可能把暧昧消息发错人", "Sends the Spicy Text to the Wrong Person", "spicy"),
  s("黄段子发错家族群", "Posts the Dirty Joke in the Family Chat", "spicy"),
  s("最可能喝多了亲错人", "Kisses the Wrong Person When Drunk", "spicy", true),
  s("最可能和同事有一腿", "The Office Romance", "spicy"),
  s("最可能被爸妈撞见", "Walked In On by the Parents", "spicy"),
  s("公共场合亲热冠军", "PDA Champion", "spicy"),
  s("最可能裸奔", "Most Likely to Streak", "spicy"),
  s("最可能偷看对象的手机", "Snoops Through Their Partner's Phone", "spicy"),
  s("交友软件常驻居民", "Lives on the Dating Apps", "spicy"),
  s("最可能网恋奔现", "Meets the Online Date in Real Life", "spicy"),
  s("有个没人见过的纹身", "Has a Tattoo Nobody Has Seen", "spicy"),
  s("最可能开房忘带证件", "Forgets ID at the Hotel Check-In", "spicy"),
  s("最可能谈姐弟恋", "Dates Much Younger", "spicy"),
  s("酒后给暗恋对象打电话", "Drunk-Dials Their Crush", "spicy", true),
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
];

/** The titles, as the engine and the one-phone game draw them: by place in this list. */
export const TITLES: T[] = ALL.map(({ zh, en }) => ({ zh, en }));
/** Which pack each place in TITLES belongs to. */
export const TITLE_PACK: Pack[] = ALL.map((t) => t.pack);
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
/** The packs a table can pick from: in family mode, not the 18+ one; the year's only around its end. */
export const packsFor = (family: boolean, now = Date.now()): Pack[] => PACKS.filter((p) => (p === "spicy" ? !family : p === "year" ? yearTurns(now) !== "" : true));
/** What a table starts with (in family mode, the family pack too; at the turn of the year, the year's in place of the everyday one). */
export const defaultPacks = (family: boolean, now = Date.now()): Pack[] => {
  const usual: Pack[] = family ? ["family", "daily", "table"] : DEFAULT_PACKS;
  return yearTurns(now) === "on" ? usual.map((p) => (p === "daily" ? "year" : p)) : usual;
};
/**
 * The places in TITLES that the packs in play cover (none picked: every title). In family mode nothing
 * from the 18+ pack and nothing about drinking, whatever is picked.
 */
export function deckFor(packs: readonly string[], family = false): number[] {
  const on = packs.filter(isPack);
  const places = TITLES.map((_, i) => i).filter((i) => !family || (!ALL[i].drinks && TITLE_PACK[i] !== "spicy"));
  const picked = on.length ? places.filter((i) => on.includes(TITLE_PACK[i])) : places;
  return picked.length ? picked : places;
}
/**
 * A shuffled deck, dealt from its end, as a night wants it: with 年终盘点 in play the year's come every other
 * time, the first one too. (Left to chance, a table that came to look back on its year might meet none.)
 */
export function inTurn<X>(deck: X[], ofTheYear: (x: X) => boolean): X[] {
  const year = deck.filter(ofTheYear);
  const rest = deck.filter((x) => !ofTheYear(x));
  const pairs: X[] = [];
  while (year.length && rest.length) pairs.unshift(rest.pop()!, year.pop()!);
  return [...year, ...rest, ...pairs];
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

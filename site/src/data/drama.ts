import type { T } from "../i18n";
import { CAST_SCENES } from "./dramaCasts";
import { GROUP_SCENES } from "./dramaGroups";
import { HOT_SCENES } from "./dramaHot";
import type { RoleScript } from "./dramaScripts";

/**
 * 戏精大赏 · Drama Queens: the scene library.
 *
 * A scene is a short improv set-up for 1 to 8 actors. Everyone sees the title, the set-up and the
 * cast list; each actor also gets a private card. One actor, picked at random each time, is secretly
 * the culprit (the 小三, the killer, the mole...) and gets `culpritCard` instead of their own
 * `alibi`; the audience watches, then votes who the culprit is and rates how convincing each actor
 * was. So:
 *
 * - any role can turn out to be the culprit: write `culpritCard` so it fits whoever gets it;
 * - every innocent `alibi` is a small secret of its own that makes that actor act a little guilty
 *   too (that is what makes the guessing hard);
 * - `twist` lands on every phone halfway through and should shake the scene up for everyone.
 *
 * A big scene can play with fewer: `min` is how many roles the story can't do without, listed
 * first; the roles after them join when there are more actors (so nothing in the set-up, the
 * culprit's card, the twist or the guide may depend on them). A monologue has one role and
 * `secrets`: three things the actor might be hiding, the true one first; the actor's card
 * (`culpritCard`) says what to do so the audience can catch it, and which wrong one to point at.
 *
 * `level`: "all" is fine for any table (family, office, school); "spicy" (辣, grown-ups only, since
 * Dec 2: Steve found 微辣 tame) is soap-opera scandal: affairs, exes, love triangles, flirting,
 * hookups and the morning after (implied, never described), drunk confessions, rich families, secret
 * children, fake identities, revenge, palace schemes and money, with jokes that go there. Never: sex
 * or bodies described, anyone under 18 in anything romantic, sexual violence, slurs, real people.
 * `diff`: "easy" scenes are obvious set-ups; "hard" ones have a subtler culprit and red herrings
 * that point several ways. The table gets scenes written for exactly as many actors as it puts up.
 *
 * Chinese and English are both first-class: write the English as a native would say it, not a
 * translation (names, food and jokes may differ between the two).
 *
 * `group`: a scene set in one community's everyday life (a festival, a family do, an office), for
 * tables that pick it; scenes without one are anyone's. The host picks any of the groups, their
 * scenes come first and everyone's fill in (`dramaGroups.ts`).
 */

export type DramaKind = "family" | "love" | "office" | "crime" | "palace" | "show";
export type DramaLevel = "all" | "spicy";
export type DramaDiff = "easy" | "hard";
/** whose everyday a scene is set in: Chinese, Canadian, South Asian, Filipino, Korean, Japanese, Iranian, European */
export type DramaGroup = "cn" | "ca" | "sa" | "ph" | "kr" | "jp" | "ir" | "eu";

export type DramaRole = {
  /** on the cast list: 婆婆, 新郎, 管家 */
  name: T;
  /** what everyone knows about this character (read with the set-up) */
  brief: T;
  /** this actor's private card when innocent: a secret of their own that makes them look guilty */
  alibi: T;
  /** what they wear, when the name doesn't say (an AI-written scene: `Dress` in `dramaSets.ts`) */
  dress?: string;
};

/** A scene's own lines: its four steps, what each role says at each, and two things the culprit slips in. */
export type SceneLines = { beats: T[]; roles: RoleScript[]; culprit: T[] };

export type DramaScene = {
  /** unique, kebab-case */
  id: string;
  kind: DramaKind;
  level: DramaLevel;
  diff: DramaDiff;
  title: T;
  /** the public premise, one or two sentences */
  setup: T;
  /** 1 to 8 roles; any one of them may secretly be the culprit */
  roles: DramaRole[];
  /** fewer actors can play it: the first `min` roles are needed, the rest join if there are more actors */
  min?: number;
  /** a monologue (one role): three secrets the audience chooses from, the actor's real one first */
  secrets?: T[];
  /** the hidden identity the audience hunts for */
  culprit: T;
  /** the culprit's private card: what they did and what to hide */
  culpritCard: T;
  /** the audience's question when voting */
  ask: T;
  /** pushed to every phone halfway through the scene */
  twist: T;
  /** set in one community's everyday life, for tables that pick it (none: anyone's) */
  group?: DramaGroup;
  /** a scene written at the table (现编一出): the built-in scene whose picture it borrows (`dramaSets.ts`) */
  art?: string;
  /** and its lines, written with it (a built-in scene's are in `dramaScripts.ts`) */
  lines?: SceneLines;
};

const t = (zh: string, en: string): T => ({ zh, en });
const role = (name: T, brief: T, alibi: T): DramaRole => ({ name, brief, alibi });

export const KINDS: { key: DramaKind; name: T }[] = [
  { key: "family", name: t("家庭伦理", "Family drama") },
  { key: "love", name: t("恋爱修罗场", "Love triangle") },
  { key: "office", name: t("职场风云", "Office politics") },
  { key: "crime", name: t("悬疑凶案", "Whodunit") },
  { key: "palace", name: t("古装宫斗", "Palace intrigue") },
  { key: "show", name: t("直播综艺", "Live show") },
];

/** The groups a host can pick, in the order the setup lists them. */
export const GROUPS: { key: DramaGroup; name: T }[] = [
  { key: "cn", name: t("中国", "Chinese") },
  { key: "ca", name: t("加拿大本地", "Canadian") },
  { key: "sa", name: t("南亚（印度、旁遮普）", "South Asian") },
  { key: "ph", name: t("菲律宾", "Filipino") },
  { key: "kr", name: t("韩国", "Korean") },
  { key: "jp", name: t("日本", "Japanese") },
  { key: "ir", name: t("伊朗", "Iranian") },
  { key: "eu", name: t("欧洲", "European") },
];

export const SCENES: DramaScene[] = [
  {
    id: "family-new-year-dumplings",
    kind: "family",
    level: "all",
    diff: "easy",
    title: t("年夜饭的硬币饺子", "The Lucky Coin Dumpling"),
    setup: t(
      "除夕夜，奶奶包了一个藏硬币的饺子，说吃到的人明年发大财。饺子端上桌之前，那个饺子不见了。",
      "New Year's Eve. Grandma hid a coin in one dumpling, and whoever finds it gets rich next year. Before the dumplings even reach the table, that one has vanished.",
    ),
    roles: [
      role(t("奶奶", "Grandma"), t("包了一下午饺子，全家她说了算", "Spent all afternoon folding dumplings; her word is law"), t("你自己偷吃了两个肉饺子，嘴里还有韭菜味", "You sneaked two dumplings yourself and still smell of chives")),
      role(t("大孙子", "Eldest grandson"), t("刚失业，正愁明年的房租", "Just lost his job and is worried about next year's rent"), t("你还没告诉家里你失业了，千万别露馅", "You haven't told anyone you lost your job. Don't let it slip")),
      role(t("小姑", "Auntie"), t("每年都抢着洗碗，其实是去厨房打电话", "Always volunteers to wash up, really to take calls in the kitchen"), t("你在厨房偷偷给男朋友打视频，被看到了就说在看饺子", "You were video-calling a secret boyfriend in the kitchen; say you were checking the dumplings")),
    ],
    culprit: t("偷饺子的人", "The dumpling thief"),
    culpritCard: t("硬币饺子是你偷吃的，硬币还藏在你兜里。别承认，把嫌疑推给别人。", "You ate the coin dumpling and the coin is in your pocket. Deny everything and point at someone else."),
    ask: t("谁偷吃了硬币饺子？", "Who ate the coin dumpling?"),
    twist: t("奶奶宣布：吃到硬币的人，今年的红包全归他！", "Grandma announces: whoever has the coin gets every red envelope this year!"),
  },
  {
    id: "love-anniversary-gift",
    kind: "love",
    level: "spicy",
    diff: "easy",
    title: t("纪念日的第二份礼物", "The Second Anniversary Gift"),
    setup: t(
      "情侣三周年纪念日，男方的车里被发现了一份包好的名牌香水，可他送给女朋友的是一束花。",
      "It's their third anniversary. A wrapped designer perfume turns up in his car, but the gift he gave his girlfriend was flowers.",
    ),
    roles: [
      role(t("女朋友", "Girlfriend"), t("在车上找手机充电器时发现了香水", "Found the perfume looking for a phone charger in the car"), t("你上周偷偷查过他手机，不能让他知道", "You went through his phone last week and he must never find out")),
      role(t("男朋友", "Boyfriend"), t("说香水是给妈妈的生日礼物", "Says the perfume is a birthday present for his mum"), t("你其实忘了纪念日，花是在加油站临时买的", "You forgot the anniversary; the flowers came from a gas station an hour ago")),
      role(t("闺蜜", "Best friend"), t("刚好来送蛋糕，和两个人都很熟", "Just dropped by with a cake; close to both of them"), t("你和男朋友偷偷在策划求婚，刚把求婚道具藏进了后备箱", "You and the boyfriend are secretly planning a proposal. You just hid the proposal props in the boot.")),
    ],
    culprit: t("偷偷劈腿的人", "The cheat"),
    culpritCard: t("香水是你的地下恋人送的，你把它藏在这辆车里，还没来得及拿走。卡片上的『老地方』只有你知道在哪。装得比谁都震惊。", "The perfume is a gift from your secret lover. You stashed it in this car and haven't collected it yet. Only you know where 'the usual place' is. Act more shocked than anyone."),
    ask: t("谁在偷偷劈腿？", "Who's cheating?"),
    twist: t("香水盒里掉出一张卡片：『给我的宝贝，老地方见』", "A card falls out of the perfume box: 'For my baby. Same place as always.'"),
  },
  {
    id: "office-missing-bonus",
    kind: "office",
    level: "all",
    diff: "hard",
    title: t("消失的年终奖", "The Missing Bonus"),
    setup: t(
      "年会前一小时，财务发现装年终奖红包的箱子少了一个最厚的。老板要求在场的人当场说清楚。",
      "An hour before the year-end party, Finance finds the fattest bonus envelope missing from the box. The boss wants answers from everyone in the room, now.",
    ),
    roles: [
      role(t("老板", "Boss"), t("抠门出名，今年第一次发大红包", "Famously stingy; first big bonus in years"), t("你其实把年终奖缩水了一半，怕被员工发现", "You quietly halved everyone's bonus and are afraid they'll find out")),
      role(t("财务", "Accountant"), t("箱子一直锁在她的柜子里", "The box was locked in her cabinet the whole time"), t("你把柜子钥匙借给了实习生，没登记", "You lent the cabinet key to the intern and didn't log it")),
      role(t("实习生", "Intern"), t("最后一个下班，什么都看见了", "Last to leave the office; saw everything"), t("你偷偷用公司打印机印了一百张简历准备跳槽", "You printed a hundred résumés on the company printer for your job hunt")),
      role(t("销售冠军", "Top salesperson"), t("业绩第一，以为最厚的那个是自己的", "Number one in sales; assumed the fattest envelope was theirs"), t("你的业绩有一半是做假单冲的", "Half your sales this year were fake orders")),
    ],
    culprit: t("内鬼", "The insider"),
    culpritCard: t("红包是你拿的，就藏在你的包里。你要装得比谁都着急，还要找机会把怀疑引到别人身上。", "You took the envelope and it's in your bag. Act more upset than anyone and steer suspicion onto someone else."),
    ask: t("谁拿了红包？", "Who took the envelope?"),
    twist: t("保安来电：监控拍到一个人在箱子前蹲了三分钟。", "Security calls: the camera caught someone crouching by the box for three minutes."),
  },
  {
    id: "crime-mansion-wine",
    kind: "crime",
    level: "all",
    diff: "hard",
    title: t("庄园里的红酒杯", "The Wine Glass at the Manor"),
    setup: t(
      "富豪的生日晚宴上灯突然灭了十秒，灯再亮的时候，富豪最爱的古董红酒被人倒进了花盆，酒窖钥匙也不见了。",
      "At a millionaire's birthday dinner the lights go out for ten seconds. When they come back, his priceless vintage wine has been poured into a plant pot and the cellar key is gone.",
    ),
    roles: [
      role(t("管家", "Butler"), t("在庄园工作三十年，钥匙平时由他保管", "Thirty years at the manor; usually keeps the keys"), t("你一直在偷偷把好酒换成便宜酒拿去卖", "You've been swapping the good wine for cheap bottles and selling the rest")),
      role(t("大少爷", "Heir"), t("欠了一屁股赌债", "Up to his neck in gambling debts"), t("停电那十秒你在给债主发短信求宽限", "During the blackout you were texting your bookie for more time")),
      role(t("私人医生", "Private doctor"), t("说富豪的心脏受不了刺激", "Says the old man's heart can't take a shock"), t("你开的药其实是维生素，收的是天价诊费", "The pills you prescribe are vitamins and you bill a fortune")),
    ],
    culprit: t("凶手", "The culprit"),
    culpritCard: t("酒是你倒的，钥匙在你身上。你要给出一个完美的不在场证明，再把大家的注意力引向别人。", "You poured the wine and you have the key. Give yourself a perfect alibi and turn everyone's attention elsewhere."),
    ask: t("谁是凶手？", "Who did it?"),
    twist: t("花盆里除了红酒，还发现了一枚袖扣。", "Besides the wine, there's a cufflink in the plant pot."),
  },
  {
    id: "palace-poisoned-soup",
    kind: "palace",
    level: "spicy",
    diff: "hard",
    title: t("御膳房的那碗汤", "The Soup from the Imperial Kitchen"),
    setup: t(
      "皇上喝了一口贵妃送来的莲子汤就腹痛不止。太医说汤里被人加了料，而这碗汤经过了好几个人的手。",
      "The emperor takes one sip of the lotus soup the Noble Consort sent and doubles over. The physician says someone tampered with it, and the bowl passed through several hands.",
    ),
    roles: [
      role(t("贵妃", "Noble Consort"), t("汤是她宫里送来的，最受宠", "The soup came from her palace; the emperor's favourite"), t("你偷偷让御膳房多放了糖，想让皇上觉得你的汤最好喝", "You had the kitchen add extra sugar so your soup would taste best")),
      role(t("新来的才人", "New concubine"), t("刚进宫三天，就被皇上召见了两次", "Three days at court and already summoned twice"), t("你进宫前有个青梅竹马，玉佩还藏在身上", "You have a childhood sweetheart outside the palace and still carry his jade pendant")),
      role(t("太监总管", "Chief eunuch"), t("汤是他亲手端给皇上的", "Carried the bowl to the emperor himself"), t("你收了好几位娘娘的银子，答应帮她们说好话", "You've taken silver from several consorts to put in a good word")),
      role(t("宫女", "Maid"), t("在御膳房打下手，看过熬汤全过程", "Helps in the kitchen; watched the soup being made"), t("你打碎了贵妃最爱的玉碗，偷偷换成了一个差不多的", "You broke the consort's favourite jade bowl and swapped in a look-alike")),
    ],
    culprit: t("下毒的人", "The poisoner"),
    culpritCard: t("巴豆是你下的，想让别人背锅。说话要滴水不漏，适当的时候哭一哭、跪一跪。", "You slipped the purgative in so someone else would take the fall. Speak carefully, and weep or kneel when it helps."),
    ask: t("谁在汤里下了药？", "Who tampered with the soup?"),
    twist: t("太医在汤碗底发现了一根长发，还有淡淡的胭脂味。", "The physician finds a long hair at the bottom of the bowl, and a faint smell of rouge."),
  },
  {
    id: "show-livestream-sales",
    kind: "show",
    level: "all",
    diff: "easy",
    title: t("翻车的直播带货", "The Livestream That Crashed"),
    setup: t(
      "网红直播间正在卖『神奇不粘锅』，直播到一半，锅当场粘住了鸡蛋。弹幕炸了，有人故意捣乱。",
      "A famous live-stream is selling the 'miracle non-stick pan', and halfway through the egg sticks on camera. The comments explode: someone sabotaged it.",
    ),
    roles: [
      role(t("主播", "Host"), t("百万粉丝，靠嘴皮子吃饭", "A million followers; lives by the gift of the gab"), t("你自己都没用过这个锅", "You've never actually used the pan")),
      role(t("助播", "Sidekick"), t("负责递东西和喊『三二一上链接』", "Hands things over and shouts 'three, two, one, link's up!'"), t("你在别的直播间也偷偷接了广告", "You're secretly doing ads for a rival stream too")),
      role(t("厂家代表", "Factory rep"), t("坐在镜头外，盯着销量", "Sits off camera watching the sales numbers"), t("这批锅其实是去年的库存", "This batch is last year's leftover stock")),
    ],
    culprit: t("捣乱的人", "The saboteur"),
    culpritCard: t("锅上的胶是你抹的，你收了竞争对手的钱。要表现得很专业，还要帮忙『救场』。", "You smeared the glue on the pan; a rival paid you. Act professional and help 'save the show'."),
    ask: t("谁搞砸了直播？", "Who sabotaged the stream?"),
    twist: t("直播间突然涌进来十万人，全在刷『退钱』。", "A hundred thousand viewers flood in, all spamming 'refund'."),
  },
  {
    id: "family-cake-floor",
    kind: "family",
    level: "all",
    diff: "easy",
    title: t("蛋糕自己坐电梯了", "The Cake Took the Elevator"),
    setup: t("本拿比家宴开席，生日蛋糕却被人改送到隔壁楼。家里只来了三个人，每个人都碰过送货手机。", "At a family dinner in Burnaby, the birthday cake has been rerouted to the building next door. All three relatives handled the delivery phone."),
    roles: [
      role(t("寿星", "Birthday guest"), t("坚持说自己不在乎仪式感", "Claims birthdays are no big deal"), t("你躲到门外练了三遍惊喜表情，怕被笑太在乎", "You practised your surprised face in the hallway. Nobody can know how much you care.")),
      role(t("订蛋糕的表姐", "Cousin who ordered"), t("为了蛋糕运费和大家吵过", "Already argued about the delivery fee"), t("你用了去年的合照订制蛋糕，因为把今年照片全误删了", "You used last year’s family photo on the cake because you deleted this year’s pictures.")),
      role(t("接电话的舅舅", "Uncle on phone duty"), t("刚说自己最懂手机", "Just declared himself the family tech expert"), t("你不会接送货电话，刚才一直在对语音信箱大喊", "You couldn’t answer the delivery call and spent a minute shouting at voicemail.")),
    ],
    culprit: t("改地址的人", "The address changer"),
    culpritCard: t("你改了送货地址，想先独占蛋糕上最大的那颗草莓。别让大家看你的操作记录。", "You changed the address so you could grab the giant strawberry before dinner. Keep everyone away from the phone’s edit history."),
    ask: t("谁把蛋糕送走了？", "Who rerouted the cake?"),
    twist: t("隔壁楼回电：他们已经点了蜡烛，正邀请全家过去认亲。", "The neighbours call: the candles are lit, and they’re inviting the entire family over to explain whose birthday it is."),
  },
  {
    id: "family-heirloom-receipt",
    kind: "family",
    level: "all",
    diff: "hard",
    title: t("传家宝的退货小票", "The Heirloom Has a Receipt"),
    setup: t("家庭团聚时，传了三代的花瓶底下突然粘着一张昨天的退货小票。所有人都在等一位不在场的长辈来验货。", "At a family reunion, yesterday’s return receipt is found under a supposedly three-generation heirloom vase. An elder is on the way to inspect it."),
    roles: [
      role(t("保管人", "Keeper"), t("一直把花瓶锁在柜子里", "Keeps the vase under lock and key"), t("你拿花瓶当过雨伞桶，正拼命擦里面的泥", "You used it as an umbrella stand and are desperately wiping out the mud.")),
      role(t("家族摄影师", "Family photographer"), t("刚给花瓶拍了特写", "Just took close-ups of the vase"), t("你把旧照片里的裂纹修掉了，现在新旧照片对不上", "You edited a crack out of the old photos. Now the evidence doesn’t match.")),
      role(t("爱鉴宝的表亲", "Armchair appraiser"), t("每句话都带市场行情", "Quotes resale prices at every opportunity"), t("你根本不懂古董，刚才的鉴定词是临时搜的", "You know nothing about antiques. Your expert vocabulary came from a frantic search.")),
      role(t("负责搬家的晚辈", "Family mover"), t("上周搬过全家的箱子", "Moved every box last week"), t("你把花瓶盒子压扁了，只能拿礼品袋冒充原包装", "You crushed the original box and passed off a gift bag as its protective packaging.")),
    ],
    culprit: t("换花瓶的人", "The vase switcher"),
    culpritCard: t("你打碎了真花瓶，买了仿品替换，却忘记揭掉小票。把大家的讨论引向鉴定水平。", "You broke the original and bought a look-alike, leaving the receipt attached. Turn this into an argument about everyone’s expertise."),
    ask: t("谁换了传家宝？", "Who replaced the heirloom?"),
    twist: t("长辈发来语音：真花瓶的裂纹形状，只有家里人知道。大家开始争着描述，版本却全不一样。", "The elder sends a voice message: only family would know the shape of the original crack. Everyone describes a completely different one."),
  },
  {
    id: "family-group-vote",
    kind: "family",
    level: "all",
    diff: "easy",
    title: t("家庭群全票通过", "Unanimous, Apparently"),
    setup: t("家庭群突然全票通过：今年洗碗由同一个人包办。两位家人发现，自己的赞成票明明没有投过。", "The family chat has unanimously voted for one person to wash every dish this year. Neither relative remembers voting yes."),
    roles: [
      role(t("群管理员", "Chat admin"), t("负责置顶所有家规", "Pins every household rule"), t("你偷偷把群消息免打扰了一年，根本不知道昨天聊了什么", "You muted the chat a year ago and have no idea what anyone discussed yesterday.")),
      role(t("常年潜水的家人", "Silent relative"), t("每次只发一个笑脸", "Only ever replies with a smiley"), t("你把吐槽家规的话发错到家庭群，刚撤回了", "You posted a complaint about the family rules in the wrong chat and just deleted it.")),
    ],
    culprit: t("伪造投票的人", "The vote faker"),
    culpritCard: t("你用修过的截图伪造了全票通过，只想逃掉洗碗。不要让对方打开原始投票。", "You doctored a screenshot to get out of washing up. Keep the other person from opening the actual poll."),
    ask: t("谁伪造了投票截图？", "Who faked the poll screenshot?"),
    twist: t("被安排洗碗的家人发来消息：既然全票通过，那我也全票决定大家来我家洗。", "The chosen dishwasher replies: “Since we all agree, I’ve unanimously decided you’re all coming here to do it.”"),
  },
  {
    id: "family-downpayment-envelope",
    kind: "family",
    level: "spicy",
    diff: "hard",
    title: t("首付红包认错了人", "The Down Payment Mix-Up"),
    setup: t("温哥华家庭饭局上，长辈的买房资助信被人改了收款名字。四个人都说只是帮忙看了一眼。", "At a Vancouver family dinner, someone has changed the recipient on a relative’s down-payment gift letter. Four people insist they only glanced at it."),
    roles: [
      role(t("准备买房的孩子", "Hopeful buyer"), t("已经开始挑窗帘", "Has already picked the curtains"), t("你还没拿到贷款批准，却跟全家说房子快买好了", "You haven’t qualified for a mortgage, but you told everyone the place was practically yours.")),
      role(t("管账的家人", "Family bookkeeper"), t("保管文件夹", "Guards the document folder"), t("你把自己欠家里的借条藏进同一个文件夹了", "Your unpaid family IOU is hidden in that very folder.")),
      role(t("刚回国的亲戚", "Visiting relative"), t("觉得资助应该人人有份", "Thinks everyone deserves a share"), t("你已答应朋友替他们问家里借钱，正找时机开口", "You promised a friend you’d ask the family for a loan. You’re waiting for an opening.")),
      role(t("热心见证人", "Helpful witness"), t("抢着给每页拍照", "Insisted on photographing every page"), t("你想把资助故事拍成炫耀短片，却拍到了别人翻白眼", "You were filming a bragging video about the gift and caught someone rolling their eyes.")),
    ],
    culprit: t("改收款名的人", "The name changer"),
    culpritCard: t("你把名字改成了自己的，准备谎称长辈临时改主意。你只改了纸面，钱还没转。", "You put your own name on the letter and planned to claim the donor had a change of heart. No money has moved yet."),
    ask: t("谁改了资助信？", "Who changed the gift letter?"),
    twist: t("长辈来电：资助只有一份，但今天的饭钱由收款人付。账单比大家想象的大得多。", "The donor calls: there’s only one gift, and its recipient is paying for tonight’s dinner. The bill is spectacular."),
  },
  {
    id: "family-ex-seating",
    kind: "family",
    level: "spicy",
    diff: "easy",
    title: t("年夜饭前任桌", "The Exes’ Table"),
    setup: t("家庭聚餐的座位表，把一对分手多年的前任安排在双人小桌，还配了心形蜡烛。三位筹备人互相质问。", "The seating plan puts two long-separated exes at a tiny table with heart-shaped candles. The three organisers demand answers."),
    roles: [
      role(t("订餐的表亲", "Reservation cousin"), t("觉得吃饭最能解决问题", "Believes dinner fixes everything"), t("你少订了两个位子，正想让大家挤一挤", "You booked two seats too few and were hoping nobody would notice.")),
      role(t("拿座位表的姨妈", "Aunt with the chart"), t("号称已经放下往事", "Claims the past is ancient history"), t("你还留着那对前任的婚礼灵感相册，不敢让人看手机", "You still have their abandoned wedding mood board on your phone.")),
      role(t("负责布置的弟弟", "Decorating sibling"), t("说蜡烛都是餐厅送的", "Says the candles came with the booking"), t("你想把剩下的蜡烛带回家送给自己的约会对象", "You planned to take the leftover candles home for your own date.")),
    ],
    culprit: t("安排复合的人", "The reunion schemer"),
    culpritCard: t("你改了座位表，想促成复合，好让两人还你当年的婚礼订金借款。假装只是巧合。", "You changed the plan to get the exes back together so they’ll finally repay your loan for their abandoned wedding deposit. Call it a coincidence."),
    ask: t("谁设了这场复合局？", "Who engineered the reunion?"),
    twist: t("两位前任同时发消息：各自的新对象也会来，而且都说想坐主桌。", "Both exes text: their new partners are coming too, and both want a seat at the head table."),
  },
  {
    id: "family-will-parking",
    kind: "family",
    level: "spicy",
    diff: "hard",
    title: t("遗嘱里只有停车位", "All I Leave You Is Parking"),
    setup: t("家族会议上，一封写着遗产安排的信被换成了停车位转让书。信的主人只是出去散步，四位亲属已经吵成连续剧。", "At a family meeting, an estate-planning letter has been replaced with a parking-space transfer. Its perfectly healthy author is out for a walk. Four relatives are already staging a succession crisis."),
    roles: [
      role(t("开会主持人", "Meeting chair"), t("坚持按辈分发言", "Insists everyone speak in family order"), t("你偷偷做了继承份额表，忘记把自己那栏放大字体改回去", "You drafted an inheritance spreadsheet and accidentally left your own share in giant type.")),
      role(t("住楼上的亲戚", "Upstairs relative"), t("每天替长辈收信", "Collects the elder’s mail daily"), t("你用长辈地址接自己的催款信，刚藏好一叠", "You use this address for your overdue bills and just hid a stack of letters.")),
      role(t("常年开车接送的人", "Family chauffeur"), t("认为停车位应该给自己", "Feels entitled to the parking spot"), t("你把停车位借给朋友换过饭钱，家里没人知道", "You’ve been lending the space to a friend in exchange for dinners.")),
      role(t("远程参会的亲属", "Relative on video"), t("拿着打印件逐字核对", "Has printed every page"), t("你其实录了整场会议，准备剪掉自己说错的话", "You’re secretly recording the meeting and plan to edit out your own worst remarks.")),
    ],
    culprit: t("调包文件的人", "The document swapper"),
    culpritCard: t("你把遗产信藏起来，换上停车位转让书，想让家人先签了再解释。真信还在你的文件套里。", "You hid the estate letter and substituted the parking transfer, hoping everyone would sign before asking questions. The real letter is in your document sleeve."),
    ask: t("谁调包了文件？", "Who swapped the documents?"),
    twist: t("长辈发来语音：那封遗产信其实是给话剧社写的道具，停车位倒是真的。", "The elder sends a message: the inheritance letter was a prop for a theatre club. The parking space, however, is real."),
  },
  {
    id: "love-proposal-subtitles",
    kind: "love",
    level: "all",
    diff: "easy",
    title: t("求婚字幕跑偏了", "The Proposal Caption Disaster"),
    setup: t("海边求婚彩排，屏幕上的“愿意”被改成了“先排队”。三位筹备人都说自己只是调过亮度。", "At a waterfront proposal rehearsal, “Say yes” has become “Take a number.” Each of the three planners claims they only adjusted the screen brightness."),
    roles: [
      role(t("准备求婚的人", "Proposer"), t("连下跪角度都排练过", "Has rehearsed the kneeling angle"), t("你把戒指盒忘在家了，现在盒里是薄荷糖", "You left the ring at home. The box currently contains a mint.")),
      role(t("管屏幕的朋友", "Screen operator"), t("拿着遥控器不撒手", "Won’t put down the remote"), t("你把誓词的备份删了，正凭印象重写", "You deleted the backup vows and are recreating them from memory.")),
      role(t("现场协调人", "Coordinator"), t("一直在看天气", "Keeps checking the forecast"), t("你另外收了隔壁野餐组的钱，答应把同一片位置留给他们", "Another picnic group paid you to reserve this exact spot for them.")),
    ],
    culprit: t("改字幕的人", "The caption editor"),
    culpritCard: t("你改了字幕，想让求婚暂停，好等你订的烟花形气球送到。你的惊喜已经迟到两小时。", "You changed the caption to stall until your firework-shaped balloons arrive. Your big surprise is two hours late."),
    ask: t("谁改了求婚字幕？", "Who changed the proposal caption?"),
    twist: t("路人已经认真排起了队，以为这里在免费发结婚证。", "Passers-by have formed an actual queue. They think someone is handing out marriage licences."),
  },
  {
    id: "love-rainy-umbrella",
    kind: "love",
    level: "all",
    diff: "hard",
    title: t("雨伞里的第四张票", "Four Tickets, One Umbrella"),
    setup: t("温哥华雨夜的双人约会，雨伞里掉出四张同场演出票。原本说没空的两位朋友恰好也在门口。", "On a rainy Vancouver date night, four tickets to the same performance fall out of an umbrella. Two friends who claimed to be busy are suddenly at the entrance."),
    roles: [
      role(t("约会发起人", "Date planner"), t("承诺今晚只有两个人", "Promised an evening for two"), t("你买的是学生优惠票，却早已毕业，正想遮住票面", "You bought student tickets despite graduating years ago. Keep the ticket faces hidden.")),
      role(t("赴约的人", "Date"), t("认真准备了浪漫台词", "Prepared a romantic speech"), t("你把台词写在手心，雨一淋全糊了，只能不停看手", "Your speech was written on your palm. The rain has turned it into an unreadable smear.")),
      role(t("顺路的朋友", "Passing friend"), t("说只是来躲雨", "Claims to be sheltering from the rain"), t("你偷偷练习街头魔术，把借来的票藏在袖子里了", "You were practising a magic trick and still have borrowed tickets up your sleeve.")),
      role(t("另一位朋友", "Other friend"), t("自称最不爱凑热闹", "Claims to hate tagging along"), t("你想拉大家听你的乐队，包里全是宣传单", "You want an audience for your band. Your bag is stuffed with flyers.")),
    ],
    culprit: t("偷偷加人的人", "The secret inviter"),
    culpritCard: t("你偷偷多买了两张票，想把双人约会变成四人局，免得自己要单独说心里话。别承认是你邀请的。", "You bought two extra tickets to turn the date into a group outing and dodge an awkward heart-to-heart. Deny inviting anyone."),
    ask: t("谁把约会改成了四人局？", "Who secretly expanded the date?"),
    twist: t("检票员提醒：四张票其实都是双人套票，一共可以进八个人。", "The usher points out that all four tickets admit two. You have enough seats for eight people."),
  },
  {
    id: "love-noodle-review",
    kind: "love",
    level: "all",
    diff: "easy",
    title: t("爱心便当的一星差评", "One Star for Romance"),
    setup: t("一份爱心便当刚送到，约会群里就出现了匿名一星评价：“面条比感情还坨。”只有做饭和送饭的两个人在场。", "A lovingly packed lunch arrives alongside an anonymous one-star review in the date chat: “The noodles gave up before we did.” Only the cook and the courier are here."),
    roles: [
      role(t("做便当的人", "Cook"), t("说配方祖传", "Claims it’s a treasured family recipe"), t("你用的是即食面，却把包装藏进花盆", "You used instant noodles and hid the packet in a plant pot.")),
      role(t("送便当的人", "Courier"), t("一路抱着保温袋", "Carried the insulated bag all the way"), t("你先偷吃了一口，再把面条摆回爱心形状", "You took a bite and painstakingly reshaped the noodles into a heart.")),
    ],
    culprit: t("写差评的人", "The reviewer"),
    culpritCard: t("差评是你写的，你以为是在自己的备忘录里吐槽，发出去后决定装无辜。", "You wrote the review thinking it was a private note. Once it posted, you decided to play innocent."),
    ask: t("谁写了匿名差评？", "Who posted the anonymous review?"),
    twist: t("收便当的人回复：“感动哭了，但这碗是不是隔壁桌的？”", "The recipient replies: “I’m touched. But isn’t this the other table’s lunch?”"),
  },
  {
    id: "love-wedding-plus-one",
    kind: "love",
    level: "spicy",
    diff: "hard",
    title: t("婚礼多出来的伴侣", "The Mystery Plus-One"),
    setup: t("婚礼彩排的宾客表，把一位没到场的前任登记成了四个人共同的伴侣。有人动过共享表格，主持人已经开始练四段介绍。", "At a wedding rehearsal, an absent ex appears as the plus-one of four different guests. Someone edited the shared spreadsheet. The host has already rehearsed all four introductions."),
    roles: [
      role(t("新人之一", "One of the newlyweds"), t("极力要求婚礼零意外", "Demands an incident-free wedding"), t("你私下问过前任会不会来，只想让对方看到你过得好", "You privately asked whether your ex was coming. You wanted them to see you thriving.")),
      role(t("负责名单的伴郎", "Guest-list attendant"), t("坚持表格不会撒谎", "Insists spreadsheets don’t lie"), t("你把份子钱估算写进隐藏列，不敢让大家滑过去", "Your hidden column estimates everyone’s gift money. Don’t let anyone scroll right.")),
      role(t("婚礼主持人", "Wedding host"), t("自称最会处理尴尬", "Claims awkwardness is their speciality"), t("你重复用了上一场婚礼的致辞，里面还留着旧名字", "You reused the last wedding’s speech and left the old names in it.")),
      role(t("前任的朋友", "Friend of the ex"), t("说自己只负责传话", "Claims to be merely the messenger"), t("你想撮合另一个朋友，已经把四人的合照发过去了", "You’re matchmaking for a different friend and already sent over a group photo.")),
    ],
    culprit: t("伪造伴侣栏的人", "The plus-one faker"),
    culpritCard: t("你把四个人的伴侣栏都填成同一位前任，想让彩排大乱，掩盖你丢了婚礼戒枕。别让人检查你的包。", "You filled all four plus-one slots with the same ex to create a distraction: you lost the ring cushion. Keep people out of your bag."),
    ask: t("谁改了伴侣栏？", "Who altered the plus-one column?"),
    twist: t("那位前任发来语音：自己根本没收到请柬，但愿意带新对象来救场。", "The ex sends a voice note: no invitation ever arrived, but they’re happy to bring their new partner and help out."),
  },
  {
    id: "love-key-under-pot",
    kind: "love",
    level: "spicy",
    diff: "easy",
    title: t("前任的钥匙还没退", "The Key That Stayed"),
    setup: t("搬家聚会前，花盆底下多了一把标着“老地方”的钥匙。两位前任和帮忙搬家的朋友互相看着，谁也不肯先碰。", "Before a housewarming, a key tagged “our usual place” appears under a plant pot. Two exes and their moving helper stare at it. Nobody wants to touch it first."),
    roles: [
      role(t("新房主人", "New tenant"), t("强调自己已经翻篇", "Insists the past is over"), t("你还在用前任的会员卡买菜，怕被追着结账", "You still shop using your ex’s loyalty card and fear being asked to settle up.")),
      role(t("来还东西的前任", "Ex returning belongings"), t("说还完马上走", "Says this is a quick drop-off"), t("你带来的箱子里全是空盒，只为多聊几分钟", "The boxes you brought are empty. You wanted an excuse to stay longer.")),
      role(t("搬家帮手", "Moving helper"), t("对每个抽屉都很熟", "Seems to know every drawer"), t("你私下替两人寄存过礼物，两边都以为你早扔了", "You’ve been storing gifts for both exes. Each thinks you threw everything away.")),
    ],
    culprit: t("放钥匙的人", "The key planter"),
    culpritCard: t("你把自己储物柜的备用钥匙放在花盆下，故意写“老地方”，想试探大家谁还放不下。别承认你在钓话。", "You planted your storage-locker key with a suggestive tag to find out who still has feelings. Don’t admit you’re fishing."),
    ask: t("谁故意放了这把钥匙？", "Who planted the key?"),
    twist: t("钥匙背面掉出一张欠费通知：那个“老地方”这个月要收仓储费了。", "An overdue storage bill slips out of the tag. “Our usual place” wants this month’s payment."),
  },
  {
    id: "love-honeymoon-refund",
    kind: "love",
    level: "spicy",
    diff: "hard",
    title: t("蜜月退款去了哪里", "Where Did the Honeymoon Refund Go?"),
    setup: t("一对情侣分手后，取消旅行的退款却被换成了四人豪华晚餐券。四位经手人都已盛装到场，却没人愿意结账。", "After a breakup, a cancelled couple’s trip is somehow refunded as a lavish dinner for four. Everyone who handled the booking arrives dressed up. Nobody offers to pay."),
    roles: [
      role(t("出钱的前任", "Ex who paid"), t("反复说只要拿回本金", "Keeps asking for the original amount"), t("你当初夸大了旅行价格，怕退单露馅", "You inflated the trip’s price when you first described it. A refund would expose you.")),
      role(t("订行程的前任", "Ex who booked"), t("说自己最讨厌浪费", "Claims to hate waste"), t("你偷偷保留了旅途歌单，刚才手机自动播放了", "You kept the romantic travel playlist. Your phone just started playing it.")),
      role(t("帮忙退款的朋友", "Refund helper"), t("在两边之间传截图", "Relays screenshots between both sides"), t("你把手续费看错，多收的钱一直没敢退", "You misread the admin fee and have been too embarrassed to return the extra.")),
      role(t("共同朋友", "Mutual friend"), t("自称只是来劝和", "Claims to be here as a peacemaker"), t("你早就想追其中一位，今天特意穿了新衣服", "You’ve wanted to ask one of the exes out. This outfit is brand new.")),
    ],
    culprit: t("兑换晚餐券的人", "The voucher converter"),
    culpritCard: t("你擅自把退款换成晚餐券，想借饭局推销自己刚加入的度假会籍。兑换确认还在你的邮箱。", "You converted the refund without permission so you could pitch your new holiday membership over dinner. The confirmation is in your inbox."),
    ask: t("谁把退款换成了晚餐？", "Who turned the refund into dinner?"),
    twist: t("服务员宣布：晚餐券只包四份开胃菜，主菜另算，而且今晚有最低消费。", "The server announces that the voucher covers four starters. Mains cost extra, and tonight has a minimum spend."),
  },
  {
    id: "office-party-speech",
    kind: "office",
    level: "all",
    diff: "easy",
    title: t("老板致辞变脱口秀", "The Boss Gets Roasted"),
    setup: t("年会开场，提词器把老板的致辞换成了“我最大的贡献是少开会”。三位彩排人员都摸过控制平板。", "At the year-end party rehearsal, the boss’s teleprompter reads: “My greatest achievement was cancelling meetings.” All three people present handled the control tablet."),
    roles: [
      role(t("老板", "Boss"), t("正在练习亲民笑容", "Practising an approachable smile"), t("你把员工名字全写在手心，怕镜头拍到", "Your palm is covered in employee names so you won’t forget them on stage.")),
      role(t("活动负责人", "Events lead"), t("保证这次绝不冷场", "Promised this party wouldn’t be dull"), t("你忘记请主持人，打算自己戴假发顶上", "You forgot to book a host and plan to fill in wearing a wig.")),
      role(t("实习生", "Intern"), t("负责翻页", "Assigned to advance the slides"), t("你用提词器偷偷练面试自我介绍，怕被翻到历史记录", "You used the teleprompter to rehearse a job interview. Its history could expose you.")),
    ],
    culprit: t("换致辞的人", "The speech switcher"),
    culpritCard: t("你把致辞换成了吐槽稿，想让年会片段爆红，证明自己有创意。不要承认文件是你上传的。", "You uploaded the roast hoping a viral clip would prove your creative genius. Deny knowing where the file came from."),
    ask: t("谁换了致辞？", "Who switched the speech?"),
    twist: t("老板的上级突然上线旁听，还要求把那句“少开会”展开讲十分钟。", "The boss’s boss joins the call and requests ten minutes on that promising idea about fewer meetings."),
  },
  {
    id: "office-remote-beach",
    kind: "office",
    level: "all",
    diff: "hard",
    title: t("远程办公的海浪声", "Working Remotely, Very Remotely"),
    setup: t("雨天的视频会议里，四个人轮流传出海浪声，团队共用的背景模板被人换成了海边度假屋。客户马上进会议。", "During a rainy-day video call, wave noises keep coming from different microphones. Someone replaced the shared background template with a beach house. The client is about to join."),
    roles: [
      role(t("项目经理", "Project manager"), t("要求所有人开摄像头", "Demands everyone turn cameras on"), t("你穿着正装上衣和睡裤，摄像头一动就穿帮", "You’re wearing a suit jacket over pyjamas. A camera tilt would ruin everything.")),
      role(t("设计师", "Designer"), t("最熟悉背景模板", "Knows the template best"), t("你把未完成的设计藏在背景图层后面了", "Your unfinished design is hidden behind the background layer.")),
      role(t("客服同事", "Support colleague"), t("一直说信号不好", "Keeps blaming the connection"), t("你其实在洗衣房开会，怕大家听见烘干机报警", "You’re calling from a laundry room and hoping the dryer doesn’t beep.")),
      role(t("技术同事", "Tech colleague"), t("自称十秒能修好", "Promises a ten-second fix"), t("你忘了共享文件密码，正用维修当借口拖时间", "You forgot the shared-file password and are buying time with technical jargon.")),
    ],
    culprit: t("改背景的人", "The background saboteur"),
    culpritCard: t("你把模板换成度假屋，还加了海浪声，想掩盖自己擅自取消了今天的交付提醒。旧模板在你本地。", "You replaced the template and added waves to distract from the delivery reminder you quietly cancelled. You still have the old template locally."),
    ask: t("谁改了共享背景？", "Who replaced the shared background?"),
    twist: t("客户提前进来：这间度假屋正是客户的，今晚还空着，顺便问大家谁想订。", "The client arrives early. That beach house belongs to them, happens to be vacant tonight, and is now available for booking."),
  },
  {
    id: "office-fridge-label",
    kind: "office",
    level: "all",
    diff: "easy",
    title: t("冰箱里的升职通知", "Promotion by Lunchbox"),
    setup: t("茶水间冰箱上贴着通知：“谁吃了这盒饺子，谁下周当组长。”两位同事守着一个空饭盒，互称路过。", "A note on the office fridge says, “Eat these dumplings and you’re team lead next week.” Two colleagues stand over an empty container. Both claim to be passing through."),
    roles: [
      role(t("午饭盒主人", "Lunchbox owner"), t("坚持每天自己带饭", "Proudly brings lunch every day"), t("今天的饭其实是楼下买的，你偷偷换进了自己的饭盒", "Today’s lunch came from downstairs. You repacked it to keep up appearances.")),
      role(t("路过的同事", "Passing colleague"), t("手里拿着一双筷子", "Holding a pair of chopsticks"), t("你借筷子是在给桌上小盆栽松土，怕被嫌弃", "You borrowed the chopsticks to loosen soil in your desk plant. Please don’t let anyone find out.")),
    ],
    culprit: t("贴假通知的人", "The fake-notice author"),
    culpritCard: t("通知是你贴的，想骗别人吃掉你做得过咸的饺子。空盒其实早被你收走了饺子。", "You posted the note to offload disastrously salty dumplings. You emptied the container yourself when nobody bit."),
    ask: t("谁贴了假升职通知？", "Who posted the fake promotion notice?"),
    twist: t("经理在通知下面加了一行：“组长负责清洗办公室所有饭盒。”", "The manager adds a line: “Team lead also washes every lunch container in the office.”"),
  },
  {
    id: "office-promotion-toast",
    kind: "office",
    level: "spicy",
    diff: "hard",
    title: t("升职酒会的双份贺词", "Congratulations to Both of You"),
    setup: t("同一个升职职位，庆功投影却出现两位不同的得主。四位同事都提前准备了胜利感言，会议室门外已经围满人。", "A promotion-party slide names two winners for one job. Four colleagues have suspiciously polished acceptance speeches, and the office is gathering outside."),
    roles: [
      role(t("候选人甲", "Candidate A"), t("最会讲团队精神", "Always talks about teamwork"), t("你给猎头发过薪资期望，却把收件人误选成同事", "You sent your salary demands to a colleague instead of a recruiter.")),
      role(t("候选人乙", "Candidate B"), t("说自己从不争功", "Claims never to take credit"), t("你把团队报告封面换成自己照片，准备偷偷展示", "You put your own photo on the team report’s cover and planned a discreet reveal.")),
      role(t("主管", "Supervisor"), t("强调选拔绝对公平", "Insists the process was fair"), t("你让亲戚投过一票，虽然那票最后没算", "You asked a relative to vote. The vote didn’t count, but it would look terrible.")),
      role(t("人事同事", "HR colleague"), t("保管最终公告", "Holds the official announcement"), t("你把职位预算看错了，今天才发现涨薪只有口头承诺", "You misread the budget. The promised raise currently exists only in conversation.")),
    ],
    culprit: t("伪造第二份贺词的人", "The second-winner faker"),
    culpritCard: t("你复制了一份贺词换了名字，想让升职流程重来，好争取对自己有利的新条件。原公告没改，只改了投影。", "You duplicated the congratulations slide with another name to force a restart and negotiate better terms for yourself. Only the slide is fake; the official decision is unchanged."),
    ask: t("谁造出了第二位得主？", "Who invented a second winner?"),
    twist: t("大老板发来消息：岗位名额确实只有一个，但要负责合并两个部门的烂摊子。", "The director confirms there is one role. It comes with responsibility for two departments’ unfinished disasters."),
  },
  {
    id: "office-secret-reference",
    kind: "office",
    level: "spicy",
    diff: "easy",
    title: t("推荐信发到了全员群", "Reply-All Reference"),
    setup: t("一封夸同事“适合更广阔平台”的匿名推荐信被定时发进全员群。两位同事在打印机旁对峙，都怀疑对方想把自己送走。", "An anonymous reference praising a colleague as “ready for opportunities elsewhere” is scheduled to post in the company chat. Two colleagues confront each other by the printer."),
    roles: [
      role(t("被推荐的人", "Recommended colleague"), t("刚获得季度表扬", "Just won employee of the quarter"), t("你确实在投简历，但用的是自己十年前的证件照", "You are job hunting, but the headshot on your applications is ten years old.")),
      role(t("竞争同事", "Office rival"), t("说离职是个人选择", "Says career moves are personal"), t("你给自己写过一封假客户表扬信，草稿还在打印队列里", "You drafted a fake client compliment about yourself. It’s still in the print queue.")),
    ],
    culprit: t("定时发信的人", "The scheduled sender"),
    culpritCard: t("你安排了这封信，想让大家以为你掌握内部消息，从而拿到更好的加薪谈判筹码。别让人看到定时发送页面。", "You scheduled the letter to look well-connected and improve your leverage in salary talks. Keep the scheduled-message screen hidden."),
    ask: t("谁安排了匿名推荐信？", "Who scheduled the anonymous reference?"),
    twist: t("群里唯一的回复来自老板：“谢谢，我也想去，能加一个名字吗？”", "The boss is first to reply: “Thanks. I’d like out too. Can you add my name?”"),
  },
  {
    id: "office-expense-yacht",
    kind: "office",
    level: "spicy",
    diff: "hard",
    title: t("团建报销一艘船", "The Yacht on the Expense Report"),
    setup: t("普通团建报销单里多出一笔豪华游艇订金，四个签字的人都说自己只批准了盒饭。钱还没付，供应商已经来催。", "A routine team-event expense sheet includes a luxury yacht deposit. All four signatories insist they approved boxed lunches. No payment has gone through, but the supplier is calling."),
    roles: [
      role(t("部门负责人", "Department lead"), t("主张艰苦朴素", "Preaches austerity"), t("你把自己的生日会夹进团建日程了", "You slipped your own birthday celebration into the team agenda.")),
      role(t("财务审核员", "Expense reviewer"), t("每张小票都要看", "Inspects every receipt"), t("你昨天把一张咖啡小票算了三遍，怕别人查你算术", "You counted the same coffee receipt three times yesterday. Please don’t audit your maths.")),
      role(t("行政同事", "Office administrator"), t("和供应商很熟", "Knows the suppliers well"), t("你答应供应商帮忙拍宣传照，却没问任何同事", "You promised the supplier staff publicity photos without asking anyone.")),
      role(t("新晋主管", "New supervisor"), t("想让第一次团建有排面", "Wants a memorable first event"), t("你偷偷把自己的名字印在纪念品上，数量还订多了", "You put your own name on the souvenirs and ordered far too many.")),
    ],
    culprit: t("添加游艇订金的人", "The yacht-booking schemer"),
    culpritCard: t("你加了游艇订金，想把私人庆祝活动混进团建预算。你能取消，但取消确认会暴露是谁订的。", "You added the deposit to sneak a private celebration into the team budget. You can cancel it, but the cancellation receipt will name the booker."),
    ask: t("谁塞进了游艇订金？", "Who slipped in the yacht deposit?"),
    twist: t("供应商补充：所谓豪华游艇其实是停在岸上的船形会议室，窗外只有停车场。", "The supplier clarifies: the “luxury yacht” is a boat-shaped meeting room on land. The view is a car park."),
  },
  {
    id: "crime-open-house-cookie",
    kind: "crime",
    level: "all",
    diff: "easy",
    title: t("开放日最后一块饼干", "The Last Open-House Cookie"),
    setup: t("开放日还没开始，展示厨房里唯一的获奖饼干就不见了，只剩一个牙印形状的空托。门口的两个人都说来研究户型。", "Before an open house begins, the show kitchen’s prizewinning cookie disappears from its display cradle. The two people at the door insist they’re here for the floor plan."),
    roles: [
      role(t("房屋经纪", "Open-house agent"), t("把饼干当成卖点", "Lists the cookie as a selling point"), t("你把房子的面积背成了隔壁那套，正想偷偷改讲稿", "You memorised the square footage for the house next door and are secretly fixing your script.")),
      role(t("看房客人", "Prospective buyer"), t("带着卷尺特别认真", "Arrived with a very serious tape measure"), t("你其实只想借洗手间，根本买不起这套房", "You only came in to use the bathroom. This house is wildly beyond your budget.")),
    ],
    culprit: t("饼干窃贼", "The cookie thief"),
    culpritCard: t("你吃了展示饼干，包装纸在你的口袋里。假装你连厨房在哪都不知道。", "You ate the display cookie. Its wrapper is in your pocket. Pretend you don’t even know where the kitchen is."),
    ask: t("谁吃了展示饼干？", "Who ate the display cookie?"),
    twist: t("烘焙师来电：那块是模型样品，真正的饼干还在路上。模型用可食用糖做的，但特别硬。", "The baker calls: that was an edible sugar display model. The real cookies are on the way. The model is extremely crunchy."),
  },
  {
    id: "crime-library-last-page",
    kind: "crime",
    level: "all",
    diff: "hard",
    title: t("推理小说没有最后一页", "The Missing Last Page"),
    setup: t("雨夜读书会，绝版推理小说的最后一页被撕走了。四人都提前看过书，却都声称没读到结局。", "At a rainy-night book club, the final page of an out-of-print mystery is missing. All four readers had the book beforehand. Each insists they never reached the ending."),
    roles: [
      role(t("读书会主持", "Book-club host"), t("要按章节逐一讨论", "Insists on discussing every chapter"), t("你根本没读书，讨论提纲是照封底编的", "You never read it. Your discussion questions are based entirely on the blurb.")),
      role(t("收藏者", "Collector"), t("不让别人碰书脊", "Won’t let anyone bend the spine"), t("你在扉页伪造过作者签名，只为了撑场面", "You forged the author’s signature on the flyleaf to impress the group.")),
      role(t("悬疑爱好者", "Mystery fan"), t("老说自己早猜到了", "Keeps claiming to have solved it"), t("你把自己的猜凶手答案写进书里，现在想偷偷擦掉", "You wrote your prediction in the margin and are trying to erase it.")),
      role(t("新成员", "New member"), t("带来了纸杯和书签", "Brought cups and bookmarks"), t("你把借来的书拿来垫过漏水花盆，正遮住水印", "You used the borrowed book under a leaking plant pot and are hiding the water stain.")),
    ],
    culprit: t("撕结局的人", "The ending thief"),
    culpritCard: t("你撕下最后一页，想让大家付出一顿晚饭才肯公布结局。纸页折在你的书签里。", "You removed the ending so you could demand dinner in exchange for the solution. The page is folded inside your bookmark."),
    ask: t("谁藏了最后一页？", "Who stole the ending?"),
    twist: t("图书管理员发来扫描件：最后一页只有“下册见”，而下册从未出版。", "A librarian sends a scan: the last page says “Continued in volume two.” Volume two was never published."),
  },
  {
    id: "crime-museum-squeak",
    kind: "crime",
    level: "all",
    diff: "easy",
    title: t("展柜里的鸭子叫了", "The Exhibit Quacked"),
    setup: t("小型博物馆彩排时，古董玉雕突然发出橡皮鸭的叫声。三位工作人员发现展柜里被放进了绿色鸭子。", "During a museum rehearsal, an antique jade carving squeaks like a rubber duck. Three staff members find a green bath toy inside the display case."),
    roles: [
      role(t("馆长", "Curator"), t("刚向捐助人保证绝无意外", "Just promised donors a flawless event"), t("你把年代标签写错一百年，正用身体挡住", "You got the date wrong by a century and are standing in front of the label.")),
      role(t("安保员", "Security attendant"), t("声称一秒都没离岗", "Claims never to leave the post"), t("你偷偷去练过开幕舞步，鞋上还粘着亮片", "You slipped away to rehearse the opening dance. Glitter is still stuck to your shoes.")),
      role(t("布展志愿者", "Exhibit volunteer"), t("刚擦过展柜", "Just cleaned the case"), t("你把展柜钥匙挂到了纪念品架上，差点被买走", "You hung the case key on the souvenir rack. Someone almost bought it.")),
    ],
    culprit: t("换展品的人", "The exhibit switcher"),
    culpritCard: t("你把真玉雕锁进储物柜，换上鸭子，想证明展柜安保有漏洞。储物柜号码写在你手上。", "You locked the carving safely away and substituted the duck to prove security was weak. The locker number is written on your hand."),
    ask: t("谁换走了玉雕？", "Who switched the carving?"),
    twist: t("捐助人看了直播非常满意，要求把鸭子买下来作为镇馆之宝。", "A donor watching the stream loves the duck and offers to buy it as the museum’s signature piece."),
  },
  {
    id: "crime-auction-empty-frame",
    kind: "crime",
    level: "spicy",
    diff: "hard",
    title: t("拍卖会只剩画框", "Sold: One Empty Frame"),
    setup: t("私人拍卖预展，画作被人从框里取走，留下一张“留白也是艺术”的便条。四位经手人都曾独自留在房里。", "At a private auction preview, a painting disappears from its frame. A note reads, “Absence is art.” All four people with access spent time alone in the room."),
    roles: [
      role(t("拍卖主持", "Auctioneer"), t("已经喊过起拍价", "Has already announced the opening bid"), t("你用自己的小号抬过另一件拍品的价", "You used a second account to inflate the bidding on another lot.")),
      role(t("收藏家", "Collector"), t("说这幅画让自己想起往事", "Says the painting holds memories"), t("你送过一幅仿品给前任，对方今晚也可能来", "You once gave a copy to an ex who might show up tonight.")),
      role(t("装裱师", "Framer"), t("知道画框所有机关", "Knows every fastening"), t("你修画框时用了廉价配件，怕验货", "You used cheap fittings in the repair and dread an inspection.")),
      role(t("艺术顾问", "Art adviser"), t("总说自己有内部买家", "Always mentions a private buyer"), t("你的神秘买家其实是你妈，她还没答应出钱", "Your mysterious buyer is your mum. She hasn’t agreed to pay.")),
    ],
    culprit: t("藏画的人", "The painting hider"),
    culpritCard: t("你把画卷进装饰纸筒，想让拍卖取消，趁机低价私下收走。便条是你临时写的。", "You rolled the painting into a decoration tube to derail the auction and negotiate a cheap private sale. You improvised the note."),
    ask: t("谁藏起了画？", "Who hid the painting?"),
    twist: t("鉴定报告到了：贵的恰恰是画框，画本身只是旧日历。所有人都得重新解释自己的出价。", "The appraisal arrives: the frame is valuable; the “painting” is an old calendar page. Everyone must explain their bids again."),
  },
  {
    id: "crime-chalet-ransom",
    kind: "crime",
    level: "spicy",
    diff: "easy",
    title: t("雪屋里的赎金条", "Ransom at the Chalet"),
    setup: t("滑雪小屋里，装着共同旅行基金的铁盒消失了，桌上只剩“先付清旧账”的纸条。三位朋友都欠过彼此钱。", "At a ski chalet, the shared trip-fund tin vanishes. A note says, “Settle the old debt first.” All three friends have borrowed from each other."),
    roles: [
      role(t("管旅行基金的人", "Trip treasurer"), t("每笔钱都记到分", "Records every cent"), t("你把去年旅行的欠款漏记了，一直怕有人翻旧账", "You left last year’s unpaid balance off the books and dread anyone checking.")),
      role(t("临时加入的朋友", "Last-minute guest"), t("说自己已经转账", "Insists the transfer went through"), t("你转账时输错金额，只付了一块钱", "You typed the wrong amount and sent exactly one dollar.")),
      role(t("订小屋的人", "Chalet booker"), t("坚持自己没有拿回扣", "Insists there was no kickback"), t("你用了积分抵住宿，却按原价向大家分摊", "You used points for the stay but split the full cash price with everyone.")),
    ],
    culprit: t("藏铁盒的人", "The tin hider"),
    culpritCard: t("你把铁盒藏进空滑雪靴，想逼大家先还你另一笔私下借款。你没打开铁盒，别让人搜靴子。", "You hid the tin in an empty ski boot to force repayment of a separate personal loan. You haven’t opened the tin. Keep everyone away from the boots."),
    ask: t("谁写了赎金条？", "Who left the ransom note?"),
    twist: t("房东发来提醒：那只铁盒是装炉灰的小盒，真正的旅行基金一直在线上。", "The owner texts: that tin is for fireplace ash. The actual trip fund has been digital all along."),
  },
  {
    id: "crime-manor-recording",
    kind: "crime",
    level: "spicy",
    diff: "hard",
    title: t("午夜录音提前开播", "Midnight, Ahead of Schedule"),
    setup: t("庄园聚会上，一段宣布要改遗嘱的录音提前播放，紧接着保险柜密码提示被擦掉。庄园主人正在外地，四位来客都拿到了临时门码。", "At a manor gathering, a recording about changing the will plays early, and the safe’s password hint is wiped. The owner is away. All four guests have temporary access codes."),
    roles: [
      role(t("远房亲属", "Distant relative"), t("突然开始关心主人健康", "Suddenly very concerned about the owner"), t("你随身带了亲属关系图，却把自己画得离主人近了一代", "You brought a family tree that places you one generation closer to the owner.")),
      role(t("私人助理", "Personal assistant"), t("管理所有日程", "Runs the calendar"), t("你替主人回绝了一个重要邀约，没敢告诉对方", "You declined an important invitation for the owner without permission.")),
      role(t("法律顾问", "Legal adviser"), t("强调一切要有书面证据", "Demands written evidence for everything"), t("你带来的文件其实是上次版本，正在偷偷改日期", "You brought an old draft and are quietly changing the date.")),
      role(t("老朋友", "Old friend"), t("自称最不在乎财产", "Claims money means nothing"), t("你写过借款请求，揉成一团后又舍不得扔", "You wrote a loan request, crumpled it up, then kept it anyway.")),
    ],
    culprit: t("提前放录音的人", "The recording saboteur"),
    culpritCard: t("你提前播放录音并擦掉密码提示，想拖延保险柜里的借条被发现。你不知道密码，只想让别人先慌。", "You played the recording early and erased the hint to delay discovery of your IOU in the safe. You don’t know the code; you just want everyone rattled."),
    ask: t("谁提前播放并擦掉了提示？", "Who played the recording and erased the hint?"),
    twist: t("主人视频来电：那是自己为推理晚宴录的开场白，但保险柜里的借条都是真的。", "The owner video-calls: the recording was an intro for a murder-mystery dinner. The IOUs in the safe, however, are real."),
  },
  {
    id: "palace-dragon-robe",
    kind: "palace",
    level: "all",
    diff: "easy",
    title: t("龙袍缩水三寸", "The Shrinking Dragon Robe"),
    setup: t("大典前，展示用龙袍短了三寸，露出了一圈小鸭绣边。两位值班的人各抱一卷布，互称没碰过。", "Before a grand ceremony, the display dragon robe is three inches shorter and edged with tiny embroidered ducks. Both attendants clutch rolls of fabric and deny touching it."),
    roles: [
      role(t("掌衣官", "Wardrobe keeper"), t("自称针脚从不出错", "Claims every stitch is perfect"), t("你把备用龙袍拿去当过被子，正在藏皱褶", "You used the spare robe as a blanket and are hiding the creases.")),
      role(t("礼仪官", "Ceremonial officer"), t("要求每一步都庄严", "Demands dignity at every step"), t("你忘了大典流程，把小抄缝在袖口里", "You forgot the ceremony order and sewed a cheat sheet into your cuff.")),
    ],
    culprit: t("改龙袍的人", "The robe alterer"),
    culpritCard: t("你剪短了龙袍，想把剪下的金线拿去补自己破掉的腰带。小鸭布是你随手拿来遮剪口的。", "You shortened the robe to repair your own belt with its gold thread. The duck fabric was a panicked attempt to hide the cut."),
    ask: t("谁剪短了龙袍？", "Who shortened the dragon robe?"),
    twist: t("传旨：皇上今年就想穿小鸭纹样，要求把整件都改成同款。", "A decree arrives: the emperor loves the ducks and wants the entire robe done to match."),
  },
  {
    id: "palace-exam-blank-scroll",
    kind: "palace",
    level: "all",
    diff: "hard",
    title: t("殿试交了白卷", "The Blank Imperial Exam"),
    setup: t("殿试前三名的答卷卷在一起，展开却全成了空白纸。三位经手人都声称只检查过封条。", "The top three imperial exam papers are unrolled before court. Every sheet is blank. All three people who handled them claim they only checked the seals."),
    roles: [
      role(t("主考官", "Chief examiner"), t("说文才瞒不过自己", "Claims to recognise genius instantly"), t("你写评语时睡着了，三份卷子的夸词完全一样", "You fell asleep writing feedback. All three papers received identical praise.")),
      role(t("誊卷官", "Copyist"), t("记得每卷的墨色", "Claims to remember every shade of ink"), t("你把自己的诗夹进卷堆，想让皇上顺便看见", "You slipped your own poetry into the pile hoping the emperor would notice.")),
      role(t("护卷侍卫", "Scroll guard"), t("一路寸步不离", "Claims never to have left the scrolls"), t("你把封条撕破过，用饭粒粘好了", "You tore a seal and repaired it with a grain of rice.")),
    ],
    culprit: t("调包答卷的人", "The exam switcher"),
    culpritCard: t("你把真卷藏进屏风后，换成白纸，想拖延公布，好替自己写的讨好文章找读者。别让人移屏风。", "You hid the real papers behind a screen to delay the results while you found someone to read your flattering essay. Don’t let anyone move the screen."),
    ask: t("谁调包了答卷？", "Who swapped the exam papers?"),
    twist: t("皇上赞叹：“无字胜有字！”下令三位当场解释白卷里的治国之道。", "The emperor declares the silence profound and orders everyone to explain the blank pages’ vision for the empire."),
  },
  {
    id: "palace-lantern-wish",
    kind: "palace",
    level: "all",
    diff: "easy",
    title: t("许愿灯挂反了", "The Upside-Down Wish"),
    setup: t("宫中灯会，一盏“国泰民安”的许愿灯被换成“明天全体睡到午时”。三位筹备人正在等皇上验收。", "At the palace lantern festival, a wish for prosperity has become “Let everyone sleep until noon.” Three organisers await the emperor’s inspection."),
    roles: [
      role(t("灯会总管", "Festival steward"), t("强调字体必须端正", "Demands impeccable calligraphy"), t("你不会写那个繁体字，只好把灯挂高遮住", "You couldn’t write one of the formal characters and hung the lantern high to hide it.")),
      role(t("宫廷画师", "Court painter"), t("画了整晚的灯面", "Painted lanterns all night"), t("你把自己的自画像藏在龙的脸里了", "You hid a self-portrait in the dragon’s face.")),
      role(t("巡夜侍卫", "Night guard"), t("最近总打哈欠", "Has been yawning lately"), t("你为了听宫里说书，偷偷和人换过巡夜班", "You swapped your night shift without permission to hear the palace storyteller.")),
    ],
    culprit: t("换愿望的人", "The wish switcher"),
    culpritCard: t("你换了灯面，想让睡懒觉变成圣旨。原来的纸折在你的袖里。", "You swapped the lantern panel hoping sleeping in would become imperial policy. The original paper is folded in your sleeve."),
    ask: t("谁改了许愿灯？", "Who changed the lantern wish?"),
    twist: t("皇上批准了，但补充：为了公平，今晚所有人得先守夜到天亮。", "The emperor approves, provided everyone first stays awake until sunrise in the interests of fairness."),
  },
  {
    id: "palace-jade-betrothal",
    kind: "palace",
    level: "spicy",
    diff: "hard",
    title: t("一块玉佩订了三门亲", "One Pendant, Three Engagements"),
    setup: t("赐婚宴前，同一块定亲玉佩被画进三份婚书。四位经手人都坚持自己的版本才是御笔批准的。", "Before an imperial engagement banquet, the same jade pendant appears in three marriage agreements. Four courtiers insist their version alone has royal approval."),
    roles: [
      role(t("掌印女官", "Seal keeper"), t("保管婚书印章", "Guards the marriage seals"), t("你拿官印给自己诗集盖过章，怕印泥颜色露馅", "You used the official seal on your own poetry collection. The ink colour could expose you.")),
      role(t("王府管事", "Royal household steward"), t("急着把亲事定下来", "Wants the match settled immediately"), t("你收了两家不同的谢媒礼，一直没退", "You accepted matchmaking gifts from two households and returned neither.")),
      role(t("礼部侍郎", "Deputy minister of rites"), t("说每份都有备案", "Claims every document is filed"), t("你把前任的名字写进了拟稿，只能偷偷刮掉", "You accidentally wrote your ex’s name in a draft and have been scraping it off.")),
      role(t("宫廷信使", "Palace messenger"), t("负责送往三府", "Delivers to all three households"), t("你把送信路线画错，三份婚书都绕过了茶楼", "Your route map is wrong. Every delivery mysteriously detours past your favourite teahouse.")),
    ],
    culprit: t("伪造婚书的人", "The agreement forger"),
    culpritCard: t("你复制了婚书，让三家都以为亲事已定，想先收齐谢礼再找借口延期。真玉佩一直没离开库房。", "You copied the agreement so three households would send gifts before you invented a postponement. The real pendant never left the treasury."),
    ask: t("谁伪造了婚书？", "Who forged the marriage agreements?"),
    twist: t("皇上说玉佩本来是奖给最会调解争端的人，要求四位先把这场争端调解好。", "The emperor explains the pendant was a prize for excellent mediation. Everyone must resolve this dispute before it can be awarded."),
  },
  {
    id: "palace-cold-palace-menu",
    kind: "palace",
    level: "spicy",
    diff: "easy",
    title: t("冷宫突然满房", "The Cold Palace Is Fully Booked"),
    setup: t("宫里一张匿名告示称冷宫已改成养生别院，入住就能避开选秀和早朝。三位当值的人发现预约簿已经满了。", "An anonymous notice advertises the cold palace as a wellness retreat, conveniently exempt from court ceremonies and matchmaking. Three attendants discover it is fully booked."),
    roles: [
      role(t("后宫女官", "Palace administrator"), t("掌管各院名册", "Manages the residence register"), t("你把自己休假的日子记成了公差，不敢给人看账簿", "You recorded your own holiday as official travel and don’t want the ledger opened.")),
      role(t("内务总管", "Household chief"), t("坚持空房都有用途", "Insists every empty room has a purpose"), t("你把其中一间拿来藏私房糕点了", "One room is full of your secret cake stash.")),
      role(t("奉旨巡查的侍卫", "Inspecting guard"), t("奉命清点房间", "Ordered to count the rooms"), t("你答应替旧相识留一间安静房，想偷偷送个顺水人情", "You promised an old flame a quiet room as a discreet favour.")),
    ],
    culprit: t("贴假告示的人", "The retreat promoter"),
    culpritCard: t("你贴了告示，想靠收预约订金填上自己欠下的茶钱。根本没有养生项目，名单在你身上。", "You posted the advert to cover your tea debts with booking deposits. There is no wellness programme. You have the reservation list."),
    ask: t("谁把冷宫变成了假别院？", "Who advertised the fake retreat?"),
    twist: t("太后也订了房，还要四位妃嫔陪同，要求今晚就开养生讲座。", "The dowager has booked a suite and four companions. She expects the first wellness lecture tonight."),
  },
  {
    id: "palace-vault-echo",
    kind: "palace",
    level: "spicy",
    diff: "hard",
    title: t("国库只剩回声", "The Echo in the Treasury"),
    setup: t("国库盘点前，装金元宝的箱子被换成空箱，打开还会响起掌声。四位监盘人都有钥匙，却谁都不肯先开口。", "Before the treasury count, a chest of gold is replaced by an empty box that plays applause when opened. Four inspectors have keys. Nobody wants to speak first."),
    roles: [
      role(t("户部官员", "Treasury minister"), t("总说数字不会骗人", "Says numbers never lie"), t("你把账本总数加错了一位，正想借重算拖时间", "Your ledger total has an extra zero. You need a reason to recount.")),
      role(t("库房总管", "Vault keeper"), t("记得每只箱子的重量", "Claims to know each chest by weight"), t("你拿官家空箱给家里搬过家具，怕木屑被认出", "You borrowed an official chest to move furniture. The wood shavings could give you away.")),
      role(t("巡库侍卫", "Treasury guard"), t("最近换了新腰带", "Recently acquired an impressive belt"), t("腰带是赊来的，债主正在宫门口等你", "The belt is on credit. Its seller is waiting at the palace gate.")),
      role(t("皇族代表", "Royal delegate"), t("说自己只来监督", "Claims to be observing only"), t("你提前向人吹嘘自己能支配国库，根本没这权力", "You bragged that you could authorise treasury spending. You cannot.")),
    ],
    culprit: t("换箱子的人", "The chest switcher"),
    culpritCard: t("你把金箱藏在隔壁屏风后，用戏班道具箱替换，想制造失窃假象来掩盖自己的旧欠账。金子没动。", "You hid the gold chest behind the next room’s screen and substituted a theatre prop to fake a theft and bury questions about your old debt. The gold is untouched."),
    ask: t("谁制造了国库失窃假象？", "Who faked the treasury theft?"),
    twist: t("戏班来催还道具：掌声一响，箱子十息后还会自动喷出满天彩纸。", "The theatre troupe wants its prop back. Ten beats after the applause, it launches a spectacular shower of confetti."),
  },
  {
    id: "show-talent-mute",
    kind: "show",
    level: "all",
    diff: "easy",
    title: t("冠军麦克风只会放屁声", "The Microphone’s Big Moment"),
    setup: t("才艺秀决赛彩排，冠军发言的麦克风每说一句都播放滑稽气声。两位工作人员盯着音控台，都说没按按钮。", "At a talent-show final rehearsal, every line through the winner’s microphone triggers a ridiculous raspberry sound. The two people at the sound desk deny pressing anything."),
    roles: [
      role(t("节目主持", "Show host"), t("认真练了获奖感言介绍", "Has rehearsed a very dignified introduction"), t("你把嘉宾名字念错了三次，想删掉刚才的录像", "You mispronounced the guest’s name three times and want the rehearsal footage deleted.")),
      role(t("音效师", "Sound operator"), t("声称每个按钮都贴了标签", "Claims every button is labelled"), t("你把标签贴反了，只能靠猜操作", "You labelled the buttons backwards and are working by guesswork.")),
    ],
    culprit: t("设置音效的人", "The sound prankster"),
    culpritCard: t("你设置了搞笑音效，想把彩排片段做成自己的出圈作品。恢复按钮在你手机上。", "You programmed the gag to turn the rehearsal into your breakthrough clip. The reset control is on your phone."),
    ask: t("谁设置了恶搞音效？", "Who programmed the gag sound?"),
    twist: t("导演拍板：这就是本季主题音效，要求两位各来一段庄严示范。", "The director declares it the season’s signature sound and demands a solemn demonstration from each of you."),
  },
  {
    id: "show-cooking-score",
    kind: "show",
    level: "all",
    diff: "hard",
    title: t("厨艺赛的满分白开水", "Ten out of Ten for Tap Water"),
    setup: t("厨艺节目里，一杯白开水拿了全场最高分。四位工作人员发现评分表上的菜名全部被改成了同一个编号。", "A glass of plain water wins a cooking competition. Four crew members discover every dish on the scoring sheet has been assigned the same number."),
    roles: [
      role(t("评委", "Judge"), t("说自己的味觉绝不出错", "Claims an infallible palate"), t("你今天鼻塞，所有味道都靠别人表情猜", "Your nose is blocked. You’ve been judging flavour by watching everyone else’s faces.")),
      role(t("参赛厨师", "Contestant"), t("端来一盘神秘盖碗", "Arrived with a dramatically covered dish"), t("你忘了加盐，正想借聊天偷偷补救", "You forgot the salt and are hoping conversation will cover a quick repair.")),
      role(t("计分员", "Scorekeeper"), t("手里有三支不同颜色的笔", "Carries three different pens"), t("你把彩排分数也加进总分了，正悄悄重算", "You included rehearsal scores in the total and are secretly recalculating.")),
      role(t("道具负责人", "Props lead"), t("知道每个盘子放哪", "Knows where every plate belongs"), t("你摔碎了奖杯，只好用高脚杯暂时代替", "You broke the trophy and substituted a fancy drinking glass.")),
    ],
    culprit: t("改菜号的人", "The number switcher"),
    culpritCard: t("你把菜号全改成水杯的编号，想让节目变成“越简单越高级”的话题。原始菜单折在你的口袋里。", "You changed every dish number to the water’s code to spark a “less is more” debate. The original menu is folded in your pocket."),
    ask: t("谁改了评分表的菜号？", "Who changed the dish numbers?"),
    twist: t("直播观众开始追问白开水的秘方，导演要求现场重做，且必须解释为什么不能少煮一分钟。", "Viewers demand the recipe. The director orders a live remake, including an explanation of why one less minute would ruin it."),
  },
  {
    id: "show-pet-finalist",
    kind: "show",
    level: "all",
    diff: "easy",
    title: t("萌宠冠军是一只拖鞋", "Best in Show: One Slipper"),
    setup: t("萌宠直播赛的决赛名单里，冠军照片变成了一只毛绒拖鞋。三位现场人员必须在开播前解释拖鞋怎么获得了满票。", "A pet livestream’s finalist page crowns a fluffy slipper. Three crew members must explain how footwear won a unanimous vote before the broadcast starts."),
    roles: [
      role(t("主播", "Presenter"), t("承诺本场绝不弄虚作假", "Promised an entirely honest contest"), t("你给自家宠物投过一票，还说自己绝对中立", "You voted for your own pet after loudly declaring your neutrality.")),
      role(t("投票管理员", "Voting moderator"), t("守着电脑", "Has been guarding the computer"), t("你把测试投票忘记清零了，正想偷偷修正", "You forgot to clear the test votes and are trying to fix it quietly.")),
      role(t("现场助理", "Floor assistant"), t("抱着一只鞋盒", "Holding a shoe box"), t("你借了布景里的毛毯午睡，还没来得及放回去", "You borrowed the set blanket for a nap and haven’t returned it.")),
    ],
    culprit: t("换冠军照片的人", "The photo switcher"),
    culpritCard: t("你换了照片，想让拖鞋出名后卖掉自己积压的同款库存。别让人看你手机里的商品图。", "You swapped the photo to sell your mountain of identical slippers after they went viral. Hide the product photos on your phone."),
    ask: t("谁把冠军换成了拖鞋？", "Who crowned the slipper?"),
    twist: t("原冠军宠物的主人来电：宠物只肯和那只拖鞋一起领奖，还要双份奖品。", "The real winner’s owner calls: their pet refuses to accept the prize without that slipper and expects two prize bags."),
  },
  {
    id: "show-reunion-cue",
    kind: "show",
    level: "spicy",
    diff: "hard",
    title: t("恋综重逢错了台本", "The Reunion Nobody Ordered"),
    setup: t("恋爱综艺重逢特辑，提词板突然要求四位现场嘉宾对同一个没到场的前任道歉。有人把正式台本换成了匿名版本。", "At a dating-show reunion, cue boards tell all four guests to apologise to the same absent ex. Someone replaced the official script with an anonymous rewrite."),
    roles: [
      role(t("前季嘉宾", "Returning contestant"), t("说自己来只为做个了结", "Claims to want closure"), t("你私下问过前任今天穿什么，想在造型上赢一次", "You asked what your ex was wearing so you could win the outfit contest.")),
      role(t("新季嘉宾", "New contestant"), t("坚称没追过往季节目", "Insists they never watched last season"), t("你能背出每段告白，却说是朋友告诉你的", "You know every confession by heart and claim a friend told you.")),
      role(t("嘉宾主持", "Guest host"), t("保证不偏袒任何人", "Promises impartiality"), t("你和前任私下吃过饭讨论上节目条件，没告诉制作组", "You met the ex for dinner to discuss an appearance and never told production.")),
      role(t("恋爱观察员", "Relationship commentator"), t("随时准备总结金句", "Always ready with a wise conclusion"), t("你所谓的感情经验都来自自己的旧日记，怕被认出来", "Your expert advice comes from your own old diary. You dread someone recognising it.")),
    ],
    culprit: t("换台本的人", "The script switcher"),
    culpritCard: t("你换了台本，想逼那位前任回应，好让自己经营的八卦账号抢到独家。匿名稿的备份在你手机里。", "You rewrote the script to force a response from the ex and land an exclusive for your secret gossip account. The backup is on your phone."),
    ask: t("谁换了重逢台本？", "Who replaced the reunion script?"),
    twist: t("那位前任连线：不接受道歉，因为大家说的根本是另一个同名的人。", "The ex joins remotely and declines the apologies. You have all been talking about a completely different person with the same name."),
  },
  {
    id: "show-secret-sponsor",
    kind: "show",
    level: "spicy",
    diff: "easy",
    title: t("分手声明带了广告", "This Breakup Is Sponsored"),
    setup: t("直播分手声明的结尾突然出现一句“本次分手由婚恋咨询赞助”。三位筹备人发现广告费刚进了待领取账户。", "A livestreamed breakup statement ends with “This split is sponsored by relationship coaching.” The three planners discover a sponsor payment waiting to be claimed."),
    roles: [
      role(t("声明主角", "Person making the statement"), t("要求保留体面", "Demands a dignified announcement"), t("你背了感人台词，却在小抄背面写了庆祝自由的菜单", "Your moving speech is written on the back of your freedom-party menu.")),
      role(t("直播统筹", "Stream producer"), t("一直强调内容真实", "Keeps insisting this is authentic"), t("你安排了假倒计时，想多留住观众五分钟", "You rigged the countdown to keep viewers watching for five extra minutes.")),
      role(t("朋友兼助理", "Friend and assistant"), t("说不想利用朋友的伤心事", "Claims friendship matters more than content"), t("你做了夸张封面图，还没敢给主角看", "You made a wildly dramatic thumbnail and haven’t dared show it yet.")),
    ],
    culprit: t("偷偷接赞助的人", "The secret sponsor broker"),
    culpritCard: t("你私下接了赞助，把广告塞进结尾，打算先领钱后解释。领取链接只有你知道。", "You accepted the sponsorship and slipped it into the ending, planning to collect first and explain later. Only you know the payment link."),
    ask: t("谁偷偷接了分手赞助？", "Who sold the breakup sponsorship?"),
    twist: t("赞助方补充合同条款：两人若一周内复合，全体筹备人员必须直播退还广告费。", "The sponsor adds a clause: if the couple reunites within a week, the entire team must return the fee live on air."),
  },
  {
    id: "show-awards-envelope",
    kind: "show",
    level: "spicy",
    diff: "hard",
    title: t("年度大奖颁给了自己", "And the Winner Is… Me?"),
    setup: t("小型颁奖礼上，四个不同奖项的信封里都是同一张空白领奖照，照片背面写着“名字现场填”。四位筹备人都提前练了鞠躬。", "At an awards night, four category envelopes contain the same unnamed winner photo, labelled “Fill in name live.” All four organisers have been practising their bows."),
    roles: [
      role(t("颁奖主持", "Awards host"), t("说奖项绝对公正", "Insists every award is fair"), t("你把自己的介绍写得比获奖理由还长", "Your own introduction is longer than any award citation.")),
      role(t("入围嘉宾", "Nominee"), t("坚持不在乎得失", "Claims winning doesn’t matter"), t("你订了一面庆功背景墙，还藏在车里", "You ordered a victory backdrop. It’s hidden in your car.")),
      role(t("活动制片", "Event producer"), t("管着信封和名单", "Controls the envelopes and list"), t("你答应赞助人镜头一定给够，却没问摄影师", "You promised a sponsor generous screen time without consulting the camera crew.")),
      role(t("评审代表", "Jury representative"), t("随身带着评分册", "Carries the scorebook everywhere"), t("你把投给朋友的友情分圈起来了，怕被拍到", "You circled the sympathy points you gave a friend and dread a close-up.")),
    ],
    culprit: t("清空获奖名字的人", "The winner-list saboteur"),
    culpritCard: t("你把获奖资料换成空白照，想等现场气氛合适时填上自己名字。原名单藏在你的节目单夹层。", "You replaced the winner cards with unnamed photos so you could insert your own name when the room felt right. The real list is hidden inside your programme."),
    ask: t("谁换掉了获奖资料？", "Who replaced the winner cards?"),
    twist: t("导演通知：本届所有奖都是“最会装作不想得奖奖”，摄像机已经对准四个人。", "The director announces that every category is actually “Best Performance of Not Wanting an Award.” All four of you are on camera."),
  },

  // ---- 辣 · who's the homewrecker: the wronged partner is never on stage, so any actor can be guilty
  {
    id: "family-lipstick-collar",
    kind: "family",
    level: "spicy",
    diff: "easy",
    title: t("寿宴上的口红印", "Lipstick at the Birthday Banquet"),
    setup: t("董事长六十大寿，切蛋糕的时候，大家发现他雪白的衬衫领口上有一个鲜红的口红印。董事长夫人去补妆了，五分钟后回来。", "At the chairman's sixtieth birthday banquet, just as he cuts the cake, everyone spots a bright red lipstick mark on his crisp white collar. His wife has gone to fix her makeup. She'll be back in five minutes."),
    roles: [
      role(t("私人秘书", "Personal assistant"), t("跟了董事长八年，比夫人还清楚他的行程", "Eight years at his side; knows his diary better than his wife does"), t("你今天涂的口红和那个印子是同一个色号，还是用公司的卡买的", "Your lipstick is the exact same shade, and you bought it on the company card")),
      role(t("私人健身教练", "Personal trainer"), t("每周上门三次，董事长最近瘦了十斤", "Comes to the house three times a week; the chairman has lost ten pounds"), t("你其实是夫人花钱请来盯着董事长的私家侦探，教练只是幌子", "You're really a private investigator the wife hired to watch him. The training is a cover")),
      role(t("老同学", "Old classmate"), t("董事长的大学同学，今晚第一次来家里", "The chairman's friend from university, at the house for the first time tonight"), t("你是来借钱的，他刚才一口答应，你激动得扑上去抱了他一下", "You came to borrow money. He said yes on the spot and you threw your arms around him")),
    ],
    culprit: t("小三", "The homewrecker"),
    culpritCard: t("口红印是你的，你和董事长偷偷好了半年。夫人回来以后，你要比谁都热情地夸她，还要帮她一起骂那个『狐狸精』。", "The lipstick is yours: you've been seeing the chairman behind his wife's back for six months. When she comes back, gush over her more than anyone, and help her curse whoever did this."),
    ask: t("谁是小三？", "Who's the homewrecker?"),
    twist: t("夫人回来了，手里举着一支口红：『这是我在洗手间捡到的。谁的？』", "The wife comes back holding up a lipstick: 'I found this in the bathroom. Whose is it?'"),
  },
  {
    id: "love-wedding-eve-photo",
    kind: "love",
    level: "spicy",
    diff: "hard",
    title: t("婚礼前夜的照片", "The Night Before the Wedding"),
    setup: t("婚礼前夜，新娘收到一张匿名照片：新郎在酒店大堂抱着一个人，只拍到背影和一件米色外套。新娘把最亲近的四个人叫进房间，关上了门。", "The night before the wedding, the bride receives an anonymous photo: the groom in a hotel lobby, holding someone close. All you can see is their back and a beige coat. She calls the four people closest to them into her room and shuts the door."),
    roles: [
      role(t("伴娘", "Maid of honour"), t("和新娘从小一起长大，今天已经哭了三次", "Grew up with the bride; has cried three times today"), t("你偷偷暗恋新郎好多年，今晚喝多了，差点说漏嘴", "You've had a secret crush on the groom for years, and tonight, a few drinks in, you nearly said it out loud")),
      role(t("伴郎", "Best man"), t("新郎的大学室友，负责保管戒指", "The groom's college roommate, in charge of the rings"), t("你把戒指弄丢了一个小时，刚才在酒店大堂到处找，谁都没告诉", "You lost the rings for an hour and searched the hotel lobby without telling a soul")),
      role(t("婚礼策划", "Wedding planner"), t("这一周天天和新郎对流程到深夜", "Has been going over the schedule with the groom until late every night this week"), t("你昨晚确实和新郎在那家酒店，是在偷偷排练他要给新娘的惊喜舞蹈", "You were at that hotel with the groom last night, secretly rehearsing his surprise dance for the bride")),
      role(t("新郎的前同事", "Groom's former colleague"), t("最后一刻才被加进宾客名单", "A last-minute addition to the guest list"), t("你今天穿来的正好是一件米色外套，打折店抢的，满大街都是", "You happen to be wearing a beige coat tonight. It was on sale; half the city owns one")),
    ],
    culprit: t("照片里的人", "The one in the photo"),
    culpritCard: t("照片里的人就是你。婚礼前夜，你和新郎见了『最后一面』。那件米色外套现在就塞在你包里。你要哭得比新娘还伤心，一口咬定照片是 P 的。", "You're the one in the photo. The night before the wedding, you and the groom met one 'last time'. The beige coat is stuffed in your bag. Cry harder than the bride and insist the photo is fake."),
    ask: t("照片里抱着新郎的是谁？", "Who's in the photo with the groom?"),
    twist: t("酒店前台打来电话：昨晚那位穿米色外套的客人，在大堂落下了一条围巾，上面绣着一个字母。", "The hotel calls: last night's guest in the beige coat left a scarf in the lobby, embroidered with an initial."),
  },
  {
    id: "office-boardroom-earring",
    kind: "office",
    level: "spicy",
    diff: "easy",
    title: t("会议室里的耳环", "The Earring in the Boardroom"),
    setup: t("公司明令禁止办公室恋情。周一一早，老板在会议室捡到一只耳环，旁边还贴着一张便利贴：『昨晚加班辛苦了，宝贝』。", "Office romance is strictly against company rules. First thing Monday, the boss finds an earring in the boardroom, next to a sticky note: 'Thanks for staying late last night, babe.'"),
    roles: [
      role(t("前台", "Receptionist"), t("全公司八卦的源头", "The source of every rumour in the building"), t("你昨晚偷偷睡在会议室，因为你被房东赶出来了", "You slept in the boardroom last night because your landlord threw you out")),
      role(t("程序员", "Developer"), t("昨晚确实加班到十二点", "Really did work until midnight last night"), t("便利贴上的字跟你的一模一样：你给外卖小哥留过一字不差的话", "The handwriting is exactly like yours: you've left delivery drivers that very same note")),
      role(t("销售经理", "Sales manager"), t("周末刚打了耳洞", "Just had their ears pierced at the weekend"), t("你昨晚在会议室跟竞争对手视频面试，绝对不能让老板知道", "Last night you had a video interview with a competitor in that room. The boss can never know")),
    ],
    culprit: t("地下恋人", "The secret office lover"),
    culpritCard: t("耳环和便利贴都是你的，你和隔壁部门的人偷偷谈了半年。打死不承认，还要带头建议老板严查。", "The earring and the note are yours: you've been secretly dating someone in the next department for six months. Deny everything, and be the first to demand a full investigation."),
    ask: t("谁在偷偷搞办公室恋情？", "Who's the secret office lover?"),
    twist: t("保洁阿姨说：昨晚十点，她听见会议室里有人在唱情歌，还跑调了。", "The cleaner says that at ten last night she heard someone in the boardroom singing a love song. Badly."),
  },
  {
    id: "palace-garden-love-letter",
    kind: "palace",
    level: "spicy",
    diff: "hard",
    title: t("御花园的情书", "A Love Letter in the Imperial Garden"),
    setup: t("皇上在御花园捡到一封情书，是写给他最宠爱的贵妃的，落款只有四个字：『等你的人』。私通贵妃是死罪，而刚才园子里只有四个人。", "In the imperial garden, the emperor finds a love letter addressed to his favourite consort, signed only 'The one who waits'. Courting her is punishable by death, and only four people were in the garden."),
    roles: [
      role(t("御前侍卫", "Imperial guard"), t("专门负责贵妃出行的安全", "Guards the consort whenever she leaves her palace"), t("你确实偷偷写情诗，可写的是御膳房的厨娘", "You do write secret love poems, but they're about the palace cook")),
      role(t("太医", "Imperial physician"), t("每天给贵妃请平安脉", "Takes the consort's pulse every morning"), t("你开错过一次药，贵妃替你瞒了下来，你一直想报答她", "You once got her prescription wrong. She covered for you, and you've longed to repay her ever since")),
      role(t("宫廷画师", "Court painter"), t("在给贵妃画像，已经画了三个月", "Has been painting the consort's portrait for three months"), t("你把贵妃画得比本人好看十倍，生怕皇上看出来", "Your portrait makes her ten times lovelier than life, and you dread the emperor noticing")),
      role(t("小太监", "Young eunuch"), t("替贵妃跑腿送信", "Runs the consort's errands and carries her letters"), t("你偷看过贵妃的家书，知道她娘家欠了一大笔钱", "You've read her letters home and know her family is drowning in debt")),
    ],
    culprit: t("写情书的人", "The secret admirer"),
    culpritCard: t("情书是你写的，你偷偷爱慕贵妃很多年了。字迹可以抵赖，但千万别让人看见你袖口沾的墨。", "You wrote the letter: you've loved the consort in secret for years. You can deny the handwriting, but don't let anyone see the ink on your sleeve."),
    ask: t("情书是谁写的？", "Who wrote the love letter?"),
    twist: t("贵妃突然现身，冷冷地说：『这封信，本宫早就回过了。』", "The consort appears and says coolly: 'I replied to that letter long ago.'"),
  },
  {
    id: "family-surprise-heir",
    kind: "family",
    level: "spicy",
    diff: "hard",
    title: t("八十大寿来了个亲孙子", "The Long-Lost Grandson"),
    setup: t("豪门老爷子八十大寿，一个年轻人举着亲子鉴定闯进宴会厅，说自己是老爷子失散多年的亲孙子，要分家产。鉴定书上医院的公章是歪的。", "At the family patriarch's eightieth birthday, a young man bursts into the banquet hall waving a DNA report. He says he's the old man's long-lost grandson and wants his share of the fortune. The hospital stamp on the report is crooked."),
    roles: [
      role(t("大儿子", "Eldest son"), t("一直以为家产全是自己的", "Always assumed the fortune would be his"), t("你年轻时在外面确实谈过一段，算算年份还真对得上", "You did have a fling when you were young, and the dates line up a little too well")),
      role(t("二儿媳", "Second daughter-in-law"), t("管着家里的钱，最会算账", "Runs the household accounts and counts every cent"), t("你偷偷把老爷子的古董拿去抵押了，就怕今天有人查账", "You've pawned some of the old man's antiques and pray nobody checks the books today")),
      role(t("老管家", "Butler"), t("在这个家待了四十年", "Has served the family for forty years"), t("你见过这个年轻人：这些年你一直替老爷子偷偷给他寄生活费", "You've seen this young man before: for years you've been secretly sending him money on the old man's behalf")),
      role(t("住家护工", "Live-in carer"), t("老爷子最信任的人，连遗嘱放哪都知道", "The old man's most trusted companion; even knows where the will is kept"), t("老爷子上个月偷偷改了遗嘱，你是见证人，发过誓不说", "The old man secretly changed his will last month. You witnessed it and swore never to tell")),
    ],
    culprit: t("幕后安排认亲的人", "The mastermind"),
    culpritCard: t("这个『亲孙子』是你花钱请来的演员，鉴定书也是你找人做的。等他分到家产，你们五五分。千万别和他对上眼神。", "The 'grandson' is an actor you hired, and you had the DNA report forged. When he gets his share, you split it fifty-fifty. Whatever you do, don't make eye contact with him."),
    ask: t("谁在背后安排了这场认亲？", "Who's behind the long-lost grandson?"),
    twist: t("律师站起来宣布：老爷子上个月改了遗嘱，全部财产留给……他养的那只猫。", "The lawyer stands up: last month the old man changed his will. Everything goes to... his cat."),
  },
  {
    id: "show-final-night-texts",
    kind: "show",
    level: "spicy",
    diff: "easy",
    title: t("恋综最后一晚的两条短信", "Two Texts on the Final Night"),
    setup: t("恋爱综艺最后一晚，节目组发现有人匿名给两位不同的嘉宾都发了『我只喜欢你』。明天就要公布最终配对了。", "On the last night of a dating show, the crew finds that someone has anonymously texted 'You're the only one for me' to two different contestants. The final couples are revealed tomorrow."),
    roles: [
      role(t("人气嘉宾", "Fan favourite"), t("节目里最受欢迎，好几个人都对 TA 心动", "The most popular contestant; half the villa has a crush on them"), t("你的心动短信全是经纪人代发的", "Your agent writes all your flirty texts for you")),
      role(t("素人嘉宾", "Newcomer"), t("第一次上节目，紧张得一直喝水", "First time on TV; keeps gulping water from nerves"), t("你上节目其实是为了宣传自己的奶茶店", "You only came on the show to promote your bubble-tea shop")),
      role(t("节目编导", "Show director"), t("所有人的手机都在 TA 手里", "Holds everyone's phones"), t("你为了收视率偷偷改过一次投票结果", "You rigged one of the votes to boost the ratings")),
    ],
    culprit: t("脚踏两条船的人", "The two-timer"),
    culpritCard: t("两条短信都是你发的，两边你都舍不得放手。被问到就说手机被人拿过，再把火引到别人身上。", "You sent both texts: you can't choose, so you're keeping both on the hook. If anyone asks, say someone borrowed your phone, then turn the heat on someone else."),
    ask: t("谁在脚踏两条船？", "Who's the two-timer?"),
    twist: t("两位收到短信的嘉宾一起走了进来：『我们刚对过短信了，连标点都一模一样。』", "The two contestants walk in together: 'We just compared texts. Even the punctuation matches.'"),
  },
  // ---- a second batch: seasons and Vancouver nights, small tables (two-role hard scenes), more spice
  // ---- hard scenes for two actors (tables of three or four)
  {
    id: "crime-costco-massage-chair",
    kind: "crime",
    level: "all",
    diff: "hard",
    title: t("购物小票上的按摩椅", "The Massage Chair on the Receipt"),
    setup: t("两个室友刚从 Costco 扫货回来，共用卡的小票上多了一台 899 块的按摩椅，下周送货上门。两人都说自己全程在排队试吃。", "Two roommates are back from a Costco run. The shared card's receipt includes an $899 massage chair, to be delivered next week. Both swear they spent the whole trip at the sample stands."),
    roles: [
      role(t("开车的室友", "The driver"), t("推了一整天购物车，说自己连电器区都没去过", "Pushed the cart all day; claims they never went near the electronics"), t("你偷偷买了一箱四十八包的泡面藏在后备箱，所以结账时特别心虚", "You snuck a 48-pack of instant noodles into the trunk, which is why you looked so guilty at checkout")),
      role(t("拿卡的室友", "The cardholder"), t("共用卡一直放在 TA 的钱包里", "The shared card lives in their wallet"), t("你昨天用共用卡偷偷升级了高级会员，还没告诉对方", "Yesterday you upgraded to an executive membership on the shared card and haven't mentioned it")),
    ],
    culprit: t("偷偷下单的人", "The secret shopper"),
    culpritCard: t("按摩椅是你趁对方排队试吃时，用会员 App 里存着的共用卡下的单，本想月底悄悄把钱补上。一口咬定是盗刷，还要提议马上打电话给银行。", "You ordered the chair on the membership app, which has the shared card saved, while the other one queued for samples. You meant to pay it back quietly at the end of the month. Insist it's fraud and offer to call the bank right now."),
    ask: t("谁偷偷买了按摩椅？", "Who bought the massage chair?"),
    twist: t("送货公司打来电话：按摩椅今晚就到，必须由下单的人亲自签收。", "The delivery company calls: the chair is arriving tonight, and whoever ordered it has to sign for it in person."),
  },
  {
    id: "palace-mooncake-crescent",
    kind: "palace",
    level: "all",
    diff: "hard",
    title: t("御赐月饼缺了一角", "The Mooncake with a Bite Out of It"),
    setup: t("中秋赏月宴，盖着金印的御赐大月饼端上来时缺了一块，缺口整整齐齐，像一弯新月。只有两个人碰过它。", "At the Mid-Autumn banquet, the emperor's giant mooncake arrives with the imperial seal on top and a piece missing, cut as neatly as a crescent moon. Only two people touched it."),
    roles: [
      role(t("尚食局女官", "Kitchen matron"), t("月饼是她亲手做的，说月饼一刻都没离开过她的视线", "Made the mooncake herself; says it never left her sight"), t("五仁馅烤糊了，你临时换成了皇上最讨厌的莲蓉，正怕被人发现", "The five-nut filling burned, so at the last minute you switched to lotus paste, which the emperor hates")),
      role(t("赏月宴礼官", "Master of ceremonies"), t("负责把月饼捧到皇上面前", "Carries the mooncake to the emperor"), t("你写了一首咏新月的诗准备当众念，刚才排练时已经念出了声", "You wrote a poem about the crescent moon for tonight and rehearsed it out loud just before anyone found the bite")),
    ],
    culprit: t("偷咬月饼的人", "The mooncake nibbler"),
    culpritCard: t("你偷偷咬了一口，想看看是不是皇上讨厌的馅，然后慌了，把缺口修成了一弯新月。就说这是特意设计的吉兆。", "You took a bite to check whether it was a filling the emperor hates, panicked, and trimmed the gap into a crescent. Claim it's a deliberate design and a lucky omen."),
    ask: t("谁咬了御赐月饼？", "Who bit the emperor's mooncake?"),
    twist: t("皇上龙颜大悦：月有阴晴圆缺才有意境！命咬月饼的人在天亮之前，把宫里所有月饼都咬成同样的形状。", "The emperor is delighted: a crescent is pure poetry! Whoever bit it must bite every mooncake in the palace into the same shape before dawn."),
  },
  {
    id: "love-whistler-toothbrush",
    kind: "love",
    level: "spicy",
    diff: "hard",
    title: t("雪屋里的第三支牙刷", "The Third Toothbrush"),
    setup: t("周末去 Whistler 滑雪，两个朋友合住一间小木屋。浴室里却多了第三支牙刷，上面还贴着一颗小爱心。", "Two friends are sharing a cabin for a ski weekend at Whistler. A third toothbrush has appeared in the bathroom, with a little heart sticker on it."),
    roles: [
      role(t("报了私教课的人", "The one taking private lessons"), t("说自己滑得很好，只是想再精进一下", "Claims to ski brilliantly and just wants to polish their turns"), t("你其实完全不会滑，偷偷给滑雪教练付了双倍学费，求他别说出去", "You can't ski at all. You've been paying the instructor double to keep that quiet")),
      role(t("负责订房的人", "The one who booked the cabin"), t("小木屋是用 TA 的名字订的，钥匙只有两把", "The cabin is in their name, and there are only two keys"), t("你给国内的暗恋对象买了一支同款牙刷，爱心贴纸就是同一包里的", "You bought a matching toothbrush for your crush back home, and the heart sticker came from the same pack")),
    ],
    culprit: t("偷偷约会的人", "The secret dater"),
    culpritCard: t("你在和滑雪教练偷偷约会，可他已经订婚了。第三支牙刷是他的。装得比谁都吃惊，就说一定是谁在恶作剧。", "You've been secretly seeing the ski instructor, who happens to be engaged. The third toothbrush is his. Act more shocked than anyone and say it must be a prank."),
    ask: t("谁在偷偷约会？", "Who's the secret dater?"),
    twist: t("教练的未婚妻在滑雪群里发消息：「有人见到我未婚夫吗？他的手机定位就在你们的小木屋。」", "The instructor's fiancée posts in the ski group chat: 'Has anyone seen my fiancé? His phone says he's in your cabin.'"),
  },
  {
    id: "family-red-envelope-double",
    kind: "family",
    level: "spicy",
    diff: "hard",
    title: t("压岁钱发了两份", "Two Red Envelopes, One Cousin"),
    setup: t("大年初一，奶奶的红包账本上写着：一个孙辈领了两个红包，另一个一个都没领到。两个人都说自己只拿了一个。", "On Lunar New Year's Day, Grandma's red-envelope notebook says one grandchild got two envelopes and the other got none. Both swear they only took one."),
    roles: [
      role(t("表姐", "Older cousin"), t("刚升职，开着新车回来拜年", "Just got promoted and drove home in a new car"), t("你把去年收到的红包原封不动转送给了奶奶，怕她认出上面的旧折痕", "You re-gifted last year's red envelope to Grandma, old folds and all, and you're afraid she'll notice")),
      role(t("表弟", "Younger cousin"), t("在读研究生，总说自己穷", "In grad school and always broke"), t("你骗奶奶说自己考上了博士，其实根本没报名", "You told Grandma you got into a PhD program. You never even applied")),
    ],
    culprit: t("拿了双份的人", "The double dipper"),
    culpritCard: t("两个红包都是你拿的，你还改了奶奶账本上的名字，钱已经拿去买了一个名牌包。一口咬定是奶奶眼花记错了。", "You took both envelopes, changed the name in Grandma's notebook, and spent the money on a designer bag. Insist Grandma just misread her own writing."),
    ask: t("谁拿了两份压岁钱？", "Who took both red envelopes?"),
    twist: t("奶奶突然想起来：每个红包里还夹了一张彩票，其中一张刚刚中了一万块。", "Grandma suddenly remembers she tucked a lottery ticket into each envelope, and one of them just won ten thousand dollars."),
  },

  // ---- 2026-11-05: more hard scenes for two actors (a table of three or four on hard had two to go round)
  {
    id: "office-money-tree",
    kind: "office",
    level: "all",
    diff: "hard",
    title: t("发财树枯了", "The Money Tree Is Dead"),
    setup: t("老板出差一周回来，办公室那棵养了八年的发财树叶子全黄了，土里还有一股咖啡味。这一周只有两个人有办公室钥匙。", "The boss gets back from a week away and finds the office money tree, eight years old and treated like family, gone completely yellow. The soil smells of coffee. Only two people had keys that week."),
    roles: [
      role(t("前台", "Receptionist"), t("负责浇花，说每天都照着老板写的单子照顾", "Waters the plants, exactly as the boss's care sheet says"), t("你一直偷偷剪发财树的枝条，插在小盆里拿到网上卖，一盆三十块", "You've been snipping cuttings off the tree and selling them online, thirty bucks a pot")),
      role(t("IT 小哥", "IT guy"), t("周末来公司修服务器，加了两天班", "Came in over the weekend to fix the server; two days of overtime"), t("机房的网线乱成一团，你把发财树搬进去挡着，拍了张「修好了」的照片交差，周一早上才搬回来", "The server room is a cable disaster, so you parked the tree in front of it for your 'all fixed' photo and only moved it back Monday morning")),
    ],
    culprit: t("害死发财树的人", "The plant killer"),
    culpritCard: t("你每天把喝剩的冰美式倒进花盆，觉得提神的东西对树也好。叶子黄了以后，你偷偷换了一层新土。一口咬定是暖气开太大，把树烤坏了。", "Every day you've poured your leftover iced coffee into the pot, figuring a pick-me-up would do it good. When the leaves yellowed, you swapped the top layer of soil. Insist the heating was up too high and cooked it."),
    ask: t("谁害死了发财树？", "Who killed the money tree?"),
    twist: t("花店打来电话：「您订的同款发财树到了，八百八十八块。您说一定要在老板发现之前送到，对吧？」", "The plant shop calls: 'Your replacement money tree is in. Same size, $888. You said it had to arrive before the boss noticed, right?'"),
  },
  {
    id: "office-skytrain-laptop",
    kind: "office",
    level: "all",
    diff: "hard",
    title: t("天车上丢了电脑", "Lost on the SkyTrain"),
    setup: t("两个同事见完客户，坐天车回公司。装着明天提案的公司电脑不见了，两个人都说电脑一路都在对方手里。", "Two coworkers ride the SkyTrain back from a client meeting, and the company laptop with tomorrow's pitch on it is gone. Each says the other was holding it the whole way."),
    roles: [
      role(t("项目经理", "Project manager"), t("这份提案是 TA 熬了三个通宵做出来的", "Pulled three all-nighters on that pitch"), t("你昨晚把公司电脑带回家打游戏，游戏账号还登着，最怕 IT 查到", "You took the laptop home last night to play games, your account is still logged in, and you dread IT finding out")),
      role(t("实习生", "Intern"), t("第一次见客户，回来的路上一直在发消息", "First client meeting ever; texted the whole ride back"), t("你趁客户茶歇，偷偷去面试了客户公司的职位，包里还装着对方给的申请表", "During the client's coffee break you snuck off to interview for a job at their company, and the application form is still in your bag")),
    ],
    culprit: t("弄丢电脑的人", "The one who lost it"),
    culpritCard: t("你在车站的奶茶店排队时把电脑放在柜台上，拿了奶茶就走了，电脑根本没上车。坚持说一定是在天车上被人偷了，还要马上报警、调监控。", "You put the laptop down at the bubble tea shop by the station, grabbed your drink and walked out. It never got on the train. Insist it was stolen on the SkyTrain and push to call the police."),
    ask: t("谁把电脑弄丢了？", "Who lost the laptop?"),
    twist: t("车站旁边的奶茶店发了一条动态：「昨天下午有位客人把电脑忘在店里了，点的是黑糖珍珠奶茶，三分糖，加珍珠。快来拿！」", "The bubble tea shop by the station posts: 'Laptop left here yesterday afternoon. Brown sugar milk tea, 30% sweet, extra pearls. Come and get it!'"),
  },
  {
    id: "family-mom-phone-locked",
    kind: "family",
    level: "all",
    diff: "hard",
    title: t("妈妈的手机锁了", "Mom's Phone Is Locked"),
    setup: t("妈妈在厨房做饭，手机放在客厅茶几上。等她出来，手机因为密码输错太多次被锁了一个小时，可家族视频十分钟后就要开始了。", "Mom's cooking and her phone is on the coffee table. When she comes out, it's locked for an hour after too many wrong passcodes, and the big family video call starts in ten minutes."),
    roles: [
      role(t("老大", "Older sibling"), t("回家过周末，一直在客厅看电视", "Home for the weekend; on the sofa watching TV the whole time"), t("你上个月看到过妈妈的密码，一直偷偷用她的账号点外卖", "You saw Mom's passcode last month and have been ordering takeout on her account ever since")),
      role(t("老二", "Younger sibling"), t("说自己一直在房间里写作业", "Says they were in their room doing homework"), t("你上周把妈妈的手机掉进了洗碗池，偷偷用大米吸干了，一直没敢说。它最近老是自己乱点", "You dropped Mom's phone in the sink last week, dried it in a bag of rice and never said a word. It's been tapping things by itself ever since")),
    ],
    culprit: t("锁了手机的人", "The one who locked it"),
    culpritCard: t("妈妈正要把你小学演「一棵树」的照片发进家族群，你想偷偷删掉，结果密码猜错了十次。就说手机放在那儿自己一直亮，八成是坏了。", "Mom was about to post your school-play photo (you were Tree Number Three) to the family group chat. You tried to delete it and got the passcode wrong ten times. Say the phone kept lighting up by itself; it must be broken."),
    ask: t("谁把妈妈的手机锁了？", "Who locked Mom's phone?"),
    twist: t("一个小时到了，手机解锁，屏幕停在家族群，输入框里有一句没发出去的话：「妈，那张千万别发！」", "The hour's up. The phone unlocks on the family group chat, with an unsent message in the box: 'Mom, do NOT post that one!'"),
  },
  {
    id: "family-new-car-scratch",
    kind: "family",
    level: "all",
    diff: "hard",
    title: t("新车上的划痕", "The Scratch on Dad's New Car"),
    setup: t("爸爸的新车才提了一周，车门上就多了一道长长的划痕，上面还抹了一层指甲油想盖住。这个周末只有两个孩子借过车。", "Dad's had his new car for exactly one week, and now there's a long scratch down the door, dabbed over with nail polish to hide it. The only people who borrowed it this weekend were the two kids."),
    roles: [
      role(t("老大", "Older sibling"), t("借车去机场接朋友", "Borrowed it for an airport run"), t("你其实开车去了爸爸不让去的演唱会，停车小票还在兜里", "You actually drove to the concert Dad said you couldn't go to, and the parking stub is still in your pocket")),
      role(t("老二", "Younger sibling"), t("刚拿到驾照，借车去练停车", "Just got their licence; borrowed it to practise parking"), t("你让朋友开着车绕了小区一圈，可爸爸说过谁都不许碰这辆车", "You let a friend take it round the block, when Dad said nobody else drives it, ever")),
    ],
    culprit: t("刮了车的人", "The one who scratched it"),
    culpritCard: t("你在地下停车场倒车时蹭到了柱子，用妈妈的指甲油补了补。一口咬定车停在路边时被人划的，还说看见一个骑滑板车的小孩在旁边转悠。", "You clipped a pillar reversing in an underground parkade and touched it up with Mom's nail polish. Insist someone keyed it on the street, and that you saw a kid on a scooter hanging around."),
    ask: t("谁刮了爸爸的车？", "Who scratched Dad's car?"),
    twist: t("爸爸想起来，新车装了行车记录仪，整个周末都在录。可里面的存储卡不见了。", "Dad remembers the new car has a dashcam that recorded all weekend. But the memory card is missing."),
  },
  {
    id: "show-rehearsal-leak",
    kind: "show",
    level: "all",
    diff: "hard",
    title: t("彩排视频提前泄露", "The Leaked Rehearsal"),
    setup: t("才艺大赛决赛前一晚，两位决赛选手准备合演的惊喜压轴节目，彩排视频被人发到了网上，一夜播放破万。彩排室里只有他们两个人。", "The night before the talent show final, the rehearsal of the two finalists' secret closing duet turns up online and racks up ten thousand views overnight. They were the only two people in the rehearsal room."),
    roles: [
      role(t("主唱", "Lead singer"), t("歌是 TA 写的，最怕被人抄", "Wrote the song and is terrified of being copied"), t("你把彩排的十秒钟发进了只有三个好朋友能看的私密动态，以为不会传出去", "You posted ten seconds of the rehearsal to your close-friends story, just three people, and figured it would go no further")),
      role(t("伴舞", "Dancer"), t("每次彩排都用手机录，说只是为了自己复习动作", "Films every rehearsal, purely to review the moves, they say"), t("你偷偷练会了对方的部分，打算万一对方临阵退缩就自己上，手机里全是这些视频", "You've secretly learned the other one's part in case they chicken out, and your phone is full of those clips")),
    ],
    culprit: t("偷发视频的人", "The leaker"),
    culpritCard: t("视频是你用小号发的，想在决赛前先涨一波粉。装得比谁都生气，说一定是有人在彩排室窗外偷拍。", "You posted it from a secret account to grab some followers before the final. Act angrier than anyone and say someone must have filmed through the rehearsal room window."),
    ask: t("谁把彩排视频发到了网上？", "Who leaked the rehearsal?"),
    twist: t("主办方宣布：视频播放量破十万了，发视频的人可以直接当大赛的宣传大使，只要当场打开手机，给大家看看原视频。", "The organizers announce: the video just hit 100,000 views, and whoever posted it can be the show's official ambassador. They just have to show everyone the original file on their phone."),
  },
  {
    id: "love-library-letter",
    kind: "love",
    level: "all",
    diff: "hard",
    title: t("还书里夹着情书", "A Love Letter in a Library Book"),
    setup: t("图书馆收回的一本小说里，夹着一封没署名的情书，写给「每周三坐在窗边的那个人」。最近只有两个志愿者经手过这本书。", "A returned library novel has an unsigned love letter tucked inside, addressed to 'the person who sits by the window every Wednesday'. Only two volunteers have handled that book lately."),
    roles: [
      role(t("管借还的志愿者", "Checkout volunteer"), t("每本书都过 TA 的手，说从来不翻开看", "Every book passes through their hands; says they never open them"), t("你一直偷偷把自己写的诗夹进还回来的书里，想看看有没有人喜欢", "You've been slipping your own poems into returned books to see if anyone likes them")),
      role(t("整理书架的志愿者", "Shelving volunteer"), t("每周三都来，说是因为周三人少", "Comes in every Wednesday, supposedly because it's quiet"), t("你周三来其实是为了看窗边那个人，可你连对方叫什么都不知道", "You come on Wednesdays to look at the person by the window, and you don't even know their name")),
    ],
    culprit: t("写情书的人", "The secret admirer"),
    culpritCard: t("情书是你写的。你不敢当面说，夹进书里又后悔了，正想把它找回来。千万别承认，就说这字一看就是别人写的。", "You wrote it, lost your nerve, slipped it into the book, and now you'd give anything to get it back. Don't admit it. Say the handwriting is obviously someone else's."),
    ask: t("情书是谁写的？", "Who wrote the love letter?"),
    twist: t("窗边那个人走过来说：「信我收到了。周三下午三点，我在门口等写信的人。记得带上同一支紫色的笔。」", "The person from the window walks over: 'I got your letter. Wednesday, 3 p.m., I'll be waiting by the door. Bring the same purple pen.'"),
  },
  {
    id: "crime-porch-package",
    kind: "crime",
    level: "all",
    diff: "hard",
    title: t("门廊上的快递", "The Package on the Porch"),
    setup: t("两户租客共用一个门廊。房东的一个快递，箱子上写着「易碎，请勿无人签收」，在门口放了二十分钟就不见了。那段时间只有两位租客在家。", "Two tenants share one porch. A box for the landlord, marked 'FRAGILE: DO NOT LEAVE UNATTENDED', sat out there for twenty minutes and vanished. Only the two tenants were home."),
    roles: [
      role(t("楼上的租客", "Upstairs tenant"), t("在家上班，窗户正对着门廊", "Works from home; their window looks right onto the porch"), t("你蹭房东家的 Wi-Fi 好几个月了，所以对他什么时候收快递一清二楚", "You've been mooching the landlord's Wi-Fi for months, which is why you know his delivery schedule so well")),
      role(t("楼下的租客", "Downstairs tenant"), t("说那二十分钟在洗澡，什么都没听见", "Says they were in the shower those twenty minutes and heard nothing"), t("你偷偷在后院养了一只鸡，租约不许。那二十分钟你其实在后院捂着它，怕快递员听见它叫", "You're secretly keeping a chicken in the backyard, against the lease, and you spent those twenty minutes out back keeping it quiet")),
    ],
    culprit: t("偷快递的人", "The porch pirate"),
    culpritCard: t("快递是你拿的。你以为是房东订的新烤箱，想先帮他收着，拆开一看是一套很贵的茶具，还摔碎了一个杯子。坚持说看见一辆陌生的车在门口停过。", "You took it, thinking it was the landlord's new toaster oven and you'd hold it for him. Inside was a very expensive tea set, and you broke a cup. Insist you saw a strange car idling out front."),
    ask: t("谁拿了房东的快递？", "Who took the landlord's package?"),
    twist: t("门铃摄像头发来通知：「下午 2:02 检测到移动，录像已保存。」可录像只有三秒，只拍到一只袖子。", "The doorbell camera sends an alert: 'Motion detected 2:02 p.m. Clip saved.' The clip is three seconds long and shows one sleeve."),
  },
  {
    id: "palace-decree-extra-stroke",
    kind: "palace",
    level: "all",
    diff: "hard",
    title: t("圣旨多了一笔", "A Thousand, Apparently"),
    setup: t("皇上金口一开，赏修桥的工匠们「银十两」。可圣旨送到工地时，上面写的是「银千两」。这道圣旨只经过两个人的手。", "The emperor announced a reward of ten silver pieces for the bridge builders. When the decree reached the building site, it said a thousand. Only two people handled that decree."),
    roles: [
      role(t("翰林学士", "Court scribe"), t("圣旨是 TA 一笔一画写的", "Wrote out the decree by hand, every stroke"), t("你第一遍写错了一个字，怕挨罚，连夜模仿皇上的笔迹重抄了一遍，写坏的那张还藏在袖子里", "You blotted the first copy and, terrified of punishment, rewrote the whole thing overnight in the emperor's hand. The spoiled copy is still up your sleeve")),
      role(t("传旨太监", "Palace messenger"), t("圣旨是 TA 一路捧着送去的", "Carried the decree all the way across the city"), t("你路上忍不住偷看了圣旨，封口是你用一粒米饭粘回去的", "You couldn't resist a peek on the way, and you stuck the seal back down with a grain of rice")),
    ],
    culprit: t("改了圣旨的人", "The forger"),
    culpritCard: t("你在「十」上添了一撇，十两就变成了千两，因为修桥的工头是你亲舅舅。一口咬定皇上说的就是一千两，是别人听错了。", "With one sneaky brushstroke you turned ten into a thousand, because the bridge builders' foreman is your uncle. Insist the emperor clearly said a thousand and everyone else misheard."),
    ask: t("谁改了圣旨？", "Who changed the decree?"),
    twist: t("皇上说要亲自在朝堂上宣读这道圣旨，还要把写旨用的那支笔拿来看看。", "The emperor wants to read the decree aloud to the whole court himself, and asks to see the brush it was written with."),
  },
  {
    id: "love-valentine-lunch",
    kind: "love",
    level: "spicy",
    diff: "hard",
    title: t("情人节中午的双人餐", "Valentine's Lunch for Two"),
    setup: t("一对情侣的共同账户里，多了一笔情人节中午的消费：一家法餐厅，两人位，四百八十块。两个人都说那天中午在公司加班，根本没出门。", "A couple's joint account shows a $480 charge from Valentine's Day at lunchtime: a French bistro, table for two. Both of them swear they worked straight through lunch that day."),
    roles: [
      role(t("做饭的那个", "The one who cooks"), t("总说那家餐厅太贵，不如自己做", "Always says that bistro is overpriced and home cooking is better"), t("你偷偷在那家餐厅报了一节做菜课，想学会他们的招牌意面给对方一个惊喜，学费是从共同账户里扣的", "You secretly booked a cooking class at that very bistro to learn their famous pasta as a surprise, and paid from the joint account")),
      role(t("洗碗的那个", "The one who does the dishes"), t("管着家里的账，每一笔都记在表格里", "Keeps the household budget; every cent goes in a spreadsheet"), t("那天中午你其实和妈妈在隔壁的茶楼吃了饭，刷的是共同账户的卡，小票还在你兜里", "You actually had lunch with your mom at the dim sum place next door that day, on the joint card, and the receipt is in your pocket")),
    ],
    culprit: t("偷偷约会的人", "The secret date"),
    culpritCard: t("那顿午饭是你和前任吃的，说好只是「把东西还给对方」，结果一吃就是两个小时。坚持说一定是餐厅刷错了卡，这种事经常发生。", "That lunch was you and your ex, supposedly just to return some things, and it ran two hours. Insist the bistro must have charged the wrong card; it happens all the time."),
    ask: t("情人节中午是谁去约会了？", "Who went on the Valentine's lunch date?"),
    twist: t("餐厅打来电话：「您情人节那天落在七号桌的围巾我们还留着。对了，您订位时的备注写的是：别让我对象知道。」", "The bistro calls: 'We still have the scarf you left at table seven on the fourteenth. Oh, and the note on your booking said: don't tell my partner.'"),
  },
  {
    id: "palace-hairpin-guardroom",
    kind: "palace",
    level: "spicy",
    diff: "hard",
    title: t("侍卫房里的凤钗", "The Hairpin in the Guardroom"),
    setup: t("皇后最珍贵的凤钗，在一个侍卫的房间里被找到了，宫里一下子传开：皇后和侍卫有私情？皇后说凤钗三天前就不见了，这三天只有两个人进过她的寝宫。", "The empress's precious phoenix hairpin has turned up in a palace guard's room, and the court is buzzing about an affair. She says it vanished three days ago, and only two people have been in her chambers since."),
    roles: [
      role(t("贴身宫女", "The empress's maid"), t("每天给皇后梳头，凤钗一直由她收着", "Does the empress's hair every morning and looks after the hairpin"), t("那个侍卫是你的同乡，你们常在他房里偷偷说家乡话，你去过那间房很多次", "The guard is from your home village. You often sneak into his room to chat in your dialect, so you've been in there plenty of times")),
      role(t("贵妃", "Noble Consort"), t("前几天来给皇后请安，说只坐了一会儿", "Came to pay her respects a few days ago; says she only stayed a moment"), t("你上个月借凤钗去仿了一支一模一样的，怕人知道你在偷偷学皇后的派头", "Last month you borrowed the hairpin to have an exact copy made, and you're terrified anyone will find out you've been dressing like the empress")),
    ],
    culprit: t("栽赃的人", "The one who planted it"),
    culpritCard: t("凤钗是你偷的。你把它藏进侍卫的房间，想让大家以为皇后和侍卫有私情。装得比谁都震惊，再时不时叹一句「无风不起浪」。", "You stole the hairpin and hid it in the guard's room so the court would think the empress has a lover. Act more shocked than anyone, and keep sighing 'no smoke without fire'."),
    ask: t("谁把凤钗放进了侍卫房？", "Who planted the hairpin?"),
    twist: t("侍卫被带上殿，说：「这支凤钗我从没见过。可钗上的香味我闻过，就是今天站在这里的某一位身上的。」", "The guard is brought in. 'I've never seen that hairpin before. But the perfume on it, I know it. It belongs to someone standing right here.'"),
  },
  {
    id: "family-designer-bag",
    kind: "family",
    level: "spicy",
    diff: "hard",
    title: t("名牌包变成了假的", "The Designer Bag Is a Fake"),
    setup: t("林阿姨珍藏了二十年的名牌包，今天拿去鉴定，居然是假的。可当年是在专卖店买的，小票还留着。这个月只有两个人借过这个包。", "Mrs. Lin's designer handbag, her pride and joy for twenty years, has just been appraised as a fake. She bought it at the boutique and still has the receipt. Only two people borrowed it this month."),
    roles: [
      role(t("儿媳", "Daughter-in-law"), t("上周借包去参加公司年会", "Borrowed the bag last week for her company gala"), t("你在年会上把红酒洒进了包里，偷偷拿去干洗还换了内衬，最怕婆婆往里看", "You spilled red wine inside it at the gala and secretly had it cleaned and relined, and you're praying your mother-in-law never looks inside")),
      role(t("女儿", "Daughter"), t("说只是借去拍了几张照片发网上", "Says she only borrowed it for a few photos to post online"), t("你一直在网上偷偷卖妈妈的旧衣服，这个包就在你的「待卖」清单上，照片都拍好了", "You've been quietly selling Mom's old clothes online, and the bag is on your 'to sell' spreadsheet, photos and all")),
    ],
    culprit: t("调包的人", "The bag swapper"),
    culpritCard: t("你把真包卖了，放回去一个夜市买的仿品，钱拿去还了一张瞒着全家的信用卡。坚持说这个包从一开始就是假的，当年被专卖店骗了。", "You sold the real bag, put a night-market copy back in its place, and used the money to pay off a credit card nobody in the family knows about. Insist it was a fake from day one and the boutique conned her."),
    ask: t("谁把包调了包？", "Who swapped the bag?"),
    twist: t("专卖店打来电话：「林阿姨，好消息！上周有人把一个包卖回给我们，编号和您的一模一样。您要不要买回去？」", "The boutique calls: 'Good news, Mrs. Lin! Someone sold us a bag last week, and the serial number matches yours. Would you like to buy it back?'"),
  },
  {
    id: "show-charity-stream",
    kind: "show",
    level: "spicy",
    diff: "hard",
    title: t("慈善直播少了三千块", "The Charity Stream Is $3,000 Short"),
    setup: t("两位主播合办的慈善直播刚结束，后台就显示善款少了三千块。转账记录被删了，账号密码只有他们两个人知道。", "Two streamers have just wrapped a joint charity livestream, and the backend shows $3,000 missing from the donations. The transfer record has been deleted, and only the two of them know the password."),
    roles: [
      role(t("主播", "Host"), t("直播间是 TA 的，粉丝都是冲着 TA 来的", "It's their channel; the fans come for them"), t("直播一开始你自己刷了一千块礼物，想让场面热闹一点，最怕被粉丝发现", "At the start you sent $1,000 in gifts to yourself to get the hype going, and you're terrified the fans will find out")),
      role(t("副播", "Co-host"), t("管后台和转账，说自己一直盯着屏幕", "Runs the backend and the payouts; says they never took their eyes off the screen"), t("你从善款里借了五百块买了一盏补光灯，打算下个月悄悄补回去", "You borrowed $500 from the donations for a new ring light and planned to quietly pay it back next month")),
    ],
    culprit: t("挪用善款的人", "The one who took it"),
    culpritCard: t("三千块是你转走的，拿去付了一块买不起的名表的尾款，又把记录删了。一口咬定是平台出了故障，还要当场给客服打电话。", "You moved the $3,000 out to make the last payment on a watch you couldn't afford, then deleted the record. Insist it's a platform glitch and offer to call support live on stream."),
    ask: t("谁拿了那三千块？", "Who took the $3,000?"),
    twist: t("名表店发了一条动态：「恭喜老顾客喜提新表！」照片里只露出一只手腕，戴着今晚直播的慈善手环。", "A watch shop posts: 'Congratulations to our loyal customer on the new watch!' The photo shows only a wrist, wearing tonight's charity wristband."),
  },

  // ---- all ages, hard, three actors
  {
    id: "office-recalled-message",
    kind: "office",
    level: "all",
    diff: "hard",
    title: t("被撤回的那条消息", "Message Unsent"),
    setup: t("公司大群里有人发了一句「老板今天的发型像拖把」，两分钟后撤回了。可老板手机上的通知早就弹出来了。", "Someone posted 'The boss's hair looks like a mop today' in the company-wide chat and unsent it two minutes later. The notification had already popped up on the boss's phone."),
    roles: [
      role(t("行政主管", "Office manager"), t("管着公司大群，号称能查到所有记录", "Runs the company chat and claims they can see every record"), t("消息撤回之前你截了图，已经转发到另一个小群里了", "You screenshotted the message before it vanished and already forwarded it to another group")),
      role(t("设计师", "Designer"), t("工位上贴满了同事的漫画头像", "Has a desk covered in cartoons of coworkers"), t("你的文件夹下面压着一张画：老板顶着一个拖把头", "Under a folder on your desk is a drawing of the boss with a mop for hair")),
      role(t("销售", "Salesperson"), t("一上午都在疯狂打字", "Has been typing furiously all morning"), t("开会时你的手机在会议桌上放了十分钟没锁，你根本不知道这期间发生了什么", "Your phone sat unlocked on the meeting table for ten minutes, and you have no idea what happened to it")),
    ],
    culprit: t("发了又撤回的人", "The one who hit unsend"),
    culpritCard: t("那句话是你发的，本来要发给最好的朋友，手一滑发进了大群。就说手机自己乱跳，再暗示有人趁你不在用了你的手机。", "You meant to send it to your best friend and it landed in the company chat. Blame a glitchy phone, and hint that someone used your phone while you weren't looking."),
    ask: t("那条消息是谁发的？", "Who sent the message?"),
    twist: t("老板在群里回复：「看到了，其实我挺喜欢。说这句话的人，周五开会时上台给我剪头发。」", "The boss replies in the chat: 'Saw it. Honestly, I love it. Whoever wrote it gets to cut my hair at Friday's meeting.'"),
  },
  {
    id: "crime-halloween-ballot-box",
    kind: "crime",
    level: "all",
    diff: "hard",
    title: t("万圣节的票箱", "The Halloween Ballot Box"),
    setup: t("万圣节派对评选最佳装扮，票箱里的票比来的人还多，一半都投给了主人家那只扮成南瓜的狗，字迹却各不相同。", "At the Halloween party's best-costume contest, the ballot box holds more votes than there are guests. Half of them, in very different handwriting, are for the host's dog, who's dressed as a pumpkin."),
    roles: [
      role(t("吸血鬼", "The vampire"), t("披风拖了一地，到处跟人合影", "Trailing a long cape and posing for every photo"), t("披风是你没打招呼，从主人衣柜里借来的", "You borrowed the cape from the host's closet without asking")),
      role(t("木乃伊", "The mummy"), t("全身缠满绷带，说话含含糊糊", "Wrapped head to toe and hard to understand"), t("你的装扮和另外两位客人是在同一家店买的，生怕被说抄袭", "You bought your costume at the same shop as two other guests and dread being called a copycat")),
      role(t("女巫", "The witch"), t("一整晚都守在糖果碗旁边", "Has been hovering by the candy bowl all night"), t("你吃掉了半碗糖，又偷偷用主人的润喉糖填满了", "You ate half the candy and topped the bowl up with the host's cough drops")),
    ],
    culprit: t("塞票的人", "The ballot stuffer"),
    culpritCard: t("你往票箱里塞了一大把票，全投给那只南瓜狗，因为你和人打了赌，赌它会赢。装扮的暗袋里还藏着空白选票。", "You stuffed the box with votes for the pumpkin dog, because you bet someone it would win. The hidden pocket in your costume still has blank ballots in it."),
    ask: t("谁往票箱里塞了票？", "Who stuffed the ballot box?"),
    twist: t("主人公布奖品：去一间闹鬼的小木屋过一个周末。突然谁都不想赢了。", "The host announces the prize: a weekend in a haunted cabin. Suddenly nobody wants to win."),
  },
  {
    id: "family-mahjong-red-dragon",
    kind: "family",
    level: "all",
    diff: "hard",
    title: t("少了一张红中", "The Missing Red Dragon"),
    setup: t("姨妈眼看就要和牌，牌桌上偏偏少了一张红中。她去洗手间前放话：回来要是还找不到，今晚谁都别想走。", "Auntie was one tile from winning when a red dragon went missing from the mahjong table. On her way to the bathroom she announced that if it isn't found by the time she's back, nobody leaves tonight."),
    roles: [
      role(t("二叔", "Uncle"), t("今晚输得最多，一直在叹气", "Has lost the most tonight and keeps sighing"), t("你整晚都在偷看姨妈的牌", "You've been peeking at Auntie's tiles all night")),
      role(t("表妹", "Cousin"), t("说自己根本不太会打麻将", "Insists she barely knows how to play"), t("你上周打牌欠了姨妈两百块，一直装忘了", "You owe Auntie two hundred dollars from last week's game and have been pretending to forget")),
      role(t("邻居阿姨", "Neighbour"), t("被拉来凑一桌", "Was dragged in to make up the table"), t("你一直故意喂牌给姨妈，因为她答应把饺子秘方传给你", "You've been feeding Auntie tiles on purpose because she promised you her dumpling recipe")),
    ],
    culprit: t("藏牌的人", "The tile thief"),
    culpritCard: t("红中被你藏进了袖子。姨妈说过谁赢谁定下次家庭旅行，她肯定又要拉大家去她的度假公寓。一边帮忙找，一边把怀疑往别人身上引。", "The red dragon is up your sleeve. Auntie said whoever wins picks the next family trip, and she'd drag everyone to her timeshare again. Help search, and steer suspicion onto someone else."),
    ask: t("谁藏了红中？", "Who took the red dragon?"),
    twist: t("姨妈回来了，从桌子底下捡起一张红中，笑着说：「这是备用的那张，真的还没找到。」", "Auntie comes back, picks a red dragon up from under the table and smiles. 'That's the spare. The real one is still missing.'"),
  },
  {
    id: "show-ktv-perfect-score",
    kind: "show",
    level: "all",
    diff: "hard",
    title: t("跑调也能拿满分", "A Perfect Score, Off Key"),
    setup: t("KTV 唱歌比赛，奖品是一整年免费唱 K。打分机却给全场最跑调的一首打了一百分。", "At the karaoke contest, the prize is a free year of KTV. The scoring machine just gave a hundred points to the most off-key song of the night."),
    roles: [
      role(t("麦霸", "Mic hog"), t("今晚已经唱了二十首", "Has sung twenty songs tonight"), t("你一整晚都在对口型，声音是手机里放的原唱", "You've been lip-syncing all night to the original track on your phone")),
      role(t("包厢主人", "Room host"), t("包厢是 TA 订的，和店员很熟", "Booked the room and is friendly with the staff"), t("你跟店员说今天是你生日，骗了三盘免费果盘", "You told the staff it's your birthday and got three free fruit platters")),
      role(t("安静的那位", "The quiet one"), t("说自己五音不全，一首都不唱", "Says they're tone-deaf and won't sing"), t("你偷偷上了半年声乐课，就为了今晚一鸣惊人", "You've secretly taken singing lessons for six months to stun everyone tonight")),
    ],
    culprit: t("改分的人", "The score fixer"),
    culpritCard: t("你找到了打分机的测试模式，设成了永远一百分，本想等轮到自己再唱。现在关不掉了。怪机器坏了，然后接着唱。", "You found the machine's test mode and set it to always give a hundred, hoping your turn would come next. Now you can't switch it off. Blame the machine and keep singing."),
    ask: t("谁动了打分机？", "Who rigged the scoring machine?"),
    twist: t("经理进来宣布：拿一百分的人，明天要在本店重新开业典礼上现场演唱，全程直播。", "The manager comes in: whoever scored a hundred will sing live at tomorrow's grand reopening, and it will be streamed."),
  },
  {
    id: "love-secret-santa-letter",
    kind: "love",
    level: "all",
    diff: "hard",
    title: t("交换礼物里的情书", "Secret Santa, Secret Crush"),
    setup: t("圣诞节朋友聚会交换礼物，有一份礼物里夹着一封没署名的情书：「给这个房间里我最喜欢的人。」", "At a friends' Christmas party, one Secret Santa gift has an unsigned love letter tucked inside: 'To my favourite person in this room.'"),
    roles: [
      role(t("派对主人", "The host"), t("负责抽签分配谁送谁", "Ran the draw for who gives to whom"), t("你偷偷改了抽签结果，好让自己送礼物给某个人", "You rigged the draw so you'd get to give a gift to one particular person")),
      role(t("迟到的朋友", "The latecomer"), t("礼物是在路上便利店临时买的", "Picked up a gift at a convenience store on the way"), t("你的礼物是去年收到的，转送时忘了拿掉里面的旧卡片", "Your gift is a re-gift from last year, and the old card is still inside")),
      role(t("最会挑礼物的人", "The thoughtful one"), t("每年送的礼物都让人感动", "Gives the most touching gifts every year"), t("你今晚给两个不同的人买了同一条围巾", "You bought the same scarf for two different people tonight")),
    ],
    culprit: t("写匿名情书的人", "The anonymous romantic"),
    culpritCard: t("情书是你写的，夹在你自己送的礼物里。写给谁，你可以演到最后再决定。一边帮大家破案，一边别露馅。", "You wrote the letter and tucked it into your own gift. Who it's for is up to you: decide by the end. Help everyone investigate without giving yourself away."),
    ask: t("情书是谁写的？", "Who wrote the love letter?"),
    twist: t("主人把情书念到了最后一句：「如果你正在大声念这封信，那真的很对不起。」", "The host reads the letter's last line aloud: 'If someone is reading this out loud right now, I am so sorry.'"),
  },

  // ---- all ages, hard, four actors
  {
    id: "office-hot-pot-both-spicy",
    kind: "office",
    level: "all",
    diff: "hard",
    title: t("鸳鸯锅变成了全辣", "Both Sides Are Spicy Now"),
    setup: t("部门聚餐吃火锅，鸳鸯锅清汤那一边被人倒进了一整包特辣锅底。不能吃辣的大客户十分钟后就到。", "At the team's hot pot dinner, someone has emptied a whole packet of extra-hot broth into the mild side of the split pot. The big client, who can't handle spice, arrives in ten minutes."),
    roles: [
      role(t("部门经理", "Team lead"), t("今晚的局是 TA 组的，奖金全靠这一单", "Organised tonight; their bonus rides on this client"), t("你偷偷让服务员一会儿给你上个生日蛋糕，其实今天不是你生日", "You secretly asked the waiter to bring you a birthday cake later. It isn't your birthday")),
      role(t("实习生", "Intern"), t("第一个到的，负责点菜", "Arrived first and did the ordering"), t("大家到之前，你一个人已经吃了四盘肥牛", "Before anyone else arrived, you ate four plates of beef by yourself")),
      role(t("设计师", "Designer"), t("一直在拍锅底的照片", "Keeps taking photos of the broth"), t("你用自己的筷子搅了两边的锅，还把红油滴在了菜单上", "You stirred both sides with your own chopsticks and dripped chili oil on the menu")),
      role(t("销售", "Salesperson"), t("这个客户是 TA 谈下来的", "Landed this client"), t("你跟客户吹这家是正宗川菜，其实你自己都没来过", "You told the client this place is authentic Sichuan. You've never been here")),
    ],
    culprit: t("偷偷加辣的人", "The spice saboteur"),
    culpritCard: t("特辣锅底是你倒的。你和别的组打赌，看这位客户到底是不是真的不能吃辣。表现得比谁都震惊，再张罗着换锅。", "You tipped the extra-hot broth into the mild side because you bet another team on whether the client really can't take spice. Look more horrified than anyone and make a fuss about getting a new pot."),
    ask: t("谁把清汤变成了辣锅？", "Who turned the mild side spicy?"),
    twist: t("客户提前到了，一坐下就宣布：为了参加吃辣挑战赛，自己已经偷偷练了三个月。", "The client arrives early, sits down and announces they've been training for a hot-sauce challenge for three months."),
  },
  {
    id: "crime-night-market-recipe",
    kind: "crime",
    level: "all",
    diff: "hard",
    title: t("夜市鱼蛋的秘方", "The Night Market Recipe"),
    setup: t("列治文夜市最火的咖喱鱼蛋摊，秘方卡在最忙的一小时里不见了。摊主当时不在，摊位上只有四个人。", "At the Richmond night market's most popular curry fishball stall, the secret recipe card went missing during the busiest hour. The owner was out, and four people were at the stall."),
    roles: [
      role(t("隔壁摊主", "Stall next door"), t("一直说这家鱼蛋被吹过头了", "Keeps saying these fishballs are overrated"), t("你一直偷偷买这家的鱼蛋，拿回自己摊位加价转卖", "You've been buying these fishballs and reselling them at your own stall for double")),
      role(t("美食博主", "Food vlogger"), t("举着手机拍了一整晚", "Has been filming all night"), t("你上周那条爆红的「独家秘方」视频，内容全是自己编的", "Your viral 'secret recipe' video last week was completely made up")),
      role(t("帮工", "Stall helper"), t("在摊位打工三个月了", "Has worked the stall for three months"), t("你每小时偷吃三串鱼蛋，账从来对不上", "You eat three skewers an hour, and the till never balances")),
      role(t("老顾客", "Regular customer"), t("天天来，和摊主一家很熟", "Comes every night and knows the family well"), t("你几个月来天天给摊主送礼，就盼着能被收为徒弟", "For months you've been bringing the owner gifts, hoping to be taken on as an apprentice")),
    ],
    culprit: t("偷秘方的人", "The recipe thief"),
    culpritCard: t("你用手机拍下了秘方卡，又随手塞进了错的抽屉。你打算明年夏天自己出来摆摊。大声说这家鱼蛋其实很一般。", "You photographed the recipe card and shoved it back in the wrong drawer. You plan to open your own stall next summer. Loudly insist the fishballs are nothing special."),
    ask: t("谁偷了秘方？", "Who stole the recipe?"),
    twist: t("摊主回来了：那张卡是假的，真秘方在奶奶脑子里。奶奶马上就到，要看你们谁做的鱼蛋最像样。", "The owner is back: that card was a decoy. The real recipe lives in Grandma's head, and she's on her way to see which of you can make the best fishball."),
  },
  {
    id: "palace-silent-firecrackers",
    kind: "palace",
    level: "all",
    diff: "hard",
    title: t("哑炮的新年", "A Very Quiet New Year"),
    setup: t("除夕夜宫中放鞭炮迎新年，点了一串又一串，一声都不响。仔细一看，全被换成了纸卷。", "On New Year's Eve the palace lights string after string of firecrackers, and not one goes bang. Someone has swapped them all for rolled-up paper."),
    roles: [
      role(t("礼部侍郎", "Minister of rites"), t("今晚的仪式由 TA 主持", "Is running tonight's ceremony"), t("鞭炮的采买单是你签的，其实你根本没看内容", "You signed the firecracker order without reading a word of it")),
      role(t("御膳总管", "Head of the kitchens"), t("说自己一晚上都在包饺子", "Says they've been making dumplings all night"), t("你挪用了一部分火药预算，多买了几袋饺子面粉", "You took some of the gunpowder budget to buy extra dumpling flour")),
      role(t("侍卫统领", "Captain of the guard"), t("库房钥匙在 TA 手里", "Holds the storeroom keys"), t("昨晚你在库房门口站岗时睡着了", "You fell asleep on guard duty outside the storeroom last night")),
      role(t("钦天监", "Court astronomer"), t("早就预言今年会是个安静祥和的年", "Predicted a quiet, peaceful New Year"), t("今年要是一直这么安静，你的预言就神了，你心里有点窃喜", "If the New Year stays this quiet, your prediction looks brilliant, and you're secretly pleased")),
    ],
    culprit: t("换鞭炮的人", "The firecracker swapper"),
    culpritCard: t("鞭炮是你换的，因为响声会吓到你偷偷喂养的那只御猫。就说天气太潮，火药全受了潮。", "You swapped the firecrackers because the bangs terrify the palace cat you've been secretly feeding. Blame the damp weather for soaking the gunpowder."),
    ask: t("谁换了鞭炮？", "Who swapped the firecrackers?"),
    twist: t("皇上宣布：无声的新年乃大吉之兆，以后每年都这样过，就由换鞭炮的人负责筹办。", "The emperor declares the silent New Year a wonderful omen. From now on every New Year will be silent, organised by whoever swapped the firecrackers."),
  },

  // ---- all ages, easy
  {
    id: "family-banquet-lobster",
    kind: "family",
    level: "all",
    diff: "easy",
    title: t("八号桌的龙虾", "Table Eight's Lobster"),
    setup: t("表哥的婚宴上，八号桌的龙虾还没上桌就不见了。服务员说明明送到了，八号桌的三个人都说没看见。", "At a cousin's wedding banquet, table eight's lobster vanishes before it reaches the table. The waiter swears he delivered it. The three people at table eight never saw it."),
    roles: [
      role(t("大姨", "Auntie"), t("每道菜都要拍照发朋友圈", "Photographs every dish for her feed"), t("你把三个餐包装进了手提包，留着明天当早餐", "You've tucked three bread rolls into your handbag for tomorrow's breakfast")),
      role(t("表弟", "Younger cousin"), t("一直往甜品台跑", "Keeps running to the dessert table"), t("你偷偷换了桌牌想离舞台近一点，现在都不确定这是不是你的桌", "You swapped table cards to sit closer to the stage, and now you're not even sure this is your table")),
      role(t("新娘的同学", "Bride's classmate"), t("这一桌谁都不认识", "Doesn't know anyone at this table"), t("你一直在给没被邀请的朋友发菜品照片，馋 TA", "You've been texting photos of every dish to a friend who wasn't invited")),
    ],
    culprit: t("截胡龙虾的人", "The lobster snatcher"),
    culpritCard: t("你让服务员把龙虾转送到了对面那桌，因为你欠那边一个朋友人情。大声抱怨服务太差。", "You told the waiter to take the lobster to a table across the room, because you owe a friend there a favour. Complain loudly about the terrible service."),
    ask: t("谁截走了龙虾？", "Who snatched the lobster?"),
    twist: t("司仪宣布：哪一桌先吃完龙虾，就能抽蜜月旅行大奖。八号桌一只都没有。", "The MC announces that the first table to finish its lobster wins a honeymoon raffle ticket. Table eight has none."),
  },
  {
    id: "show-magic-rabbit",
    kind: "show",
    level: "all",
    diff: "easy",
    title: t("兔子真的变没了", "The Rabbit Really Vanished"),
    setup: t("魔术表演的压轴节目是帽子里变兔子。结果一揭开，里面是一只毛绒玩具，真兔子不见了。", "The magic show's big finale is a rabbit out of a hat. The hat is lifted, and inside is a stuffed toy. The real rabbit is gone."),
    roles: [
      role(t("魔术师", "Magician"), t("自称表演了二十年从没失过手", "Claims twenty years without a single slip"), t("这个魔术你其实今天早上才跟着视频学会", "You actually learned this trick from a video this morning")),
      role(t("助手", "Assistant"), t("负责照顾兔子", "Looks after the rabbit"), t("你一直偷偷给兔子喂糖，可兔子根本不该吃糖", "You've been sneaking the rabbit candy, which it really shouldn't eat")),
      role(t("台下观众", "Volunteer"), t("被请上台帮忙检查帽子", "Was called up to inspect the hat"), t("你是托，魔术师花钱请你来的", "You're a plant. The magician paid you to be here")),
    ],
    culprit: t("偷兔子的人", "The rabbit thief"),
    culpritCard: t("兔子被你藏在了外套里，因为你觉得它在后台看起来好可怜。它现在暖暖的，很开心。把外套扣好。", "You've hidden the rabbit inside your coat because it looked so sad backstage. It's warm and happy now. Keep your coat buttoned."),
    ask: t("谁把兔子藏起来了？", "Who's hiding the rabbit?"),
    twist: t("前排一个小朋友大喊：「我看见兔子去哪了！」然后说要有人给她唱首歌，她才肯说。", "A child in the front row shouts, 'I saw where it went!' and refuses to say until someone sings her a song."),
  },
  {
    id: "office-printer-cats",
    kind: "office",
    level: "all",
    diff: "easy",
    title: t("打印机吐出五百张猫", "Five Hundred Copies of a Cat"),
    setup: t("一大早，公司打印机吐出了五百张同一只猫的照片，还在继续打。办公室里只来了两个人。", "First thing in the morning, the office printer has spat out five hundred copies of the same cat photo, and it's still going. Only two people are in."),
    roles: [
      role(t("前台", "Receptionist"), t("每天第一个到公司", "Always first in"), t("你今早用打印机印了自己副业的传单", "This morning you printed flyers for your side hustle")),
      role(t("IT 同事", "IT person"), t("号称打印机的每个毛病都懂", "Claims to know all the printer's moods"), t("上周你拔了打印机的插头，后来插错了插座，一直没敢说", "Last week you unplugged the printer, plugged it into the wrong socket, and never mentioned it")),
    ],
    culprit: t("狂印猫照片的人", "The cat printer"),
    culpritCard: t("你本来只想印一张自家猫的照片贴在工位，手一抖输成了五百。一起帮忙「调查」，别让人打开你的抽屉。", "You meant to print one photo of your cat for your desk and typed 500. Help with the 'investigation', and keep everyone out of your drawer."),
    ask: t("谁印了五百张猫？", "Who printed five hundred cats?"),
    twist: t("老板路过，拿起一张看了看：「这猫真好看，每个会议室都给我裱一张。」", "The CEO walks by, picks one up and says: 'Gorgeous cat. Frame one for every meeting room.'"),
  },
  {
    id: "love-three-blind-dates",
    kind: "love",
    level: "all",
    diff: "easy",
    title: t("相亲来了三个人", "Three Blind Dates"),
    setup: t("媒人阿姨把茶楼的一场相亲约重了，约了两个人，结果来了三个，都说自己才是约好的那一位。其中一个根本没被邀请。", "The matchmaker accidentally double-booked a blind date at a dim sum restaurant, but three people turned up, each claiming to be the date. One of them wasn't invited at all."),
    roles: [
      role(t("准时到的人", "The punctual one"), t("提前半小时就到了", "Arrived half an hour early"), t("你确实被邀请了，但资料上用的是十年前的照片", "You really were invited, but your profile photo is ten years old")),
      role(t("带花的人", "The one with flowers"), t("捧着一大束玫瑰", "Holding a huge bunch of roses"), t("你确实被邀请了，但你跟对方说自己是机长，其实你不是", "You really were invited, but you told them you're a pilot. You're not")),
      role(t("点好菜的人", "The one who already ordered"), t("一坐下就点了一桌菜", "Sat down and ordered for the whole table"), t("你确实被邀请了，但你妈就坐在隔壁桌，躲在菜单后面", "You really were invited, but your mum is at the next table, hiding behind a menu")),
    ],
    culprit: t("冒名来相亲的人", "The gatecrasher"),
    culpritCard: t("你根本没被邀请，只是在媒人阿姨手机上看到了预约，想来蹭一顿点心，顺便见见这位传说中的人。装作你们已经聊了好几个星期。", "You weren't invited at all. You saw the booking on the matchmaker's phone and came for free dim sum and a look at this famously charming person. Act like you two have been texting for weeks."),
    ask: t("谁根本没被邀请？", "Who wasn't invited?"),
    twist: t("相亲对象从洗手间回来，一脸茫然：「其实我是带着对象来的，我以为今天是行业交流午餐。」", "The date comes back from the restroom, baffled. 'Actually, I brought my partner. I thought this was a networking lunch.'"),
  },
  {
    id: "palace-dowager-cricket",
    kind: "palace",
    level: "all",
    diff: "easy",
    title: t("太后的蛐蛐跑了", "The Dowager's Cricket Escapes"),
    setup: t("太后的常胜蛐蛐明天就要和王爷的蛐蛐一决高下，今早笼子却空了。能进那间屋子的只有三个人。", "Tomorrow the empress dowager's champion cricket takes on the prince's. This morning its cage is empty, and only three people can get into that room."),
    roles: [
      role(t("养蛐蛐的太监", "Cricket keeper"), t("说这只蛐蛐比自己的命还金贵", "Says that cricket matters more than his own life"), t("你偷偷在训练第二只蛐蛐，准备替掉冠军", "You've secretly been training a second cricket to replace the champion")),
      role(t("太后身边的宫女", "Dowager's maid"), t("每天负责喂蛐蛐", "Feeds the cricket every day"), t("你把一个月的月钱全押在了王爷那只蛐蛐身上", "You've bet a month's wages on the prince's cricket")),
      role(t("小王爷的老师", "Prince's tutor"), t("一直说自己最爱虫子", "Claims to adore insects"), t("你其实超级怕虫，一直在假装喜欢", "You're terrified of insects and have been faking it all along")),
    ],
    culprit: t("放走蛐蛐的人", "The cricket smuggler"),
    culpritCard: t("蛐蛐是你放走的，因为它整晚在你窗外叫，你一宿没睡。它现在正睡在你屋里的茶壶里。带头喊着要搜宫。", "You let the cricket out because it chirped outside your window all night and you didn't sleep a wink. It's napping in the teapot in your room. Be the loudest voice demanding a search."),
    ask: t("谁放走了太后的蛐蛐？", "Who let the cricket out?"),
    twist: t("屋子里突然响起一阵蛐蛐叫，可谁都听不出声音是从哪儿传来的。", "A loud chirping starts somewhere in the room. Nobody can tell where it's coming from."),
  },

  // ---- spicy, easy
  {
    id: "love-ktv-dedication",
    kind: "love",
    level: "spicy",
    diff: "easy",
    title: t("点歌屏上的告白", "A Dedication on the Big Screen"),
    setup: t("朋友的生日 KTV 局，大屏幕上突然滚动出一条点歌留言：「这首歌送给我不该爱的人，你已经有主了。」寿星和另一半刚好出去买酒了。", "At a friend's birthday karaoke night, a dedication scrolls across the big screen: 'This one's for the person I shouldn't love. You're already taken.' The birthday friend and their partner have just stepped out for drinks."),
    roles: [
      role(t("寿星的闺蜜", "Birthday friend's bestie"), t("今晚的局是 TA 组的", "Organised tonight"), t("你给前任点了一首歌，希望没人注意到", "You requested a song for your ex and hoped nobody would notice")),
      role(t("老同学", "Old classmate"), t("一整晚都对着手机傻笑", "Has been smiling at their phone all night"), t("你在和一个刚认识的人聊天，聊得太开心，一首歌都没听进去", "You're texting someone you just met and haven't heard a single song")),
      role(t("同事", "Coworker"), t("第一次来这群朋友的局", "First time out with this group"), t("你用假名订的包厢，因为你还欠这家 KTV 的钱", "You booked the room under a fake name because you still owe this place money")),
    ],
    culprit: t("暗恋者", "The one with the forbidden crush"),
    culpritCard: t("留言是你点的。你暗恋寿星的另一半已经一年了。每首情歌都跟着唱，装作只是随便唱唱。", "You sent the dedication. You've had a crush on the birthday friend's partner for a year. Sing along to every love song like it means nothing."),
    ask: t("那条告白是谁点的？", "Who sent the dedication?"),
    twist: t("寿星的另一半拎着酒走进来，看了一眼屏幕：「这是谁点的？这首我来唱。」", "The birthday friend's partner walks in with the drinks, glances at the screen and says: 'Who requested this? I'll sing it.'"),
  },
  {
    id: "family-envelope-old-flame",
    kind: "family",
    level: "spicy",
    diff: "easy",
    title: t("礼金里的旧情", "A Generous Envelope from an Old Flame"),
    setup: t("婚宴快结束时，礼金箱里出现一个厚得吓人的红包，上面写着：「给我们本该有的人生。你知道我是谁。」新人正在台上跳第一支舞。", "As the wedding banquet winds down, the gift box turns up a shockingly thick red envelope marked: 'For the life we should have had. You know who I am.' The couple are on stage for their first dance."),
    roles: [
      role(t("收礼金的人", "Gift-box keeper"), t("一整晚都守着礼金箱", "Has guarded the gift box all night"), t("你一直把零头抹掉，硬币全拿去喂停车收费表了", "You've been rounding the totals down and feeding the coins into the parking meter")),
      role(t("婚礼摄影师", "Wedding photographer"), t("全场到处跑", "Has been everywhere tonight"), t("你拍某位客人的照片比拍新人还多，因为你暗恋 TA", "You've taken more photos of one guest you fancy than of the couple")),
      role(t("新郎的大学好友", "Groom's college friend"), t("本来要上台致辞", "Was supposed to give a speech"), t("你把致辞稿弄丢了，一直在餐巾纸上重写", "You lost your speech and have been rewriting it on a napkin")),
    ],
    culprit: t("新郎的前任", "The groom's ex"),
    culpritCard: t("你和新郎交往过三年，后来他才遇到新娘。那个红包是你的。今晚你要当全场最支持新人的客人。", "You dated the groom for three years before he met the bride. The envelope is yours. Tonight, be the most supportive guest in the room."),
    ask: t("谁是新郎的前任？", "Who's the groom's ex?"),
    twist: t("新娘走过来：「那个大红包是谁给的？太谢谢了，正好拿去度蜜月！」说完低头读了那行字。", "The bride comes over: 'Who gave us the big envelope? Thank you so much, it's paying for the honeymoon!' Then she reads the note."),
  },
  {
    id: "office-secret-santa-mugs",
    kind: "office",
    level: "spicy",
    diff: "easy",
    title: t("交换礼物里的情侣杯", "Matching Mugs from Secret Santa"),
    setup: t("公司圣诞节交换礼物，已婚的老板拆开礼物，是一对印着「我们」的情侣杯。老板笑着去拿蛋糕了，留下三个员工面面相觑。", "At the office Secret Santa, the boss, who is married, unwraps a pair of matching mugs printed with 'US'. The boss laughs and goes to get the cake, leaving three employees staring at each other."),
    roles: [
      role(t("行政", "Office admin"), t("负责采购和包装所有礼物", "Bought and wrapped all the gifts"), t("你也给自己的另一半买了同款情侣杯，现在就在你包里", "You bought the same mugs for your own partner, and they're in your bag right now")),
      role(t("新来的同事", "New hire"), t("才入职两周", "Started two weeks ago"), t("你一直偷偷溜出去面试别的公司", "You've been sneaking out for job interviews")),
      role(t("老员工", "Office veteran"), t("在公司待了十年", "Ten years at the company"), t("你帮别人代写了礼物卡片，现在想不起是替谁写的", "You wrote a gift tag for someone as a favour and can't remember who")),
    ],
    culprit: t("暗恋老板的人", "The boss's secret admirer"),
    culpritCard: t("情侣杯是你送的。从夏天的团建开始，你就喜欢上了已婚的老板。就说这是个玩笑礼物，笑得越大声越好。", "The mugs are from you. You've had feelings for the boss, who is married, since the summer party. Call it a joke gift and laugh louder than anyone."),
    ask: t("情侣杯是谁送的？", "Who gave the matching mugs?"),
    twist: t("老板的爱人拎着蛋糕来了，拿起一只杯子：「好可爱，这个『我们』是谁呀？」", "The boss's spouse arrives with the cake, picks up a mug and says: 'So cute. And who exactly is US?'"),
  },
  {
    id: "show-couple-account-single",
    kind: "show",
    level: "spicy",
    diff: "easy",
    title: t("情侣号发了单身动态", "Single, on the Couple's Account"),
    setup: t("百万粉丝的情侣博主正在直播，账号却突然发出一条动态：「想认识新朋友，私信我。」两位博主都在镜头前，后台只有三个工作人员。", "A couple with a million followers is live on camera when their joint account suddenly posts a story: 'Looking for someone new. DM me.' Both of them are on air. Only three staff are backstage."),
    roles: [
      role(t("经纪人", "Manager"), t("号称只有 TA 知道账号密码", "Supposedly the only one with the password"), t("你背着其中一位，在给另一位谈单飞的合同", "You've been negotiating a solo deal for one of them behind the other's back")),
      role(t("剪辑师", "Editor"), t("手机里存着所有素材", "Has all the footage on their phone"), t("你把两位博主的私人照片偷偷存到了自己手机里，说是「备份」", "You've saved the couple's private photos to your own phone, 'as a backup'")),
      role(t("造型师", "Stylist"), t("从来记不住任何密码", "Can never remember a password"), t("你把账号密码写在了手背上", "The account password is written on the back of your hand")),
    ],
    culprit: t("发错动态的人", "The account hijacker"),
    culpritCard: t("那条动态是你发的。你一直用情侣号私信一个你喜欢的人，结果把「私信」点成了「发布」。就说账号被盗了。", "You posted it. You've been using the couple's account to chat with someone you like, and you hit 'post' instead of 'send'. Blame hackers."),
    ask: t("谁用情侣号发了单身动态？", "Who posted from the couple's account?"),
    twist: t("私信像潮水一样涌进来，第一条就来自一个在场所有人都认识的人。", "DMs start flooding in, and the very first one is from someone everyone in this room knows."),
  },
  {
    id: "palace-portrait-mole",
    kind: "palace",
    level: "spicy",
    diff: "easy",
    title: t("画像上多了一颗痣", "One Mole Too Many"),
    setup: t("选秀前夜，最有希望入选的那位秀女，画像脸上被人添了一颗大黑痣。画像今晚就要呈给皇上。", "On the eve of the selection, the leading candidate's portrait has a large black mole painted on her face. The portraits go to the emperor tonight."),
    roles: [
      role(t("秀女", "Candidate"), t("也是今年的热门人选", "Another favourite this year"), t("你给画师塞了银子，让他把你画瘦一点", "You bribed the painter to make you look slimmer")),
      role(t("宫廷画师", "Court painter"), t("所有画像都出自 TA 手", "Painted every portrait"), t("你根本不会画眼睛，所有眼睛都是徒弟画的", "You can't paint eyes. Your apprentice did every one of them")),
      role(t("掌事姑姑", "Head maid"), t("负责看管画像", "Keeps the portraits under lock and key"), t("你一直把秀女们的小秘密卖给她们的家人", "You've been selling the candidates' secrets to their families")),
    ],
    culprit: t("添痣的人", "The mole painter"),
    culpritCard: t("那颗痣是你添的，为的是让她落选。是有人给了你好处，还是你自己有私心，由你决定。夸她漂亮要夸得比谁都起劲。", "You added the mole so she wouldn't be chosen. Whether someone paid you or you had your own reasons is up to you. Praise her beauty louder than anyone."),
    ask: t("谁在画像上添了痣？", "Who painted on the mole?"),
    twist: t("皇上看了画像，龙颜大悦：「这颗痣有福气！」下令明早之前，每位秀女的画像都要添上一颗。", "The emperor loves it: 'What a lucky mole!' Every candidate's portrait must have one by morning."),
  },

  // ---- spicy, hard, three actors
  {
    id: "crime-poker-night-ring",
    kind: "crime",
    level: "spicy",
    diff: "hard",
    title: t("牌桌上的求婚戒指", "The Ring in the Poker Pot"),
    setup: t("周五扑克夜，主人把明天求婚要用的钻戒押进了奖池，说那是「家里最安全的地方」，然后出门买冰块了。主人还没回来，戒指就不见了。", "At Friday poker night, the host tossed tomorrow's engagement ring into the pot, calling it 'the safest place in the house', then went out for ice. The host isn't back yet, and the ring is already gone."),
    roles: [
      role(t("一直在赢的人", "The big winner"), t("今晚赢光了所有人", "Has cleaned everyone out tonight"), t("你一整晚都在偷偷记牌", "You've been counting cards all night")),
      role(t("输光了的人", "The one who lost it all"), t("最后一把押上了车钥匙", "Bet their car keys on the last hand"), t("你押的那辆车还在还贷款，根本不全是你的", "The car you bet is still on a loan and isn't really yours to bet")),
      role(t("主人的老朋友", "Host's oldest friend"), t("认识主人二十年了", "Has known the host for twenty years"), t("你在和主人对象的弟弟偷偷约会，怕求婚之后就得见家长", "You're secretly dating the partner's brother and dread meeting the family once the proposal happens")),
    ],
    culprit: t("不想让求婚成功的人", "The one who can't let go"),
    culpritCard: t("戒指是你拿的，就藏在手机壳里。你暗恋主人很多年了，没法看着 TA 明天向别人求婚。第一个站出来悬赏找戒指。", "You took the ring. It's inside your phone case. You've been in love with the host for years and can't watch them propose to someone else tomorrow. Be the first to offer a reward for finding it."),
    ask: t("谁拿走了戒指？", "Who took the ring?"),
    twist: t("主人回来了，脸色很怪：「戒指先别找了。求婚取消。今晚发生了一件事，我改主意了。」", "The host comes back looking strange: 'Forget the ring. The proposal's off. Something happened tonight, and I've changed my mind.'"),
  },
  {
    id: "love-time-capsule-letter",
    kind: "love",
    level: "spicy",
    diff: "hard",
    title: t("时光胶囊里的情书", "A Love Letter in the Time Capsule"),
    setup: t("毕业十年同学会，大家挖出了当年埋下的时光胶囊，里面有一封写给班长的情书，只画了一颗心。班长已经结婚了，今晚还没到。", "At the ten-year class reunion, the time capsule comes up with a love letter to the class president, signed only with a heart. The president is married now, and hasn't arrived yet."),
    roles: [
      role(t("当年的学习委员", "Former study rep"), t("负责保管胶囊的位置图", "Kept the map of where the capsule was buried"), t("上周你帮忙挖胶囊时偷看过这封信，又封了回去", "You read the letter last week when you helped dig up the capsule, then sealed it back up")),
      role(t("当年的体育委员", "Former sports captain"), t("当年和班长形影不离", "Was inseparable from the president back then"), t("高二时你和班长偷偷谈过一个星期，从没告诉任何人", "You secretly dated the president for one week in grade eleven and never told a soul")),
      role(t("当年的文艺委员", "Former arts rep"), t("今晚负责主持", "Is hosting tonight"), t("你当年也写过一封情书给班上另一个人，怕它也在胶囊里", "You also wrote a love letter to someone in the class back then, and you're terrified it's in there too")),
    ],
    culprit: t("写情书的人", "The letter writer"),
    culpritCard: t("情书是你十年前写的，而且你到现在还是那份心意。班长的另一半今晚不在。拿这封信去调侃别人，好掩护自己。", "You wrote the letter ten years ago, and you still feel the same. The president's spouse isn't here tonight. Tease everyone else about it to cover yourself."),
    ask: t("情书是谁写的？", "Who wrote the love letter?"),
    twist: t("班长终于到了，手里拿着同一封信的复印件：「十年前我就收到过一份，一直想知道是谁写的。」", "The president finally arrives, holding a copy of the same letter. 'I got one of these ten years ago. I've always wanted to know who sent it.'"),
  },
  {
    id: "office-salary-sheet-leak",
    kind: "office",
    level: "spicy",
    diff: "hard",
    title: t("工资表泄露了", "The Salary Sheet Got Out"),
    setup: t("对手公司的猎头开出的条件，精确到组里每个人现在的工资。很明显，有人把工资表卖了出去。", "A rival company's recruiter is making offers that match everyone's current salary to the dollar. Someone on the team has clearly sold the salary sheet."),
    roles: [
      role(t("组长", "Team lead"), t("组里唯一能看到工资表的人", "The only one with access to the salary sheet"), t("你一直骗老板说手上有别家的 offer，靠这招涨了两次薪", "You've won two raises by telling the boss about offers you never had")),
      role(t("老员工", "Senior engineer"), t("最近总在请假", "Has been taking a lot of days off"), t("你一直在偷偷去那家对手公司面试", "You've been secretly interviewing at that very rival company")),
      role(t("新人", "Junior"), t("刚发现自己工资最低", "Just found out they're the lowest paid"), t("你看过工资表以后一直生闷气，还在背后说过大家坏话", "Ever since you saw the sheet, you've been sulking and badmouthing everyone behind their backs")),
    ],
    culprit: t("卖工资表的人", "The leaker"),
    culpritCard: t("工资表是你发给猎头的，换来对手公司一笔签约奖金，两个星期后你就去那边上班了。表现得最忠诚，提议大家签个「谁都不准走」的约定。", "You sent the salary sheet to the recruiter in exchange for a signing bonus at the rival company, and you start there in two weeks. Be the most loyal person in the room and propose a pact that nobody leaves."),
    ask: t("谁卖了工资表？", "Who sold the salary sheet?"),
    twist: t("猎头手一滑，把整个组拉进了一个群，群名叫「欢迎加入！」", "The recruiter accidentally adds the whole team to a group chat called 'Welcome aboard!'"),
  },
  {
    id: "palace-lantern-masked-dancer",
    kind: "palace",
    level: "spicy",
    diff: "hard",
    title: t("上元节的面具舞伴", "The Masked Dancer at the Lantern Festival"),
    setup: t("上元节面具舞会上，已有婚约的王爷和一位戴银面具的舞伴跳了一整夜。王爷的未婚妻天亮就要进宫，三位宫女被叫来问话。", "At the Lantern Festival masquerade, the betrothed prince danced all night with a partner in a silver mask. His fiancée arrives at dawn, and three palace maids are called in for questioning."),
    roles: [
      role(t("尚衣局宫女", "Wardrobe maid"), t("舞会上所有的面具都经过 TA 的手", "Handled every mask at the ball"), t("你戴的面具和那位舞伴的一模一样，是在同一个摊子买的", "Your mask is identical to the dancer's. You bought it at the same stall")),
      role(t("御花园宫女", "Garden maid"), t("说自己整晚都在看花灯", "Says she spent the night admiring the lanterns"), t("舞会时你偷偷溜出宫，去城里看烟花了", "During the ball you slipped out of the palace to watch the fireworks in town")),
      role(t("王爷身边的宫女", "Prince's maid"), t("负责替王爷传话", "Carries the prince's messages"), t("你一直替王爷和别人传纸条，每次都收钱", "You've been passing notes between the prince and someone else, for a fee")),
    ],
    culprit: t("面具舞伴", "The masked dancer"),
    culpritCard: t("那个戴银面具的人就是你。你从小就喜欢王爷。午夜时他送了你一支银簪，千万藏好，他的未婚妻马上就到。", "You were the dancer in the silver mask. You've loved the prince since you were children. At midnight he gave you a silver hairpin. Keep it hidden: his fiancée is almost here."),
    ask: t("谁是那位面具舞伴？", "Who was the masked dancer?"),
    twist: t("王爷宣布：谁能跳出他昨晚跳的那支舞，他就娶谁。说完就开始哼那段曲子。", "The prince announces he'll marry whoever can dance last night's steps, and starts humming the tune."),
  },
  // a monologue, and casts of four to eight
  ...CAST_SCENES,
  // set in one community's everyday life, for the tables that pick it
  ...GROUP_SCENES,
  // 辣 (Dec 2): soap-opera scandal for grown-ups, last so the scenes before keep their places
  ...HOT_SCENES,
];

/** A private rule for each actor on top of their card. */
export const TASKS: Record<DramaDiff, T[]> = {
  easy: [
    t("台词里说出『榴莲』", "Say the word 'durian'"),
    t("每句话结尾加一个『呢』", "End every sentence with 'you know'"),
    t("至少叹三次气", "Sigh at least three times"),
    t("夸一次别人的衣服", "Compliment someone's outfit once"),
    t("用手机当道具打一个电话", "Use your phone as a prop and take a call"),
    t("说一句英文（中文场）或一句中文（英文场）", "Slip in one line in the other language"),
    t("认真说一次“这事得从停车费说起”", "Say “It all started with the parking fee” with complete sincerity"),
    t("把一件随身物品当作重要证物展示", "Present something you’re carrying as crucial evidence"),
    t("用三种不同语气说同一个词", "Say the same word in three different tones"),
    t("至少一次郑重地叫出对方的角色名", "Address someone solemnly by their character’s name at least once"),
    t("说一句话前先做一个夸张的深呼吸", "Take an exaggerated deep breath before delivering a line"),
    t("把一件小事形容成家族大事", "Describe a tiny inconvenience as a family crisis"),
  ],
  hard: [
    t("全程不能说『我』", "Never say 'I'"),
    t("说话时一直摸自己的耳朵", "Keep touching your ear while you talk"),
    t("突然唱一句歌", "Burst into a line of song"),
    t("哭一次，要真的挤出眼泪", "Cry once, with real tears"),
    t("把一个人的名字叫错三次", "Get someone's name wrong three times"),
    t("用一句成语或谚语收尾", "Finish on a proverb"),
    t("先否认一件事，再用不同说法承认同一件事", "Deny something, then admit the same thing in different words"),
    t("把同一句台词分别说得像威胁和求情", "Deliver the same line once as a threat and once as a plea"),
    t("用一个问题回答三次不同的追问", "Answer three different accusations with a question each time"),
    t("把一段自我辩护说成产品发布会", "Deliver one defence of yourself as a product launch"),
    t("中途突然换成纪录片旁白，至少两句", "Switch into documentary narration for at least two lines"),
    t("让一句开场台词在结尾变成完全不同的意思", "Repeat an early line at the end so it means something completely different"),
  ],
};

/** 演技 PK: two actors say the same line in two different styles. */
export const PK_LINES: T[] = [
  t("这道菜是谁做的？", "Who made this?"),
  t("你终于来了。", "So you finally showed up."),
  t("我们分手吧。", "I think we should break up."),
  t("这个月的工资还没发。", "This month's pay still hasn't come in."),
  t("你看我今天有什么不一样？", "Notice anything different about me today?"),
  t("门没锁。", "The door was unlocked."),
  t("这把伞不是我的。", "That isn’t my umbrella."),
  t("你先别打开那个盒子。", "Don’t open that box yet."),
  t("停车费谁付？", "Who’s paying for parking?"),
  t("我只改了一个字。", "I changed one word."),
  t("请问这里有人坐吗？", "Is this seat taken?"),
  t("那张照片怎么还在？", "Why do you still have that photo?"),
  t("这不是我们说好的。", "This isn’t what we agreed."),
  t("最后一块留给谁？", "Who gets the last piece?"),
  t("你的麦克风还开着。", "Your microphone is still on."),
  t("好，现在轮到我了。", "All right. My turn."),
  t("你怎么现在才告诉我？", "Why are you only telling me now?"),
  t("这个红包是给我的吗？", "Is this present for me?"),
  t("我们还是做朋友吧。", "Let's just be friends."),
  t("你身上怎么有香水味？", "Why do you smell like perfume?"),
  t("这道题我会。", "I know this one."),
  t("今晚谁买单？", "Who's paying tonight?"),
  t("你看起来一点都没变。", "You haven't changed a bit."),
  t("我有一个秘密要告诉你。", "I have a secret to tell you."),
  t("别回头，有人在看我们。", "Don't turn around. Someone's watching us."),
  t("最后一个月饼是你吃的吗？", "Did you eat the last doughnut?"),
];

/**
 * 演技 PK: one way of saying a line, explained so that someone who has never acted can do it.
 *
 * `how` says what it is and what to do with your voice, face and hands, in words a ten-year-old
 * follows. `demo` is the everyday sentence `PK_DEMO` said that way. `see` is what to search for to
 * watch people doing it.
 *
 * The two languages are written for two audiences, not translated: the Chinese leans on what a
 * Chinese speaker grew up watching (琼瑶剧, 宫斗剧, 电视购物), the English on what an English speaker
 * did (soap operas, Snow White's queen, infomercials). A style's two names still mean the same
 * thing, because at a mixed table one phone shows the Chinese and the next the English.
 */
export type PkStyle = { s: T; level: DramaLevel; how: T; demo: T; see: T };

/** The everyday sentence every style's example says (no full stop: it sits inside a label). */
export const PK_DEMO: T = t("外面下雨了", "It's raining");

const style = (level: DramaLevel, s: T, how: T, demo: T, see: T): PkStyle => ({ s, level, how, demo, see });

export const PK_STYLES: PkStyle[] = [
  style(
    "all",
    t("刚失恋", "Just got dumped"),
    t("最喜欢的人刚跟你说了再见。声音又小又慢，说到一半吸一下鼻子，眼睛只看地上。", "The person you like most just said goodbye. Small, slow voice. Sniff halfway through and keep your eyes on the floor."),
    t("外面……下雨了。（吸鼻子）连老天都在替我哭。", "It's raining... (sniff) Of course it is. And he kept the umbrella."),
    t("失恋 哭戏 名场面", "heartbroken breakup scene acting"),
  ),
  style(
    "all",
    t("中了彩票", "Just won the lottery"),
    t("你刚发现自己中了大奖。先愣住两秒，然后越说越快、越说越大声，最后忍不住跳起来。", "You just found out you won millions. Freeze for two seconds, then get faster and louder until you can't help jumping."),
    t("外面下雨了？下吧下吧！今天全场的奶茶我请！", "It's raining? WHO CARES! Pizza for everyone! For the whole street!"),
    t("中大奖 现场 反应", "lottery winner reaction"),
  ),
  style(
    "all",
    t("被老板骂了", "Just got chewed out by the boss"),
    t("你刚被老板当着所有人的面批评，就像被老师点名罚站。低着头，声音发虚，说一句偷看一眼。", "You just got told off in front of everyone, like being sent to the principal's office. Head down, tiny careful voice, checking it's safe to speak."),
    t("外、外面下雨了……对不起，是我没看好天气，我马上改。", "It's, um... raining. Sorry. That's on me. I'll have it fixed by Monday."),
    t("被领导批评 小品 搞笑", "getting yelled at by the boss comedy sketch"),
  ),
  style(
    "all",
    t("刚睡醒", "Just woke up"),
    t("闹钟响了三遍你才爬起来。眼睛半睁，字都黏在一起，中间打一个大哈欠。", "The alarm went off three times and you're still not really awake. Eyes half shut, words stuck together, one giant yawn in the middle."),
    t("外面……（哈欠）……下雨了……让我再睡五分钟……", "'S raining... (huge yawn) ...five more minutes."),
    t("刚睡醒 说话 搞笑", "just woke up voice funny"),
  ),
  style(
    "all",
    t("琼瑶剧女主", "A soap-opera heroine"),
    t("琼瑶剧是很有名的老爱情电视剧，女主角碰到一点小事就哭得像天塌了。手捂胸口，眼泪汪汪，一句话要问三遍。", "Like the star of a daytime soap opera or a telenovela: the smallest thing is a tragedy. Gasp, hand on heart, turn away, then turn back with tears."),
    t("下雨了！你说，它为什么要下雨！你说啊！我不听，我不听，我不听！", "(gasp) It's raining. How could you... how COULD you... let it rain on me?"),
    t("琼瑶剧 哭戏 名场面", "soap opera overacting parody"),
  ),
  style(
    "all",
    t("新闻主播", "News anchor"),
    t("像晚上七点在电视上播新闻的人。坐直，脸上没有表情，每个字都清清楚楚，不快也不慢。", "Like the person reading the six o'clock news. Sit up straight, serious face, every word clear and even, a tiny pause before the big news."),
    t("观众朋友们，晚上好。今天的主要内容有：外面，下雨了。", "Good evening. Our top story tonight: it is raining. More on that after the break."),
    t("新闻主播 播音腔 模仿", "news anchor voice impression"),
  ),
  style(
    "all",
    t("霸道总裁", "An ice-cold billionaire boss"),
    t("网络小说里又有钱又神气的大老板：从来不商量，只下命令。下巴抬高，声音压低，说完就转身走。", "The rich, scary boss from a movie, who never asks and only gives orders, and never needs to raise their voice. Chin up, slow and quiet, then walk off."),
    t("外面下雨了。（停两秒）让它停。", "It's raining. (two-second stare) Have someone fix that."),
    t("霸道总裁 名场面", "scary boss movie scene"),
  ),
  style(
    "spicy",
    t("喝多了", "One drink too many"),
    t("你喝多了，还硬说自己没醉。说话拖长音，身子轻轻晃，把一件小事讲得特别认真。", "You've had one too many and insist you're totally fine. Stretch your words, sway a little, and be very, very sincere about nothing at all."),
    t("外——面——下雨了。我没醉！我跟你说，这个雨，它是我兄弟。", "Iiit's raining. No, listen. Listen. The rain... the rain gets me."),
    t("醉酒 演技 名场面", "actors playing tipsy funny scene"),
  ),
  style(
    "spicy",
    t("撩人", "Flirting hard"),
    t("像偶像剧里放电的主角。说话放慢，眼睛一直看着对方，说完挑一下眉毛。", "Like the smooth talker in a rom-com. Slow right down, hold eye contact one beat too long, and finish with a raised eyebrow."),
    t("外面下雨了……（靠近一点）你没带伞，我也没带，这不是巧了吗。", "It's raining... (lean in) and you forgot your umbrella. Funny. I only brought one."),
    t("偶像剧 撩人 名场面", "rom com flirting scene"),
  ),
  style(
    "all",
    t("努力忍住笑的法官", "A judge desperately holding back laughter"),
    t("你是最严肃的法官，可是刚看到一件特别好笑的事。板着脸，咬住嘴唇，肩膀偷偷发抖，差点笑出声又憋回去。", "You're the most serious judge in the land and you've just seen something hilarious. Stern face, bite your lip, shoulders shaking, nearly crack, pull it back."),
    t("本庭宣布：外面……噗……（清嗓子）外面下雨了。肃静！", "The court finds that it is... pfff... (clears throat) raining. Order! Order."),
    t("主持人 忍笑 名场面", "trying not to laugh on live tv"),
  ),
  style(
    "all",
    t("暴雨中还坚持优雅的宾客", "A party guest determined to look elegant in a downpour"),
    t("你穿着最漂亮的衣服去吃酒席，结果被大雨淋得湿透，还要装作一点事都没有。一直微笑，腰挺直，声音又甜又稳。", "You came to the garden party in your best outfit, you are soaked to the skin, and you will not admit anything is wrong. Fixed smile, straight back, sweet steady voice."),
    t("外面下雨了呢。（抹一把脸上的水）没事没事，这样……更凉快。", "It's raining. (wring out a sleeve, keep smiling) How refreshing. Lovely party."),
    t("淋雨 保持优雅 搞笑", "staying classy in the rain funny"),
  ),
  style(
    "all",
    t("把小事当世界末日的预言家", "A prophet treating a minor inconvenience as the apocalypse"),
    t("你是能看见未来的预言家，可你看见的都是很小很小的事，还说得像天要塌了。举起双手，眼睛瞪圆，声音越来越大。", "You can see the future, it's always something tiny, and you announce it like the end of the world. Arms up, eyes wide, voice rising."),
    t("我看见了！外面——下雨了！完了，全完了！阳台上的衣服，一件也逃不掉！", "I have SEEN it! It is RAINING! Doom! Doom upon the laundry on the line!"),
    t("小题大做 夸张 表演 搞笑", "the end is nigh comedy sketch"),
  ),
  style(
    "all",
    t("深夜推销神秘锅具的主持人", "A late-night host selling mysterious cookware"),
    t("像电视购物里卖东西的主持人。说话飞快，激动得不得了，举着一口看不见的锅，一直喊这个价钱有多划算。", "Like the host of a late-night TV infomercial. Talk fast, be far too excited, hold up an invisible pan and keep shouting about the amazing deal."),
    t("外面下雨了！别怕！这口神奇的锅，下雨也能炒菜！不要九九八，只要九十八！", "It's RAINING! But wait, there's more! This pan cooks in ANY weather! Call now!"),
    t("电视购物 名场面", "infomercial but wait there's more"),
  ),
  style(
    "all",
    t("刚发现自己一直没静音", "Someone who has just realised the mic was on"),
    t("上网课时你以为自己关了麦，说了一堆不该说的话，现在才发现大家全听见了。说到一半突然卡住，眼睛瞪大，声音越来越小。", "You thought you were on mute in the video call and said things you shouldn't have. Freeze mid-sentence, eyes wide, voice shrinking to nothing."),
    t("外面下雨了，这课好无聊啊，我……（僵住）……大家，都听得见吗？", "It's raining, and this meeting is so bor— (freeze) ...can everybody hear me?"),
    t("忘记静音 网课 社死", "forgot to mute zoom call fail"),
  ),
  style(
    "spicy",
    t("表面祝福前任，心里在算旧账", "Congratulating an ex while mentally tallying old debts"),
    t("你在恭喜以前的男朋友或女朋友，脸上笑得很甜，心里却在一条一条数他欠你的东西。笑容不动，牙齿咬紧，每个「恭喜」都说得特别重。", "You're congratulating your ex with the sweetest smile while secretly counting everything they still owe you. Smile fixed, teeth together, lean on every “so happy for you”."),
    t("外面下雨了，恭喜你们呀。（咬着牙笑）这把伞，还是我买的呢。", "It's raining! So happy for you both. (smile harder) Is that my umbrella?"),
    t("前任婚礼 祝福 名场面", "congratulating my ex awkward scene"),
  ),
  style(
    "spicy",
    t("刚发现自己才是备选方案", "Someone who has just realised they’re the backup plan"),
    t("你以为人家最想约的是你，刚刚才知道：是别人没空，才轮到你。先笑着，笑到一半慢慢僵住，最后小声重复一遍。", "You thought you were their first pick. You've just worked out you were the “everyone else was busy” pick. Start smiling, let it slowly fall, repeat the bad news quietly."),
    t("外面下雨了，所以你来找我……（笑容慢慢没了）哦，是因为他没空啊。", "It's raining, so you called me! ...Oh. (smile fades) Because she cancelled."),
    t("备胎 扎心 名场面", "realizing you were the second choice scene"),
  ),
  style(
    "spicy",
    t("宫斗赢了却必须装无辜", "A royal-court schemer who has won and must look innocent"),
    t("古装宫廷剧里，你刚用计把对手赶走，现在要装作什么都不知道。眼睛睁大，手帕捂嘴，声音软软的，嘴角却忍不住往上翘。", "At the royal court you just got your rival sent away, and now you have to look as if you know nothing about it. Big innocent eyes, hand on your chest, soft voice, and a smile that keeps escaping."),
    t("外面下雨了？哎呀，姐姐怎么偏偏今天被罚跪在院子里，真叫人心疼。", "It's raining? Oh no. And poor Lady Anne was told to wait outside. Whoever suggested that?"),
    t("宫斗剧 装无辜 名场面", "villain pretending to be innocent scene"),
  ),
  style(
    "all",
    t("第一次上台演讲，紧张到发抖", "Shaking through their first public speech"),
    t("你第一次站在全校同学面前讲话。手在抖，声音也在抖，老是忘词，说两个字就偷看一眼手心里的小抄。", "It's your very first speech in front of the whole school. Shaky hands, shaky voice, you keep losing your place and peeking at the notes on your palm."),
    t("大、大家好。外面……（看手心）……下、下雨了。谢谢大家。", "H-hello everyone. It's... (check hand) ...r-raining. Thank you. Can I sit down now?"),
    t("第一次上台 演讲 紧张 搞笑", "nervous first speech funny"),
  ),
  style(
    "all",
    t("武侠片里的大侠", "A kung fu movie hero"),
    t("武侠片里功夫最高的那个人。站得笔直，手背在身后，话很少，说得又慢又稳，说完抱拳，或者仰天大笑三声。", "The calm master from a kung fu film, like Master Shifu in Kung Fu Panda. Stand tall, hands behind your back, very few words, long pauses, and finish with a slow bow."),
    t("（看着窗外）下雨了。好雨。这位兄台，请！（抱拳）", "(look at the sky) It is raining. (long pause) The rain does not hurry. Neither do I."),
    t("武侠片 大侠 出场 名场面", "kung fu master wise scene"),
  ),
  style(
    "all",
    t("刚被求婚", "Just got proposed to"),
    t("你最喜欢的人刚刚单膝跪下，问你愿不愿意结婚。手捂着嘴，又哭又笑，话都说不完整，一个劲儿点头。", "The person you love just got down on one knee. Hands over your mouth, laughing and crying at once, can't finish a sentence, nodding like mad."),
    t("外面下雨了……我愿意！（又哭又笑）我愿意，我愿意！", "It's raining... oh my... yes! YES! (happy tears) A thousand times yes!"),
    t("求婚 现场 反应 感动", "surprise proposal reaction"),
  ),
  style(
    "all",
    t("幼儿园老师", "A kindergarten teacher"),
    t("像在跟三岁的小朋友说话。声音甜甜的，说得很慢，动作很大，不管什么事都要拍手夸一夸。", "Like talking to a room of three-year-olds. Sweet sing-song voice, nice and slow, big gestures, and a “good job” for absolutely everything."),
    t("小朋友们～外面下雨啦！小雨点来做客咯，我们一起说：你——好——呀！", "Ooh, friends, look! It's raining! Can everybody say “rain”? Goood job!"),
    t("幼儿园老师 说话 语气 模仿", "kindergarten teacher voice"),
  ),
  style(
    "all",
    t("宫斗剧里的皇后", "The queen in a royal court drama"),
    t("古装宫廷剧里管着整个后宫的人。坐得端端正正，说话又慢又轻，脸上带着笑，可是每句话都让人后背发凉。自己叫自己「本宫」。", "The queen who runs the palace, like the Evil Queen in Snow White. Sit very straight, speak slowly and softly, keep smiling, and make every polite word sound like a threat."),
    t("外面下雨了。（端起茶杯）本宫倒要看看，是谁，许它下的。", "It's raining. (sip of tea) How brave of the weather. Without asking me."),
    t("宫斗剧 皇后 名场面", "evil queen movie scene"),
  ),
  style(
    "all",
    t("第一次见对象的父母", "Meeting the partner's parents for the first time"),
    t("你第一次去男朋友或女朋友家吃饭，特别想让他爸妈喜欢你。坐得笔直，客气过头，每句话后面都加「叔叔阿姨」，还一直傻笑。", "First dinner with your partner's parents and you badly want them to like you. Sit too straight, be far too polite, laugh at nothing, compliment everything."),
    t("叔叔阿姨好！外面下雨了，您家这个雨……下得真好，真好。", "It's raining, sir. Ma'am. Lovely rain you have here. Did you make it yourselves?"),
    t("第一次见家长 紧张 搞笑", "meeting the parents awkward dinner scene"),
  ),
  style(
    "spicy",
    t("偷偷搞暧昧被当场抓包", "Caught flirting with someone they shouldn't"),
    t("你正偷偷跟别人说甜言蜜语，一回头，你的对象就站在后面。吓一大跳，说话结巴，拼命解释，越解释越乱。", "You were whispering sweet things to someone, turned around, and your partner was standing right there. Jump, stammer, explain far too much, make it worse."),
    t("外、外面下雨了！我们就是在聊……聊天气！真的！你听我解释！", "It's raining! We were just... talking about the rain! The weather! I can explain!"),
    t("被抓包 名场面 电视剧", "caught red handed sitcom scene"),
  ),
  style(
    "spicy",
    t("同时约了两个人，两人刚好撞上", "Double-booked two dates, who've just met each other"),
    t("你同一天约了两个人，结果他们在门口碰上了，现在一起盯着你。左边看一眼，右边看一眼，对两边说的话还不能一样，急得直冒汗。", "You made two dates for the same night and they've just met at the door. Both are staring at you. Look left, look right, tell each one a different story, sweat."),
    t("外面下雨了！（对左边）所以我叫表妹来送伞，（对右边）……这位，也是表妹。", "It's raining! (to the left) So my cousin dropped by. (to the right) This is... also my cousin."),
    t("修罗场 名场面", "two dates same night sitcom scene"),
  ),
  // ---- 辣 (Dec 2): a 辣 duel deals two of the spicy styles
  style(
    "spicy",
    t("霸总壁咚", "The CEO wall pin"),
    t("一只手撑在墙上，低头靠近，声音压得很低，嘴角带一点坏笑。", "One hand on the wall, lean in close, voice low, a crooked half-smile."),
    t("外面下雨了。女人，今晚你哪儿也别想去。", "It's raining. You're not going anywhere tonight."),
    t("霸道总裁 壁咚 名场面", "CEO wall pin drama scene"),
  ),
  style(
    "spicy",
    t("捉奸在场", "Catching them at it"),
    t("推开门的那一刻愣住，倒吸一口凉气，然后手指发抖地指着对方，声音越说越尖。", "Freeze as the door swings open, gasp, then point with a shaking finger, your voice climbing higher and higher."),
    t("外面下雨了……你们，你们居然躲在我的伞底下！", "It's raining... and you two... you're under MY umbrella?!"),
    t("捉奸 名场面", "soap opera caught cheating scene"),
  ),
  style(
    "spicy",
    t("婚礼上喊「我反对」", "Objecting at the wedding"),
    t("气喘吁吁地冲进来，扶着门框，一个字一个字地喊出来，喊完全场安静。", "Burst in out of breath, grab the door frame and shout it one word at a time. Then let the silence land."),
    t("我反对！因为……外面下雨了！", "I object! Because... it's raining!"),
    t("婚礼 我反对 抢婚 名场面", "wedding objection scene I object"),
  ),
  style(
    "spicy",
    t("喝醉了给前任打电话", "Drunk-dialling the ex"),
    t("口齿不清，声音忽高忽低，说到一半突然哭，哭完又突然笑。", "Slurring, loud then soft, crying halfway through and then suddenly laughing."),
    t("喂？是我……外面下雨了……你说过下雨天要给我送伞的……你说过的！", "Hey... it's me... it's raining... you said you'd always bring me an umbrella... you SAID!"),
    t("喝醉 给前任打电话", "drunk call to ex scene"),
  ),
  style(
    "spicy",
    t("恋综的心动独白", "The dating-show confessional"),
    t("侧身对着镜头，咬着嘴唇，眼神躲闪，像在说一个只有观众能听的秘密。", "Side-on to the camera, biting your lip, eyes darting, like a secret only the viewers get to hear."),
    t("外面下雨了。他把外套给了我……我觉得，那不只是一件外套。", "It's raining. He gave me his jacket... and I don't think it's just a jacket."),
    t("恋综 心动独白", "dating show confessional"),
  ),
  style(
    "spicy",
    t("绿茶式示弱", "The poor little innocent"),
    t("声音又软又小，眼睛眨得很慢，一边道歉，一边轻轻把锅甩给别人。", "Soft, tiny voice, slow blinks, apologising while quietly pinning it on someone else."),
    t("外面下雨了……哥哥你不用送我的，姐姐知道了会不会生气呀？", "It's raining... oh, you don't have to drive me. Won't your girlfriend mind?"),
    t("绿茶 名场面", "pick me girl skit"),
  ),
  style(
    "spicy",
    t("拆开亲子鉴定", "Opening the paternity test"),
    t("双手发抖地展开报告，看一眼，再看一眼，最后崩溃地喊出来。", "Unfold the results with shaking hands. Read. Read again. Then fall apart."),
    t("外面下雨了……可这份报告，比外面的雨还冷！", "It's raining... but these results are colder than the rain!"),
    t("亲子鉴定 结果 名场面", "paternity test results soap opera"),
  ),
  style(
    "spicy",
    t("第二天早上醒来", "The morning after"),
    t("慢慢睁开眼，环顾四周，发现这不是自己家，然后假装非常镇定。", "Open your eyes slowly, look around, realise this is not your place, and act extremely calm."),
    t("外面下雨了……这不是我家。这件衬衫，是谁的？", "It's raining... this isn't my place. Whose shirt is this?"),
    t("醉酒醒来 陌生房间 名场面", "waking up in a stranger's apartment comedy scene"),
  ),
];

/** The style a card or a cast list names (found by its Chinese name, the same on every phone). */
export function pkStyle(name: T | null | undefined): PkStyle | undefined {
  return name ? PK_STYLES.find((x) => x.s.zh === name.zh) : undefined;
}

/**
 * Where to watch people doing a style: a video search (bilibili in Chinese, YouTube in English),
 * so the link can't go dead the way one video's address does.
 */
export function pkSeeUrl(lang: "zh" | "en", query: string) {
  return lang === "zh" ? `https://search.bilibili.com/all?keyword=${encodeURIComponent(query)}` : `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`;
}

/** When the table plays for exercise or pranks instead of drinks. */
export const PENALTIES: { move: Record<DramaDiff, T[]>; prank: Record<DramaLevel, T[]> } = {
  move: {
    easy: [t("10 个深蹲", "10 squats"), t("10 个开合跳", "10 jumping jacks"), t("平板支撑 20 秒", "Plank for 20 seconds"), t("5 个俯卧撑", "5 push-ups"), t("原地踏步 20 秒", "March on the spot for 20 seconds"), t("左右侧步各 5 次", "Take five side steps each way"), t("提踵 10 次", "Do 10 calf raises"), t("肩膀向前、向后各绕 5 圈", "Roll your shoulders five times forward and five times back")],
    hard: [t("20 个深蹲", "20 squats"), t("15 个俯卧撑", "15 push-ups"), t("平板支撑 45 秒", "Plank for 45 seconds"), t("30 个开合跳", "30 jumping jacks"), t("原地高抬腿 30 秒", "March with high knees for 30 seconds"), t("靠墙静蹲 30 秒", "Hold a wall sit for 30 seconds"), t("提踵 25 次", "Do 25 calf raises"), t("左右侧步各 15 次", "Take 15 side steps each way")],
  },
  prank: {
    all: [
      t("用撒娇的语气对每个人说『人家错了嘛』", "Tell everyone 'I'm so sorry' in your cutest voice"),
      t("学一种动物叫三声", "Do three animal noises"),
      t("给左边的人捶背 30 秒", "Give the person on your left a 30-second shoulder rub"),
      t("用播音腔念一遍自己的微信签名", "Read your status message like a news anchor"),
      t("给一把空椅子颁发最佳配角奖", "Present an empty chair with the best supporting actor award"),
      t("用宫廷口吻宣布下一位可以喝水了", "Announce in royal court style that the next person may have some water"),
      t("为桌上一件物品做 15 秒夸张广告", "Give a 15-second dramatic sales pitch for an object on the table"),
      t("面向想象中的镜头谢幕三次，每次换一种表情", "Take three bows to an imaginary camera, with a different expression each time"),
    ],
    // 辣 (Dec 2): flirty and embarrassing, in the room and over in half a minute; no phones, no messages, no touching
    spicy: [
      t("对右边的人深情告白一句", "Make a heartfelt confession to the person on your right"),
      t("用最撩人的语气，念三道外卖菜单上的菜", "Read three dishes off a takeout menu in your most seductive voice"),
      t("给左边的人想一句土味情话，深情地念出来", "Come up with a cheesy pickup line for the person on your left and deliver it with feeling"),
      t("演 15 秒：和新欢约会，前任刚好走进来", "Act out 15 seconds: on a date with someone new when your ex walks in"),
      t("对着空气来一个霸总壁咚，台词自己想", "Pin thin air to the wall like a drama CEO, with a line of your own"),
      t("娇羞地说三遍「讨厌啦，人家不是那种人」", "Say “Stop it, I'm not that kind of person” three times, all coy"),
      t("选在场一个人，用相亲节目主持人的语气夸 TA 15 秒", "Pick someone here and sell them for 15 seconds like a dating-show host"),
      t("演 10 秒：出轨被抓，手机偏偏没电了", "Act out 10 seconds of getting caught cheating, just as your phone dies"),
      t("深情地盯着右边的人 10 秒，不许笑", "Gaze into the eyes of the person on your right for 10 seconds. No laughing"),
      t("用最妖娆的姿势走一圈，走到门口回头抛个媚眼", "Strut once around the room, full diva, and wink over your shoulder at the door"),
      t("用前任的口吻，给自己念一条深夜语音", "In your ex's voice, read out a late-night voice message to yourself"),
      t("来一段恋综心动独白：「今晚我心动的是……」，然后指向一个杯子", "Do a dating-show confessional, “Tonight my heart beats for...”, then point at a cup"),
      t("用撒娇的语气解释，为什么你的口红印在别人的杯子上", "In your sweetest voice, explain why your lipstick is on someone else's glass"),
      t("冲进一场想象中的婚礼，大喊「我反对」", "Burst into an imaginary wedding and shout “I object!”"),
    ],
  },
};

/**
 * For scenes players write: a secret for a role they left blank, and a twist when they gave
 * none. Each one fits any character in any scene, and makes them look a little guilty.
 */
export const ANY_SECRETS: T[] = [
  t("你刚才偷偷吃了最后一块点心，嘴角可能还有渣", "You just ate the last snack when nobody was looking. There may still be crumbs on your face"),
  t("你手机里有一条不能给人看的消息，其实是你在偷偷准备一个惊喜", "There's a message on your phone nobody can see. It's a surprise you're secretly planning"),
  t("你今天迟到了半小时，一直在装作早就到了", "You were half an hour late today and have been pretending you were here all along"),
  t("你上周借了在场一个人的钱，到现在还没还", "You borrowed money from someone here last week and still haven't paid it back"),
  t("你刚才在门外偷听了一段对话，现在心虚得很", "You were listening at the door a minute ago, and you feel very guilty about it"),
  t("你弄坏了一件挺贵的东西，藏起来了还没说", "You broke something expensive and hid it. Nobody knows yet"),
  t("你身上这套衣服是借来的，吊牌还没剪", "Your outfit is borrowed and the tags are still on"),
  t("你偷偷看过别人的手机，看到了不该看的东西", "You peeked at someone's phone and saw something you shouldn't have"),
  t("你暗恋在场的某个人，一说到感情就脸红", "You have a crush on someone here, and you blush whenever love comes up"),
  t("你刚刚撒了一个小谎，说自己在加班", "You just told a little lie about working late"),
  t("你拿错了别人的东西，还不知道是谁的", "You picked up something that isn't yours and still don't know whose it is"),
  t("你根本不记得今天是什么日子，一直在跟着别人附和", "You have no idea what today is about and have just been agreeing with everyone"),
  t("你用小号在网上吐槽过在场的某个人", "You once posted a rant about someone here from a secret account"),
  t("你把别人送你的礼物转送了，送你的人就在这里", "You regifted a present, and the person who gave it to you is right here"),
  t("你早就把群聊设成了免打扰，根本不知道最近发生了什么", "You muted the group chat ages ago and have no idea what's been going on"),
  t("你兜里有一张绝对不能让人看见的收据", "There's a receipt in your pocket that nobody can ever see"),
];

export const ANY_TWISTS: T[] = [
  t("灯突然灭了五秒，再亮的时候，桌上多了一张纸条：『我知道是你』", "The lights go out for five seconds. When they come back, there's a note on the table: 'I know it was you.'"),
  t("有人的手机响了，铃声是一首情歌，来电显示『宝贝』", "Someone's phone rings with a love song. The caller ID says 'Babe'."),
  t("门口来了一位不速之客，说自己刚才什么都看见了", "An unexpected visitor turns up at the door, saying they saw everything."),
  t("所有人同时收到一条匿名短信：『你们当中还有一个秘密没说』", "Everyone gets the same anonymous text: 'One of you is still hiding something.'"),
  t("监控录像找到了，可惜只拍到了一只手，手上戴着一枚戒指", "The security footage turns up, but it only shows a hand wearing a ring."),
  t("有人从垃圾桶里翻出了一样关键证物", "Someone digs a crucial piece of evidence out of the bin."),
  t("一位长辈打来电话，说今天的事他早就知道了", "An older relative calls: they've known about all of this for ages."),
  t("保安来敲门，要每个人说出自己十分钟前在哪", "Security knocks and wants everyone to say where they were ten minutes ago."),
  t("大家发现：刚才的录音笔一直开着", "Everyone realises the voice recorder has been running the whole time."),
  t("一张旧照片从书里掉了出来，照片背面写着今天的日期", "An old photo falls out of a book. Today's date is written on the back."),
];

/**
 * 台下喊一嗓子: the moods the audience can call out for one actor mid-scene (improv's emotional
 * rollercoaster). The actor plays on in it for the next twenty seconds or so.
 */
export const MOODS: T[] = [
  t("哭着演", "In tears"),
  t("憋不住笑", "Can't stop laughing"),
  t("突然暴怒", "Suddenly furious"),
  t("害羞到不行", "Painfully shy"),
  t("吓坏了", "Terrified"),
  t("深情款款", "Madly in love"),
  t("喝高了", "Tipsy"),
  t("慢动作", "Slow motion"),
];

/**
 * 弹幕: the lines someone watching can send flying across the stage (a set list, so nothing rude
 * reaches the big screen). Short, so one reads at a glance as it flies past.
 */
export const SAYS: T[] = [
  t("好！", "Bravo!"),
  t("演技炸裂", "Acting on fire"),
  t("奥斯卡欠你一座小金人", "Give them the Oscar"),
  t("这段能进预告片", "Trailer material"),
  t("眼神戏满分", "Those eyes!"),
  t("台词功底了得", "What a delivery"),
  t("前方高能", "Big moment coming"),
  t("剧情反转了", "Plot twist!"),
  t("就是你！", "It's you!"),
  t("我不信！", "I don't buy it!"),
  t("坏人藏不住了", "Culprit's showing"),
  t("尬住了", "So awkward"),
  t("笑死", "I'm dying"),
  t("绷不住了", "Can't keep a straight face"),
  t("心疼主角", "Poor thing"),
  t("你在演我？", "Are you playing me?"),
  t("编剧出来挨打", "Who wrote this?!"),
  t("再来一遍！", "Encore!"),
];

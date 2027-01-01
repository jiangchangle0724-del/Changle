/**
 * What a question says. It is read from left to right, the longest thing first: a name in the person's own book, a time
 * (when.ts), an amount (query.ts), a kind of spending in everyday words, or a word that says what is asked. What is
 * left over is kept, and said: a stray word could turn a question round or narrow it, so it is never dropped in silence.
 * Everything is matched here, on this device; there is no model and nothing is looked up.
 */
import { daysBetween, type Day } from "../core/dates";
import { haystack } from "../core/classify";
import { isETransfer } from "../core/how";
import type { AccountKind } from "../core/model";
import { fold } from "../core/text";
import type { Store } from "../vault/sync";
import { feastAt, yearBefore } from "./feasts";
import { onceFor } from "./once";
import { amountAt, queryIndex, within, type Index } from "./query";
import { DICTIONARY, ZH_NAMES } from "./shops";
import { plainly } from "./simplified";
import type { Shown } from "./transactions";
import { before, covers, endAt, NUMBER, unitOf, whenAt, type When } from "./when";

export type Word =
  // where things stand
  | "have" | "held" | "owe" | "left" | "afford" | "kept" | "budget" | "goal" | "bills" | "next" | "payday" | "when" | "regular"
  // how they will stand: 「会有多少」, 「够不够」, 「付完账单以后」, 「还卡」
  | "will" | "enough" | "after" | "repay"
  // what is asked of the lines
  | "total" | "count" | "average" | "daily" | "weekly" | "monthly" | "yearly" | "trend" | "compare" | "more" | "extreme" | "least" | "month" | "merchant"
  | "which" | "forecast" | "list" | "where" | "what" | "why" | "often" | "latest" | "line" | "top" | "earned" | "spent"
  // 「哪天花得最多」, 「多久去一次」, 「占多少」, 「涨价了吗」, 「第一次」, 「总结一下」
  | "topday" | "every" | "share" | "rise" | "first" | "sum"
  | "help" | "not" | "outside" | "join" | "filler";

/** Sent to somebody, or by somebody, as an e-transfer; paid in cash; paid in another currency. */
export type LinesOf = "sent" | "received" | "cash" | "foreign";
export type PartKind = "time" | "amount" | "category" | "account" | "kind" | "merchant" | "rest";
/** One thing a question names, from `at` to `end` in it. */
export type Part = {
  at: number; end: number; kind: PartKind; text: string;
  /** Left out rather than asked about ("除了房租"). */
  not?: boolean;
  when?: When;
  /** The day is the last of a month or of a year, and was said so ("上个月底"). */
  last?: boolean;
  /** The two ends of an amount as they were typed; the same when it is one amount. */
  amount?: { from?: string; to?: string; open?: boolean };
  /** A category's own id, or several. */
  ids?: string[];
  /** Lines it names, one by one: a merchant's, or a thing's ("咖啡"). A name nobody here has paid has none. */
  lines?: ReadonlySet<string>;
  /** A thing that is bought rather than a shop it is bought at. */
  thing?: boolean;
  /** Lines of a kind that their wording alone does not tell (`OF`), which has a name of its own. */
  of?: LinesOf;
  accounts?: ReadonlySet<string>;
  accountKind?: AccountKind;
  /** The search's own word for a kind of line ("订阅"). */
  search?: string;
};
export type Asked = {
  text: string;
  parts: Part[];
  /** Each word that was said, with the first match of it (a number in it, say). */
  words: Map<Word, RegExpExecArray>;
};

// ---- the words, longest first wherever two begin at the same place. A small letter or simplified character is meant for
// either; 「使咗几多」 and the like are how it is said in Cantonese.
const HOW_MUCH = "(?:多少|几多)", COUNT = ` ?(${NUMBER}) ?`;
const SAID: readonly [Word, RegExp][] = [
  ["have", new RegExp(`^(?:(?:还|仲)?(?:有|剩下?|存有)${HOW_MUCH}(?:存款|积蓄|资产|现金|余额|钱)(?! ?(?:能|可以|可|好))|(?:账户|银行|户头|卡里?)?的?余额|净资产|总资产|身家|家底|存款|积蓄)`)],
  ["have", /^(?:how much (?:money |cash |savings )?(?:do i|did i|have i|i) (?:currently |still |now )?(?:have|got)(?: got)?(?: saved(?: up)?)?(?! (?:left|to|coming))|(?:(?:bank|account|current|total) )*balances?|net ?worth|what(?:'s| is| are| am i) (?:my )?(?:total )?(?:worth|assets|savings(?! rate))|(?:total )?assets)/],
  ["held", /^(?:(?:银行|账户|户头|卡|手|口袋|存折)(?:里|上|中)面?|账上|手头|账户|户头|in (?:the |my )?(?:bank|accounts?)(?: account)?)/],
  ["owe", new RegExp(`^(?:(?:还|一共|总共|到底)?欠(?:了|着|下)?(?:银行|信用卡|卡)?的?${HOW_MUCH}?(?:钱|债|款)?|负债|欠款|债务|卡债|要还款?的?${HOW_MUCH}?钱?|(?:still )?ow(?:e|ed|ing)(?: on)?|(?:in )?debts?)`)],
  ["will", new RegExp(`^(?:(?:还|仲)?(?:会|将)(?:还|仲)?(?:有|剩下?|存有)${HOW_MUCH}?(?:存款|积蓄|资产|现金|余额|钱)?|how much (?:money |cash )?(?:will|would) (?:(?:i|we|there) )?(?:still |probably )?(?:have|be)(?: (?:got|left))?|will my (?:bank |account |chequing |checking )?balance be|(?:projected|expected|estimated|predicted|future) balance)`)],
  ["enough", /^(?:钱?(?:能|可以|够|足够)(?:不够)?(?:撑|熬|用|花|坚持)(?:得|不)?到|(?:还|钱|余额|账户|户头)*(?:够不够|足够|不够|够)(?:钱|余额)?(?:来|用来)?(?:付|交|还(?!卡|信用卡)|扣|给|缴)?(?:得起|掉|完|清)?|(?:撑|熬)(?:得|不)?(?:到|住|过)|(?:会不会|会|要|快)?(?:透支|没钱了?|见底))/],
  ["enough", /^(?:(?:(?:do|will|would|did|have) i|is there|i)(?: still)?(?: have| be| got)? )?enough(?: (?:money|cash|funds|left))*(?: in (?:my|the) (?:account|bank))?(?: (?:(?:to )?(?:pay|cover|last|make it)|for))?|^(?:(?:can|could|will) i )?make it(?: (?:to|until|till|through))?|^(?:will )?(?:my|the) money last(?: me)?(?: (?:to|until|till|through))?|^(?:(?:will|would|am|could) (?:i|my account|it) )?(?:going to |gonna )?(?:run(?:ning)? out(?: of (?:money|cash|funds))?|(?:be |get |go |going )?(?:overdrawn|negative|below zero|broke|short))|^(?:can|could|will) i (?:still )?(?:pay|cover)/],
  ["after", /^(?:(?:付|交|扣|还|缴)(?:完|掉|清)了?(?:所有|全部|这些)?的?|(?:之|以)?后面?|after(?: (?:i|we|i've))?(?: (?:pay(?:ing)?|paid|covering|settling))?(?: off| for)?(?: all)?(?: of)?(?: (?:my|the))?)/],
  ["repay", /^(?:还款(?:日期?)?|(?:还|付)(?:上|清|掉)?(?:信用卡|卡)(?:账单|的?钱|费)?|(?:credit )?card (?:re)?(?:payment|bill)s?|pay(?:ing)?(?: off)? (?:my |the )?(?:credit )?cards?)/],
  ["left", new RegExp(`^(?:(?:还|仲)?(?:能|可以|可)(?:再|继续|安心)?(?:花|用|使)${HOW_MUCH}?钱?|(?:还|仲)?(?:剩余|剩下|剩|余下)${HOW_MUCH}?钱?(?:(?:能|可以|可)(?:花|用|使))?|有${HOW_MUCH}钱?(?:能|可以|可|好)(?:花|用|使)|钱?够(?:不够)?(?:花|用|使)|闲钱|余钱|零花钱)`)],
  ["left", /^(?:(?:(?:can|could|may) i|i can)(?: still| safely)? (?:spend|use)|(?:is |do i have |have i got |i have |i've got )?left(?: to spend)?|(?:safe |still |remaining )?to spend|remain(?:s|ing)|spending money)/],
  ["afford", /^(?:(?:能不能|可不可以|能|可以|够钱)再?(?:买|付|换)(?:得起)?|(?:买|花|付|负担|承担|承受)(?:得|的|不)起|(?:(?:can|could) i )?(?:still |really |actually )?afford(?: to (?:buy|spend|pay))?|can i (?:still |really )?(?:buy|get))/],
  ["kept", new RegExp(`^(?:(?:存|攒|省|留|剩)(?:了|下来|下了|下|到)${HOW_MUCH}?钱?|(?:能|可以|会)?(?:存|攒)下?${HOW_MUCH}?钱|(?:能|可以|会)?(?:存|攒|省)下?来?了?${HOW_MUCH}钱?|结余|净收入|净存|盈余|收支|(?:储蓄|存款|存钱|攒钱)率|入不敷出|月光)`)],
  ["kept", /^(?:(?:did i |have i |do i |can i |could i |will i )?sav(?:e|ed|ing)(?: up)?(?: any(?:thing)?)?|savings rate|net (?:income|savings|cash)|cash ?flow|left over|(?:put|set) (?:away|aside|by)|(?:did i |have i )?ke(?:pt|ep))/],
  ["budget", /^(?:超?了?预算内?(?:超(?:了|出|支)*)?(?:没有|没)?|超(?:了|出|支)+(?:没有|没)?|(?:over |on |under )?budgets?|overspen(?:d|t|ding))/],
  ["goal", new RegExp(`^(?:(?:存钱|储蓄|攒钱|存款)?目标|离目标|还差${HOW_MUCH}?钱?|(?:存|攒)到(?:哪里|哪儿|哪|哪一步)了?|(?:savings? )?goals?|how close(?: am i)?(?: to)?|(?:什么时候|啥时候|几时|(?:还(?:要)?)?多久)(?:才|就)?能?(?:存|攒)(?:够|到|满|完)(?:钱|目标)?)`)],
  ["bills", /^(?:账单|(?:要|该|待|会|需要|得|将)(?:付|交|扣|缴|给)(?:的|款|钱)*|扣款|bills?|payments? due|due(?: dates?)?|(?:(?:do i |i )?(?:have|need|got) )?to pay|(?:do i |i )?(?:have|need) to pay)/],
  ["next", new RegExp(`^(?:接下来|之后|往后|后面|即将|快要|马上|将来|下一?(?:次|回|笔)|未来(?:${COUNT}(天|日|周|个?星期|个?月))?|过几天|(?:大?后|明)天|明日|听日|下一?个?(月|周|星期|礼拜)|快到期?)`)],
  ["next", /^(?:coming(?: up)?|upcoming|(?:in the |over the )?next(?: (?:(\d{1,3}|two|three|four|six|few|couple of) )?(month|week|day)s?)?|soon|ahead|(?:the )?(?:day after )?tomorrow|later(?: this month)?|(?:still )?to come)/],
  ["payday", /^(?:(?:发|出|领|到)(?:工资|薪水?|粮|人工)(?:(?:之|以)?前)?|(?:工资|薪水|人工)(?:什么时候|啥时候|几时|几号|哪天)?(?:会|才|能)?(?:到账?|来|发|进账?|出)|发薪日?(?:(?:之|以)?前)?|(?:(?:before |until |till )(?:my )?(?:next )?|my next )pay ?(?:days?|che(?:que|ck))|(?:before |until |till )?(?:do i |will i |i )?(?:get|getting|be|being) paid|pay ?days?|next pay(?:ment)?(?: ?che(?:que|ck))?|pay ?che(?:que|ck)s?(?: (?:come|coming|arrive|land))?)/],
  // (the day with the most of it, before 「哪天」 is one that is still to come; and how long from one time to the next)
  ["topday", /^(?:最(?:多|贵|高|大|少|低|小|便宜|省)的?(?:那|这)?一天(?:是?哪(?:一)?天)?|哪(?:一)?天(?=.*最)|(?:the )?(?:biggest|largest|highest|most expensive|priciest|cheapest|lowest|smallest)(?: spending)? day|(?:which|what) day(?=.*\b(?:most|least)\b))/],
  ["every", /^(?:(?:每隔?)?多久(?=.{0,8}一[次回趟])|how often|how frequently)/],
  ["first", /^(?:第一(?:次|笔|回|单)|最早(?:的|是|一次|一笔)*|(?:the |my )?(?:very )?first(?: (?:time|purchase|visit|payment|charge|order|transaction))?|since when|(?:从|是)?(?:什么时候|啥时候|几时|哪天)(?:开始|起)的?|when did i (?:first|start)(?: (?:going|shopping|paying|using|buying|go|shop|pay|use|buy))?(?: (?:to|at|for))?)/],
  ["when", /^(?:是?(?:什么时候|啥时候|几时|几号|哪天)(?:会|要|该|再|才)?(?:扣|交|付|到期)?(?:款|钱)?|多久(?:以后|之后)?|几天后|还有几天|when(?:'s| is| will| do| does| did)?|what (?:day|date)|how (?:long|soon)(?: until| till)?|how many days(?: until| till)?)/],
  ["regular", /^(?:还在(?:扣|付|交|收费)(?:钱|款|费)*|still (?:being )?(?:charg(?:ing|ed)|paying|active|subscribed)|(?:定期|自动|固定|每个?月)都?(?:要|会)?(?:扣|付|交)(?:的|款|钱|费)*|(?:定期|固定)(?:支出|开支|开销|花销|费用|付款|扣款)|recurring(?: (?:charges?|payments?|bills?|costs?|expenses?))?|regular (?:charges?|payments?|bills?)|fixed (?:costs?|expenses?|bills?)|auto ?pay(?:ments?)?)/],
  ["where", /^(?:(?:花|用|去|跑|流)(?:到|在|去)?了?哪(?:里|儿|去|些(?:地方|方面|东西|上面)?|个?地方|方面)*去?了?|(?:花|用)在什么(?:地方|上面|上|方面|东西)|哪(?:一|个|些|几)*(?:类|种|分类|类别|方面|项)(?:的?(?:支出|消费|开销|花销|东西))?|分类明细|支出结构|构成|大头|边度)/],
  ["share", /^(?:占(?:了)?(?:比|多少|几成|多大(?:的?比例)?)?|(?:的)?(?:百分之|百分比|比例|几成)(?:多少|几)?|(?:what |which )?(?:percent(?:age)?|share|proportion|fraction)(?: of)?|how (?:big|large) a (?:part|share) of|how much of my (?:spending|income|pay|salary|money)(?= (?:is|are|was|were|goes|went|did)\b))/],
  ["rise", /^(?:(?:加|涨)薪了?|加(?=工资)|涨(?:价|钱|了|过)*(?:没有|没)?(?:多少|几多)?|变贵了?|(?:go|gone|going|went|goes) up(?: in price)?|increas(?:es?|ed|ing)|(?:got|gotten|gets?|getting|becom(?:es?|ing)|became) (?:more expensive|pricier)|(?:(?:got|gets?|gotten) )?a raise|rais(?:es?|ed)|price (?:hike|increase)s?)/],
  ["sum", /^(?:总结(?:一下)?|小结(?:一下)?|概况|概览|表现(?:怎么样|如何|怎样)?|(?:give me )?(?:an? |the )?(?:summary|overview|recap)(?: of)?|summari[sz]e|sum up|how (?:am i|are we|did i|have i been) (?:doing|do)|年?度(?:总结|报告|账单)|year in review)/],
  ["where", /^(?:where(?:'s| is| did| does| has| have| do| am)?(?: (?:all|most) of)?(?: all)?(?: (?:my|the|our))? (?:money|cash|spending|it all|it)(?: all)?(?: (?:go(?:ing|ne)?|went))?(?: to)?|where (?:do|did|am|have) i (?:spend(?:ing)?|spent)(?: (?:the )?most)?(?: (?:of )?my money)?|(?:what|which) (?:spending )?categor(?:y|ies)|(?:by|per|each) categor(?:y|ies)|break ?down|categories|what (?:do|did|am|have) i (?:spend(?:ing)?|spent)(?: the)? most(?: (?:of my )?money)? on|spend(?:ing)?(?: the)? most(?: money)? on)/],
  ["what", /^(?:是?什么|是?啥|what)/],
  ["why", /^(?:为(?:什么|啥|何)|点解|怎么(?:会|就|又|回事)?|因为什么|(?:这么|那么|咁)(?:多|贵|高|凶)|太(?:多|贵|高)|贵|why(?:'s| is| did| do| does| are| was| were| have| has)?|how come|so (?:much|high|expensive|many)|what (?:happened|changed|went (?:up|wrong)))/],
  ["often", /^(?:最常(?:去|光顾|逛|买|吃)?|去得?最(?:多|勤|频繁)|常(?:去|逛)|(?:the )?most (?:often|frequent(?:ly)?)|favou?rites?)/],
  ["latest", /^(?:上一?(?:次|回|笔)|最后一(?:次|回|笔)|最近一(?:次|回|笔)|(?:the )?last time|most recent(?:ly)?|latest|when did i last|last(?= (?:[a-z&']+ )?(?:purchase|transaction|payment|visit|charge|trip|order|bill)))/],
  // (when it was paid, and not when it will be: 「什么时候付的」)
  ["latest", /^(?:是?(?:什么时候|啥时候|几时|几号|哪天)(?:(?:交|付|扣|发|打|转)(?:款|钱|给我)?|给我?|到账?|进账?|买|去|来)(?:的|了|过)(?:钱|款)?|when did i last(?: (?:pay|go to|eat at|shop at|visit|buy(?: (?:at|from))?))?|when did (?=(?:\S+ ){1,6}pay (?:me|us)\b))/],
  ["line", new RegExp(`^(?:${COUNT}笔|(?:哪|那)?(?:一|单)?笔|交易|流水|(?:purchase|transaction|payment|charge|order|thing|item)s?)`)],
  ["top", new RegExp(`^(?:前${COUNT}(?:名|大|个|类|项|家)?|top(?: (\\d{1,2}|three|five|ten))?)`)],
  ["forecast", /^(?:by (?:the )?end of (?:the |this )?month|(?:this )?month[- ]end forecast|forecast|will(?= .*(?:end of|this month)| i spend$)|(?:这个|本)?月[末底]会?|预计|预测|会(?=花|支出))/],
  ["yearly", /^(?:a year|per year|each year|every year|yearly|annually|annual|一年|每年|全年)/],
  ["monthly", /^(?:per month|a month|monthly|each month|every month|每个?月|一个月|月均)/],
  ["weekly", /^(?:per week|a week|weekly|each week|every week|每周|每个?星期|每个?礼拜|一周|一个?星期|一个?礼拜|周均)/],
  ["daily", /^(?:per day|a day|daily|each day|every day|每天|每日|一天|日均)/],
  ["average", /^(?:(?:the |my |on )?average|平均|均价|平时|平常|往常|通常|一般|(?:i )?usual(?:ly)?|typical(?:ly)?|normal(?:ly)?)/],
  ["trend", /^(?:over time|trends?|这几个月|趋势|走势|变化|越来越(?:贵|多|高|少|低|便宜)?|more and more|(?:going|creeping|trending) (?:up|down) every month)/],
  ["compare", /^(?:compared (?:with|to)|compare|versus|vs\.?|(?:more|less|higher|lower) than(?= (?:last|this|yesterday|the (?:month|week|year)|usual|normal|average|i usually))|相比|对比|比较|比)/],
  ["more", /^(?:[多少](?:花|用|了|出|买)*(?!少)|高|低|便宜|(?:any )?(?:more|less|higher|lower)(?! than)|too (?:much|high)|超过(?!\s*[$\d]))/],
  ["month", /^(?:which month|what month|哪个月|哪一个月|最(?:多|贵|高|大|少|低|小|便宜|省)的?(?:那|这)?一?个?月份?(?:是?哪(?:一)?个月)?|(?:the )?(?:biggest|largest|highest|most expensive|priciest|cheapest|lowest|smallest)(?: spending)? month)/],
  ["which", /^哪(?:一?个|边)/],
  ["merchant", new RegExp(`^(?:where (?:do|did|have) i (?:shop|go|eat|buy|been)(?:ping|ing)?|哪(?:些|几|一)?(?:家|个|间)?(?:店铺?|商家|商户|超市|餐厅|地方)|哪家|${COUNT}(?:家(?:店铺?|商家|商户|餐厅|超市)?|个(?:店铺?|商家|商户|地方))|(?:的)?(?:店铺?|商家|商户)|(?:which|what) (?:merchant|store|shop|place|restaurant)s?|merchants|stores|shops|places)`)],
  ["merchant", /^(?:谁|whom?|who)/],
  ["least", /^(?:smallest|(?:the )?least|lowest|cheapest|最少|最低|最小|最便宜)/],
  ["extreme", /^(?:biggest|largest|highest|priciest|costliest|(?:the )?most(?: expensive)?|(?:big|large)(?= (?:purchase|transaction|payment|charge|expense|bill)s?\b)|最多|最大|最高|最贵|大额的?|大笔的?)/],
  ["count", /^(?:how many(?: times)?|number of|count|几(?:次|单|趟|回|遍|杯|顿|餐|个)|(?:哪几|几)笔|多少(?:笔|次|单|趟|回|杯|顿|个))/],
  ["list", /^(?:which|show|list|what are|what did i (?:buy|purchase|get|order|pay for|spend (?:money|it) on)|哪些|有(?:什么|哪些)|列出|明细|记录|清单|(?:买|花|付|吃|喝)(?:了|过)?(?:些|点)?(?:什么|啥)(?:东西|钱)?)/],
  ["earned", /^(?:how much (?:money )?did i (?:make|earn)|earn(?:ed)?|pa(?:y|ys|id) (?:me|us)|(?:发|付|打|转)(?:钱)?(?:给|了)*(?:我们?|咱们?)|赚(?:了|到)?|挣(?:了|到)?|搵(?:咗)?|收到(?:的|了|过)?|给(?:了|过)?我(?:过)?的?钱|came in|come in|coming in|received)/],
  ["spent", /^(?:(?:did i |have i |do i |i )?(?:spent|spend)|go(?:es)? out|went out|花(?:了|费|得|掉|出去)*|使(?:咗|了)|洗咗|消费|付款|用(?:了|掉|咗))/],
  ["total", /^(?:how much|what (?:is|was|were) my|total|多少钱?|几多钱?|总额|合计)/],
  ["help", /^(?:(?:你|能|可以|都|会)*(?:能|会|可以)(?:问|做|干|回答)些?(?:什么|啥)|怎么(?:用|问)|帮助|help|what can (?:you|i) (?:do|ask)(?: you)?|how does this work|你好|您好|嗨|hello|hi|hey)/],
  ["not", /^(?:除了|除掉|除去|除开|不算|不含|不包括|不计|去掉|刨去|刨掉|扣掉|减掉|排除|without|excluding|except(?: for)?|besides|apart from|other than|not (?:counting|including)|leaving out|ignoring)/],
  ["outside", /^(?:以外|之外|外)的?/],
  ["join", /^(?:和|跟|与|同|还有|以及|、|,(?!\d)|&|and\b|or\b|plus\b)/],
  ["filler", /^(?:what(?:'s| is| was| does)|are|(?:did i |have i |i )?(?:send|sent|transferred)(?: to)?|between|did i (?:pay|make)|(?:did i|do i|have i|i|to|we) (?:pay|paid)(?: for)?|(?:pay|paid) for|did|does|do|is|was|were|have|had|has|my|me|on|at|for|in|from|of|with|the|i|we|our|us|all|an|a|please|tell|give|can you|could you|let me know|am|how|everything|if|costs?|money|cash|it|this|that|these|those|there|to|by|be|been|so far|now|right now|currently|in total|in all|altogether|ever|just|about|roughly|really|actually|any|some|go(?:ing|es)?|went|visits?|get|got|amount|per|each|as|than|when i|(?:'s|'ve|'re|'m|'d|'ll))/],
  ["filler", /^(?:请问|请|帮我|告诉我|给我|我?想知道|我(?:想要?|需?要)(?:知道|了解|看看|看一看|看|问问|问|查查|查)(?:一下)?|看一?下|看看|看|买|喝|用|付|交|发|逛|坐|转(?:给)?(?:了|过)?|记(?:了|过)?|一[次回趟]|(?:之|以)?前|距?离|之间|要(?=花|用)|查一?下|查查|查|算一?下|算算|一下|我们?的?|咱们?的?|自己的?|在|的|得|地|有没有|有|了|是不是|是|都|就|已经|到底|究竟|大概|大约|差不多|一共|总共|总的|所有|全部|目前|现在|到现在|到今天|为止|钱|花费|费用|费|吗|呢|吧|啊|呀|嘛|哦|啦|么|给|去|上面|上|方面|东西|里面|里|那|些|个|过|把|又|也|还|主要|大部分|情况|怎么样|如何|嘅|咗|喺|係|嘢|仲|每|到|\?|!|:|;|"|'|\.(?!\d)|,(?!\d)|。|，|；|：|“|”|「|」|《|》|\(|\)|—|–(?! ?\d)|-(?! ?\d))/],
];

// (a word that stops in the middle of a longer one is no match of it: the next that would do is tried)
const GRAMMAR = SAID.map(([word, pattern]) => [word, new RegExp(`(?:${pattern.source})(?:\\b|(?!\\w))`)] as const);

// ---- kinds of spending as people say them, beside the names on the category picker (query.ts)
const EVERYDAY: readonly [string[], RegExp][] = [
  [["dining", "groceries"], /^(?:吃喝|伙食|吃的|吃|食物|饮食|食嘢|food(?: and drinks?)?|eating)/],
  [["dining"], /^(?:在?外面吃饭?|出去吃饭?|出街食|下馆子|吃饭|食饭|饭钱|餐费|餐馆|餐厅|饭店|饭馆|堂食|聚餐|[一每]?(?:顿|餐)饭?|a meal|restaurants?|dining(?: out)?|eat(?:ing)? out|meals?)/],
  [["groceries"], /^(?:买菜|菜钱?(?![单谱名鸟])|买餸|食材|超市|grocer(?:y|ies)(?: shopping)?|supermarkets?)/],
  [["housing"], /^(?:房租|租金|交租|房贷|按揭|住房|房子|住|rent|mortgage|housing)/],
  [["utilities"], /^(?:水电(?:网|煤)?|水费|煤气|燃气|暖气|utilit(?:y|ies)(?: bills?)?)/],
  [["transport"], /^(?:交通|通勤|车费|路费|坐车|公交|地铁|transport(?:ation)?|transit|commut(?:e|ing)|getting around)/],
  [["shopping"], /^(?:购物|买东西|网购|逛街|shopping)/],
  [["health"], /^(?:医疗(?:健康)?|看病|看医生|健康|医药|medical|health(?:care)?|doctors?)/],
  [["entertainment"], /^(?:娱乐|玩乐?|玩儿|电影|entertainment|fun|movies?)/],
  [["travel"], /^(?:旅行|旅游|出去玩|travel(?:l?ing)?|trips?|vacations?)/],
  [["education"], /^(?:教育|学费|补习|上课|education|tuition|school(?: fees)?|courses?)/],
  [["family"], /^(?:家人|家里|孩子|小孩|family|kids?|child(?:ren)?|child ?care|daycare)/],
  [["gifts"], /^(?:礼物(?:和捐款)?|捐款|红包|送礼|人情|gifts?|donations?|charity)/],
  [["insurance"], /^(?:保险|保费|insurance)/],
  [["fees"], /^(?:手续费(?:和利息)?|银行费|银行收(?:的|了)?我?|被(?:银行)?收(?:的|了)?(?:什么|哪些)?费?|bank (?:fees|charg(?:es|ed))(?: me)?|fees)/],
  [["taxes"], /^(?:税款?|报税|taxes|tax)/],
  [["pay"], /^(?:工资|薪水|薪资|人工|salary|wages?|payroll|pay ?che(?:que|ck)s?)/],
  [["benefits"], /^(?:政府补助|补助|补贴|牛奶金|benefits?|child benefit|gst credit)/],
];

// ---- things that are no category of their own: found in the wording of the lines
const THINGS: readonly [RegExp, RegExp][] = [
  [/^(?:咖啡|coffees?)/, /\b(?:coffee|espresso|starbucks|tim hortons?|blenz|jj bean|second cup|nespresso|matchstick|49th parallel|bean around|artigiano|timbertrain|bridgehead)\b|咖啡|星巴克/],
  [/^(?:奶茶|珍珠奶茶|bubble tea|boba|milk tea)/, /bubble ?tea|\bboba\b|milk ?tea|chatime|coco fresh|gong ?cha|presotea|sharetea|tiger sugar|yi ?fang|xing ?fu ?tang|truedan|heytea|chagee|molly tea|mixue|nayuki|chapanda|bengong|happy lemon|milksha|wushiland|sunright|koi th|奶茶|喜茶|贡茶|茶姬|奶白|茶百道|蜜雪|奈雪|五十岚|迷客夏|快乐柠檬|本宫/],
  [/^(?:打车|打的|叫车|出租车|taxis?|ubers?|cabs?|ride ?shares?)/, /\b(?:uber(?! ?eats)|lyft|taxi|cabs?|kabu)\b|出租车|打车|滴滴/],
  [/^(?:加油|油费|油钱|汽油|gas(?: station)?|petrol|fuel)/, /\b(?:esso|shell|chevron|petro ?-?canada|husky|mobil|canco|super ?save|gas|fuel|petrol)\b|加油/],
  [/^(?:停车费?|泊车|parking)/, /\bpark(?:ing|plus)\b|easypark|impark|diamond parking|paybyphone|honk ?mobile|停车/],
  [/^(?:送餐|外送|(?:food )?delivery|take ?-?out)/, /uber ?eats|doordash|skip ?the ?dishes|fantuan|hungry ?panda|chowbus|饭团|熊猫/],
  [/^(?:健身房?|gym|fitness|yoga)/, /\b(?:gym|fitness|yoga|pilates|ymca|goodlife|orangetheory|club ?16|fit ?4 ?less|classpass|equinox|crossfit|climbing|bouldering)\b|健身|瑜伽/],
  [/^(?:理发|剪头发|美发|hair ?cuts?|barbers?|hairdressers?)/, /\b(?:hair|salon|barber)|理发|美发/],
  [/^(?:手机费|话费|电话费|(?:cell |mobile )?phone(?: bills?| plans?)?|mobile)/, /\b(?:telus|rogers|bell|fido|koodo|freedom|virgin plus|public mobile|chatr|lucky mobile|phonebox|phone|mobile|wireless)\b|电话|手机/],
  [/^(?:网费|上网|宽带|internet(?: bills?)?|wi-?fi)/, /\b(?:internet|broadband|shaw|novus|oxio|teksavvy|lightspeed)\b|宽带/],
  [/^(?:电费|electricity(?: bills?)?|power bills?|hydro)/, /\b(?:hydro|electric(?:ity)?|enmax|epcor)\b|电费/],
  [/^(?:机票|flights?|air ?fares?|plane tickets?)/, /\b(?:airlines?|airways|air canada|westjet|porter|flair|lufthansa)\b|航空/],
  [/^(?:酒店|旅馆|hotels?|airbnbs?)/, /\b(?:hotels?|inn|motel|airbnb|marriott|hilton|hyatt|sheraton|booking ?com)\b|酒店|爱彼迎/],
  [/^(?:衣服|买衣服|clothes|clothing)/, /\b(?:uniqlo|zara|h ?& ?m|aritzia|lululemon|nike|adidas|old navy|winners|simons|gap)\b|优衣库/],
  [/^(?:牙医|看牙|dentists?|dental)/, /\bdent(?:al|ist)|牙/],
  [/^(?:买药|药费|药店|药|pharmac(?:y|ies)|drug ?stores?|medicine)/, /\bpharm|shoppers drug|london drugs|rexall|药/],
  [/^(?:养?宠物|猫狗|猫|狗|(?:my )?(?:pets?|dogs?|cats?)|vets?|veterinar(?:y|ian))/, /\b(?:pets?|petsmart|petland|petvalu|tisol|bosley|vet|veterinar\w*|animal (?:hosp\w*|clinic))\b|宠物|兽医/],
  [/^(?:养?车(?:子|上)?|汽车|(?:my )?(?:car|vehicle)|driving)/, /\b(?:esso|shell|chevron|petro ?-?canada|husky|mobil|canco|super ?save|gas bar|fuel|petrol|park(?:ing|plus)|easypark|impark|paybyphone|honk ?mobile|icbc|car ?wash|auto(?:motive| ?parts?| ?repair| ?service| ?glass)?|tires?|tyres?|lube|mechanic|collision|toyota|honda|hyundai|kia|mazda|nissan|subaru|volkswagen|tesla)\b|加油|停车|洗车|修车/],
];
/** And kinds of line that are told by more than their wording. */
const OF: readonly [LinesOf, RegExp, (row: Shown, cash: boolean) => boolean][] = [
  ["received", /^(?:谁(?:给我)?(?:转|打|汇|发)(?:给我)?(?:过|了)*(?:钱|账|款|红包)?|(?:别人|朋友)(?:转|打|汇)(?:给)?[我你]?的?(?:钱|款)?|e-?transfers? from (?:others|people|friends)|(?:收到|转进来)的(?:转账|钱|款)|who (?:sent|transferred|e-?transferred) me(?: (?:money|cash))?|(?:money|e-?transfers?|transfers?) (?:i )?(?:received|got|sent to me)|received e-?transfers?|incoming e-?transfers?)/, ({ txn }) => txn.amount > 0 && isETransfer(haystack(txn))],
  ["sent", /^(?:(?:我)?(?:给|向)(?:谁|别人|朋友)(?:转|打|汇)(?:过|了)*(?:钱|账|款)?|转(?:给别人|出去)的?(?:钱|款)?|e-?transfers? to (?:others|people|friends)|(?:who did i |i )?(?:send|sent|transfer|transferred) money(?: to)?|(?:money |sent |outgoing |by )*(?:interac )?e-?transfers?(?: (?:i )?sent)?|电子转账)/, ({ txn }) => txn.amount < 0 && isETransfer(haystack(txn))],
  // (with an account for cash, what was paid from it; else what came out of a machine, which is all there is to see of it)
  ["cash", /^(?:用?现金(?:花的|消费)?|取(?:的|了|过)*(?:多少|几多)?(?:现金?|钱)|(?:in |with )?cash(?: (?:withdrawals?|spending|payments?|purchases?))?(?! (?:left|flow|back|do|did|have))|(?:atm )?withdrawals?|(?:did i )?(?:take|took|withdraw|withdrew)(?: out)?(?: (?:cash|money))?)/, ({ txn, account }, cash) => cash ? account.wallet === "cash" : txn.amount < 0 && /\b(?:atm|abm|cash|machine) (?:withdrawal|w\/?d)|\bwithdrawal\b|\bcash advance\b|取现|取款/i.test(haystack(txn))],
  ["foreign", /^(?:外币(?:消费|支出|花的)?|(?:在)?国外(?:花的|消费)?|foreign(?: (?:currency|exchange))?(?: (?:transactions?|purchases?|charges?|spending))?|purchases? in (?:other|foreign) currenc(?:y|ies)|(?:overseas|abroad)(?: (?:purchases?|spending))?)/, ({ txn }) => txn.amount < 0 && txn.foreign !== undefined],
];

// ---- kinds of line the search knows by one word (query.ts)
const KINDS: readonly [string, RegExp][] = [
  ["收入", /^(?:收入|进账|入账|income|earnings)/], ["支出", /^(?:支出|开销|开支|花销|expen(?:ses?|ditures?)|spending|outgoings)/], ["转账", /^(?:转账|transfers?)/],
  ["没分类", /^(?:没分类|未分类|unsorted|uncategori[sz]ed)/], ["重复", /^(?:重复(?:扣款|收费|的)?|copies|duplicates?|charged twice)/],
  ["订阅", /^(?:订阅|会员费?|subscriptions?|memberships?)/],
];
const ACCOUNTS: readonly [AccountKind, RegExp][] = [
  ["credit", /^(?:信用卡|(?:credit|my|the) ?cards?)/], ["chequing", /^(?:支票(?:账户|户口)?|活期|che(?:quing|cking)(?: accounts?)?)/], ["savings", /^(?:储蓄(?:账户|户口)?(?!率)|savings accounts?)/],
];

const YEAR_AGO = /^(?:去年的?(?:同期|同月|同一?个?时[候期]|这个?月|这个?时候|这时候?|此时)|(?:the )?same (?:time|period|months?|weeks?|days?)(?: of)?(?: the)? (?:last|previous) year|(?:at )?this time last year|a year (?:ago|earlier|before))/;

const key = (s: string): string => s.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase();
const wordy = (c: string | undefined): boolean => c !== undefined && /[a-z0-9]/i.test(c);
/** Whether a word is cut in two at `n`. */
const cuts = (s: string, n: number): boolean => wordy(s[n - 1]) && wordy(s[n]);

/** Shops' names that a question has as words ("how far am I from my target"): only where the person has paid there are they the shop. */
const ORDINARY = /^(?:target|slack|medium|calm|article|converse|ritual|hinge|turf|pilot|bird|lime|roots|gap|metro|brilliant|canteen|cursor|local|meet)$/;
/** The names of the shops the app knows (shops.ts), in both languages: one that is asked about and was never paid is said so. */
let brands: ReadonlySet<string> | undefined;
const brandKeys = (): ReadonlySet<string> => brands ??= new Set(DICTIONARY.flatMap((e) => [e.name, ZH_NAMES[e.name] ?? ""]).filter((s) => s.length > 1).map((s) => key(fold(s))).filter((s) => !ORDINARY.test(s)));

/** The longest name `s` begins with that `is` one. */
function longest(s: string, is: (name: string) => boolean): number {
  for (let n = Math.min(s.length, 60); n > 0; n--) if (!cuts(s, n) && !/[\s$<>]/.test(s[n - 1]!) && is(s.slice(0, n))) return n;
  return 0;
}

/** What names in the book can be asked about, with the lines behind them. Kept until the book changes. */
export const askIndex = (store: Store): Index => queryIndex(store);
const lineTexts = (store: Store): [string, string][] => onceFor(store, "ask texts", () => [...queryIndex(store).wording].map(([id, text]) => [id, text.toLowerCase()] as [string, string]));

/** A shop that its statement writes in two scripts ("绒勺小馆 VELVETSPOON MEAL"), by either of them. */
const halves = (store: Store): ReadonlyMap<string, ReadonlySet<string>> => onceFor(store, "ask halves", () => {
  const out = new Map<string, Set<string>>();
  for (const [name, ids] of queryIndex(store).merchants) {
    const m = /^(\p{Script=Han}[\p{Script=Han}\p{N}]+) ([a-z].+)$/u.exec(name) ?? /^([a-z].+?) (\p{Script=Han}[\p{Script=Han}\p{N}]+)$/u.exec(name);
    for (const half of m?.slice(1) ?? []) out.set(half, new Set([...(out.get(half) ?? []), ...ids]));
  }
  return out;
});
/** And by how its name begins ("T&T" for "T&T Supermarket"): the lines of every shop whose name does. */
function begun(text: string, store: Store): ReadonlySet<string> | undefined {
  const name = key(fold(text)), han = /\p{Script=Han}/u.test(name);
  if (name.length < 2 || /^\d+$/.test(name)) return undefined;
  const ids = [...queryIndex(store).merchants].flatMap(([whole, of]) => (whole.startsWith(han ? name : `${name} `) ? [...of] : []));
  return ids.length ? new Set(ids) : undefined;
}

export function read(question: string, store: Store, today: Day): Asked {
  const index = askIndex(store), plain = plainly(question);
  const words = new Map<Word, RegExpExecArray>(), parts: Part[] = [];
  /** Where a "除了" began, while what follows it is left out; the first name after it takes the word with it. */
  let leaving: { at: number; taken: boolean } | null = null;
  for (let pos = 0; pos < question.length;) {
    if (/\s/.test(question[pos]!)) {
      pos++;
      continue;
    }
    const tail = plain.slice(pos), own = question.slice(pos);
    let best: { length: number; put: () => void } | null = null;
    // (the first of two of one length is kept)
    const offer = (length: number, put: () => void): void => {
      if (length > (best?.length ?? 0) && !cuts(tail, Math.floor(length))) best = { length, put };
    };
    const part = (kind: PartKind, length: number, more: Partial<Part>) => (): void => {
      const not = leaving !== null && kind !== "time" && kind !== "amount" && kind !== "rest";
      parts.push({ at: not && !leaving!.taken ? leaving!.at : pos, end: pos + length, kind, text: question.slice(pos, pos + length), ...(not ? { not } : {}), ...more });
      if (not) leaving!.taken = true;
      else leaving = null;
    };
    const match = (pattern: RegExp): number => pattern.exec(tail)?.[0].length ?? 0;
    const time = whenAt(tail, today);
    if (time) offer(time.length, part("time", time.length, { when: time.when }));
    const feast = feastAt(tail, today);
    if (feast) offer(feast.length, part("time", feast.length, { when: feast.when }));
    // (a number like a year that there has been is one here; with "$" before it or 「块」 after, the amount is the longer)
    const bare = /^20\d{2}(?![\d.,/-])/.exec(tail)?.[0], whole = bare && bare <= today.slice(0, 4) ? whenAt(`${bare}年`, today) : undefined;
    if (whole) offer(4, part("time", 4, { when: whole.when }));
    // the time before the one just named, or before this month ("上个月比前一个月")
    const earlier = /^(?:再?前(?:一个?|个)月|(?:the )?month before(?: that| it)?|(?:the )?previous month|the one before(?: that| it)?)/.exec(tail)?.[0].length ?? 0;
    if (earlier) {
      const named = [...parts].reverse().find((p) => p.when?.unit)?.when;
      if (named) offer(earlier + 0.5, part("time", earlier, { when: before(named) }));
    }
    // and the same time a year ago: of the one just named, or of this month as far as it has come
    const ago = YEAR_AGO.exec(tail)?.[0].length ?? 0;
    if (ago) offer(ago + 0.5, part("time", ago, { when: yearBefore([...parts].reverse().find((p) => p.when && !p.when.days)?.when ?? unitOf("month", 0, today), today) }));
    const amount = amountAt(tail);
    if (amount) offer(amount.length, part("amount", amount.length, { amount }));
    for (const [search, pattern] of KINDS) offer(match(pattern), part("kind", match(pattern), { search }));
    // a name in the person's own book wins over the words inside it, names in unspaced Chinese among them
    let name: Partial<Part> & { kind?: PartKind } = {};
    const named = longest(own, (s) => {
      const label = key(s), accounts = index.accountNames.get(label), category = index.categoryNames.get(label), lines = index.merchants.get(key(fold(s))) ?? halves(store).get(key(fold(s)));
      name = accounts ? { kind: "account", accounts } : category ? { kind: "category", ids: [category] } : lines ? { kind: "merchant", lines } : {};
      return !!name.kind;
    });
    // ("pay" is a category's name and, far more often here, only a verb)
    if (named && !/^pay$/i.test(own.slice(0, named))) offer(named, part(name.kind!, named, name));
    for (const [ids, pattern] of EVERYDAY) if (match(pattern) && ids.every((id) => index.kinds.has(id))) offer(match(pattern), part("category", match(pattern), { ids }));
    for (const [accountKind, pattern] of ACCOUNTS) offer(match(pattern), part("account", match(pattern), { accountKind, accounts: new Set(index.rows.filter((r) => r.account.kind === accountKind).map((r) => r.account.id)) }));
    for (const [pattern, lines] of THINGS) if (match(pattern)) offer(match(pattern), () => part("merchant", match(pattern), { thing: true, lines: new Set(lineTexts(store).filter(([, text]) => lines.test(text)).map(([id]) => id)) })());
    for (const [of, pattern, is] of OF) if (match(pattern)) offer(match(pattern), () => {
      const cash = index.rows.some((r) => r.account.wallet === "cash" && !r.account.closed);
      part("merchant", match(pattern), { thing: true, of, lines: new Set(index.rows.filter((r) => is(r, cash)).map((r) => r.txn.id)) })();
    });
    for (const [word, pattern] of GRAMMAR) {
      const hit = pattern.exec(tail);
      // (「外」 says nothing but after what is left out, nor 「后」 but after what is paid)
      if (hit && (word !== "outside" || parts.at(-1)?.not) && (word !== "after" || !/^[之以]?后/.test(hit[0]) || words.has("after"))) offer(hit[0].length, () => {
        if (!words.has(word)) words.set(word, hit);
        if (word === "not") leaving = { at: pos, taken: false };
        else if (word === "outside") (parts.at(-1)!.end = pos + hit[0].length, leaving = null);
        else if (word !== "filler" && word !== "join") leaving = null;
      });
    }
    // (after the words: a month's end by itself is the forecast's, 「月底会花多少」)
    const end = endAt(tail, today);
    if (end) offer(end.length, part("time", end.length, { last: true, when: { from: end.day, to: end.day, unit: "day", back: daysBetween(end.day, today) } }));
    const brand = named ? 0 : longest(own, (s) => brandKeys().has(key(fold(s))));
    if (brand) offer(brand, part("merchant", brand, { lines: new Set() }));
    if (!best) {
      // a word nothing here knows: a whole one in English, a character at a time in Chinese, put together again
      const length = /^[a-z0-9]+/i.exec(tail)?.[0].length ?? 1, last = parts.at(-1), text = question.slice(pos, pos + length);
      const joins = last?.kind === "rest" && !/^\d+$/.test(last.text) && !/^\d+$/.test(text) && /^\s*$/.test(question.slice(last.end, pos));
      if (joins) (last.end = pos + length, last.text = question.slice(last.at, last.end));
      else parts.push({ at: pos, end: pos + length, kind: "rest", text });
      pos += length;
      continue;
    }
    const taken: { length: number; put: () => void } = best;
    taken.put();
    pos += Math.floor(taken.length);
  }
  for (const p of parts) {
    const lines = p.kind === "rest" ? begun(p.text, store) : undefined;
    if (lines) Object.assign(p, { kind: "merchant", lines });
  }
  return { text: question, parts, words };
}

/** Whether a line is what the parts of one kind ask for: any of them ("外食和买菜"), and none of those left out. */
export function fits(part: Part): (row: Shown) => boolean {
  if (part.when) return ({ txn }) => covers(part.when!, txn.posted);
  if (part.amount) return within(part.amount);
  if (part.accounts) return ({ account }) => part.accounts!.has(account.id);
  if (part.lines) return ({ txn }) => part.lines!.has(txn.id);
  const ids = new Set(part.ids);
  return ({ txn, classified }) => txn.splits?.length ? txn.splits.some((p) => p.category !== null && ids.has(p.category)) : classified.category !== null && ids.has(classified.category);
}

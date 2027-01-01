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
  | "topday" | "account" | "fresh" | "every" | "share" | "rise" | "first" | "sum"
  | "help" | "not" | "outside" | "join" | "filler";

/** Sent to somebody, or by somebody, as an e-transfer; paid in cash; paid in another currency; given back for what had been bought. */
export type LinesOf = "sent" | "received" | "cash" | "foreign" | "interest" | "refunds";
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
  ["have", /^(?:(?:有)?几(?:张(?:信用)?卡|个(?:银行)?(?:账户|户头|账号))|how many (?:bank )?(?:accounts|cards)(?: (?:do|have) i(?: have)?)?|(?:还|仲)?有(?:没有)?钱(?=吗|么|嘛|$)|(?:do i|have i) (?:still )?(?:have|got) (?:any )?money(?: left)?$|how much (?:money |cash |savings )?(?:do i|did i|have i|i) (?:currently |still |now )?(?:have|got)(?: got)?(?: saved(?: up)?)?(?! (?:left|to|coming))|(?:(?:bank|account|current|total) )*balances?|net ?worth|what(?:'s| is| are| am i) (?:my )?(?:total )?(?:worth|assets|savings(?! rate))|(?:total )?assets|(?:which|what) account has(?: the)? (?:most|least)(?: (?:money|cash))?|哪个账户的?(?:里)?的?(?:钱|余额)?最(?:多|少)|钱?都?(?:存|放)在哪(?:里|儿|(?:个|些|张)(?:账户|卡|银行))?|钱都?在哪(?:里|儿|(?:个|些|张)(?:账户|卡|银行))|where is my money)/],
  ["held", /^(?:(?:银行|账户|户头|卡|手|口袋|存折)(?:里|上|中)面?|账上|手头|账户|户头|in (?:the |my )?(?:bank(?! (?:fees?|charges?))|accounts?)(?: account)?|(?:all )?(?:of )?(?:my |the )?accounts)/],
  ["owe", new RegExp(`^(?:(?:还|一共|总共|到底)?欠(?:了|着|下)?(?:银行|信用卡|卡)?的?${HOW_MUCH}?(?:钱|债|款)?|负债|欠款|债务|卡债|要还款?的?${HOW_MUCH}?钱?|(?:still )?ow(?:e|ed|ing)(?: on)?|(?:in )?debts?)`)],
  ["will", new RegExp(`^(?:(?:还|仲)?(?:会|将)(?:还|仲)?(?:有|剩下?|存有)${HOW_MUCH}?(?:存款|积蓄|资产|现金|余额|钱)?|how much (?:money |cash )?(?:will|would) (?:(?:i|we|there) )?(?:still |probably )?(?:have|be)(?: (?:got|left))?|will my (?:bank |account |chequing |checking )?balance be|(?:projected|expected|estimated|predicted|future) balance)`)],
  ["enough", /^(?:钱?(?:能|可以|够|足够)(?:不够)?(?:撑|熬|用|花|坚持)(?:得|不)?到|(?:还|钱|余额|账户|户头)*(?:够不够|足够|不够|够)(?:钱|余额)?(?:来|用来)?(?:付|交|还(?!卡|信用卡)|扣|给|缴)?(?:得起|掉|完|清)?|(?:撑|熬)(?:得|不)?(?:到|住|过)|(?:会不会|会|要|快)?(?:透支|没钱了?|见底|(?:扣(?:款)?|付(?:款)?)(?:失败|不(?:了|到|起|成功))))/],
  ["enough", /^(?:(?:(?:do|will|would|did|have) i|is there|i)(?: still)?(?: have| be| got)? )?enough(?: (?:money|cash|funds|left))*(?: in (?:my|the) (?:account|bank))?(?: (?:(?:to )?(?:pay|cover|last|make it)|for))?|^(?:(?:can|could|will) i )?make it(?: (?:to|until|till|through))?|^(?:will )?(?:my|the) money last(?: me)?(?: (?:to|until|till|through))?|^(?:(?:will|would|am|could) (?:i|my account|it) )?(?:going to |gonna )?(?:run(?:ning)? out(?: of (?:money|cash|funds))?|(?:be |get |go |going )?(?:overdrawn|negative|below zero|broke|short))|^(?:can|could|will) i (?:still )?(?:pay|cover)/],
  ["after", /^(?:(?:付|交|扣|还|缴)(?:完|掉|清)了?(?:所有|全部|这些)?的?|(?:之|以)?后面?|after(?: (?:i|we|i've))?(?: (?:pay(?:ing)?|paid|covering|settling))?(?: off| for)?(?: all)?(?: of)?(?: (?:my|the))?)/],
  ["repay", /^(?:最低(?:还款?额?|要还)(?:多少)?|(?:the )?minimum (?:card )?(?:payment|due|amount)|还款(?:日期?)?|(?:还|付)(?:上|清|掉)?(?:信用卡|卡)(?:账单|的?钱|费)?|(?:credit )?card (?:re)?(?:payment|bill)s?|pay(?:ing)?(?: off)? (?:my |the )?(?:credit )?cards?)/],
  ["left", new RegExp(`^(?:(?:还|仲)?(?:能|可以|可)(?:再|继续|安心)?(?:花|用|使)${HOW_MUCH}?钱?|(?:还|仲)?(?:能|会)(?:剩下?|余下?)${HOW_MUCH}钱?|(?:还|仲)?(?:剩余|剩下|剩|余下)${HOW_MUCH}?钱?(?:(?:能|可以|可)(?:花|用|使))?|有${HOW_MUCH}钱?(?:能|可以|可|好)(?:花|用|使)|钱?够(?:不够)?(?:花|用|使)|闲钱|余钱|零花钱)`)],
  ["left", /^(?:可支配的?(?:收入|钱)?|(?:how much )?(?:disposable|spendable) (?:income|money)(?: do i have)?|(?:(?:can|could|may) i|i can)(?: still| safely)? (?:spend|use)|(?:is |do i have |have i got |i have |i've got )?left(?: to spend)?|(?:safe |still |remaining )?to spend|remain(?:s|ing)|spending money)/],
  ["afford", /^(?:(?:可以|行|成)吗$|行不行$|(?:能不能|可不可以|能|可以|够钱)再?(?:买|付|换)(?:得起)?|(?:买|花|付|负担|承担|承受)(?:得|的|不)起|(?:(?:can|could) i )?(?:still |really |actually )?afford(?: to (?:buy|spend|pay))?|can i (?:still |really )?(?:buy|get))/],
  ["kept", new RegExp(`^(?:存钱?(?=得|最)|(?:收入|进账)(?:和|跟|与|、)(?:支出|花销|开销)(?:分别|各|对比)?|(?:存|攒|省|留|剩)(?:了|下来|下了|下|到)${HOW_MUCH}?钱?|(?:能|可以|会)?(?:存|攒)下?${HOW_MUCH}?钱|(?:能|可以|会)?(?:存|攒|省)下?来?了?${HOW_MUCH}钱?|结余|净收入|净存|盈余|收支(?:平衡|相抵)?|(?:储蓄|存款|存钱|攒钱)率|入不敷出|月光|(?:赚|挣|工资|收入)的?(?:够不够|够)(?:花|用)?|(?:是)?(?:赚|挣|盈)(?:钱|了)*还是(?:亏|赔|花多)了?|(?:是不是)?亏(?:了|钱)*(?:没有|没|多少)?|能不能(?:存|攒|省)(?:下|到|得下)?来?(?:点|一点|些)?钱?)`)],
  ["kept", /^(?:(?:am i |do i |did i |have i (?:been )?|are we )?(?:spend(?:ing)?|spent|liv(?:e|ing)) (?:more than|less than|within|beyond|above|below) (?:what )?(?:(?:i|we) (?:earn(?:ed)?|make|made)|(?:my|our) (?:means|income|pay))|(?:am i |do i |did i |have i )?(?:mak(?:e|ing)|made|earn(?:ed|ing)?) more than i(?:'m)? (?:spen[dt](?:ing)?)|(?:income|earnings) (?:vs\.?|versus|and|minus|compared (?:to|with)) (?:expenses?|spending|outgoings)|(?:did i |have i |do i |can i |could i |will i )?sav(?:e|ed|ing)(?: up)?(?: any(?:thing)?)?|savings rate|net (?:income|savings|cash)|cash ?flow|left over|(?:put|set) (?:away|aside|by)|(?:did i |have i )?ke(?:pt|ep))/],
  ["budget", /^(?:budgets? (?:are |is |have i |did i )?(?:blown|busted|exceeded|broken?)|预算(?:超没超(?:支)?|(?:还)?够(?:不够|用)?|快?(?:用|花)(?:完|光)了?)|快(?:用|花)?(?:完|光|超)了?的?预算|超没超(?:支|预算)?|快(?:用|花)(?:完|光)了|超?了?预算内?(?:超(?:了|出|支)*)?(?:没有|没)?|超(?:了|出|支)+(?:没有|没)?|(?:over |on |under )?budgets?|am i over(?! (?:the )?(?:last|past))|overspen(?:d|t|ding))/],
  ["goal", new RegExp(`^(?:达标|达到目标|(?:需?要|得)(?:每个?月)?(?:存|攒)多少|how (?:much|far)(?: more| further| longer)? (?:until|till|to|from)(?= .*\\bgoal)|(?:存钱|储蓄|攒钱|存款)?目标|离目标|还差${HOW_MUCH}?钱?|(?:存|攒)到(?:哪里|哪儿|哪|哪一步|多少)了?|(?:savings? )?goals?|how close(?: am i)?(?: to)?|(?:什么时候|啥时候|几时|(?:还(?:要)?)?多久)(?:才|就)?能?(?:存|攒)(?:够|到|满|完)(?:钱|目标)?)`)],
  ["bills", /^(?:com(?:es?|ing) out(?: of (?:my|the) (?:account|bank))?|账单还?没(?:有)?(?:付|交|还)的?|还?没(?:有)?(?:付|交|缴)的?(?:账单|钱|费用)?|账单|续费|续订|renew(?:s|als?|ed|ing)?|(?:要|该|待|会|需要|得|将)(?:付|交|扣|缴|给)(?:的|款|钱)*|扣款|bills?|payments? due|due(?: dates?)?|(?:(?:do i |i )?(?:have|need|got) )?to pay|(?:do i |i )?(?:have|need) to pay)/],
  ["next", new RegExp(`^(?:(?:未来|(?:接下来|今后|往后)的?(?= ?(?:${NUMBER}) ?(?:天|日|周|个|星期|月)))(?:${COUNT}(天|日|周|个?星期|个?月))?|接下来|之后|往后|后面|即将|快要|马上|将来|下一?(?:次|回|笔)|过几天|(?:大?后|明)天|明日|听日|下一?个?(月|周|星期|礼拜)|快到期?)`)],
  ["next", /^(?:coming(?: up)?(?! (?:this|next) )|upcoming|(?:in the |over the )?next(?: (?:(\d{1,3}|two|three|four|six|few|couple of) )?(month|week|day)s?)?|soon|ahead|(?:the )?(?:day after )?tomorrow|later(?: this month)?|(?:still )?to come)/],
  ["payday", /^(?:(?:发|出|领|到)(?:工资|薪水?|粮|人工)(?:(?:之|以)?前)?|(?:工资|薪水|人工)(?:什么时候|啥时候|几时|几号|哪天)?(?:会|才|能)?(?:到账?|来|发|进账?|出)(?!账|了)|发薪日?(?:(?:之|以)?前)?|(?:(?:before |until |till )(?:my )?(?:next )?|my next )pay ?(?:days?|che(?:que|ck))|(?:before |until |till )?(?:do i |will i |i )?(?:get|getting|be|being) paid|pay ?days?|next pay(?:ment)?(?: ?che(?:que|ck))?|pay ?che(?:que|ck)s?(?: (?:come|coming|arrive|land))?)/],
  ["account", /^(?:(?:我)?(?:用|在|从)?哪(?:一?张|一?个)(?:信用)?(?:卡|账户|户头)(?:里)?|(?:which|what) (?:card|account)(?: (?:do|did|have) i)?(?: (?:used?|spen[dt])(?: (?:on|from|with))?)?)/],
  // (the day with the most of it, before 「哪天」 is one that is still to come; and how long from one time to the next)
  ["topday", /^(?:in (?:a|one|a single) day|最(?:多|贵|高|大|少|低|小|便宜|省|狠|凶|猛|厉害|离谱|夸张|疯狂)的?(?:那|这)?一天(?:是?哪(?:一)?天)?|哪(?:一)?天(?=.*最)|(?:the |my )?(?:biggest|largest|highest|most expensive|priciest|cheapest|lowest|smallest|worst|craziest|heaviest)(?: spending)? day|(?:which|what) day(?=.*\b(?:most|least)\b))/],
  ["fresh", /^(?:新的?(?:扣款|收费|扣费)|新(?:增加?|添加?|加|开|出现|订|冒出来)了?的?|新的?(?=店|商|订阅|会员|扣|收费|地方|餐|馆|超市|交易|支出|花销|消费)|(?:brand )?new(?:ly added)?(?= (?:subscription|membership|recurring|charge|payment|purchase|transaction|shop|store|place|merchant|restaurant|expense)s?\b))/],
  ["every", /^(?:(?:每?隔?)?(?:多久|几天|多少天|几个?(?:星期|礼拜|月)|几周)(?=.{0,8}一[次回趟])|(?:的)?频率|how often|how frequently|(?:the )?frequency(?: of)?)/],
  ["first", /^(?:第一(?:次|笔|回|单)|最早(?:的|是|一次|一笔)*|(?:the |my )?(?:very )?first(?: (?:time|purchase|visit|payment|charge|order|transaction))?|since when|(?:从|是)?(?:什么时候|啥时候|几时|哪天)(?:开始|起)的?|when did i (?:first|start)(?: (?:going|shopping|paying|using|buying|go|shop|pay|use|buy))?(?: (?:to|at|for))?)/],
  ["when", /^(?:是?(?:什么时候|啥时候|几时|几号|哪天)(?:会|要|该|再|才)?(?:扣|交|付|到期)?(?:款|钱)?|多久(?:以后|之后)?|几天后|还有几天|when(?:'s| is| will| do| does| did)?|what (?:day|date)|how (?:long|soon)(?: until| till)?|how many days(?: until| till)?)/],
  ["regular", /^(?:雷打不动的?(?:要)?(?:付|交|扣)?的?|自动(?:续费|续订|扣费)的?|(?:my )?bills (?:each|every|per|a) month|(?:至少|最低|最少)(?:得|要|需要)(?:花|付|用)?|(?:at least|(?:the )?(?:bare )?minimum)(?= .*\b(?:month|need|live)\b)|(?:monthly|regular) bills?|(?:am i )?paying for (?:every|each) month|还在(?:扣|付|交|收费)(?:钱|款|费)*|still (?:being )?(?:charg(?:ing|ed)|paying|active|subscribed)|(?:定期|自动|固定|每个?月)都?(?:要|会)?(?:扣|付|交)(?:的|款|钱|费)*|(?:定期|固定)(?:支出|开支|开销|花销|费用|付款|扣款)|recurring(?: (?:charges?|payments?|bills?|costs?|expenses?))?|regular (?:charges?|payments?|bills?)|fixed (?:costs?|expenses?|bills?)|auto ?pay(?:ments?)?)/],
  ["where", /^(?:(?:都|是)?(?:干(?:嘛|吗|什么|啥)|做什么)(?:去|用)?了|(?:花|用|去|跑|流)(?:到|在|去)?了?哪(?:里|儿|去|些(?:地方|方面|东西|上面)?|个?地方|方面)*去?了?|(?:花|用)在什么(?:地方|上面|上|方面|东西)|哪(?:一|个|些|几)*(?:类|种|分类|类别|方面|项)(?:的?(?:支出|消费|开销|花销|东西))?|按(?:类别|分类|种类|类)(?:看|算|分|列|统计)?|各(?:类|个分类|个类别)|分类明细|支出结构|构成|大头|边度|(?:消费|花钱)?习惯|衣食住行)/],
  ["share", /^(?:占(?:了)?(?:比|多少|几成|多大(?:的?比例)?)?|(?:的)?(?:百分之|百分比|比例|几成)(?:多少|几)?|(?:what |which )?(?:percent(?:age)?|share|proportion|fraction)(?: of)?|how (?:big|large) a (?:part|share) of|how much of my (?:spending|income|pay|salary|money)(?= (?:is|are|was|were|goes|went|did)\b))/],
  ["rise", /^(?:(?:加|涨)薪了?|加(?=工资)|涨(?:价|钱|了|过)*(?:没有|没)?(?:多少|几多)?|变贵了?|(?:go|gone|going|went|goes) up(?: in price)?|increas(?:es?|ed|ing)|(?:got|gotten|gets?|getting|becom(?:es?|ing)|became) (?:more expensive|pricier)|(?:(?:got|gets?|gotten) )?a raise|gr(?:ew|own|ows?|owing)|rais(?:es?|ed)|price (?:hike|increase)s?)/],
  ["sum", /^(?:(?:am i )?on track|(?:给我)?(?:讲讲|说说|聊聊|盘一?盘|盘点(?:一下)?)|的账(?=$|[。？?！!])|walk me through|tell me about|how (?:was|did)(?= .*(?:month|week|year)\b)|总结(?:一下)?|小结(?:一下)?|概况|概览|表现(?:怎么样|如何|怎样)?|(?:give me )?(?:an? |the )?(?:summary|overview|recap)(?: of)?|summari[sz]e|sum up|how (?:am i|are we|did i|have i been) (?:doing|do)|how'd i do|am i doing (?:ok(?:ay)?|well|fine|good|alright)|消费?(?:水平|情况|状况)(?:怎么样|如何|怎样)?|(?:一份)?(?:月度?|每月|本月|这个?月的?)(?:总结|报告|小结|账单总结)|月报|年?度(?:总结|报告|账单)|(?:year )?in review|(?:monthly|annual|yearly|year[- ]end) (?:report|review|recap)|(?:is it |was it |is this |was this )?(?:an? )?(?:good|bad|expensive) month)/],
  ["where", /^(?:what(?:'s| is| has been)? (?:eat(?:s|ing)|drain(?:s|ing)|burn(?:s|ing)|tak(?:es|ing))(?: up)?(?: all)?(?: of)? my money|where(?:'s| is| did| does| has| have| do| am)?(?: (?:all|most) of)?(?: all)?(?: (?:my|the|our))? (?:money|cash|spending|it all|it)(?: all)?(?: (?:go(?:ing|ne)?|went))?(?: to)?|where (?:do|did|am|have) i (?:spend(?:ing)?|spent)(?: (?:the )?most)?(?: (?:of )?my money)?|(?:what|which) (?:spending )?categor(?:y|ies)|(?:the |my )?(?:biggest|largest|top|main|highest) (?:spending |expense )?categor(?:y|ies)|(?:by|per|each) categor(?:y|ies)|break ?down|categories|(?:spending )?(?:habits|patterns)|what (?:do|did|am|have) i (?:spend(?:ing)?|spent)(?: the)? most(?: (?:of my )?money)? on|spend(?:ing)?(?: the)? most(?: money)? on)/],
  ["what", /^(?:是?什么|是?啥|what)/],
  ["why", /^(?:哪(?:里|儿|些|方面)?(?:花|用)(?:得|的)?(?:太)?(?:多|超)了|(?:怎么)?(?:会)?(?:花|用)?得?(?:这么|那么|太)快|(?:有没有|有)?(?:什么|啥)(?:变化|不一样|不同|区别|差别)(?:的)?|(?:有)?(?:不一样|区别|差别)|为(?:什么|啥|何)|点解|怎么(?:会|就|又|回事)?|因为什么|(?:这么|那么|咁)(?:多|贵|高|凶)|太(?:多|贵|高)|贵|why(?:'s| is| did| do| does| are| was| were| have| has)?|how come|so (?:much|high|expensive|many)|what (?:happened|changed|went (?:up|wrong)))/],
  ["often", /^(?:最常(?:去|光顾|逛|买|吃)?|最(?:喜欢|爱)(?:去|吃|逛|买)?的?|去得?最(?:多|勤|频繁)|常(?:去|逛)|(?:the )?most (?:often|frequent(?:ly|ed)?|visited)|(?:do i )?(?:go|shop|visit|eat)(?: (?:to|at))?(?: the)? most(?: often)?|favou?rites?)/],
  ["latest", /^(?:上一?(?:次|回|笔)|最后一(?:次|回|笔)|最近一(?:次|回|笔)|(?:the )?last time|most recent(?:ly)?|latest|when did i last|(?:the |my )?last)/],
  // (when it was paid, and not when it will be: 「什么时候付的」)
  ["latest", /^(?:(?:到账?|来|发|进账?|付|交|扣|缴)了(?:没有|没|吗)|(?:been paid|gone through|go(?:es)? through|went through|cleared)(?: yet)?|how long (?:since|ago)(?: (?:did |have |was )?i)?(?: last)?|多久没(?:有)?(?:再)?(?:去|买|吃|用)?(?:过)?)/],
  ["latest", /^(?:when (?:was|were) i (?:last )?(?:charged|billed)(?: (?:by|for|at))?|是?(?:什么时候|啥时候|几时|几号|哪天)(?:(?:交|付|扣|发|打|转)(?:款|钱|给我)?|给我?|到账?|进账?|买|去|来)(?:的|了|过)(?:钱|款)?|when did i last(?: (?:pay|go to|eat at|shop at|visit|buy(?: (?:at|from))?))?|when did (?=(?:\S+ ){1,6}pay (?:me|us)\b))/],
  ["line", new RegExp(`^(?:前?${COUNT}笔|top (\\d{1,2}|three|five|ten) (?:expense|purchase|transaction|charge|payment|order)s?|(?:哪|那)?(?:一|单)?笔|交易|流水|(?:purchase|transaction|payment|charge|order|thing|item)s?)`)],
  ["top", new RegExp(`^(?:前${COUNT}(?:名|大|个|类|项|家)?|top(?: (\\d{1,2}|three|five|ten))?)`)],
  ["forecast", /^(?:by (?:the )?end of (?:the |this )?month|(?:this )?month[- ]end forecast|forecast|will(?= .*(?:end of|this month)| i spend$)|(?:这个|本)?月[末底]会?|预计|预测|会(?=花|支出))/],
  ["yearly", /^(?:a year|per year|each year|every year|yearly|annually|annual|一年|每年|全年)/],
  ["monthly", /^(?:per month|a month|monthly|each month|every month|每个?月|一个月|月均)/],
  ["weekly", /^(?:per week|a week|weekly|each week|every week|每周|每个?星期|每个?礼拜|一周|一个?星期|一个?礼拜|周均)/],
  ["daily", /^(?:per day|a day|daily|each day|every day|每天|每日|一天|日均)/],
  ["average", /^(?:(?:the |my |on )?(?:average|avg)|每(?:次|回|顿|单|笔|趟)|平均|均价|平时|平常|往常|通常|一般|正常(?:情况下?|来说)?|per (?=(?!(?:person|second|minute|hour)\b)[a-z])|(?:i )?usual(?:ly)?|typical(?:ly)?|normal(?:ly)?)/],
  ["trend", /^(?:(?:graph|plot|chart)(?: of)?|画(?:个|一?张|成)?图|图表|曲线|history(?: of)?|(?:monthly|weekly) (?:breakdown|summary|totals?)|month[- ](?:by|over)[- ]month|(?:broken down )?by month|逐月|按月|每个?月(?:的)?(?:明细|对比|变化)|over time|trends?|这几个月|趋势|走势|变化|越来越(?:贵|多|高|少|低|便宜)?|more and more|(?:going|creeping|trending) (?:up|down) every month)/],
  ["compare", /^(?:compared (?:with|to)|compare|versus|vs\.?|(?:more|less|higher|lower) than(?= (?:last|this|yesterday|the (?:month|week|year)|usual|normal|average|i usually))|相比|对比|比较|比)/],
  ["more", /^(?:多不多|高不高|贵不贵|[多少](?:花|用|了|出|买)*(?!少)|高|低|便宜|(?:any )?(?:more(?: expensive)?|less(?: expensive)?|higher|lower|cheaper|pricier)(?! than)|(?:better|worse)(?: off)?|too (?:much|high|often)|(?:quite )?a lot|lots|算(?:不算)?(?:多|少|高|低)|超过(?!\s*[$\d]))/],
  ["month", /^(?:(?:which|what) months?|哪一?个月|哪几个月|哪些月份?|最(?:多|贵|高|大|少|低|小|便宜|省|能花|费钱|烧钱)的?(?:那|这)?一?个?月份?(?:是?哪(?:一)?个月)?|(?:the )?(?:biggest|largest|highest|best|worst|most expensive|priciest|cheapest|lowest|smallest)(?: (?:spending|income|earnings?|savings?))? month)/],
  ["which", /^哪(?:一?个|边)(?:比较|更)?贵?/],
  ["merchant", new RegExp(`^(?:where (?:do|did|have) i (?:shop|go|buy|been)(?:ping|ing)?|哪(?:些|几|一)?(?:家|个|间)?(?:店铺?|商家|商户|地方)|哪家|${COUNT}(?:家(?:店铺?|商家|商户)?|个(?:店铺?|商家|商户|地方))|(?:的)?(?:店铺?|商家|商户)|(?:which|what) (?:merchant|store|shop|place)s?|where (?:do|did) i(?= eat)|merchants?|stores?|shops?|places?)`)],
  ["merchant", /^(?:谁|whom?|who|按(?:店铺?|商家|商户)(?:看|算|分|列|统计)?|(?:by|per|each) (?:store|shop|merchant|place|restaurant)s?)/],
  ["least", /^(?:smallest|(?:the )?least|lowest|cheapest|最少|最低|最小|最便宜|最省(?:钱)?)/],
  ["extreme", /^(?:(?:the |my )?(\d{1,2}|two|three|four|five|six|ten) (?:biggest|largest|highest|priciest|most expensive)|(?:the |my )?(?:biggest|largest|highest|priciest|most expensive) (\d{1,2}|two|three|four|five|six|ten)(?= [a-z])|biggest|largest|highest|priciest|costliest|(?:the )?most(?: expensive)?|(?:big|large)(?= (?:purchase|transaction|payment|charge|expense|bill)s?\b)|最多|最大|最高|最贵|最(?:狠|凶|猛|能花|费钱|烧钱|败家)|大额的?|大笔的?)/],
  ["count", /^(?:how many(?: times)?|number of|count|几(?:次|单|趟|回|遍|杯|顿|餐|个)|(?:哪几|几)笔|多少(?:笔|次|单|趟|回|杯|顿|个))/],
  ["list", /^(?:(?:the |my )?(?:last|latest|recent|most recent)(?: (?:\d{1,2}|few|couple(?: of)?|three|five|ten))? (?:transactions|purchases|charges|payments|expenses)|最近的?(?:几|\d{1,2}|[三五十])笔(?:交易|消费|支出|流水)?|which|show|list|what are|what did i (?:buy|purchase|get|order|pay for|spend (?:money|it) on)|哪些|还?有(?:没有)?(?:别的|其[他它]的?)|有(?:什么|哪些)|列出|显示|展示|翻出|调出|查看|打开|find|pull up|look up|search(?: for)?|明细|记录|清单|(?:买|花|付|吃|喝)(?:了|过)?(?:些|点)?(?:什么|啥)(?:东西|钱)?)/],
  ["earned", /^(?:(?:did|do|does|has|have) my (?:savings|money|accounts?) (?:make|made|earn(?:ed)?)|能?(?:赚|挣)(?=多少|几多|$)|(?:公司|老板|单位)(?:给我?|帮我)?(?:发|付|打)(?:了|给)?我?(?:的)?|(?:(?:did|do) i get|have i (?:been|gotten|got)|was i|am i getting) paid(?= (?:in|last|this|since|so far|from|by))|how much (?:money )?did i (?:make|earn)|earn(?:ed)?|pa(?:y|ys|id) (?:me|us)|(?:发|付|打|转)(?:钱)?(?:给|了)*(?:我们?|咱们?)|赚(?:了|到)?|挣(?:了|到)?|搵(?:咗)?|(?:还|又)?进(?:了|来了?|账了)(?=多少|几多|.{0,2}钱)|拿(?:了|到)+(?=多少|几多|$)|收到(?:的|了|过)?|给(?:了|过)?我(?:过)?的?钱|came in|come in|coming in|received)/],
  ["spent", /^(?:(?:did i |have i |do i |i )?(?:spent|spend|blow|blew|burn(?:ed)?|drop(?:ped)?|waste[d]?)|go(?:es)? out|went out|came out(?: of (?:my|the) (?:account|bank|card))?|付(?:了|掉|出去)+(?=多少|几多|$)|(?:喝|吃|烧|用)掉(?:了|我)*|花(?:了|费|得|掉|出去)*|使(?:咗|了)|洗咗|消费|付款|用(?:了|掉|咗))/],
  ["total", /^(?:how much|(?:the )?damage|what (?:is|was|were) my|total|多少钱?|几多钱?|总额|合计)/],
  ["help", /^(?:(?:你|能|可以|都|会)*(?:能|会|可以)(?:问|做|干|回答)些?(?:什么|啥)|怎么(?:用|问)|帮助|help|what can (?:you|i) (?:do|ask)(?: you)?|how does this work|你好|您好|嗨|hello|hi|hey)/],
  ["not", /^(?:除了|除掉|除去|除开|不算|不含|不包括|不计|去掉|刨去|刨掉|扣掉|减掉|排除|without|excluding|except(?: for)?|besides|apart from|other than|not (?:counting|including)|leaving out|ignoring)/],
  ["outside", /^(?:以外|之外|外)的?/],
  ["join", /^(?:加(?!油|起来|在一起|薪|工资|拿大|币|元|一?次)|和|跟|与|同|还有|以及|、|,(?!\d)|&|and\b|or\b|plus\b)/],
  ["filler", /^(?:paid(?=$)|looking(?! (?:for|at))|(?:coming|due|expected)(?= (?:this|next) (?:week|month))|(?:did i |have i |i )?(?:spend|spent) (?:anything|any money)|(?:did i |have i |i )?(?:take|took|taken)(?! out)|(?:i(?:'ve)? |have i |did i )?(?:shopped|ate|eaten|tried|been)(?: (?:at|to|in))?|hmm*|yet|already|hey|okay|ok|well|i(?:'d)? (?:want|like|need|wanna|would like)(?: to)? (?:see|know|check|find out|look at)|exactly|what(?:'s| is| was| does)|(?:anything|something)(?= (?:\$|(?:go|gone|get|got|went|cost|increase|rise|become|over|under|above|below|between|from|at)\b))|looks?(?: like)?(?! for| up)|check|see|view|are|at this rate|all together|together|combined|across|put|status|progress|(?:did i |do i |have i |i |am i )?(?:buy|bought|order(?:ed)?|visit(?:ed)?|paying(?: for)?)|(?:i )?(?:forgot|forgotten)(?: to cancel)?|comes?|arrives?|lands?|(?:did i |have i |i )?(?:send|sent|transferred)(?: to)?|between|did i (?:pay|make)|(?:did i|do i|have i|i|to|we) (?:pay|paid)(?: for)?|(?:pay|paid) for|did|does|do|is|was|were|have|had|has|my|me|on|at|for|in|from|of|with|the|i|we|our|us|all|an|a|please|tell|give|can you|could you|let me know|am|how|everything|if|costs?|money|cash|it|this|that|these|those|there|to|by|be|been|so far|now|right now|currently|in total|in all|altogether|ever|just|about|roughly|really|actually|any|some|go(?:ing|es)?|went|visits?|get|got|amount|per|each|as|than|when i|(?:'s|'ve|'re|'m|'d|'ll))/],
  ["filler", /^(?:请问|请|(?:咱们?|我们?)家(?:里)?(?=一|每|这|上|今|去|平均|总|花|开)|总(?=支出|收入|花销|花费|开销|开支|消费)|帮我|告诉我|给我|(?:你)?(?:能不能|可不可以|可以|能)(?=帮|告诉|给我|跟我|查|看|说|讲|列|算)|跟我说|我?想知道|我?(?:想要?|需?要)(?:知道|了解|看看|看一看|看|问问|问|查查|查|算算|算)(?:一?下)?|嗯+|呃+|话说|那个(?=，|,| )|名下|一起|(?:最晚|最迟|最后)(?=什么时候|哪天|几号|几时)|正好|刚好|看一?下|看看|看|(?:买|喝|用|付|交|发|逛|坐)(?!的(?:花|一共|总共|多少|呢|$))|转(?:给)?(?:了|过)?|记(?:了|过)?|一[次回趟]|(?:之|以)?前|点(?:了|过)?|叫(?:了|过)?|刷(?:了|过|卡)?|被|分别|各(?:是)?|进度|进展|加(?:起来|在一起)|合在一起|忘(?:了|记)(?:取消|退订?)?的?|照(?:这样|现在这样)(?:下去|的话)?|按现在(?:这样|的速度)|距?离|之间|要(?=花|用|多少|几)|加(?=一?次油)|税后|找出来|列出来|挑出来|查一?下|查查|查|取(?:了|过)?(?=.{0,6}现金)|别的|其[他它]的?|算一?下|算算|一下|我们?的?|咱们?的?|自己的?|在|的|得|地|有没有|有|了|是不是|是|都|就|已经|到底|究竟|大概|大约|差不多|一共|总共|总的|所有|全部|目前|现在|到现在|到今天|为止|钱|花费|费用|费|吗|呢|吧|啊|呀|嘛|哦|啦|么|给|去|上面|上|方面|东西|里面|里|那|些|个|过|把|又|也|还|主要|大部分|情况|怎么样|如何|嘅|咗|喺|係|嘢|仲|每|到|\?|!|:|;|"|'|\.(?!\d)|,(?!\d)|。|，|；|：|“|”|「|」|《|》|\(|\)|—|–(?! ?\d)|-(?! ?\d))/],
];

// (a word that stops in the middle of a longer one is no match of it: the next that would do is tried)
const GRAMMAR = SAID.map(([word, pattern]) => [word, new RegExp(`(?:${pattern.source})(?:\\b|(?!\\w))`)] as const);

// ---- kinds of spending as people say them, beside the names on the category picker (query.ts)
const EVERYDAY: readonly [string[], RegExp][] = [
  [["dining", "groceries"], /^(?:吃喝|伙食|吃的|吃|食物|饮食|食嘢|food(?: and drinks?)?|eating)/],
  [["dining"], /^(?:在?外面吃饭?|出去吃饭?|出街食|下馆子|吃饭|食饭|饭钱|餐费|餐馆|餐厅|饭店|饭馆|堂食|聚餐|[一每]?(?:顿|餐)饭?|a meal|restaurants?|dining(?: out)?|eat(?:ing)? out|meals?)/],
  [["groceries"], /^(?:grocery (?:trips?|runs?)|(?:自己)?(?:在)?家里?(?:吃|做饭|煮饭)|(?:自己)?(?:做饭|煮饭)|(?:eating|cooking) (?:at home|in)|买菜|菜钱?(?![单谱名鸟])|买餸|食材|超市|grocer(?:y|ies)(?: shopping)?|supermarkets?)/],
  [["housing"], /^(?:房租|租金|交租|房贷|按揭|住房|房子|住|rent|mortgage|housing)/],
  [["utilities"], /^(?:水电(?:网|煤)?|水费|煤气|燃气|暖气|utilit(?:y|ies)(?: bills?)?)/],
  [["transport"], /^(?:交通|出行|通勤|车费|路费|坐车|公交|地铁|transport(?:ation)?|transit|commut(?:e|ing)|getting around)/],
  [["shopping"], /^(?:购物|(?:在?网上)?买东西|网购|网上购物|逛街|(?:online )?shopping|(?:buy(?:ing)? |bought )?online)/],
  [["health"], /^(?:医疗(?:健康)?|看病|看医生|健康|医药|medical|health(?:care)?|doctors?)/],
  [["entertainment"], /^(?:娱乐|玩乐?的?|玩儿|entertainment|fun)/],
  [["travel"], /^(?:旅行|旅游|出去玩|travel(?:l?ing)?|trips?|vacations?)/],
  [["education"], /^(?:教育|学费|补习|上课|education|tuition|school(?: fees)?|courses?)/],
  [["family"], /^(?:家人|家里|孩子|小孩|family|kids?|child(?:ren)?|child ?care|daycare)/],
  [["gifts"], /^(?:礼物(?:和捐款)?|捐(?:款|了|钱|出去)*|红包|送礼|人情|gifts?|donations?|charity)/],
  [["insurance"], /^(?:保险|保费|insurance)/],
  [["fees"], /^(?:手续费(?:和利息)?|银行费|银行收(?:的|了)?我?|被(?:银行)?收(?:的|了)?(?:什么|哪些)?费?|bank (?:fees|charg(?:es|ed))(?: me)?|fees)/],
  [["taxes"], /^(?:税款?|报税|taxes|tax)/],
  [["pay"], /^(?:工资|薪水|薪资|人工|salary|wages?|payroll|pay ?che(?:que|ck)s?)/],
  [["benefits"], /^(?:政府(?:给|发)?的?(?:补助|补贴|津贴|福利|钱)|津贴|government (?:benefits?|money|payments?|credits?|cheques?)|补助|补贴|牛奶金|(?:the )?(?:child )?benefits?|gst(?: ?(?:credits?|rebates?|退税|补助|返税|补贴))?|碳税(?:补贴|返还|退税)?|(?:the )?carbon (?:rebate|tax)s?)/],
];

// ---- things that are no category of their own: found in the wording of the lines
const THINGS: readonly [RegExp, RegExp][] = [
  [/^(?:喝的|饮料|饮品|drinks?)/, /\b(?:coffee|espresso|starbucks|tim hortons?|blenz|jj bean|nespresso|tea|boba|juice|smoothie|booster|jugo|liquor|wine|winery|beer|brewery|brewing|pub|bar)\b|chatime|gong ?cha|heytea|chagee|咖啡|奶茶|茶姬|喜茶|贡茶|饮品|酒(?!店)/],
  [/^(?:买?酒(?!店)|喝酒|酒水|alcohol|liquor|wine|beer|booze)/, /\b(?:liquor|wine|winery|beer|brewery|brewing|spirits|bcls|bclds|lcbo|cellars?)\b|酒(?!店)/],
  [/^(?:买?书(?!包)|看书|books?)/, /\b(?:books?|bookstore|indigo|chapters|kindle|audible|abebooks)\b|书店|图书/],
  [/^(?:买?游戏|打游戏|充值|(?:video )?games?|gaming)/, /\b(?:steam(?:games)?|playstation|nintendo|xbox|epic ?games|roblox|hoyoverse|mihoyo|riot|blizzard|ea games|ubisoft)\b|游戏/],
  [/^(?:看?电影票?|movies?(?: tickets?)?|(?:the )?cinema)/, /\b(?:cineplex|cinemas?|landmark|imax|theatres?|scotiabank theatre)\b|影院|影城|电影/],
  [/^(?:演唱会|演出|看演出|门票|concerts?(?: tickets?)?|gigs?|live shows?)/, /\b(?:ticketmaster|stubhub|live ?nation|eventbrite|seatgeek|axs|concert|vivid ?seats)\b|演出|演唱会|大麦/],
  [/^(?:滑雪|雪票|ski(?:ing)?|snowboard(?:ing)?)/, /\b(?:ski|skiing|snow|whistler|blackcomb|grouse|cypress mountain|seymour|big white|sun peaks|silver star|epic pass|ikon)\b|滑雪|雪场/],
  [/^(?:化妆品?|护肤品?|美妆|美容|美甲|makeup|cosmetics|skin ?care|beauty|nails)/, /\b(?:sephora|beauty|cosmetics?|skin ?care|olay|shiseido|nails?|spa|lash|brow)\b|美容|美甲|化妆|护肤/],
  [/^(?:买?烟(?!花(?!了|费|掉))|抽烟|cigarettes?|smok(?:es|ing)|vap(?:es?|ing))/, /\b(?:smoke|tobacco|vape|cigar\w*)\b|烟草/],
  [/^(?:甜品|蛋糕|面包(?!车)|糕点|冰淇淋|desserts?|cakes?|bakery|bakeries|ice cream)/, /\b(?:bakery|bakehouse|cakes?|desserts?|patisserie|donuts?|ice ?cream|gelato|creamery|pastry)\b|甜品|蛋糕|面包|烘焙|冰淇淋/],
  [/^(?:家具|家居|furniture|home goods)/, /\b(?:ikea|structube|wayfair|furniture|the brick|leon'?s|homesense|home ?sense|urban barn|west elm)\b|宜家|家具|家居/],
  [/^(?:电子产品|数码|电器|electronics|gadgets)/, /\b(?:best ?buy|apple store|memory express|canada computers|newegg|visions|samsung)\b|数码|电器/],
  [/^(?:视频(?:会员|网站|平台)?|追剧|streaming(?: services?)?)/, /\b(?:netflix|disney ?(?:plus|\+)?|crave|prime video|hulu|youtube ?premium|paramount|hbo|apple tv|iqiyi|viki|bilibili|wetv)\b|爱奇艺|腾讯视频|优酷|哔哩哔哩|芒果tv/],
  [/^(?:音乐(?:会员|软件)?|听歌|music(?: streaming| subscriptions?)?)/, /\b(?:spotify|apple music|youtube ?music|tidal|deezer|soundcloud)\b|qq音乐|网易云/],
  [/^(?:ai(?: ?(?:会员|工具|订阅|软件|subscriptions?|tools?))?(?![a-z]))/, /\b(?:openai|chatgpt|claude|anthropic|midjourney|perplexity|copilot|cursor|gemini|runway|elevenlabs|deepseek|kimi)\b|豆包/],
  [/^(?:年终奖|奖金|分红|bonus(?:es)?)/, /\bbonus\b|奖金|年终奖|分红/],
  [/^(?:咖啡|coffees?)/, /\b(?:coffee|espresso|starbucks|tim hortons?|blenz|jj bean|second cup|nespresso|matchstick|49th parallel|bean around|artigiano|timbertrain|bridgehead)\b|咖啡|星巴克/],
  [/^(?:奶茶|珍珠奶茶|bubble tea|boba|milk tea)/, /bubble ?tea|\bboba\b|milk ?tea|chatime|coco fresh|gong ?cha|presotea|sharetea|tiger sugar|yi ?fang|xing ?fu ?tang|truedan|heytea|chagee|molly tea|mixue|nayuki|chapanda|bengong|happy lemon|milksha|wushiland|sunright|koi th|奶茶|喜茶|贡茶|茶姬|奶白|茶百道|蜜雪|奈雪|五十岚|迷客夏|快乐柠檬|本宫/],
  [/^(?:打车|打的|叫车|出租车|taxis?|ubers?|cabs?|ride ?shares?)/, /\b(?:uber(?! ?eats)|lyft|taxi|cabs?|kabu)\b|出租车|打车|滴滴/],
  [/^(?:加油|油费|油钱|汽油|油(?![条饼漆])|gas(?: station)?|petrol|fuel)/, /\b(?:esso|shell|chevron|petro ?-?canada|husky|mobil|canco|super ?save|gas|fuel|petrol)\b|加油/],
  [/^(?:停车费?|泊车|parking)/, /\bpark(?:ing|plus)\b|easypark|impark|diamond parking|paybyphone|honk ?mobile|停车/],
  [/^(?:外卖|送餐|外送|(?:food )?delivery|take ?-?out)/, /uber ?eats|doordash|skip ?the ?dishes|fantuan|hungry ?panda|chowbus|饭团|熊猫/],
  [/^(?:健身房?|gym|fitness|yoga)/, /\b(?:gym|fitness|yoga|pilates|ymca|goodlife|orangetheory|club ?16|fit ?4 ?less|classpass|equinox|crossfit|climbing|bouldering)\b|健身|瑜伽/],
  [/^(?:理发|剪头发|美发|hair ?cuts?|barbers?|hairdressers?)/, /\b(?:hair|salon|barber)|理发|美发/],
  [/^(?:手机费|话费|电话费|(?:cell |mobile )?phone(?: bills?| plans?)?|mobile)/, /\b(?:telus|rogers|bell|fido|koodo|freedom|virgin plus|public mobile|chatr|lucky mobile|phonebox|phone|mobile|wireless)\b|电话|手机/],
  [/^(?:网费|上网|宽带|internet(?: bills?)?|wi-?fi)/, /\b(?:internet|broadband|shaw|novus|oxio|teksavvy|lightspeed)\b|宽带/],
  [/^(?:电费|electricity(?: bills?)?|power bills?|hydro)/, /\b(?:hydro|electric(?:ity)?|enmax|epcor)\b|电费/],
  [/^(?:机票|flights?|air ?fares?|plane tickets?)/, /\b(?:airlines?|airways|air canada|westjet|porter|flair|lufthansa)\b|航空/],
  [/^(?:酒店|旅馆|hotels?|airbnbs?)/, /\b(?:hotels?|inn|motel|airbnb|marriott|hilton|hyatt|sheraton|booking ?com)\b|酒店|爱彼迎/],
  [/^(?:衣服|买衣服|穿的|clothes|clothing)/, /\b(?:uniqlo|zara|h ?& ?m|aritzia|lululemon|nike|adidas|old navy|winners|simons|gap)\b|优衣库/],
  [/^(?:牙医|看牙|dentists?|dental)/, /\bdent(?:al|ist)|牙/],
  [/^(?:买药|药费|药店|药|pharmac(?:y|ies)|drug ?stores?|medicine)/, /\bpharm|shoppers drug|london drugs|rexall|药/],
  [/^(?:养?宠物|猫狗|猫|狗|(?:my )?(?:pets?|dogs?|cats?)|vets?|veterinar(?:y|ian))/, /\b(?:pets?|petsmart|petland|petvalu|tisol|bosley|vet|veterinar\w*|animal (?:hosp\w*|clinic))\b|宠物|兽医/],
  [/^(?:养?(?:一?辆|一?部|一?台)?车(?:子|上)?|汽车|(?:my )?(?:car|vehicle)|driving)/, /\b(?:esso|shell|chevron|petro ?-?canada|husky|mobil|canco|super ?save|gas bar|fuel|petrol|park(?:ing|plus)|easypark|impark|paybyphone|honk ?mobile|icbc|car ?wash|auto(?:motive| ?parts?| ?repair| ?service| ?glass)?|tires?|tyres?|lube|mechanic|collision|toyota|honda|hyundai|kia|mazda|nissan|subaru|volkswagen|tesla)\b|加油|停车|洗车|修车/],
];
/** And kinds of line that are told by more than their wording. */
const MONEYS: readonly [string, RegExp][] = [
  ["USD", /^(?:(?:用)?美[元金刀](?:消费|支出|账单)?|us dollars?|usd|(?:in )?american dollars?)/], ["CNY", /^(?:(?:用)?人民币(?:消费|支出)?|rmb|cny|(?:chinese )?yuan)/], ["EUR", /^(?:(?:用)?欧元(?:消费|支出)?|euros?|eur)/], ["JPY", /^(?:(?:用)?日[元币](?:消费|支出)?|(?:japanese )?yen|jpy)/],
  ["HKD", /^(?:(?:用)?港[币元](?:消费|支出)?|hong kong dollars?|hkd)/], ["GBP", /^(?:(?:用)?英镑(?:消费|支出)?|(?:british )?pounds?|gbp)/], ["KRW", /^(?:(?:用)?韩[元币](?:消费|支出)?|(?:korean )?won|krw)/],
];
const OF: readonly [LinesOf, RegExp, (row: Shown, cash: boolean) => boolean][] = [
  ["received", /^(?:(?:谁|别人|朋友|有人)(?:都)?给(?:了|过)?我(?:的)?(?:钱)?(?=多少|几多|$)|人(?:给我)(?:转|打|汇)(?:过|了)*(?:钱|账|款)?|(?:did |has )?any(?:one|body) (?:sen[dt]|transfer(?:red)?) me(?: any)?(?: money)?|谁(?:给我)?(?:转|打|汇|发)(?:给我)?(?:过|了)*(?:钱|账|款|红包)?|(?:别人|朋友)(?:转|打|汇)(?:给)?[我你]?的?(?:钱|款)?|e-?transfers? from (?:others|people|friends)|(?:收到|转进来)的(?:转账|钱|款)|who (?:sent|transferred|e-?transferred) me(?: (?:money|cash))?|(?:money|e-?transfers?|transfers?) (?:i )?(?:received|got|sent to me)|received e-?transfers?|incoming e-?transfers?)/, ({ txn }) => txn.amount > 0 && isETransfer(haystack(txn))],
  ["sent", /^(?:(?:did i |have i |i )?(?:transfer(?:red)?|sent|send)(?: money)? (?:out|to (?:others|people|friends|someone))|(?:我)?(?:给|向)(?:谁|别人|朋友)(?:转|打|汇)(?:过|了)*(?:钱|账|款)?|转(?:给别人|出去)的?(?:钱|款)?|e-?transfers? to (?:others|people|friends)|(?:who did i |i )?(?:send|sent|transfer|transferred) money(?: to)?|(?:money |sent |outgoing |by )*(?:interac )?e-?transfers?(?: (?:i )?sent)?|电子转账)/, ({ txn }) => txn.amount < 0 && isETransfer(haystack(txn))],
  // (with an account for cash, what was paid from it; else what came out of a machine, which is all there is to see of it)
  ["cash", /^(?:用?现金(?:花的|消费)?|取(?:的|了|过)*(?:多少|几多)?(?:现金?|钱)|(?:in |with )?cash(?: (?:withdrawals?|spending|payments?|purchases?))?(?! (?:left|flow|back|do|did|have))|(?:atm )?withdrawals?|(?:did i )?(?:(?:take|took) (?:out(?: (?:cash|money))?|cash|money)|(?:withdraw|withdrew)(?: (?:cash|money))?))/, ({ txn, account }, cash) => cash ? account.wallet === "cash" : txn.amount < 0 && /\b(?:atm|abm|cash|machine) (?:withdrawal|w\/?d)|\bwithdrawal\b|\bcash advance\b|取现|取款/i.test(haystack(txn))],
  // (what was charged, and not the interest an account earns)
  ["interest", /^(?:(?:交|付|花|还)(?:了|过|的)*(?:多少|几多)?(?:的)?利息(?:钱|费)?|利息(?:花|交|付)(?:了|的|过)*|利息(?:支出|费用?)|(?:信用卡|贷款|房贷|车贷|透支)的?利息|interest (?:i (?:paid|pay)|paid|charged|charges?)|(?:credit card|loan|mortgage|overdraft) interest)/, ({ txn }) => txn.amount < 0 && /\binterest\b|利息/i.test(haystack(txn))],
  ["foreign", /^(?:外币(?:消费|支出|花的)?|(?:在)?国外(?:花的|消费)?|foreign(?: (?:currency|exchange))?(?: (?:transactions?|purchases?|charges?|spending))?|(?:purchases? )?in (?:an)?other currenc(?:y|ies)|purchases? in foreign currenc(?:y|ies)|(?:overseas|abroad)(?: (?:purchases?|spending))?)/, ({ txn }) => txn.amount < 0 && txn.foreign !== undefined],
];

// ---- kinds of line the search knows by one word (query.ts)
const KINDS: readonly [string, RegExp][] = [
  ["收入", /^(?:收入|进账|入账|income|earnings|deposits?)/], ["支出", /^(?:(?:生活|日常|基本)的?(?:开销|开支|花销|支出|费用?)|(?:living|household|basic) (?:expenses?|costs?|spending)|支出|开销|开支|花销|expen(?:ses?|ditures?)|spending|outgoings)/], ["转账", /^(?:转账|transfers?)/],
  ["没分类", /^(?:没有?分类|还没有?分类|未分类|(?:haven't|have not|not)(?: i| been| yet)* (?:categori[sz]ed|sorted)|unsorted|uncategori[sz]ed)/], ["重复", /^(?:重复(?:扣款|收费|扣费|的)?|(?:扣|刷|收|付)(?:了)?(?:两|2|二)次(?:的|钱|款)?|(?:(?:am i|was i|did i get|have i been) )?(?:being |getting )?charged twice|double[- ]charg(?:es?|ed)|charged double|copies|duplicates?|charged twice)/],
  ["订阅", /^(?:订阅|会员费?|subscriptions?|memberships?)/],
];
const ACCOUNTS: readonly [AccountKind, RegExp][] = [
  ["credit", /^(?:(?:这|那)张(?:信用)?卡|信用卡|(?:credit|my|the|this) ?cards?|credit(?! (?:score|rating|limit|report|card)))/], ["chequing", /^(?:支票(?:账户|户口)?|活期|借记卡|debit(?: cards?)?|che(?:quing|cking)(?: accounts?)?)/], ["savings", /^(?:储蓄(?:账户|户口)?(?!率)|savings(?: accounts?)?(?! (?:rate|goals?)))/],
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
const brandKeys = (): ReadonlySet<string> => brands ??= new Set(DICTIONARY.flatMap((e) => [e.name, ZH_NAMES[e.name] ?? "", /^\S*\w&\w\S*(?= )/.exec(e.name)?.[0] ?? ""]).filter((s) => s.length > 1).map((s) => key(fold(s))).filter((s) => !ORDINARY.test(s)));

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
    // (and "T&T" for "T&T Supermarket", which would be a T and a T)
    const signed = /^(\S*[a-z]&[a-z]\S*) /.exec(name);
    for (const half of [...(m?.slice(1) ?? []), ...(signed?.slice(1) ?? [])]) out.set(half, new Set([...(out.get(half) ?? []), ...ids]));
  }
  return out;
});
/** And by how its name, or one half of it, begins ("T&T" for "T&T Supermarket"): the lines of every shop whose name does. */
function begun(text: string, store: Store): ReadonlySet<string> | undefined {
  const name = key(fold(text)), han = /\p{Script=Han}/u.test(name);
  if (name.length < 2 || /^\d+$/.test(name)) return undefined;
  const ids = [...queryIndex(store).merchants, ...halves(store)].flatMap(([whole, of]) => (whole.startsWith(han ? name : `${name} `) ? [...of] : []));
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
    // (nor is what is delivered every meal out)
    if (named && !/^(?:pay|外卖)$/i.test(own.slice(0, named))) offer(named, part(name.kind!, named, name));
    for (const [ids, pattern] of EVERYDAY) if (match(pattern) && ids.every((id) => index.kinds.has(id))) offer(match(pattern), part("category", match(pattern), { ids }));
    for (const [accountKind, pattern] of ACCOUNTS) offer(match(pattern), part("account", match(pattern), { accountKind, accounts: new Set(index.rows.filter((r) => r.account.kind === accountKind).map((r) => r.account.id)) }));
    for (const [pattern, lines] of THINGS) if (match(pattern)) offer(match(pattern), () => part("merchant", match(pattern), { thing: true, lines: new Set(lineTexts(store).filter(([, text]) => lines.test(text)).map(([id]) => id)) })());
    for (const [currency, pattern] of MONEYS) if (match(pattern)) offer(match(pattern), part("merchant", match(pattern), { thing: true, lines: new Set(index.rows.filter(({ txn, account }) => txn.foreign?.currency === currency || account.currency === currency).map((r) => r.txn.id)) }));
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

/**
 * What a phone's notice of a payment says (assessment 1.39). A bank's app, or the phone's own wallet, tells of a purchase
 * in a sentence or two the moment it is made; an iPhone's Shortcut passes that on (src/server/inbox.ts), or, from the
 * wallet, the shop, the amount and the card in fields of their own. It is read here, on the device, by what all such
 * sentences have in common. No bank is named (IN-2), and nothing is guessed: which way the money went has to be said in
 * so many words, and a notice that a payment was turned down or is still to come, of an offer, a balance or a code, is
 * none of a payment, whatever amounts it has in it.
 */
import { parseAmount } from "./amounts";
import { maskNumbers, tidy } from "./text";

/** The parts a Shortcut can send: a notice's own (title, subtitle, body, and the app it came from), or the wallet's. */
export const PARTS = ["title", "subtitle", "body", "app", "merchant", "amount", "card", "name"] as const;
export type Notice = Partial<Record<(typeof PARTS)[number], string>>;

/** So much of a currency, in its smallest unit. `currency` null: "$" and no more, which is the account's own dollar. */
export type Sum = { amount: number; currency: string | null };
export type Said =
  /**
   * A payment made, or money that came (`way`). `sums`: what it was, the payment's own first (a purchase abroad can be
   * told in two currencies). `who`: the shop or the person, as the notice calls them.
   */
  | { is: "money"; way: "out" | "in"; sums: Sum[]; who: string; last4?: string; card?: string }
  | { is: "none"; why: "declined" | "to-come" | "told-before" | "offer" | "balance" | "code" | "summary" | "chat" | "other" | "no-amount" }
  /** It has an amount, and what became of it is not clear: for the person to look at. */
  | { is: "unclear"; sums: Sum[]; last4?: string };

const CODES: Readonly<Record<string, string>> = { "US$": "USD", "CA$": "CAD", "CAN$": "CAD", "C$": "CAD", "A$": "AUD", "AU$": "AUD", "NZ$": "NZD", "HK$": "HKD", "¥": "CNY", "￥": "CNY", "元": "CNY", "圆": "CNY", "RMB": "CNY", "人民币": "CNY", "€": "EUR", "£": "GBP", "円": "JPY", "加元": "CAD", "加币": "CAD", "美元": "USD", "美金": "USD", "港币": "HKD" };
const codeOf = (mark: string | undefined): string | null | undefined => {
  const said = (mark ?? "").replace(/\s/g, "").toUpperCase();
  return said === "" ? undefined : said === "$" ? null : CODES[said] ?? (/^[A-Z]{3}\$?$/.test(said) ? said.slice(0, 3) : null);
};
const MARK = "(?:CAN|CA|US|C|AU|A|NZ|HK)?\\$|(?:CAD|USD|EUR|GBP|CNY|RMB|HKD|JPY|AUD)\\s?\\$?|人民币|[¥￥€£]";
const AFTER = "\\$|(?:CAD|USD|EUR|GBP|CNY|RMB|HKD|JPY|AUD)(?![A-Za-z])|加元|加币|美元|美金|港币|[元圆€£円]";
const FIGURE = "\\d{1,3}(?:[,\\u00a0\\u202f ]\\d{3})+(?:[.,]\\d{1,2})?|\\d+(?:[.,]\\d{1,2})?";
const money = (): RegExp => new RegExp(`([-+\\u2212]\\s?)?(?:(${MARK})\\s?)?([-\\u2212]\\s?)?(${FIGURE})(?![\\d:/]|[.,-]\\d)(?:\\s?(${AFTER})|\\s?\\((${AFTER})\\))?`, "gi");

/** What stands before an amount that is not the payment's: a balance, a limit, what an alert was set for. And after one. */
const NOT_BEFORE = /(?:(?:^|[^\p{L}])(?:balance|available|credit|limit|points?|earned|rewards?|cash ?back|remaining|left|threshold|over|above|exceed(?:s|ed|ing)?|(?:more|less) than|at least|under|below|minimum|fee|tip|tax|solde|limite|disponible)|余额|可用|剩余|额度|限额|超过|低于|满|立减|手续费|积分)[^\p{L}\p{N}$¥￥]*(?:(?:of|is|was|now|to|by|de|est|为|是)[\s:：]*)*$/iu;
const NOT_AFTER = /^\s*(?:available|remaining|left|limit|or (?:more|over|above|less)|(?:is )?(?:the|your) (?:available|current)|disponible|可用|余额|以上|以内|优惠|红包|券|积分)/i;

type Found = Sum & { from: number; to: number; sign: "-" | "+" | "" };
/** Every amount of money in a text, where it stands. One with no currency is money only with its cents. */
function moneyIn(text: string): Found[] {
  const out: Found[] = [], each = money();
  for (let m = each.exec(text); m; m = each.exec(text)) {
    const [whole, before, mark, inner, figure, after, wrapped] = m, prefix = codeOf(mark), suffix = codeOf(after ?? wrapped);
    // (part of a longer word or number: "A1234", "4821-5")
    if (/[\p{L}\p{N}*•#][-.]?$/u.test(text.slice(0, m.index)) && !/[\p{Script=Han}]$/u.test(text.slice(0, m.index))) continue;
    if (prefix === undefined && suffix === undefined && !/^\d{1,3}(?:,\d{3})*\.\d{2}$|^\d+\.\d{2}$/.test(figure!)) continue;
    const currency = suffix ?? prefix ?? null;
    // ("12,34 $": the cents after a comma)
    const comma = /,\d{2}$/.test(figure!) && !/\.|,\d{3}/.test(figure!), amount = parseAmount(figure!.replace(/[\u00a0\u202f]/g, " "), currency ?? "CAD", comma ? { decimal: "," } : {});
    if (amount === null || amount === 0) continue;
    const sign = `${before ?? ""}${inner ?? ""}`.trim();
    out.push({ amount, currency, from: m.index, to: m.index + whole!.trimEnd().length, sign: sign === "" ? "" : sign.includes("+") ? "+" : "-" });
  }
  return out;
}
/** Those of them that can be the payment's: a fee is one only where it is all there is ("A monthly fee of $16.95 was charged"). */
const paidOf = (text: string): Found[] => {
  const all = moneyIn(text), before = (f: Found): string => text.slice(Math.max(0, f.from - 40), f.from);
  const paid = all.filter((f) => !NOT_BEFORE.test(before(f)) && !NOT_AFTER.test(text.slice(f.to, f.to + 30)));
  return paid.length ? paid : all.filter((f) => FEE.test(before(f)));
};
const FEE = /(?:\bfees?|\btax|手续费)[^\p{L}\p{N}$¥￥]*(?:(?:of|is|was|to|de|为|是)[\s:：]*)*$/iu;

/** So much of the same sentence: a full stop ends it, the point of an amount does not. */
const within = (most: number): string => `(?:[^.]|\\.(?=\\d)){0,${most}}`;
const DECLINED = /\bdeclin|\bnot (?:been )?(?:approved|authori[sz]ed|completed|processed|successful)|\bunsuccessful|\bfail(?:ed|ure)?\b|\bcould(?: not|n['’]t) (?:be )?(?:process|complet|authori)|\bdenied\b|\bblocked\b|\brejected\b|\battempted\b|\bstopped\b|\binsufficient funds\b|\bnsf\b|\breturned (?:unpaid|due to)\b|\brefus[ée]|\béchou|拒绝|失败|未成功|未完成|已拦截|已取消支付/i;
const CANCELLED = /\bcancell?ed\b|\bvoided\b|\bannul[ée]|已取消|已撤单/i;
/** Asked whether it was them: whether it goes through is not said. */
const ASKED = /\bdid you (?:make|just|authori|attempt)|\breply (?:yes|y|no|1)\b|\b(?:is|was) this you\b|\bconfirm (?:this|your|the|that|it)\b|是否(?:本人|您)|请确认是否/i;
const CODE = /\b(?:verification|security|one[- ]time|access|log[- ]?in|sign[- ]?in)\b[^.]{0,30}\b(?:code|password|passcode|pin)\b|\b(?:code|passcode) (?:is|:)|\bcode de (?:vérification|sécurité)|验证码|校验码|动态码|动态密码/i;
/** That money sent some time ago has reached the other side: it was told of when it was sent. */
const ARRIVED = new RegExp(`\\b(?:transfer|money|payment|funds)\\b${within(60)}\\b(?:you sent|to)\\b${within(80)}\\b(?:was|were|has been|have been|is) (?:now )?(?:deposited|accepted|claimed|picked up)\\b`, "i");
const TO_COME = /\b(?:is|are|was|were|falls?|comes?) due\b|\b(?:pre-?)?authori[sz]ation hold\b|\bhold of\b|\bdue (?:date|on|in|by|soon|today|tomorrow|now|jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec|\d)|\b(?:is|are) set (?:for|to)\b|\b(?:payment|amount|balance|bill) due\b|\bminimum (?:payment|amount)\b|\bstatement\b[^.]{0,30}\b(?:ready|available|here)\b|\b(?:new|latest|monthly) (?:e-?)?statement\b|\boverdue\b|\bpast due\b|\bupcoming\b|\bscheduled\b|\bwill (?:be|come|go|renew|charge)\b|\breminder\b|\brequest(?:ed|s|ing)?\b[^.]{0,40}(?:money|payment|\$|transfer)|\bexpir(?:e|es|ing)\b|à payer|échéance|dû le|sera (?:débité|prélevé)|还款日|前还款|请(?:于|在|尽快)|到期|账单已出|账单日|应还|最低还款|待还|待付款|待支付|未支付|即将|将于|将从|将在|请及时|催|预授权/i;
const DONE = /\b(?:was|were|has been|have been|been|just|successfully) (?:just |successfully )?(?:made|charged|debited|withdrawn|paid|posted|processed|completed|approved|authori[sz]ed|sent|deposited|credited|refunded|used)\b|\byou(?:['’]ve| have| just)? (?:just )?(?:spent|paid|made|used|sent|bought|withdrew|received|got)\b|成功|已支付|已付款|已扣|到账|完成/i;
const OFFER = /\bwhen you (?:spend|pay|use|shop|buy)\b|\bup to (?:CA|US)?\$|\b(?:earn|get|win|save|enjoy|claim|receive|unlock|redeem)\b[^.]{0,40}\b(?:back|bonus|points|off|rewards?|free|gift)\b|\b(?:earn|win|save) (?:an? )?(?:extra |additional )?(?:CA|US)?\$|\blimited[- ]time\b|\bapply (?:now|today)\b|\bpre-?approved\b|\byou(?:['’]re| are) eligible\b|\bpromo(?:tion|tional)?\b|\bsweepstakes?\b|\bcontest\b|\b\d+(?:\.\d+)?% (?:off|back|cash)\b|\b(?:gagnez|économisez|rabais)\b/i;
/** The same in Chinese, where a receipt too can say what was taken off ("已优惠 5 元"). */
const OFFER_ZH = /优惠|立减|抽奖|领取|领券|满减|减免|福利|活动|限时|补贴|特价|最高|可借|贷款|提额|免息/, OFFERED_ZH = /抽奖|领取|领券|最高|可借|限时/;
/** A message from a friend, where messages are passed on too: somebody writing of themselves, or asking; and the words of a bank's, which outweigh them. */
const FRIEND = /(?:^|[^\p{L}'’])(?:I|I['’](?:m|ll|ve|d)|[Ww]e|[Hh]e|[Ss]he|[Tt]hey|me|[Ll]et['’]?s|lol|haha|pls)(?![\p{L}'’])|\b(?:[Cc]an|[Cc]ould|[Ww]ould) (?:you|u)\b|我(?!行|司|们的)|咱|哈哈/u;
const BANKS = /\byour (?:[\p{L}'’]+ ){0,4}(?:card|account|visa|mastercard|amex|chequing|savings|payment|purchase)\b|\byou(?:['’]ve| have| just)* (?:made|spent|sent|received|paid|used|got)\b|\bending\b|您|尾号/iu;
/** What a stretch of days came to, or how a budget stands: no one payment. */
const SUMMARY = /\b(?:this|last|past|each|per) (?:week|month|year|weekend)\b|\bof your (?:CA|US)?\$|\bbudget\b|\b(?:weekly|monthly|daily|yearly) (?:summary|spending|report|recap|total|limit)\b|\btotal (?:spent|spending)\b|本月|本周|上周|上个?月|今年|累计|共(?:消费|支出|收入)|月报|周报|报告|预算/i;
const BALANCE = /\boverdrawn?\b|\bbalance\b|\bcredit limit\b|\bavailable credit\b|\bsolde\b|余额|额度/i;

const BACK = /\brefund(?:ed|s)?\b|\brevers(?:ed|al)\b|\breimburs|\bmoney back\b|\breturned to your\b|\brembours|退款|退回|冲正|撤销/i;
const OUT = /\b(?:che(?:que|ck) #?\d+|cleared|purchase|transaction|charge|charged|authori[sz]ation|authori[sz]ed|withdrawal|withdrew|withdrawn|withdraw|debit(?:ed)?|spent|spend|paid|bought|payment|sent|transfer(?:red)?|used)\b|\b(?:achat|paiement|retrait|débit|dépensé|payé|envoyé|virement)\b|消费|支出|支付|付款|扣款|扣费|扣除|充值|缴费|转出|转账|取款|取现|刷卡|还款|实付/i;
const IN = /\b(?:credited|received|deposit(?:ed)?|sent you|paid you|has sent you|added to your|incoming)\b|\b(?:dépôt|déposé|reçu|crédité)\b|到账|收款|收到|收钱|入账|转入|存入|收入|汇入|向[您你](?:转账|付款|支付|的.{0,8}转)/i;
/** Where words of both are there ("Mira Fernsby sent you a transfer", "You sent a transfer"), these settle it. */
const SURE_IN = /\b(?:sent|paid|transferred) you\b|\b(?:received|deposit(?:ed)?|credited)\b|(?:^|[^\p{L}])(?:reçu|dépôt|déposé|crédité)|到账|收到|收款|收钱|入账|转入|存入|汇入|向[您你]/iu;
const SURE_OUT = /\byou(?:['’]ve| have| just)? (?:just )?(?:sent|paid|spent)\b|\bwithdr[ae]w|\bpurchase\b|(?:^|[^\p{L}])(?:envoyé|achat|retrait)|消费|支出|(?:付款|支付)成功|成功.{0,20}(?:付款|支付)|转出/iu;
/** Words that are none of theirs, taken away before they are asked: whom money went to ("收款方"), when it will be there. */
const NOT_WAY = /收款(?:方|人|商户|商家|账户)|预计.{0,16}到账|\b(?:debit|credit) (?:card|mastercard|visa|account)s?\b|\bpayment (?:card|method)\b|支付(?:宝|方式|助手)|付款方式|微信支付|\bpay(?:ment)?s? alerts?\b/gi;

const E_TRANSFER = /\be-?\s?transfers?\b|\bvirement interac\b/i;
const MACHINE = /\b(?:atm|abm|cash machine|guichet)\b|取现|取款/i;
/** A payment made to the card the notice is about, by the person: no shop's. */
const TO_CARD = /\b(?:your|a|credit card|card) payment\b[^.]{0,60}\b(?:received|posted|credited|applied)\b|\bpayment (?:received|posted)\b|\b(?:received|thank you for|thanks for) (?:your|the|a) payment\b|\bpaiement (?:reçu|de votre)\b|还款(?:成功|已入账|到账)/i;

/** What is no name of a shop where a name was looked for. */
const GENERIC = /\b(?:alerts?|purchases?|transactions?|notices?|notifications?|payments?|cards?|visa|mastercard|amex|bank(?:ing)?|credit|debit|accounts?|spent|spending|charged?|deposits?|transfers?|authori[sz]ation|approved|withdrawals?|activity|wallet|refunds?|achat|paiement|carte|compte|new|update|hi|hello|dear)\b|消费|交易|提醒|通知|支付|付款|银行|信用卡|储蓄卡|借记卡|账户|动账|支付宝|微信|收款|到账|凭证|钱包/i;
const named = (text: string | undefined): string | null => { const said = clean(text ?? ""); return said !== "" && !GENERIC.test(said) && /\p{L}/u.test(said) && !paidOf(said).length ? said : null; };

/** Where a name ends: a full stop, the card or the account it was paid with, the day, the amount. */
const ENDS = new RegExp(`\\s*(?:\\s(?:amount|card|date|time|total|montant|金额|时间|日期|卡号|支付方式|付款方式|交易单号)\\s*[:：]|[;|·•!。；！，]|\\.(?=\\s|$)|\\s[-–—]\\s|,(?=\\s)|\\s?[(（\\[【]|[」』”"]|,?\\s+(?:on|using|with|via|from|for|to|in|by|sur|avec|pour|le)\\s+(?:(?:your|the|a|an|my|our|card|account|visa|mastercard|debit|credit|amex|chequing|checking|savings|votre|la|le|carte|compte)\\b|\\d|(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec|mon|tue|wed|thu|fri|sat|sun)[a-zû]*\\.?\\s+\\d|today\\b|amount\\b)|,?\\s+(?:ending|ends?|was|were|is|has|have|had|card|successfully|au montant|se terminant|a été)\\b|\\s+(?:for|of|de|pour|totalling|totaling)\\s+(?=(?:${MARK})|\\d)|\\s+at\\s+\\d|\\s*(?:${MARK})\\s?\\d|\\s*\\d[\\d,]*(?:\\.\\d+)?\\s?[元圆])`, "iu");
/** And in Chinese, where nothing stands between a name and what was done: not at once, for a name can begin so ("成功便利店"). */
const HAN_ENDS = /\s*(?:成功|已)?(?:消费|支付|付款|支出|扣款|完成|交易|转账|退款|成功|的)/;
const TIDY_END = /(?:[\s,.;:：，。、'’"”)\]】\-–—]|\p{Extended_Pictographic}|\ufe0f|\u200d)+$/u;
/** A name as it is kept: its numbers masked, without what it is wrapped in. */
const clean = (text: string): string => tidy(maskNumbers(text), 120).split(HELD).join(".").replace(/^(?:[\s'"“「『【《(（[:：,，.-]|\p{Extended_Pictographic}|\ufe0f|\u200d)+/u, "").replace(TIDY_END, "").trim();
const upTo = (words: string): string | null => {
  const han = HAN_ENDS.exec(words.slice(2)), text = han ? words.slice(0, han.index + 2) : words;
  const end = ENDS.exec(text), name = clean(end ? text.slice(0, end.index) : text);
  if (/^\d[\d\s.,]*[$€]/.test(text)) return null;
  return name.length > 1 && /\p{L}/u.test(name) && !/^(?:your|you|this|our|any|all|votre|once|least|home|\d{1,2}(?::\d\d)?\s?[ap]m|(?:the|an?|un|une|le|la) (?:atm|abm|machine|card|account|following|merchant|store|time|bank|branch|counter|guichet|compte|carte))\b|^[您你]/i.test(name) ? name.slice(0, 80) : null;
};
/** The first name that follows one of these words, where one does. */
function after(text: string, words: RegExp): string | null {
  const each = new RegExp(words.source, words.flags);
  for (let m = each.exec(text); m; m = each.exec(text)) {
    const name = upTo(text.slice(m.index + m[0].length));
    if (name) return name;
    each.lastIndex = m.index + Math.max(1, m[0].length);
  }
  return null;
}
/**
 * These words as a sentence has them, in small letters: a shop's name has them in capitals ("to AT THE BEACH CAFE"). (The
 * letters of French are letters too: `\b` does not know them.)
 */
const word = (words: string): RegExp => new RegExp(`(?:^|[^\\p{L}\\p{N}])(?:${words})\\s+`, "gu");
/** A short word's own full stop, which ends no sentence ("FERN ST. MARKET"), held as another sign until the name is read. */
const HELD = "\u2024";
const holding = (text: string): string => text.replace(/\b(ste?|ave|blvd|rd|dr|mrs?|ms|mme|mlle|inc|co|ltd|no|mt|ft|[a-z])\.(?=\s+(?!(?:your?|the|if|not|available|thank|it|this|call|reply|tap|view|see|did|questions|votre|vous)\b)[\p{L}\d])/giu, `$1${HELD}`);
const LABEL = /(?:(?:^|[^\p{L}])(?:merchant|payee|vendor|store|marchand|commerçant|recipient)(?: name)?(?=\s*[:：])|收款方|收款人|收款商户|收款商家|商户(?:名称|全称)?|商家(?:名称)?|对方(?:账户|户名)?|付款给|支付给|转账给)\s*[:：]?\s*/giu;
const BOUGHT = word("at|chez|auprès de"), PAID_TO = word("to|with|from|à|by"), CAME_FROM = word("from|de la part de|by|de|at");
/** "PEARBELL GROCER charged $12.00 to your card". */
const CHARGER = new RegExp(`(?:^|[:：.]\\s*)([^:：.$¥￥]{2,60}?)\\s+(?:has\\s+|just\\s+)?(?:charged|billed|debited)\\s+(?:you\\s+|your\\s[^.$]{2,40}\\s)?(?:${MARK})`, "i");
/** "Mira Fernsby sent you $50.00": the sender before what they did. */
const SENDER = /(?:^|[:：.]\s*)([^:：.$¥￥]{2,60}?)\s+(?:has\s+|just\s+)?(?:sent|paid|transferred)\s+you\b/i;
const HAN_BILL = /(?:支付|扣除|缴纳)(?:了)?\s*([^，。,；;\d¥￥$]{2,30}?)\s*(?:账单|费用|话费|电费|水费|订单|会员|服务)/;
const HAN_SHOP = /(?:在|于|向)\s*([^，。,；;\d¥￥$]{2,40}?)\s*(?:消费|支付|付款|支出|刷卡|转账|成功|完成|购买|交易)/;
const HAN_FOR = /(?:^|[，。；;:：·]\s*)([^，。,；;:：\d¥￥$]{2,20}?)\s*(?:自动)?(?:扣费|扣款|缴费)\s*[¥￥]?\d/;
const HAN_TO = /(?:转出|转账|汇款|汇出)[^，。,；;]{0,20}?(?:至|给|到)\s*([^，。,；;\d¥￥$]{2,30})/;
/** "You paid PEARBELL GROCER", over the amount. */
const YOU_PAID = /\b(?:you|vous)(?:['’]ve| have| just)? paid\s+/giu;
const HAN_FROM = /(?:收到|来自)\s*([^，。,；;\d¥￥$]{2,30}?)\s*(?:的)?(?:转账|付款|汇款|退款|红包|打款)|(?:^|[，。；;:：])\s*([^，。,；;:：\d¥￥$]{2,30}?)\s*(?:向[您你](?:转账|付款|支付)|(?:已)?退款)/;

/** The last digits of the card or the account that it is about. */
function digitsOf(text: string): string | undefined {
  const m = /(?:\bend(?:ing|s)?(?:\s+(?:in|with))?|\bse terminant par|尾号(?:为|是)?|末(?:四|4)位(?:为)?|后四位(?:为)?)\s*[:#]?\s*(?:[*x•·.]+\s?)?(\d{4,5})(?!\d)/i.exec(text)
    ?? /(?:[*x•·]{2,}|\.{3,}|…)\s?(\d{4,5})(?!\d)/i.exec(text)
    ?? /\b(?:card|account|visa|mastercard|amex|carte|compte|卡)\s*(?:no\.?|number|#)?\s*[:#]?\s*\(?(\d{4})\)?(?!\d|[-/:.]\d)/i.exec(text)
    ?? /(?:账户|账号|卡号?)\s*[:：]?\s*(\d{4})(?![\d年月日:：.])/.exec(text)
    ?? /(?:visa|mastercard|amex|card|chequing|savings|卡|账户)[^\d$¥￥]{0,12}\((\d{4})\)/i.exec(text);
  return m?.[1]?.slice(-4);
}

const sumsOf = (found: readonly Found[]): Sum[] => {
  const out: Sum[] = [];
  for (const { amount, currency } of found) if (!out.some((s) => s.currency === currency)) out.push({ amount: Math.abs(amount), currency });
  return out;
};
/** A text that is an amount and no more than where, when or with what: no sentence that says anything was done. */
const bare = (text: string): boolean => {
  const left = withoutSums(text), way = left.replace(NOT_WAY, " ");
  return !OUT.test(way) && !IN.test(way) && !BACK.test(way) && !/\b(?:you(?:r|['’]\p{L}+)?|is|are|was|were|now|to|for|of|has|have|will|this|that|it|away|by|and|or|if|when|i|me|my)\b/iu.test(left)
    && left.split(/\s+/).filter((word) => /\p{L}/u.test(word)).length <= 8 && (left.replace(/信用卡|储蓄卡|借记卡|尾号/g, "").match(/\p{Script=Han}/gu) ?? []).length <= 4;
};
const withoutSums = (text: string): string => moneyIn(text).reduceRight((rest, f) => `${rest.slice(0, f.from)} ${rest.slice(f.to)}`, text);
/** What stands in a part of its own beside the amount ("$3.20 - SKYLARK TRANSIT - Visa (4821)", or line by line): no card, and no word for what was done. */
const apart = (text: string): string | null => {
  const parts = text.split(/\s+[-–—|·•]\s+/).map(clean);
  return parts.length < 2 ? null : parts.find((one) => named(one) !== null && reads(one)) ?? parts.find((one) => /\p{L}{2}/u.test(one) && reads(one) && !moneyIn(one).length && !digitsOf(one) && !/^(?:\P{L}*(?:purchase|transaction|payment|alert|approved|refund|card|used|new|visa|mastercard|debit|credit|消费|支付|付款|交易|成功|提醒)\P{L}*)+$/iu.test(one)) ?? null;
};

/** Words that can only be a name: each begins as a name's do, but for the small ones between; in Chinese, short and with no verb in it. */
const reads = (text: string): boolean => {
  const words = text.split(/\s+/).filter((one) => one !== "");
  if (/\p{Script=Han}/u.test(text) && /[我你您的了请已在]|收到|转账|昨天|今天|花|扣[费款]|充值|缴费|提现|到账|手机号|尾号/.test(text)) return false;
  return words.length > 0 && words.length < 9 && words.every((one) => !/^\p{Ll}/u.test(one) || /^(?:of|the|and|on|in|at|de|du|des|la|le|les|à|et|for|to)$/.test(one)) && !/^(?:You|Your|This|We|From|To|For|Now|New)\b/.test(text);
};
/** A shop that stands right beside the amount, with no word between: "NETTLES DELI $11.20", "$9.99 STREAMBOX", "PEARBELL GROCER: $23.11". */
function beside(text: string, sum: Found): string | null {
  const before = text.slice(0, sum.from).replace(/[:：\s-]+$/, "").split(/[.;!。；！，:：]\s+|[。；！，：]|\s+[-–—|·•]\s+/).at(-1)!, behind = text.slice(sum.to);
  const first = named(before), next = /^,?\s+(?=[\p{Lu}\p{Lo}\d])/u.test(behind) ? upTo(behind.replace(/^[,\s]+/, "")) : null;
  return first && first.length > 1 && reads(first) ? first.slice(0, 80) : next && named(next) && reads(next) ? next : null;
}

export function readNotice(notice: Notice): Said {
  const part = (key: keyof Notice): string => tidy((notice[key] ?? "").replace(/\s*[\r\n]+\s*/g, " · "), 600);
  const [title, subtitle, body, merchant, card, name] = (["title", "subtitle", "body", "merchant", "card", "name"] as const).map(part) as [string, string, string, string, string, string];
  const last4 = digitsOf([title, subtitle, body, card, name].filter(Boolean).join(" | "));
  const about = (said: string): { last4?: string; card?: string } => ({ ...(last4 ? { last4 } : {}), ...(said && /\p{L}/u.test(said) ? { card: clean(said).slice(0, 60) } : {}) });
  const none = (why: Extract<Said, { is: "none" }>["why"]): Said => ({ is: "none", why });

  // the wallet's own fields, from the trigger of a payment made with the phone
  if (notice.amount !== undefined || notice.merchant !== undefined) {
    const given = part("amount"), found = paidOf(given), alone = found.length ? found : paidOf(`$${given}`), who = clean(merchant) || named(name) || clean(name);
    if (!alone.length) return none("no-amount");
    return who ? { is: "money", way: BACK.test(name) || alone[0]!.sign === "+" ? "in" : "out", sums: sumsOf(alone), who: who.slice(0, 80), ...about(card) } : { is: "unclear", sums: sumsOf(alone) };
  }

  const text = [title, subtitle, body].filter(Boolean).join(". ").replace(/\.\. /g, ". ");
  // (what it is about is said where the amount is)
  const said = [body, subtitle, title].find((one) => paidOf(one).length) ?? text, found = paidOf(said);
  if (CODE.test(text)) return none("code");
  if (DECLINED.test(text) || (CANCELLED.test(text) && !BACK.test(text))) return none("declined");
  if (!found.length) return none(!moneyIn(text).length ? "no-amount" : BALANCE.test(text) ? "balance" : "offer");
  const sums = sumsOf(found), sign = found[0]!.sign;
  // the wallet's own notice: the card over the shop, and the amount under it (and where)
  if (subtitle && said === body && bare(body) && !paidOf(subtitle).length && !/^\P{L}*$|^(?:\P{L}*(?:purchase|transaction|payment|alert|approved|refund|card|used)\P{L}*)+$/iu.test(subtitle))
    return { is: "money", way: sign === "+" || BACK.test(title) ? "in" : "out", sums, who: clean(subtitle).slice(0, 80), ...about(title) };
  if (ARRIVED.test(text)) return none("told-before");
  if (FRIEND.test(text) && !BANKS.test(text)) return none("chat");
  const unclear: Said = { is: "unclear", sums, ...(last4 ? { last4 } : {}) };
  if (ASKED.test(text)) return unclear;

  // (what the bank calls itself at the start is no name: "Pebble Alert: ...", "【...】")
  const sentence = holding(said.replace(/^\s*【[^】]{1,24}】\s*/, "").replace(/^[^:：.$¥￥]{2,30}\b(?:alert|notice|notification|alerte|info)s?\s*[:：]\s*/i, ""));
  const han = (m: RegExpExecArray | null): string | null => (m ? upTo((m[1] ?? m[2])!) : null);
  const sum = paidOf(sentence)[0] ?? found[0]!;
  const at = after(sentence, LABEL) ?? after(sentence, BOUGHT) ?? han(CHARGER.exec(sentence)) ?? han(HAN_SHOP.exec(sentence)) ?? han(HAN_BILL.exec(sentence)) ?? han(HAN_TO.exec(sentence)) ?? han(HAN_FOR.exec(sentence));
  // (a shop's own name says nothing of the payment: "DEPOSIT RETURN DEPOT", "DUE WEST DENIM", "BALANCE YOGA"; and a title
  // can be the shop's name: the words where the amount is go first)
  const shopped = at ?? apart(sentence) ?? beside(sentence, sum), less = shopped ?? after(sentence, PAID_TO), without = (words: string): string => (less ? words.split(less).join(" ") : words);
  const told = without(holding(text)), own = without(sentence).replace(NOT_WAY, " "), way = BACK.test(own) || IN.test(own) || OUT.test(own) ? own : told.replace(NOT_WAY, " ");
  const back = BACK.test(way), came = IN.test(way), went = OUT.test(way), done = DONE.test(told);
  if (TO_COME.test(told) && !(done && !/\b(?:will|due)\b|将|即将|待/.test(told))) return none("to-come");
  if (OFFER.test(told) || (OFFER_ZH.test(told) && (!done || OFFERED_ZH.test(told) || !(went || came || back)))) return none("offer");
  const to = after(sentence, PAID_TO), payee = to && !/^\p{Ll}/u.test(to) ? to : null;
  if (!at && !payee && SUMMARY.test(`${without(holding(title))} ${sentenceOf(without(sentence), less ? 0 : sum.from)}`)) return none("summary");
  if (!went && !came && !back && !at) {
    // the shop over the amount or beside it, and nothing else
    const shop = bare(without(said)) ? shopped ?? named(subtitle) ?? named(title) : null;
    if (shop) return { is: "money", way: sign === "+" ? "in" : "out", sums, who: shop.slice(0, 80), ...about("") };
    if (BALANCE.test(told)) return none("balance");
    return last4 || /\b(?:card|account|visa|mastercard|bank)\b|卡|账户/i.test(told) ? unclear : none("other");
  }

  const from = after(sentence, LABEL) ?? han(HAN_FROM.exec(sentence)) ?? han(SENDER.exec(sentence)) ?? after(sentence, CAME_FROM);
  const toCard = !back && !from && TO_CARD.test(text), inward = back || toCard || (came && (!went || (SURE_IN.test(way) && !SURE_OUT.test(way))));
  const shop = (inward ? (toCard ? null : from) : at ?? payee ?? after(title, YOU_PAID)) ?? shopped ?? named(subtitle) ?? named(title), sent = E_TRANSFER.test(text);
  const words = toCard ? "PAYMENT - THANK YOU" : sent ? `E-TRANSFER ${inward ? "RECEIVED" : "SENT"}${shop ? ` ${shop}` : ""}`
    : !inward && MACHINE.test(text) ? `ATM WITHDRAWAL${shop ? ` ${shop}` : ""}`
    : inward && !back && /\binterest\b|利息|收益/i.test(told) ? "INTEREST"
    : inward && !back && /\b(?:payroll|deposit(?:ed)?)\b|工资/i.test(told) ? `DIRECT DEPOSIT${shop ? ` ${shop}` : ""}`
    // (no shop in it: what was paid with, or what the notice calls itself, which the statement's own line will put right)
    : shop ?? /支付宝|微信支付|财付通/.exec(body)?.[0] ?? (clean(title) || clean(subtitle) || clean(withoutSums(sentence)).slice(0, 60));
  return words ? { is: "money", way: inward ? "in" : "out", sums, who: words.slice(0, 80), ...about("") } : unclear;
}

/** The sentence of a text that the character at `at` stands in. */
const sentenceOf = (text: string, at: number): string => { let from = 0; for (const one of text.split(/[.!?。！？](?=\s|$)/)) { if (at <= from + one.length) return one; from += one.length + 1; } return text; };

/** Whether there is an amount of money in it at all: what the server asks of a notice before it keeps it. */
export const tellsMoney = (notice: Notice): boolean =>
  (["title", "subtitle", "body"] as const).some((key) => moneyIn(tidy(notice[key] ?? "", 600)).some((f) => f.currency !== null || /\$/.test(notice[key]!))) || (notice.merchant !== undefined && /\d/.test(notice.amount ?? ""));

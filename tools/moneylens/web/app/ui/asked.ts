// The words around an answer: the question said back over its figure, in its own words where it was asked in this page's
// language, and what is worth asking after it. Every question offered here is one Ask understands (tests/ask.test.ts).
import type { AskResult, Chip, Idea } from "../../../src/app/ask";
import { plainly } from "../../../src/app/simplified";
import type { When } from "../../../src/app/when";
import { monthOf, type Day } from "../../../src/core/dates";
import { getLang, t, type Key } from "../i18n";
import { inSentence } from "./category";
import { monthSaid } from "./charts";
import { dayText } from "./meters";

export type Answered = Extract<AskResult, { status: "answer" }>;
type CategoryText = (id: string | null) => string;
const zh = (): boolean => getLang() === "zh";
/** Whether words that were typed can stand in a sentence of this page: those of the other language, or in traditional characters, are said again in its own. */
const ours = (text: string): boolean => /\p{Script=Han}/u.test(text) === zh() && (!zh() || plainly(text) === text.toLowerCase());
/** One space where there were several and between Chinese and figures or letters, none at the ends, and a capital to begin with. */
export const tidied = (text: string): string => text.replace(/([a-z0-9])(?=\p{Script=Han})|(\p{Script=Han})(?=[a-z0-9$])/giu, "$& ").replace(/ +/g, " ").replace(/ ([,.])/g, "$1").trim().replace(/^[a-z]/, (c) => c.toUpperCase());

/** A stretch of time by its name: the month, the day, the year, "last week", or its two ends. */
export function whenName(when: When, today: Day): string {
  if (when.days && when.from < "1901") return t(when.days === "weekend" ? "askWeekend" : "askWeekday");
  if (when.unit === "month") return monthSaid(monthOf(when.from), today);
  if (when.unit === "day") return dayText(when.from, today);
  if (when.unit === "year") return t("askYearOf", { year: when.from.slice(0, 4) });
  if (when.unit === "week" && when.back! < 2) return t(when.back === 0 ? "askWeekNow" : "askWeekLast");
  return t("askSpan", { from: dayText(when.from, today), to: dayText(when.to > today ? today : when.to, today) });
}
/** The same in a sentence: "in November", "on December 5", "last week". `near`: this month and the last by those words. */
export function whenSaid(when: When, today: Day, near = false): string {
  const close = when.back! < 2 && (when.unit === "month" ? (["askMonthNow", "askMonthLast"] as const) : when.unit === "year" ? (["askYearNow", "askYearLast"] as const) : null);
  if (near && close) return zh() ? t(close[when.back!]!) : ` ${t(close[when.back!]!)}`;
  const time = whenName(when, today);
  if (when.unit === "week" && when.back! < 2) return zh() ? time : ` ${time}`;
  if (when.unit === "day" || when.days) return t("askOnDay", { time });
  return when.unit === "month" || when.unit === "year" ? t("askIn", { time }) : t("askInSpan", { span: time });
}
function timeSaid(chip: Chip, today: Day): string {
  // (a festival's name does not say which days are counted)
  if (chip.when!.named) return whenSaid(chip.when!, today);
  const text = chip.text.toLowerCase().replace(/^(?:in|over|during) /, "");
  if (zh()) return ours(chip.text) ? chip.text : whenSaid(chip.when!, today, true);
  if (/^(?:the )?(?:last|past|previous) (?:\S+ )?(?:of )?(?:days|weeks|months|years)$|^(?:the )?past /.test(text)) return t("askIn", { time: `the ${text.replace(/^the /, "")}` });
  return /^(?:this|last|today|yesterday|tonight|the (?:day|week|month|year) before|year to date|recently|lately|these days|since) ?/.test(text) ? ` ${text}` : whenSaid(chip.when!, today);
}
/** A shop as it was typed; all in small letters, with a capital for each word. */
const shop = (text: string): string => (/^[a-z0-9 .&'-]+$/.test(text) ? text.replace(/(^|[ .&-])([a-z])/g, (_, a: string, b: string) => a + b.toUpperCase()) : text);

export type Pieces = { time: string; where: string; what: string; name: string; who: string; out: string };
/** What an answer is about, in the pieces its sentences are put together from. */
export function piecesOf(chips: readonly Chip[], categoryText: CategoryText, today: Day): Pieces {
  const kept = chips.filter((c) => !c.not), names = (list: readonly string[]): string => list.filter((s, i) => list.indexOf(s) === i).join(t("askAnd"));
  const nameOf = (c: Chip): string => (ours(c.text) && !/^grocery$/i.test(c.text)) || !c.ids ? c.text : names(c.ids.map((id) => inSentence(id, categoryText(id))));
  const of = (kind: Chip["kind"], thing = false): Chip[] => kept.filter((c) => c.kind === kind && !!c.thing === thing);
  const kinds = of("kind").filter((c) => !/^(?:支出|开销|开支|花销|(?:(?:living|household|basic) )?(?:expen|spending|costs?|outgoings))/i.test(c.text)).map((c) => /^(?:收入|进账|入账|income|earnings)/i.test(c.text) ? t("askIncome")
    : /^(?:订阅|会员|subscri|member)/i.test(c.text) ? inSentence("subscriptions", categoryText("subscriptions")) : /^(?:没分类|未分类|un)/i.test(c.text) ? inSentence(null, categoryText(null)) : c.text);
  const things = [...kinds, ...of("category").map(nameOf), ...of("merchant", true).map((c) => (c.of ? t(`askOf_${c.of}`) : c.text))];
  // (「外食的退款」, and not 「外食和退款」)
  const back = kept.some((c) => c.of === "refunds"), others = back ? things.filter((s) => s !== t("askOf_refunds")) : [];
  const name = others.length ? t("flowRefund", { name: names(others) }) : names(things), who = names(of("merchant").map((c) => shop(c.text))), out = chips.filter((c) => c.not);
  return {
    time: of("time").map((c) => timeSaid(c, today)).join(""),
    where: [...of("account").map((c) => t("askFrom", { name: c.text })), ...(who ? [t("askAt", { name: who })] : []),
      ...of("text").map((c) => t("askWriting", { name: c.text })), ...of("amount").map((c) => t("askBeyond", { name: c.text }))].join(""),
    what: name && t("askOn", { name }), name, who,
    out: out.length ? t("askWithout", { name: out.every((c) => ours(c.text)) ? out.map((c) => c.text).join(t("askAnd")) : t("askLeaving", { name: names(out.map(nameOf)) }) }) : "",
  };
}

const IDEAS: Record<Idea, Key> = {
  waiting: "askQWaiting", tax: "askQTax", left: "askQLeft", where: "askQWhere", why: "askQWhy", bills: "askQBills", kept: "askQKept", subscriptions: "askQSubscriptions", have: "askQHave",
  largest: "askQLargest", often: "askQOften", payday: "askQPayday", budget: "askQBudget", end: "askQEnd", endNext: "askQEndNext",
  christmas: "askQChristmas", lunar: "askQLunar", save: "askQSave", trips: "askQTrip",
};
export const ideaText = (idea: Idea): string => t(IDEAS[idea]);

/** The time before one that is on, as it is asked about in either language. */
const BEFORE = { day: ["昨天", "yesterday"], week: ["上周", "last week"], month: ["上个月", "last month"], year: ["去年", "last year"] } as const;
/** The most that is offered after an answer. */
const MOST = 3;
/** What is worth asking after this answer, about the same thing where it can be. */
export function nextOf(result: Extract<AskResult, { status: "answer" | "told" }>, asked: string, categoryText: CategoryText, today: Day): string[] {
  const ask = (key: Key, values?: Record<string, string>): string => tidied(t(key, values));
  const out: string[] = [];
  if (result.status === "told") {
    const { told } = result;
    if (told.about === "left") out.push(ask("askQAfford"), ask("askQBills"), ask("askQPayday"));
    else if (told.about === "have") out.push(ask("askQOwe"), ...(told.on ? [ask("askQHave")] : [ask("askQEndNext")]), ask("askQKept"));
    else if (told.about === "tax") out.push(ask("askQKept"), ask("askQWhere"), ask("askQSubscriptions"));
    else if (told.about === "trips") out.push(...(told.trips.length > 1 ? [ask("askQTrip"), ask("askQTripMost")] : [ask("askQTrips"), ask("askQTripMost")]), ask("askQWhere"));
    else if (told.about === "waiting") out.push(ask("askQLeft"), ask("askQOwe"), ask("askQWhere"));
    else if (told.about === "owe") out.push(...(told.accounts.length ? [ask("askQCard")] : []), ask("askQBills"), ask("askQHave"));
    else if (told.about === "bills") out.push(ask("askQEnough"), ask("askQPayday"), ask("askQSubscriptions"));
    else if (told.about === "payday") out.push(ask("askQBills"), ask("askQEnough"), ask("askQLeft"));
    else if (told.about === "then") out.push(...(told.why === "enough" ? [ask("askQEndNext")] : [ask("askQEnough")]), ...(told.thens.some((x) => x.items.some((d) => d.kind === "card")) ? [ask("askQCard")] : []), ask("askQBills"), ask("askQLeft"));
    else if (told.about === "card") out.push(ask("askQOwe"), ask("askQEnough"), ask("askQBills"));
    else if (told.about === "budget" || told.about === "overMonths") out.push(ask("askQWhere"), ask("askQLeft"));
    else if (told.about === "blind") out.push(ask("askQWhere"), ask("askQLargest"), ask("askQSubscriptions"));
    else if (told.about === "inside" && told.hours) out.push(zh() ? "周末和平时哪个花得多？" : "Weekends or weekdays, which costs more?", ask("askQWhere"), ask("askQOften"));
    else if (told.about === "inside") out.push(ask("askQAverage", { what: zh() ? inSentence("groceries", categoryText("groceries")) : t("askOn", { name: inSentence("groceries", categoryText("groceries")) }) }), ask("askQWhere"), ask("askQOften"));
    else if (told.about === "stopped") out.push(ask("askQSubscriptions"), ask("askQSave"), ask("askQBills"));
    else if (told.about === "quiet") out.push(ask("askQWhere"), ask("askQLeft"), ask("askQSave"));
    else if (told.about === "saveup") out.push(ask("askQGoals"), ask("askQSave"), ask("askQKept"));
    else if (told.about === "statements") out.push(ask("askQCard"), ask("askQBills"), ask("askQWhere"));
    else if (told.about === "save") out.push(ask("askQSubscriptions"), ask("askQWhere"), ask("askQLasts"));
    else if (told.about === "findings") out.push(ask("askQWhere"), ask("askQSave"), ask("askQBills"));
    else if (told.about === "runway") out.push(ask("askQKept"), ask("askQSave"), ask("askQHave"));
    else out.push(ask("askQKept"), ask("askQLeft"));
  } else {
    const { intent, when, results: [first] } = result, p = piecesOf(result.chips.filter((c) => c.kind !== "text" && c.kind !== "amount" && c.kind !== "account"), categoryText, today);
    // (of two times that were compared, the later one)
    const times = result.chips.filter((c) => c.kind === "time" && !c.when!.days).sort((a, b) => (a.when!.from < b.when!.from ? 1 : -1)), at = when ?? times[0]?.when;
    const what = p.what + p.where, time = times.length > 1 ? whenSaid(at!, today, true) : p.time || (at ? whenSaid(at, today) : ""), month = at?.unit === "month", now = month && at.back === 0;
    /** What was kept is told of a month or a year, or so: it says nothing of a day, or of weekends. */
    const kept = at?.unit === "day" || result.chips.some((c) => c.when?.days) ? [] : [ask("askQKeptIn", { time })];
    // (in Chinese the name comes first and by itself: 「Costco 平均每个月花多少」)
    const about = zh() ? p.name || p.where.replace(/^在/, "") : what;
    /** With what was left out, left out again: 「除了房租，平均每个月花多少？」, "How much do I spend a month, without rent?" */
    const less = (q: string): string => (!p.out ? q : zh() ? p.out + q : q.replace(/\??$/, (end) => p.out + end));
    const standing = first?.standing, bare = !what && !p.out;
    const why = month && standing && !standing.near ? ask(standing.by > 0 ? "askQWhyMore" : "askQWhyLess", { time, what: about }) : null;
    const usual = now && first?.usual === undefined ? ask("askQUsual", { time, what: about }) : null;
    // (nothing yet in a month that has only begun, a statement not being in yet: the same of the one before it)
    const begun = first ? undefined : result.chips.find((c) => c.kind === "time" && c.when!.back === 0 && c.when!.unit! in BEFORE);
    if (begun) out.push(asked.replace(begun.text, BEFORE[begun.when!.unit as keyof typeof BEFORE][/\p{Script=Han}/u.test(begun.text) ? 0 : 1]));
    // (and there is no more to ask about what there is none of)
    if (!first) out.push(ask("askQWhere"), ask("askQLargest"), ask("askQLeft"));
    else if (result.chips.some((c) => c.moved)) out.push(ask("askQCard"), ask("askQKept"), ask("askQHave"));
    else if (result.income) out.push(ask("askQPayday"), ask("askQKept"), ask("askQLeft"));
    // (lines with no category yet, or charged twice, are to be looked at, not added up over the months)
    else if (result.chips.some((c) => c.kind === "kind" && /^(?:没分类|未分类|un|重复|cop|dup|charged)/i.test(c.text))) out.push(ask("askQLargest"), ask("askQWhere"), ask("askQLeft"));
    else if (intent === "total") out.push(...(why ? [why] : usual ? [usual] : []), ...(bare ? [...kept, ask("askQLargestIn", { time, what: "" })] : [ask("askQAverage", { what: about }), ask("askQTrend", { what: about }), ask("askQTimes", { time, what: about })].map(less)));
    else if (intent === "where") out.push(...(first?.chart === "merchants" ? [ask("askQWhere")] : why ? [why] : month ? kept : []), ask("askQLargestIn", { time, what: "" }), first?.often ? ask("askQSubscriptions") : ask("askQOften"));
    else if (intent === "why" || intent === "compare") out.push(ask("askQWhereIn", { time: intent === "why" || month ? time : "" }), ...(usual && intent === "why" ? [usual] : []), ask("askQLeft"));
    else if (intent === "average" || intent === "trend") out.push(ask(intent === "trend" ? "askQAverage" : "askQTrend", { what: about }), ask("askQLargestIn", { time: "", what: zh() ? p.name : p.what }), ask("askQLeft"));
    else if (intent === "count" || intent === "latest" || intent === "list") out.push(ask("askQAverage", { what: about }), ...(intent === "count" ? [] : [ask("askQTimes", { time: intent === "list" ? time : "", what: about })]), ask("askQOften"));
    else if (intent === "every" || intent === "first") out.push(ask("askQAverage", { what: about }), ask("askQTrend", { what: about }), ask("askQOften"));
    else if (intent === "share") out.push(ask("askQTrend", { what: about }), ask("askQWhere"), ask("askQSave"));
    else if (intent === "rise" || intent === "fresh" || intent === "newShops") out.push(ask("askQSubscriptions"), ask("askQBills"), ask("askQSave"));
    else if (intent === "extreme") out.push(ask("askQWhereIn", { time }), ask("askQOften"), ask("askQSubscriptions"));
    else if (intent === "kept") out.push(ask("askQWhereIn", { time: month ? time : "" }), ask("askQGoals"), ask("askQLeft"));
    else if (intent === "forecast") out.push(ask("askQLeft"), ask("askQBills"), ask("askQWhere"));
    else out.push(ask("askQBills"), ask("askQLargest"), ask("askQLeft"));
  }
  const plain = (s: string): string => s.toLowerCase().replace(/[\s?？。.]/g, "");
  return out.filter((q, i) => plain(q) !== plain(asked) && out.findIndex((o) => plain(o) === plain(q)) === i).slice(0, MOST);
}

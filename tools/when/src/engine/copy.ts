// Short messages to paste into the group chat. The page chooses the tone and variant.
import { callSaid } from "./call";
import type { Left } from "./invited";
import { everyWhen, whenLabel } from "./minutes";
import { awaySaid, comingSaid, reason, type Tally } from "./rank";
import { clock, dateLabel, dayLabel, daysRange } from "./slots";
import { spaced } from "./text";
import type { Day, EventState, Lang, Part, Person } from "./types";
import { forecastLine, type Weather } from "./weather";

export type Tone = "plain" | "easy" | "funny";
/** `call`, in all of these: the gathering, where it is a call between places (call.ts). A time is then said for every one of them. */
type Call = Pick<EventState, "grain" | "hours" | "places">;
/**
 * Where it is (去哪儿), in all of these: in the words on the ticket; or, with `vote`, being chosen in 随便, which
 * anyone at the link can still have a say in.
 */
type Where = { where?: string; vote?: boolean };
/** `auto`, with a deadline: the time sets itself then (到点就自动定). */
export type InviteWords = { title: string; url: string; days: Day[]; deadline?: string; auto?: boolean; call?: Call } & Where;
export type NudgeWords = { title: string; url: string; missing: string[]; deadline?: string; auto?: boolean };
/** `from` and `to`: the minutes, when the time was set to part of its period. */
/** `weather`: the forecast for the time that was set, where it reaches; said on a line of its own, over the link. */
/** `starts`: the start times the host is asking about, on a line of their own too; the link is where they're tapped. */
/** `missing`: who was asked and hasn't said a thing: the link is where they still can (我也来). `late`: how many, where nobody knows who. */
/** `weekly`: it is every week (weekly.ts): this one is the first of them, or the next. `away`: who is there as a rule and can't make this one. `skipped`: the days before it that are off. */
export type ResultWords = { title: string; url: string; day: Day; part: Part; from?: number; to?: number; coming: number; asked: number; maybe: string[]; weather?: Weather | null; starts?: readonly number[]; missing?: readonly string[]; late?: number; call?: Call; weekly?: "first" | "next"; away?: readonly string[]; skipped?: readonly Day[] } & Where;

/**
 * How far it has got, for the group: who has filled in, one to a line, the way a group chat counts
 * itself in (接龙), and the time that suits the most of them so far. `left`: who is still to
 * answer, by name where the host wrote a list. `best`: null while no time suits enough of them. `ask`: whom the last line is for: whoever
 * is still to fill in, or the host, once nobody who was asked is missing; no one, where the host is
 * the one passing that on. `auto`: the time sets itself once everyone's in, or at the deadline.
 */
export type RollWords = { title: string; url: string; people: readonly Person[]; left: Pick<Left, "names" | "n">; best: Tally | null; ask: "rest" | "host" | null; auto?: boolean; deadline?: string; call?: Call };

/** What it came to (算账), after the total. The amounts are written out by the page; names are as the ledger has them. */
export type BillSaid = { n: number; payers: readonly string[]; each: { amount: string; of: number } | null };
/** `left`: how many still have to pay, from when the first of them has. */
export type BillWords = BillSaid & { title: string; url: string; total: string; left?: number };

type Variants<Words, Said = string> = Record<Lang, Record<Tone, readonly ((words: Words) => Said)[]>>;

function message(title: string, body: string, url: string, lang: Lang): string {
  return `${lang === "zh" ? `「${title}」` : `"${title}"`}\n${body}\n${url}`;
}

function choose<Words, Said>(variants: Variants<Words, Said>, words: Words, tone: Tone, lang: Lang, pick: number): Said {
  const choices = variants[lang][tone];
  const index = Number.isFinite(pick) ? Math.trunc(pick) : 0;
  return choices[((index % choices.length) + choices.length) % choices.length](words);
}

/** On a line of its own, like the forecast. */
function whereLine({ where, vote }: Where, lang: Lang): string[] {
  if (where) return [lang === "zh" ? `去哪儿：${where}` : `Where: ${where}`];
  return vote ? [lang === "zh" ? "去哪吃还在选，点链接来投票。" : "Still choosing where to eat. Vote at the link."] : [];
}

const dateRange = (days: Day[], lang: Lang): string => (days.length ? daysRange(days[0], days[days.length - 1], lang) : "");

function answerBy(deadline: string | undefined, lang: Lang, auto = false): string {
  if (!deadline) return "";
  if (auto) return lang === "zh" ? `最晚 ${deadline} 自动定时间，在那之前填好。` : ` The time gets set ${deadline}, so please reply before then.`;
  // a deadline that ends in a full stop of its own ("Thursday 8 p.m.") doesn't get a second one
  return lang === "zh" ? `请在 ${deadline} 前填好。` : ` Please reply by ${deadline}${deadline.endsWith(".") ? "" : "."}`;
}

const INVITES: Variants<{ dates: string }> = {
  zh: {
    plain: [
      ({ dates }) => `${dates}，请点链接填有空的时间。`,
      ({ dates }) => `想在${dates}约个时间，请在链接里选。`,
      ({ dates }) => `${dates}什么时候方便？请点链接填写。`,
    ],
    easy: [
      ({ dates }) => `${dates}找个时间聚聚，点链接选你有空的。`,
      ({ dates }) => `来约个时间吧，${dates}什么时候行？点链接填。`,
      ({ dates }) => `${dates}想一起聚聚，点链接说说什么时候有空。`,
    ],
    funny: [
      ({ dates }) => `日历开会了：${dates}，点链接选空档。`,
      ({ dates }) => `${dates}，让大家的日历碰个头，点链接填空档。`,
      ({ dates }) => `群聊征集空档：${dates}，点链接给日历投票。`,
    ],
  },
  en: {
    plain: [
      ({ dates }) => `Please mark when you're free, ${dates}, using the link.`,
      ({ dates }) => `We're picking a time, ${dates}. Please add when you're free below.`,
      ({ dates }) => `Which times work for you, ${dates}? Please answer at the link.`,
    ],
    easy: [
      ({ dates }) => `Let's get together! What works for you, ${dates}? Pick your times below.`,
      ({ dates }) => `Any gaps, ${dates}? Let's meet up. Tap the link and choose your times.`,
      ({ dates }) => `Time for a catch-up, ${dates}. Pop your free times in the link.`,
    ],
    funny: [
      ({ dates }) => `Calling a meeting of calendars, ${dates}. Give yours a vote at the link.`,
      ({ dates }) => `Can our calendars agree on anything, ${dates}? Add your free times below.`,
      ({ dates }) => `The group chat is seeking a date, ${dates}. Send your calendar's suggestions below.`,
    ],
  },
};

/** The first and last dates are already ordered by the page; deadlines are its own words. */
export function inviteText(words: InviteWords, tone: Tone, lang: Lang, pick = 0): string {
  const body = choose(INVITES, { dates: dateRange(words.days, lang) }, tone, lang, pick);
  const own = words.call ? (lang === "zh" ? "点开看到的，都是自己那边的时间。" : " You'll see it all in your own time.") : "";
  return message(words.title, [body + own + answerBy(words.deadline, lang, words.auto), ...whereLine(words, lang)].join("\n"), words.url, lang);
}

function missingPeople(names: string[], lang: Lang): string {
  if (!names.length) return lang === "zh" ? "还没填的朋友" : "Anyone who hasn't answered yet";
  if (names.length > 5) return lang === "zh" ? `还有 ${names.length} 位朋友没填` : `Still waiting for ${names.length} replies`;
  return names.join(lang === "zh" ? "、" : ", ");
}

const NUDGES: Variants<{ who: string }> = {
  zh: {
    plain: [
      ({ who }) => `${who}，方便时请点链接选时间。`,
      ({ who }) => `${who}，请在链接里填有空的时段。`,
      ({ who }) => `${who}，请点链接补充时间，方便大家安排。`,
    ],
    easy: [
      ({ who }) => `${who}，有空来链接里挑个时间吧。`,
      ({ who }) => `${who}，来填一下有空的时间？点链接就行。`,
      ({ who }) => `${who}，什么时候方便呀？在链接里说一声。`,
    ],
    funny: [
      ({ who }) => `日历来敲门：${who}，点链接填空档。`,
      ({ who }) => `群聊还在找日期：${who}，来链接里投一票。`,
      ({ who }) => `日历还没凑齐：${who}，点链接选个时间。`,
    ],
  },
  en: {
    plain: [
      ({ who }) => `${who}: please add your free times at the link when you can.`,
      ({ who }) => `${who}: please use the link to share which times work for you.`,
      ({ who }) => `${who}: a reminder to fill in your availability below.`,
    ],
    easy: [
      ({ who }) => `${who}: got a moment to pick a time? The link's below.`,
      ({ who }) => `${who}: come drop your free times in the link when you get a chance.`,
      ({ who }) => `${who}: what works for you? Pop your times in below.`,
    ],
    funny: [
      ({ who }) => `The calendars are still in talks. ${who}: add your free times below.`,
      ({ who }) => `Our group chat would love a date. ${who}: give your calendar a vote below.`,
      ({ who }) => `The calendar summit is open. ${who}: send your free times via the link.`,
    ],
  },
};

/** No guest list means a general reminder; a long guest list is counted, never cut short. */
export function nudgeText(words: NudgeWords, tone: Tone, lang: Lang, pick = 0): string {
  const body = choose(NUDGES, { who: missingPeople(words.missing, lang) }, tone, lang, pick);
  return message(words.title, body + answerBy(words.deadline, lang, words.auto), words.url, lang);
}

/** The line over the names, and the one after them. */
type Ends = readonly [over: string, after: string];

const ROLLS: Variants<number, Ends> = {
  zh: {
    plain: [
      (n) => [`已经有 ${n} 位填好了：`, "还没填的，请点链接选有空的时间。"],
      (n) => [`目前填好的有 ${n} 位：`, "其他朋友方便时，请点链接填一下。"],
      (n) => [`${n} 位已经填好：`, "这里没有你的名字，就请点链接补上。"],
    ],
    easy: [
      (n) => [`${n} 个人填好了：`, "还没填的点一下链接，十来秒就好。"],
      (n) => [`已经有 ${n} 个人啦：`, "下一个是谁？点链接接着填。"],
      (n) => [`来报到的有 ${n} 个：`, "没看到自己？点链接填一下。"],
    ],
    funny: [
      (n) => [`桌边坐了 ${n} 个：`, "椅子还空着，点链接来坐。"],
      (n) => [`${n} 本日历已经到场：`, "别的日历别躲了，点链接。"],
      (n) => [`已经入座 ${n} 位：`, "好位子不等人，点链接占一个。"],
    ],
  },
  en: {
    plain: [
      (n) => [`${n} have answered so far:`, "If you haven't yet, please add your free times at the link."],
      (n) => [`Answers so far (${n}):`, "Everyone else, please use the link when you can."],
      (n) => [`We've heard from ${n}:`, "If your name isn't here, please add your times below."],
    ],
    easy: [
      (n) => [`${n} of us are in:`, "Haven't yet? Tap the link, it only takes a few seconds."],
      (n) => [`We've got ${n} already:`, "Who's next? The link's below."],
      (n) => [`${n} down:`, "Don't see your name? Pop your times in below."],
    ],
    funny: [
      (n) => [`${n} chairs taken:`, "Yours is still empty. Claim it below."],
      (n) => [`${n} calendars have shown up:`, "The rest can stop hiding. The link's below."],
      (n) => [`Seated so far, ${n}:`, "The good seats are going. Grab one below."],
    ],
  },
};

/** Nobody who was asked is missing: the next step is the host's. */
const ROLLS_DONE: Variants<number, Ends> = {
  zh: {
    plain: [
      (n) => [`${n} 位都填好了：`, "请发起人点链接定时间。"],
      (n) => [`大家都填好了，一共 ${n} 位：`, "可以定时间了，请发起人点链接。"],
      () => ["都填好了，一位不差：", "请发起人点链接选一个时间。"],
    ],
    easy: [
      () => ["大家都填好了：", "发起人来定一下吧，点链接就行。"],
      (n) => [`${n} 个人全填好啦：`, "就等发起人定时间了，点链接。"],
      () => ["都填好了，一个不差：", "发起人，挑个时间定下来吧，点链接。"],
    ],
    funny: [
      () => ["人都坐齐了：", "就等发起人拍板，点链接。"],
      (n) => [`${n} 本日历全部到场：`, "发起人，该你落锤了，点链接。"],
      () => ["一把空椅子都没有了：", "发起人再不定，菜要凉了，点链接。"],
    ],
  },
  en: {
    plain: [
      (n) => [`All ${n} have answered:`, "Could the host please set the time at the link?"],
      (n) => [`Everyone has answered (${n}):`, "It's ready for the host to set the time below."],
      () => ["Nobody is missing:", "Host, please choose the time at the link."],
    ],
    easy: [
      () => ["Everyone's in:", "Over to the host. Tap the link and set the time."],
      (n) => [`That's all ${n} of us:`, "Host, pick a time and we're on. The link's below."],
      () => ["All done, nobody missing:", "Host, the link's below. Set it and we're set."],
    ],
    funny: [
      () => ["Every chair is taken:", "All eyes on the host. Set the time below."],
      (n) => [`All ${n} calendars are at the table:`, "Host, bring down the gavel. The link's below."],
      () => ["Not one empty chair:", "Host, set it before the food gets cold. The link's below."],
    ],
  },
};

/** Up to this many stand one to a line, numbered; more of them run on in one, and past `ROLL_MOST` the rest are only counted. */
const ROLL_LINES = 8;
const ROLL_MOST = 30;
function rollNames(names: readonly string[], lang: Lang): string {
  if (names.length <= ROLL_LINES) return names.map((name, i) => `${i + 1}. ${name}`).join("\n");
  const run = names.slice(0, ROLL_MOST).join(lang === "zh" ? "、" : ", ");
  if (names.length <= ROLL_MOST) return run;
  return lang === "zh" ? `${run}，还有 ${names.length - ROLL_MOST} 个` : `${run} and ${names.length - ROLL_MOST} more`;
}

/** Who has filled in, the time that suits the most of them, and what the group does next. */
export function rollText({ title, url, people, left, best, ask, auto = false, deadline, call }: RollWords, tone: Tone, lang: Lang, pick = 0): string {
  const zh = lang === "zh";
  const [over, after] = choose(ask === "rest" ? ROLLS : ROLLS_DONE, people.length, tone, lang, pick);
  const lines = [over, rollNames(people.map((p) => p.name), lang)];
  if (left.n > 0) {
    const named = left.names.length > 0 && left.names.length <= 5;
    if (zh) lines.push(`还差 ${left.n} 个${named ? `：${left.names.join("、")}` : ""}${auto ? `${named ? "。" : "，"}坐满就自动定时间` : ""}`);
    else lines.push(`${named ? `Still to answer: ${left.names.join(", ")}` : `${left.n} still to answer`}${auto ? ". The time sets itself once everyone's in" : ""}`);
  }
  if (best) {
    const said = call ? callSaid(call, lang, best.day, best.part, best.meet?.from, best.meet?.to) : null;
    const when = said?.when ?? whenLabel(best.day, best.part, lang, best.meet?.from, best.meet?.to);
    const who = reason(best, people, lang);
    if (zh) lines.push(`${ask === "rest" ? "现在最合适" : "最合适"}：${when}，${who}。`);
    else lines.push(`${ask === "rest" ? "Best so far" : "Best time"}: ${when}. ${who}.`);
    lines.push(...(said?.others ?? []));
  } else if (ask !== "rest") lines.push(zh ? "这几天还没凑上，得换几天。" : "No time suits enough of us. Other days, then?");
  // the host is asked for a time only where there's one to set
  if (ask === "rest") lines.push(after + answerBy(deadline, lang, auto));
  else if (ask === "host" && best) lines.push(after);
  return message(title, lines.join("\n"), url, lang);
}

// Keep the wording and the three-name boundary in agreement with rank.ts's reason().
function attendance(words: ResultWords, lang: Lang): string {
  if (words.asked > 1 && words.coming === words.asked) return lang === "zh" ? `${words.asked} 个人都能来` : `All ${words.asked} can come`;
  if (words.weekly) return [comingSaid(words.coming, words.maybe, lang), awaySaid(words.away ?? [], lang)].filter(Boolean).join(lang === "zh" ? "，" : ", ");
  const head = lang === "zh" ? `${words.asked} 个人里 ${words.coming} 个有空` : `${words.coming} of ${words.asked} free`;
  if (!words.maybe.length) return head;
  if (lang === "zh") return words.maybe.length <= 3 ? `${head}，${words.maybe.join("、")} 尽量来` : `${head}，${words.maybe.length} 个尽量来`;
  return `${head}, ${words.maybe.length <= 3 ? words.maybe.join(", ") : words.maybe.length} will try`;
}

const RESULTS: Variants<{ when: string; who: string }> = {
  zh: {
    plain: [
      ({ when, who }) => `定了：${when}。${who}。详情见链接。`,
      ({ when, who }) => `时间已定：${when}。${who}。点链接查看。`,
      ({ when, who }) => `就定${when}。${who}。链接里看详情。`,
    ],
    easy: [
      ({ when, who }) => `约好啦：${when}。${who}。点链接看看。`,
      ({ when, who }) => `那就${when}见。${who}。详情在链接里。`,
      ({ when, who }) => `时间有啦：${when}。${who}。点链接看。`,
    ],
    funny: [
      ({ when, who }) => `日历落笔：${when}。${who}。详情见链接。`,
      ({ when, who }) => `群聊有日期了：${when}。${who}。点链接看。`,
      ({ when, who }) => `日历们谈妥了：${when}。${who}。链接里见。`,
    ],
  },
  en: {
    plain: [
      ({ when, who }) => `The time is set: ${when}. ${who}. See the link for details.`,
      ({ when, who }) => `Confirmed for ${when}. ${who}. Check the details below.`,
      ({ when, who }) => `We're meeting ${when}. ${who}. Details at the link.`,
    ],
    easy: [
      ({ when, who }) => `It's a date: ${when}! ${who}. Take a look below.`,
      ({ when, who }) => `See you ${when}! ${who}. The details are in the link.`,
      ({ when, who }) => `We've got a time: ${when}. ${who}. Tap below for the plan.`,
    ],
    funny: [
      ({ when, who }) => `Our calendars have reached a deal: ${when}. ${who}. Details below.`,
      ({ when, who }) => `The group chat has a date: ${when}. ${who}. See the plan below.`,
      ({ when, who }) => `Calendar summit complete: ${when}. ${who}. Check the link for details.`,
    ],
  },
};

/** One that is every week, after the first of them: when the next is, and that whoever can't make it can say so. */
const NEXTS: Variants<{ when: string; who: string }> = {
  zh: {
    plain: [
      ({ when, who }) => `下一次：${when}。${who}。来不了的，请点链接说一声。`,
      ({ when, who }) => `照常：${when}。${who}。有变化请点链接改一下。`,
      ({ when, who }) => `提醒一下：${when}。${who}。来不了请在链接里点一下。`,
    ],
    easy: [
      ({ when, who }) => `老时间见：${when}。${who}。来不了就点链接说一声。`,
      ({ when, who }) => `又快到啦：${when}。${who}。来不了的点一下链接。`,
      ({ when, who }) => `这次还来吗？${when}。${who}。来不了就点链接。`,
    ],
    funny: [
      ({ when, who }) => `本周点名：${when}。${who}。请假的点链接。`,
      ({ when, who }) => `椅子给你留着：${when}。${who}。不来就点链接，让给别人。`,
      ({ when, who }) => `雷打不动：${when}。${who}。想请假？点链接，不用编理由。`,
    ],
  },
  en: {
    plain: [
      ({ when, who }) => `The next one: ${when}. ${who}. If you can't make it, please say so at the link.`,
      ({ when, who }) => `As usual: ${when}. ${who}. If that has changed for you, please tap the link.`,
      ({ when, who }) => `A reminder: ${when}. ${who}. Can't come? Please tap it at the link.`,
    ],
    easy: [
      ({ when, who }) => `Same time again: ${when}. ${who}. Can't make it? Tap the link.`,
      ({ when, who }) => `It's nearly that time: ${when}. ${who}. Tap below if you can't come.`,
      ({ when, who }) => `Are you in? ${when}. ${who}. If not, a tap at the link will do.`,
    ],
    funny: [
      ({ when, who }) => `Roll call: ${when}. ${who}. Excuses go in at the link.`,
      ({ when, who }) => `Your chair is waiting: ${when}. ${who}. Not coming? Give it away below.`,
      ({ when, who }) => `Come what may: ${when}. ${who}. Want out? Tap the link, no reasons needed.`,
    ],
  },
};
/** Those that are off before the next one. */
function skipLine(days: readonly Day[], lang: Lang): string {
  const said = days.map((day) => dateLabel(day, lang));
  return lang === "zh" ? `${said.join("、")}${said.length > 1 ? "都停" : "停一次"}。` : `Skipping ${said.length > 1 ? `${said.slice(0, -1).join(", ")} and ${said[said.length - 1]}` : said[0]}.`;
}

function startLine(starts: readonly number[], lang: Lang, call: boolean): string {
  // (each of them sees those times by their own clock, on the page)
  if (call) return lang === "zh" ? "几点开始？点链接，选你可以的。" : "What time to start? Tap the ones that suit you at the link.";
  const times = starts.map((at) => clock(at, lang)).join(lang === "zh" ? "、" : ", ");
  return lang === "zh" ? `几点开始：${times}？点你可以的。` : `What time to start: ${times}? Tap what suits you.`;
}

/** More than five aren't named, as in a nudge; nor is anyone where the host only said how many. */
function lateLine(missing: readonly string[], lang: Lang): string {
  const named = missing.length > 0 && missing.length <= 5;
  if (lang === "zh") return named ? `${missing.join("、")}，来的话点链接说一声。` : "还没说的朋友，来的话点链接说一声。";
  return named ? `${missing.join(", ")}: tap the link if you can come.` : "Haven't answered yet? Tap the link if you can come.";
}

/** Maybes are separate from the free count, just as on the gathering's page. */
export function resultText(words: ResultWords, tone: Tone, lang: Lang, pick = 0): string {
  // (the first is told as what it will be every week, and those after it by their dates)
  const first = words.weekly === "first";
  const said = words.call ? callSaid(words.call, lang, words.day, words.part, words.from, words.to, first) : null;
  const when = said?.when ?? (first ? everyWhen : whenLabel)(words.day, words.part, lang, words.from, words.to);
  const body = choose(words.weekly === "next" ? NEXTS : RESULTS, { when, who: attendance(words, lang) }, tone, lang, pick);
  const lines = [body, ...(said?.others ?? []), ...(words.skipped?.length ? [skipLine(words.skipped, lang)] : []), ...whereLine(words, lang)];
  if (first) lines.push(lang === "zh" ? `从 ${said?.day ?? dayLabel(words.day, lang)} 开始` : `Starting ${said?.day ?? dayLabel(words.day, lang)}`);
  if (words.weather) lines.push(forecastLine(words.weather, lang));
  if (words.starts?.length) lines.push(startLine(words.starts, lang, !!said));
  if (words.missing?.length || words.late) lines.push(lateLine(words.missing ?? [], lang));
  return message(words.title, lines.join("\n"), words.url, lang);
}

/**
 * Who paid, and what it is for each: "小美付的，6 个人每人 $35.40", "3 expenses, paid by May and Jo".
 * It stands on the slip under the ticket, and in the words for the group. More than three who paid are only counted.
 */
export function billSaid({ n, payers, each }: BillSaid, lang: Lang): string {
  const zh = lang === "zh";
  const many = n > 1 && (zh ? `${n} 笔` : `${n} expenses`);
  const [last, ...before] = [...payers].reverse();
  const names = zh || !before.length ? payers.join("、") : `${before.reverse().join(", ")} and ${last}`;
  const paid = payers.length > 0 && (payers.length > 3 ? (zh ? `${payers.length} 个人付的` : `paid by ${payers.length} people`) : zh ? `${spaced(names, "", "付")}付的` : `paid by ${names}`);
  const share = each && (zh ? `${each.of} 个人每人 ${each.amount}` : `${each.amount} each for ${each.of}`);
  return [many, paid, share].filter(Boolean).join(zh ? "，" : ", ");
}

const BILLS: Variants<string> = {
  zh: {
    plain: [
      (sum) => `账算好了：${sum}。点链接看你该转多少。`,
      (sum) => `账单在这里：${sum}。各人的数在链接里。`,
      (sum) => `${sum}。该转给谁、转多少，点链接看。`,
    ],
    easy: [
      (sum) => `账单出来啦：${sum}。点链接看看你的那份。`,
      (sum) => `算好啦，${sum}。有空点链接转一下。`,
      (sum) => `聚得开心，账也算好了：${sum}。点链接看你的那份。`,
    ],
    funny: [
      (sum) => `开心是真的，账单也是真的：${sum}。点链接看你那份。`,
      (sum) => `友情无价，账单有价：${sum}。点链接看你那份。`,
      (sum) => `计算器已经尽力了：${sum}。点链接认领你那份。`,
    ],
  },
  en: {
    plain: [
      (sum) => `The bill is split: ${sum}. See what you owe at the link.`,
      (sum) => `Here's what it came to: ${sum}. Your share is at the link.`,
      (sum) => `The total: ${sum}. The link shows who pays whom.`,
    ],
    easy: [
      (sum) => `The bill's in: ${sum}. Tap below for your share.`,
      (sum) => `All worked out: ${sum}. Have a look at yours when you get a moment.`,
      (sum) => `That was fun! Here's what it came to: ${sum}. Your part's at the link.`,
    ],
    funny: [
      (sum) => `The fun was real, and so is the bill: ${sum}. Claim your share below.`,
      (sum) => `Friendship is free. The rest came to this: ${sum}. Your part's below.`,
      (sum) => `The calculator did its best: ${sum}. Tap below to meet your share.`,
    ],
  },
};

/** 算账: what it came to, for the group. The link is the gathering's own: its ticket tells each of them their part, and lets them in. */
export function billText(words: BillWords, tone: Tone, lang: Lang, pick = 0): string {
  const zh = lang === "zh";
  const lines = [choose(BILLS, `${zh ? `一共 ${words.total}` : `${words.total} in total`}${zh ? "，" : ", "}${billSaid(words, lang)}`, tone, lang, pick)];
  if (words.left) lines.push(zh ? `还有 ${words.left} 个人没转。` : `${words.left} still to pay.`);
  return message(words.title, lines.join("\n"), words.url, lang);
}

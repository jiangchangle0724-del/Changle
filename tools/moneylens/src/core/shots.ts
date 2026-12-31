/**
 * Pictures of a payment app's own bill (Steve, 24 December 2026: "也要可以上传支付宝微信账单截图"), as payments.
 *
 * What was found written on each picture comes in as pieces of text and where they stand (src/read/), measured in
 * widths of the picture, so that every phone is alike. Two kinds of page are read: the list of bills, each with a name,
 * a time and an amount across from it; and the page of a single payment, whose lines say what each is ("支付时间").
 *
 * A list scrolls, so several pictures show some payments twice: a payment is known by its minute, its amount and its
 * name, and one that no single picture has twice is one. Its months say at their head what they came to, which is what
 * everything read is checked against (`months`). What is cut off at an edge, or cannot be told, is said and never guessed.
 */
import { addDays, addMonths, isDay, makeDay, monthOf, type Day } from "./dates";
import type { MonthSaid, ParsedLine, ParsedStatement, Wallet } from "./model";
import { maskNumbers, tidy } from "./text";

/** A piece of text on a picture: its corners in widths of the picture, what it says, and how sure that is (0 to 1). */
export type Piece = { x: number; y: number; x1: number; y1: number; text: string; sure: number };
/** One picture. `day`: the day it was taken, as far as it is known (`dayTaken`); "今天" and a day with no year go by it. */
export type Shot = { pieces: readonly Piece[]; height: number; day: Day; /** how far a page on it leans (src/ocr/reader.ts), where it does */ fall?: { by: number; more: number } };

/** A payment as one picture shows it. `at`: where its row stands, for showing that part of the picture. */
export type Paid = {
  posted: Day; time: string; amount: number; name: string; kind?: string; state?: string;
  /** Neither in nor out, as the app has it: money moved within it. */
  neutral?: boolean;
  /** Read with some doubt: to be looked at. */
  unsure?: boolean;
  shot: number; at: { y: number; y1: number };
};
/** One app's bill, from all the pictures of it. */
export type Bill = {
  app: "alipay" | "wechat"; paid: Paid[]; months: MonthSaid[];
  /** What the rows that are on no picture whole do say: the edge cut them, or a part could not be read. */
  cut: string[];
  /** What was paid and paid back whole, left out with its refund: how many, and what they came to in each month. */
  back: number; returned: Record<string, number>;
};
export type ShotsRead = { ok: true; bills: Bill[] } | { ok: false; why: "not-a-bill" | "no-lines" };

// ---------------------------------------------------------------------------------------------
// What a piece of text is
// ---------------------------------------------------------------------------------------------

/** Text as the patterns below look at it: one kind of digit, dash, colon and yen sign, no spaces. */
const plain = (text: string): string => text.normalize("NFKC").replace(/[\u2010-\u2015\u2212\u30fc一](?=[\d¥])/g, "-").replace(/[：﹕∶]/g, ":").replace(/[￥Ұ]/g, "¥").replace(/\s+/g, "");

/** "-25.50", "+1,234.00", "¥12.00", "25.50元" in fen, with the way it says it went; null for anything else. */
export function amountOf(text: string): { fen: number; way: -1 | 0 | 1 } | null {
  const found = /^([+-]?)¥?([+-]?)(\d{1,3}(?:[,.，]\d{3})+|\d{1,9})[.·。](\d\d)元?$/.exec(plain(text));
  if (!found || (found[1] && found[2])) return null;
  const sign = found[1] || found[2];
  return { fen: Number(found[3]!.replace(/\D/g, "")) * 100 + Number(found[4]), way: sign === "-" ? -1 : sign === "+" ? 1 : 0 };
}

const MONTHS = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
const BEFORE: Record<string, number> = { 今天: 0, TODAY: 0, 昨天: 1, YESTERDAY: 1, 前天: 2 };
const WEEK = "日一二三四五六";
type When = { month?: number; day?: number; year?: number; before?: number; week?: number; time: string };
/** "12月22日 16:48", "12-22 16:48", "2025-12-22 16:48:05", "昨天 16:48", "Dec 22 16:48"; null for anything else. */
export function whenOf(text: string): When | null {
  const said = plain(text).toUpperCase(), clock = /([0-2]?\d)[:.;]([0-5]\d)(?:[:.;][0-5]\d)?$/.exec(said);
  if (!clock || Number(clock[1]) > 23) return null;
  const day = said.slice(0, clock.index).replace(/[,·]+$/, ""), time = `${clock[1]!.padStart(2, "0")}:${clock[2]}`;
  if (day in BEFORE) return { before: BEFORE[day], time };
  const week = /^(?:周|星期|礼拜)([日天一二三四五六])$/.exec(day);
  if (week) return { week: week[1] === "天" ? 0 : WEEK.indexOf(week[1]!), time };
  const numbers = /^(?:(20\d\d)(?:年|[-/.]))?(\d{1,2})(?:月|[-/.])(\d{1,2})日?$/.exec(day);
  if (numbers) return { ...(numbers[1] ? { year: Number(numbers[1]) } : {}), month: Number(numbers[2]), day: Number(numbers[3]), time };
  const words = /^(\d{1,2})?([A-Z]{3})[A-Z]*\.?(\d{1,2})?,?(20\d\d)?$/.exec(day), month = words ? MONTHS.indexOf(words[2]!) + 1 : 0;
  if (words && month && (words[1] || words[3])) return { ...(words[4] ? { year: Number(words[4]) } : {}), month, day: Number(words[1] ?? words[3]), time };
  return null;
}

/** A month's own heading in the list: "2026年12月", "12月", "December 2026". */
function headingOf(text: string): { month: number; year?: number } | null {
  const said = plain(text).toUpperCase().replace(/[^\dA-Z年月]+$|[VYT]$/g, ""), zh = /^(?:(20\d\d)年)?(\d{1,2})月$/.exec(said);
  if (zh && Number(zh[2]) >= 1 && Number(zh[2]) <= 12) return { month: Number(zh[2]), ...(zh[1] ? { year: Number(zh[1]) } : {}) };
  const en = /^([A-Z]{3})[A-Z]*(20\d\d)?$/.exec(said), month = en && /^(?:JANUARY|FEBRUARY|MARCH|APRIL|MAY|JUNE|JULY|AUGUST|SEPTEMBER|OCTOBER|NOVEMBER|DECEMBER|...)(?:20\d\d)?$/.test(said) ? MONTHS.indexOf(en[1]!) + 1 : 0;
  return month && en?.[2] ? { month, year: Number(en[2]) } : null;
}

/** What a month's heading says went out and came in: "支出 ¥1,234.56 收入 ¥200.00", in one piece or two. */
function sumsOf(text: string): { out?: number; in?: number } | null {
  const said = plain(text), sum = (word: RegExp): number | undefined => {
    const found = new RegExp(`(?:${word.source}):?¥*([\\d,.]+\\.\\d\\d)`, "i").exec(said);
    return found ? amountOf(found[1]!)?.fen : undefined;
  };
  const out = sum(/支出|Expenses?/), into = sum(/收入|Income/);
  return out === undefined && into === undefined ? null : { ...(out === undefined ? {} : { out }), ...(into === undefined ? {} : { in: into }) };
}

/** What became of a payment, under it: paid back whole, or in part, or never paid. */
const STATE = /^(?:已?全额退款|已退款|退款成功|已退款.*|交易关闭|交易成功|支付成功|已关闭|等待.{1,8}|待.{1,6}|支付中|处理中|还款成功|提现成功|已到账|已存入.*|(?:Fully|Partially)?refunded.*)$/i;
const WHOLE = /全额退款|^Fullyrefunded/i, NEVER = /交易关闭|已关闭|^等待|^待|支付中|处理中/;
/** The kinds Alipay files its lines under: they stand in the row between the name and the time. */
const KIND = /^(?:餐饮美食|服饰装扮|日用百货|家居家装|数码电器|运动户外|美容美发|母婴亲子|宠物|交通出行|爱车养车|住房物业|酒店旅游|文化休闲|教育培训|医疗健康|生活服务|公共服务|商业服务|公益捐赠|互助保障|投资理财|保险|信用借还|充值缴费|收入|转账红包|亲友代付|账户存取|退款|其他)$/;
/** Words each app's pages have and the other's do not. */
const WECHAT = /^(?:全部账单|查找交易|收支统计|零钱通?|商户单号|转账单号|交易单号|当前状态|All(?:Transactions|Bills)|FindTransactions?)[^\d]*$/i, ALIPAY = /^(?:收支分析|设置支出预算|筛选|订单号|商家订单号|账单分类|账单管理|花呗|余额宝|创建时间|计入收支|对此订单有疑问|更多服务)[^\d]*$/;

/** What stands over a list and stays there as it goes by: no name of a payment that is half under it. */
const BAR = /^(?:账单|账单管理|全部账单|查找交易|搜索.*|全部|支出|收入|转账|退款|订单|筛选|常见问题|Bills|Transactions|AllTransactions|All|Expenses?|Income|Transfers?|Refunds?|Orders?|Filter|Search|FAQ)$/i;

// ---------------------------------------------------------------------------------------------
// One picture
// ---------------------------------------------------------------------------------------------

const middle = (p: { y: number; y1: number }): number => (p.y + p.y1) / 2;
/** The day of the week, 0 for Sunday. */
const weekday = (day: Day): number => new Date(`${day}T00:00:00Z`).getUTCDay();

/** The day a line's time was on: with no year, the last such day there has been (`by`), or the one in the month it stands under. */
function dayOf(when: When, shot: Day, under: { month: number; year: number } | null): Day | null {
  if (when.before !== undefined) return addDays(shot, -when.before);
  if (when.week !== undefined) return addDays(shot, -((weekday(shot) - when.week + 7) % 7));
  const year = when.year ?? (under && under.month === when.month ? under.year : undefined);
  if (year !== undefined) return makeDay(year, when.month!, when.day!);
  const now = Number(shot.slice(0, 4)), day = makeDay(now, when.month!, when.day!);
  return day && day <= shot ? day : makeDay(now - 1, when.month!, when.day!);
}

/** What there is of a row that is not all there. */
type Cut = { name?: string; fen?: number; time?: string; posted?: Day };
type OnePage = { app: "alipay" | "wechat" | null; paid: Paid[]; months: { month: string; out?: number; in?: number }[]; cut: Cut[] };

/** A list: every amount on the right with the name, and the time under it, across from it. */
function listOf(shot: Shot, index: number): OnePage {
  const pieces = [...shot.pieces].sort((a, b) => a.y - b.y || a.x - b.x);
  const times = pieces.flatMap((p) => { const when = whenOf(p.text); return when && p.x < 0.5 ? [{ p, when }] : []; });
  const app = appOf(pieces, times.map((t) => t.p));
  if (!times.length) return { app, paid: [], months: [], cut: [] };
  // (the text of every row begins at one place, to the right of its picture)
  const lefts = times.map((t) => t.p.x).sort((a, b) => a - b), left = lefts[lefts.length >> 1]!, tall = Math.max(0.02, times.map((t) => t.p.y1 - t.p.y).sort((a, b) => a - b)[times.length >> 1]!);
  const months: (OnePage["months"][number] & { y: number })[] = [];
  let year = Number(shot.day.slice(0, 4)), last = Number(shot.day.slice(5, 7));
  for (const p of pieces) {
    const said = p.x < left ? headingOf(p.text) : null;
    if (said) {
      // (a month with no year is the last such one there has been, going down the list)
      if (said.year !== undefined) year = said.year;
      else if (said.month > last) year--;
      last = said.month;
      months.push({ y: p.y, month: `${year}-${String(said.month).padStart(2, "0")}` });
    } else if (months.length) {
      const under = months.at(-1)!, sums = middle(p) - under.y < tall * 5 && !amountOf(p.text) ? sumsOf(p.text) : null;
      if (sums) Object.assign(under, sums);
    }
  }
  const amounts = pieces.flatMap((p) => { const amount = p.x1 > 0.8 && p.x > left ? amountOf(p.text) : null; return amount ? [{ p, amount, taken: false }] : []; });
  const column = pieces.filter((p) => p.x > left - 0.035 && p.x < left + 0.15 && !amountOf(p.text)), paid: Paid[] = [];
  const cut: Cut[] = [];
  let from = 0;
  for (const { p: time, when } of times) {
    // (a row is what stands in the column between the time of the row before and this one's, and what became of it under it)
    const at = column.indexOf(time), above = column.slice(from, at).filter((p) => !STATE.test(plain(p.text)) && !headingOf(p.text) && !sumsOf(p.text) && middle(time) - middle(p) < tall * 6);
    from = at + 1;
    const next = column[from], state = next && STATE.test(plain(next.text)) && next.y - time.y1 < tall * 1.2 ? column[from++]! : undefined, end = (state ?? time).y1 + tall * 0.5;
    // (the amount stands across from the name; what is between the name and the time is what the app files it under)
    const free = amounts.filter((a) => !a.taken && middle(a.p) < end), pair = above.flatMap((name) => free.filter((a) => Math.abs(middle(a.p) - middle(name)) < tall).map((money) => ({ name, money }))).at(-1);
    const named = above.filter((p) => !KIND.test(plain(p.text)) && !BAR.test(plain(p.text))), name = pair?.name ?? named.at(-1), top = (name ?? time).y - tall * 0.5;
    const across = free.filter((a) => middle(a.p) > top), money = pair?.money ?? across.at(-1), under = name && above[above.indexOf(name) + 1];
    const kind = under && (KIND.test(plain(under.text)) || (app === "alipay" && under.y1 - under.y < (name.y1 - name.y) * 0.92)) ? under : undefined;
    const head = months.filter((m) => m.y < time.y).at(-1), posted = dayOf(when, shot.day, head ? { month: Number(head.month.slice(5)), year: Number(head.month.slice(0, 4)) } : null), right = posted !== null && posted <= addDays(shot.day, 1);
    for (const a of across) a.taken = true;
    // (at the edge of the picture a row can be there in part)
    if (!name || !money || !right) {
      cut.push({ time: when.time, ...(right ? { posted } : {}), ...(name ? { name: nameOf(name.text) } : {}), ...(money ? { fen: money.amount.fen } : {}) });
      continue;
    }
    const { amount } = money, beside = pieces.find((p) => p.x > 0.5 && p !== money.p && middle(p) > top && middle(p) < end && STATE.test(plain(p.text)));
    const became = [state, beside].flatMap((p) => (p ? [plain(p.text)] : [])).join(" ");
    paid.push({
      posted, time: when.time, amount: amount.fen * (amount.way || -1), name: nameOf(name.text), ...(kind ? { kind: KIND.test(plain(kind.text)) ? plain(kind.text) : tidy(kind.text, 40) } : {}), ...(became ? { state: became } : {}),
      ...(amount.way === 0 ? { neutral: true } : {}), ...(Math.min(name.sure, time.sure, money.p.sure) < 0.8 ? { unsure: true } : {}), shot: index, at: { y: Math.max(0, top - tall * 0.3), y1: Math.min(shot.height, end + tall * 0.3) },
    });
  }
  // (one whose time is under the edge, or could not be read)
  for (const { p, amount } of amounts.filter((a) => !a.taken)) {
    const name = column.find((c) => Math.abs(middle(c) - middle(p)) < tall && !headingOf(c.text) && !sumsOf(c.text));
    if (name) cut.push({ name: nameOf(name.text), fen: amount.fen });
  }
  return { app, paid, months: months.map(({ y: _, ...m }) => m), cut };
}

/** A name as it was printed, without what the reading leaves at its ends, and with a number in it masked. */
const nameOf = (text: string): string => tidy(maskNumbers(text.normalize("NFKC").replace(/^[\s·.,:;|]+|[\s·,:;|]+$/g, "").replace(/\.{2,}$|…$/, "…")), 80);

/** Whose page it is, by the words only one of them has, and by how it writes a time. */
function appOf(pieces: readonly Piece[], times: readonly Piece[]): "alipay" | "wechat" | null {
  let score = 0;
  for (const p of pieces) {
    const said = plain(p.text);
    if (WECHAT.test(said)) score += 2;
    if (ALIPAY.test(said) || KIND.test(said)) score -= 2;
  }
  // ("12月22日 16:48" and "Dec 22 16:48" are one's, "12-22 16:48", "今天 16:48" and "Yesterday 16:48" the other's)
  for (const p of times) score += /月/.test(p.text) || MONTHS.includes(p.text.trim().slice(0, 3).toUpperCase()) ? 1 : -1;
  return score > 0 ? "wechat" : score < 0 ? "alipay" : null;
}

/** The labels a single payment's page has before what they say. */
const LABEL = { time: /^(?:支付时间|付款时间|交易时间|创建时间|转账时间|收款时间|到账时间|退款时间|Time|PaymentTime|TransactionTime)/i, kind: /^账单分类/, name: /^(?:商户全称|收款方全称|商家全称|收款方|对方账户|商户名称|Merchant)/i, what: /^(?:商品说明|商品|转账说明|Item|Product)/i, state: /^(?:当前状态|交易状态|Status)/i };

/** The page of one payment: the largest amount is what was paid, its name over it, and the lines under it say when. */
function pageOf(shot: Shot, index: number): OnePage {
  const pieces = [...shot.pieces].sort((a, b) => a.y - b.y || a.x - b.x), app = appOf(pieces, []);
  /** What stands across from a label, or in the same piece after it. */
  const said = (label: RegExp): Piece | null => {
    for (const p of pieces) {
      const text = plain(p.text), found = label.exec(text);
      if (!found || p.x > 0.3) continue;
      if (text.length > found[0].length + 1) return { ...p, text: p.text.normalize("NFKC").trim().slice(found[0].length).replace(/^[\s:]+/, "") };
      const across = pieces.filter((q) => q !== p && q.x > p.x1 - 0.01 && Math.abs(middle(q) - middle(p)) < (p.y1 - p.y) * 0.8);
      if (across.length) return across.reduce((a, b) => (a.x < b.x ? a : b));
    }
    return null;
  };
  const time = said(LABEL.time), when = time && whenOf(time.text), money = pieces.flatMap((p) => { const amount = amountOf(p.text); return amount && Math.abs((p.x + p.x1) / 2 - 0.5) < 0.15 ? [{ p, amount }] : []; }).sort((a, b) => b.p.y1 - b.p.y - (a.p.y1 - a.p.y))[0];
  const none: OnePage = { app, paid: [], months: [], cut: [] };
  if (!when || !money) return none;
  const posted = dayOf(when, shot.day, null);
  if (!posted || posted > addDays(shot.day, 1)) return none;
  const over = pieces.filter((p) => p.y1 <= money.p.y + 0.01 && money.p.y - p.y1 < 0.2 && Math.abs((p.x + p.x1) / 2 - 0.5) < 0.2 && !amountOf(p.text) && !/^(?:账单|账单详情|交易详情|详情)$/.test(plain(p.text))).at(-1);
  const name = over ?? said(LABEL.name) ?? said(LABEL.what), kind = said(LABEL.kind), state = said(LABEL.state) ?? pieces.find((p) => p.y > money.p.y && p.y - money.p.y1 < 0.12 && STATE.test(plain(p.text)));
  if (!name) return none;
  return { app, months: [], cut: [], paid: [{
    posted, time: when.time, amount: money.amount.fen * (money.amount.way || -1), name: nameOf(name.text), ...(kind && KIND.test(plain(kind.text)) ? { kind: plain(kind.text) } : {}), ...(state ? { state: plain(state.text) } : {}),
    ...(Math.min(name.sure, time!.sure, money.p.sure) < 0.8 ? { unsure: true } : {}), shot: index, at: { y: Math.max(0, name.y - 0.03), y1: Math.min(shot.height, money.p.y1 + 0.03) },
  }] };
}

// ---------------------------------------------------------------------------------------------
// Several pictures of one list
// ---------------------------------------------------------------------------------------------

/** How alike two readings of a name are, from 0 to 1, by the pairs of characters they share. */
export function alike(a: string, b: string): number {
  const pairs = (s: string): string[] => { const t = plain(s).toUpperCase().replace(/…$/, ""); return t.length < 2 ? [t] : Array.from({ length: t.length - 1 }, (_, i) => t.slice(i, i + 2)); };
  const one = pairs(a), two = pairs(b), rest = [...two];
  let same = 0;
  for (const p of one) { const i = rest.indexOf(p); if (i >= 0) (same++, rest.splice(i, 1)); }
  // (a name cut short on one of them is the beginning of the other)
  return Math.max((2 * same) / (one.length + two.length), same / Math.min(one.length, two.length) >= 0.9 ? 0.9 : 0);
}

/** Every payment once, whichever pictures it is on: as many alike in one minute as the picture that shows most of them has. */
function together(all: readonly Paid[]): Paid[] {
  const groups: Paid[][] = [];
  for (const p of all) {
    const group = groups.find(([one]) => one!.posted === p.posted && one!.time === p.time && Math.abs(one!.amount) === Math.abs(p.amount) && alike(one!.name, p.name) >= 0.5);
    if (group) group.push(p);
    else groups.push([p]);
  }
  return groups.flatMap((group) => {
    const shots = [...new Set(group.map((p) => p.shot))].map((shot) => group.filter((p) => p.shot === shot));
    const most = shots.reduce((a, b) => (b.length > a.length ? b : a));
    // (of the readings of one, the surer; one that saw which way the money went; then the longer name)
    const better = (a: Paid, b: Paid): Paid => (Number(!!a.unsure) - Number(!!b.unsure) || Number(!!a.neutral) - Number(!!b.neutral) || Number(a.name.endsWith("…")) - Number(b.name.endsWith("…")) || b.name.length - a.name.length) <= 0 ? a : b;
    return most.map((p, i) => shots.reduce((best, shot) => (shot[i] ? better(best, shot[i]!) : best), p));
  });
}

/** A name that runs up to its amount can be found as one line with it: two pieces again. */
function apart(p: Piece): Piece[] {
  const found = p.x < 0.5 && p.x1 > 0.8 ? /^(.*?[^\d\s+-])\s*([+-])[+-]*\s*([¥￥]?[\d,]+\.\d\d)$/.exec(p.text.normalize("NFKC")) : null;
  if (!found) return [p];
  const [, name, sign, sum] = found as unknown as [string, string, string, string], cut = p.x1 - ((p.x1 - p.x) * (sum.length + 1) * 0.6) / (name.length + (sum.length + 1) * 0.6);
  return [{ ...p, x1: cut, text: name }, { ...p, x: cut, text: sign + sum }];
}

/** What the pictures say: a bill of each app there is one of. */
export function readShots(given: readonly Shot[]): ShotsRead {
  const shots = given.map((shot) => ({ ...shot, pieces: shot.pieces.flatMap(apart) }));
  const pages = shots.map((shot, i) => { const list = listOf(shot, i); return list.paid.length ? list : pageOf(shot, i); });
  const of = (app: Bill["app"]): number => pages.filter((p) => p.app === app).length;
  if (!of("alipay") && !of("wechat")) return { ok: false, why: "not-a-bill" };
  // (a page with none of either's words goes with the most there are)
  const most: Bill["app"] = of("wechat") >= of("alipay") ? "wechat" : "alipay";
  const bills = (["alipay", "wechat"] as const).flatMap((app) => { const mine = pages.filter((p) => (p.app ?? most) === app), bill = billOf(app, mine); return bill.paid.length ? [bill] : []; });
  return bills.length ? { ok: true, bills } : { ok: false, why: "no-lines" };
}

const at = (p: { posted: Day; time: string }): string => p.posted + p.time;
function billOf(app: Bill["app"], pages: readonly OnePage[]): Bill {
  const seen = together(pages.flatMap((p) => p.paid)).sort((a, b) => (at(a) < at(b) ? -1 : at(a) > at(b) ? 1 : 0));
  const months = new Map<string, MonthSaid>();
  for (const page of pages) for (const m of page.months) if (m.out !== undefined || m.in !== undefined) months.set(m.month, { ...months.get(m.month), ...m });
  // Paid back whole: neither the payment nor what came back is spending or income. The refund stands in the list by itself.
  const gone = new Set<Paid>(), returned: Record<string, number> = {};
  let back = 0;
  for (const p of seen) {
    if (p.amount >= 0 || !p.state || !(WHOLE.test(p.state) || NEVER.test(p.state))) continue;
    gone.add(p);
    if (!WHOLE.test(p.state)) continue;
    back++;
    returned[monthOf(p.posted)] = (returned[monthOf(p.posted)] ?? 0) - p.amount;
    const refund = seen.find((r) => r.amount === -p.amount && !gone.has(r) && at(r) >= at(p) && (/退款|refund/i.test(r.name + (r.kind ?? "")) || alike(r.name, p.name) >= 0.5));
    if (refund) gone.add(refund);
  }
  // (what the edge of one picture cut is often whole on the next: known by its minute, or by its amount and name)
  const whole = (c: Cut): boolean => seen.some((p) => (c.fen === undefined || c.fen === Math.abs(p.amount)) && (c.time !== undefined ? c.time === p.time && (c.posted === undefined || c.posted === p.posted) : c.name === undefined || alike(c.name, p.name) >= 0.5));
  const cut = pages.flatMap((p) => p.cut).filter((c, i, all) => !whole(c) && all.findIndex((o) => o.time === c.time && o.name === c.name && o.fen === c.fen) === i);
  return {
    app, paid: seen.filter((p) => !gone.has(p)), months: [...months.values()].sort((a, b) => (a.month < b.month ? -1 : 1)), back, returned,
    cut: cut.map((c) => [c.posted, c.time, c.name, c.fen === undefined ? undefined : `¥${(c.fen / 100).toFixed(2)}`].filter(Boolean).join(" ")),
  };
}

/** Money that only moves within the app, or between it and the person's own bank or card, by the app's own words. */
export const WITHIN = /余额宝|零钱通|转入零钱|小荷包|余额自动转入/;
const MOVED = /提现|充值到余额|零钱充值|余额充值|账户存取/, CAME = /退款|充值到余额|零钱充值|余额充值/;
/** The kinds an app leaves out of what a month came to: money moved, borrowed and paid back, put by. */
const APART = /^(?:账户存取|信用借还|投资理财)$/;
/**
 * What the app files it under. "Transfers and red packets" is one kind there, and the name says which of the two it is.
 * A bank's credit card paid back is left to its own words (classify.ts): with no such card kept, the payment is the only
 * trace of what it bought, while what was bought on the app's own credit (花呗) is in this very list.
 */
const kindOf = (p: Paid): string | undefined => (/信用卡/.test(p.name) ? undefined : p.kind === "转账红包" && !p.name.includes("红包") ? "转账"
  : p.kind ?? (/(?:花呗|白条|借呗).*还款/.test(p.name) ? "信用借还" : MOVED.test(p.name) ? "账户存取" : undefined));
/** How the app puts a payment to somebody before their name. */
const HOW = /^(扫二维码付款|扫码付款|二维码收款|转账|微信红包|付款)[-—－]?(给|来自|发给)?/;

/**
 * Where on the pictures a line of the statement stands, and whether it was read with doubt. By `keyOf`. On a page as wide
 * as a sheet of paper, `cuts` are the parts of the row that have something on them, from where to where across, and `lean`
 * is how much the row falls for every dot across, about the middle of the picture. `reckoned`: its amount could not be
 * read, or not right, and is what the statement's balances leave for it.
 */
export type Where = { shot: number; y: number; y1: number; unsure?: boolean; reckoned?: boolean; cuts?: [x: number, x1: number][]; lean?: number };

/**
 * What a payment is known by, whichever picture or export it comes in with: its minute and how much it was, and which
 * of several alike it is. (Which way the money went is not in it: a minus is the first thing a poor picture loses.)
 */
export function refOf(posted: Day, time: string, amount: number, taken: (ref: string) => boolean): string {
  const ref = `@${posted} ${time} ${Math.abs(amount)}`;
  let n = 1;
  while (taken(n > 1 ? `${ref} ${n}` : ref)) n++;
  return n > 1 ? `${ref} ${n}` : ref;
}

/** What was read, as a statement of the app's account: one line for each payment, in yuan; and where each stands. */
export function statementOf(read: Bill): { statement: ParsedStatement; where: Map<string, Where> } {
  const lines: ParsedLine[] = [], where = new Map<string, Where>();
  for (const p of read.paid) {
    // (money that only changes its place within the app is neither spent nor come in)
    if (p.neutral && WITHIN.test(p.name)) continue;
    const how = HOW.exec(p.name), who = how ? tidy(p.name.slice(how[0].length), 80) : "", trade = kindOf(p), ref = refOf(p.posted, p.time, p.amount, (r) => where.has(r));
    where.set(ref, { shot: p.shot, ...p.at, ...(p.unsure || p.neutral ? { unsure: true } : {}) });
    lines.push({
      posted: p.posted, amount: p.neutral && CAME.test(p.name) ? Math.abs(p.amount) : p.amount, description: who || p.name, ...(how && who ? { memo: how[1]! } : {}),
      ...(trade ? { trade } : {}), ref,
    });
  }
  return { where, statement: {
    parser: `${read.app}-shot`, account: { kind: "chequing", currency: "CNY", wallet: read.app satisfies Wallet }, ...spanned(lines),
    lines, unread: read.cut.length, ...(read.cut.length ? { unreadWords: read.cut.slice(0, 5) } : {}),
    warnings: [...where.values()].some((w) => w.unsure) ? ["read-with-doubt"] : [], ...(read.months.length ? { months: read.months } : {}),
  } };
}
function spanned(lines: readonly ParsedLine[]): { from?: Day; to?: Day } {
  const days = lines.map((l) => l.posted).filter(isDay).sort();
  return days.length ? { from: days[0]!, to: days.at(-1)! } : {};
}

/** What a line of a statement read from pictures is kept by, with where it stands: its own `ref`, or its place among the others. */
export const keyOf = (line: ParsedLine, index: number): string => line.ref ?? `#${index}`;

/** A line put right by the person, who has its picture before them. It keeps its place and its minute, and is in no more doubt; nor is any other, once the statement's balances agree. */
export function putRight(read: { statement: ParsedStatement; where: ReadonlyMap<string, Where> }, index: number, to: { posted: Day; amount: number; description: string }): { statement: ParsedStatement; where: Map<string, Where> } {
  const { statement } = read, line = statement.lines[index]!, others = new Set(statement.lines.flatMap((l, i) => (i !== index && l.ref ? [l.ref] : [])));
  const time = /^@\S+ (\S+)/.exec(line.ref ?? "")?.[1], ref = time === undefined ? line.ref : refOf(to.posted, time, to.amount, (r) => others.has(r));
  const lines = statement.lines.map((l, i) => (i === index ? { ...l, ...to, ...(ref ? { ref } : {}) } : l)), was = read.where.get(keyOf(line, index)), { opening, closing } = statement;
  const agree = opening !== undefined && closing !== undefined && opening + lines.reduce((sum, l) => sum + l.amount, 0) === closing;
  const where = new Map([...read.where].map(([key, { unsure, ...stands }]): [string, Where] => [key, { ...stands, ...(unsure && !agree ? { unsure } : {}) }]));
  if (was) {
    const { unsure: _, ...stands } = was;
    where.delete(keyOf(line, index));
    where.set(ref ?? keyOf(line, index), stands);
  }
  // (a bank's statement has a period of its own, or none, whatever its lines are; what an app's list ends with is as of its last line)
  const span = spanned(lines), days = statement.account.wallet ? span : statement.parser === "scan" && statement.closingAsOf && span.to ? { closingAsOf: span.to } : {};
  return { where, statement: { ...statement, ...days, lines, warnings: statement.warnings.filter((w) => w !== "read-with-doubt" || [...where.values()].some((one) => one.unsure)) } };
}

/**
 * How much of what the app says went out in a month is not among `lines` (which are the account's, with what is new):
 * null when nothing is, below zero when there is more. `returned`: what was paid back whole and left out, which the app
 * may count or not.
 */
export function missingOf(said: MonthSaid, lines: readonly { posted: Day; amount: number; description: string; trade?: string }[], returned = 0): number | null {
  if (said.out === undefined) return null;
  const spent = lines.reduce((all, l) => all + (l.amount < 0 && monthOf(l.posted) === said.month && !APART.test(l.trade ?? "") && !/信用卡还款/.test(l.description) ? -l.amount : 0), 0), short = said.out - spent;
  return short === 0 || short === returned ? null : short;
}

// ---------------------------------------------------------------------------------------------
// The day a picture was taken
// ---------------------------------------------------------------------------------------------

/** The day in a screenshot's name, as phones write it: "Screenshot_20261222-164805.png", "截屏2026-12-22 16.48.05.png". */
export function dayInName(name: string): Day | null {
  const found = /(20\d\d)[-_.年]?([01]\d)[-_.月]?([0-3]\d)(?!\d{6,})/.exec(name);
  return found ? makeDay(Number(found[1]), Number(found[2]), Number(found[3])) : null;
}

/** The day phones write into a picture, wherever it stands in its first bytes: "2026:12:22 16:48:05" (EXIF), or "2026-12-22T16:48:05" as when it was made (XMP). */
export function dayInside(bytes: Uint8Array): Day | null {
  const text = Array.from(bytes.subarray(0, 65_536), (b) => (b >= 32 && b < 127 ? String.fromCharCode(b) : " ")).join("");
  const found = /(20\d\d):([01]\d):([0-3]\d) [0-2]\d:[0-5]\d:[0-5]\d/.exec(text) ?? /(?:CreateDate|DateCreated|DateTimeOriginal)\W{1,3}(20\d\d)-([01]\d)-([0-3]\d)T/.exec(text);
  return found ? makeDay(Number(found[1]), Number(found[2]), Number(found[3])) : null;
}

/** The day a picture was taken: what its name says, what is written inside it, when the file was last changed; at the latest today. */
export function dayTaken(file: { name: string; lastModified?: number; bytes: Uint8Array }, today: Day, dayAt: (time: number) => Day): Day {
  const changed = file.lastModified ? dayAt(file.lastModified) : null;
  for (const day of [dayInName(file.name), dayInside(file.bytes), changed]) if (day && day <= today && day > addMonths(today, -120)) return day;
  return today;
}

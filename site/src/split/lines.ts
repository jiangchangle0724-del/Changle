/**
 * The lines 两清's screens say about a ledger, as plain text: where you stand, how an expense was
 * paid and shared, who pays whom, the plan as it is pasted into a group chat, and how the sending
 * to the server is going. Nothing here touches the screen, so each line is tested as it is written
 * (tests/split-screens.test.ts).
 */
import type { Lang } from "../i18n";
import type { Sent } from "./changes";
import { alongside, balances, claimed, headOf, hubOf, offsetEnds, oneWith, expensesOf, lateOn, ownParts, paidBy as paidOf, portionsOf, sinceSquare, type Expense, type Ledger, type Settlement, type Step, type Member, type Transfer } from "./core";
import type { Category } from "./categories";
import type { Person } from "./people";
import { summaryOf, type Most } from "./summary";
import { currencyName, dayBefore, dayName, localDay, money, signedMoney, typed } from "./format";
import { lateTerms } from "./interest";
import { fillFrom, type Draft, type SaidPart } from "./draft";
import type { Said } from "./sentence";
import type { Rates } from "../tools/money";
import { NAME_MAX, NOTE_MAX, tidy } from "./ops";
import type { Held } from "./sync";
import type { SyncState, Trouble } from "./syncer";
import { say, type Word } from "./words";
import type { World } from "./worlds";

const nameOf = (l: Ledger, id: string) => l.members.find((m) => m.id === id)?.name ?? "";

/**
 * Which of the ledger's people this phone's owner is, when the phone knows. (A saved record can
 * lose it, and someone who joins by a link, later, hasn't said yet. It never guesses.)
 */
export const mine = (l: Ledger, me: string | undefined) => (me && l.members.some((m) => m.id === me) ? me : undefined);

/** The people as a list has them: as they came in, and those left out from here on (ops.ts, setAway) after the rest. */
export const rollOf = (l: Ledger): Member[] => (l.members.some((m) => m.away) ? [...l.members.filter((m) => !m.away), ...l.members.filter((m) => m.away)] : l.members);

/** The people in the order they sit in on every page that shows their faces: you first, then as a list has them. */
export function seated(l: Ledger, me: string | undefined): Member[] {
  const you = mine(l, me);
  const all = rollOf(l);
  return you ? [...all.filter((m) => m.id === you), ...all.filter((m) => m.id !== you)] : all;
}

/** Each kind of spending's name (categories.ts). */
export const CATEGORY_WORD: Record<Category, Word> = { food: "catFood", groceries: "catGroceries", transport: "catTransport", lodging: "catLodging", fun: "catFun", shopping: "catShopping", other: "catOther" };

/** What an expense is called: its note; with none, the business its receipt named; with neither, the kind it was given. Null when nothing was said of it. */
export const calledOf = (e: Pick<Expense, "note" | "merchant" | "category" | "carried" | "offset" | "covers">, lang: Lang): string | null =>
  (e.carried ? say(lang, "carriedTitle", { name: e.carried.name }) : "") || e.note || (e.offset ? say(lang, e.covers ? "coverTitle" : "offsetTitle") : "") || e.merchant || (e.category && e.category !== "other" ? say(lang, CATEGORY_WORD[e.category]) : null);

/** Where a transfer went, for one that wasn't paid but taken to another ledger (carry.ts), by its id. */
export const movedOf = (l: Ledger, id: string | undefined): Transfer["moved"] => {
  const e = id === undefined ? undefined : l.entries.find((x) => x.id === id);
  return e?.kind === "transfer" ? e.moved : undefined;
};

/** Which ledger's a payment was for, when it paid a part of what was brought from another by itself (Transfer.part). */
export const partOf = (l: Ledger, id: string | undefined): string | undefined => {
  const t = id === undefined ? undefined : l.entries.find((x) => x.id === id);
  const whole = t?.kind === "transfer" && t.part !== undefined ? l.entries.find((x) => x.id === t.part) : undefined;
  return whole?.kind === "expense" ? whole.carried?.name : undefined;
};

/** What was brought from another ledger, as its row says it: who is owed, and who owes, or how many do. */
export function carriedLine(e: Expense, l: Ledger, me: string | undefined, lang: Lang): string {
  const owes = Object.entries(portionsOf(e, l)).filter(([, n]) => n > 0).map(([id]) => id);
  const who = Object.keys(paidOf(e)).map((id) => (id === me ? say(lang, "youInList") : nameOf(l, id))).join(say(lang, "nameAnd"));
  return owes.length === 1 ? say(lang, "carriedLineOne", { from: nameFor(l, owes[0], me, lang), who }) : say(lang, "carriedLine", { who, n: owes.length });
}

/** An amount changed between two people (offset.ts), as its row says it: who makes it up, and to whom; or who pays for whom (cover.ts), or gets for them what comes to them (`comes` below nothing). */
export function offsetLine(e: Pick<Expense, "payer" | "split" | "covers">, l: Ledger, me: string | undefined, lang: Lang, comes = 0): string {
  const { from, to } = offsetEnds(e);
  const who = (id: string) => (id === me ? say(lang, "youInList") : nameOf(l, id));
  return say(lang, e.covers ? (comes < 0 ? "coverGets" : "coverLine") : "offsetLine", { from: who(from), to: who(to) });
}

/**
 * What was changed on a transfer (offset.ts, cover.ts), in a few words: 减了 $20.00, 含小王的 $30.00. "" for nothing. Where all
 * there is of it is there for a change of its amount, or it went the other way before, less or more would say nothing:
 * then only that it was changed. Whose is in it: of everyone whoever makes it (or gets it) pays for, together.
 */
export function changedText(l: Ledger, s: Pick<Step, "from" | "to" | "amount" | "changed">, me: string | undefined, lang: Lang): string {
  const told = (s.changed ?? []).map((t) => ({ by: t.by, e: l.entries.find((e): e is Expense => e.id === t.id && e.kind === "expense") }));
  const plain = told.filter((t) => !t.e?.covers);
  const by = plain.reduce((sum, t) => sum + t.by, 0);
  const before = s.amount - told.reduce((sum, t) => sum + t.by, 0);
  return [
    ...(by ? [before > 0 ? lessOrMore(by, l.currency, lang) : say(lang, "adjusted")] : []),
    ...[s.from, s.to].flatMap((end) => {
      const theirs = told.flatMap((t) => (t.e?.covers && t.by && headOf(l, t.e.payer) === end ? [{ who: t.e.payer, by: t.by }] : []));
      const [more, less] = [theirs.filter((t) => t.by > 0), theirs.filter((t) => t.by < 0)];
      const own = s.amount - theirs.reduce((sum, t) => sum + t.by, 0);
      return [
        ...(more.length ? [own || less.length ? coverSaid(l, more, me, lang) : say(lang, "coverAll", { who: listOf(l, more, me, lang) })] : []),
        // (what comes off it: somebody they pay for stands the other way round, or they do themselves)
        ...(less.length || own < 0 ? [coverSaid(l, [...less, ...(own < 0 ? [{ who: end, by: own }] : [])], me, lang, end === s.to)] : []),
      ];
    }),
  ].join(" · ");
}

const listOf = (l: Ledger, theirs: { who: string }[], me: string | undefined, lang: Lang) => theirs.map((t) => inList(l, t.who, me, lang)).join(say(lang, "nameAnd"));
/** Whose is in a transfer of those who are one: how much of it is theirs, or (below nothing) what comes off it for them. `gets`: it comes to them. */
export function coverSaid(l: Ledger, theirs: { who: string; by: number }[], me: string | undefined, lang: Lang, gets = false): string {
  const by = theirs.reduce((sum, t) => sum + t.by, 0);
  return say(lang, by >= 0 ? "coverIn" : gets ? "coverLessGets" : "coverLess", { who: listOf(l, theirs, me, lang), amount: money(Math.abs(by), l.currency, lang) });
}
export const lessOrMore = (by: number, currency: string, lang: Lang) => say(lang, by < 0 ? "adjustedLess" : "adjustedMore", { amount: money(Math.abs(by), currency, lang) });

/** What each little world is called (worlds.ts). */
export const WORLD_WORD: Record<World, Word> = { table: "worldTable", dinner: "worldDinner", snow: "worldSnow", home: "worldHome", road: "worldRoad", sea: "worldSea", city: "worldCity", party: "worldParty", camp: "worldCamp", fly: "worldFly", christmas: "worldChristmas", newyear: "worldNewyear", games: "worldGames", shop: "worldShop", sport: "worldSport", music: "worldMusic" };

/** A member's name as this phone's owner reads it: 你 for themselves. */
export const nameFor = (l: Ledger, id: string, me: string | undefined, lang: Lang) => (id === me ? say(lang, "you") : nameOf(l, id));
/** The same inside a sentence: "you", not "You". */
export const inList = (l: Ledger, id: string, me: string | undefined, lang: Lang) => (id === me ? say(lang, "youInList") : nameOf(l, id));

/**
 * Those who are one here (代付, cover.ts), as one: 你和小林, 阿杰和小林, 阿杰和另外 2 人; just their name, on their own. You first
 * when you are one of them, or else whoever pays. `inside`: in the middle of a sentence. `cut`: what is made of each name
 * where there is little room.
 */
export function oneName(l: Ledger, id: string, me: string | undefined, lang: Lang, inside = false, cut = (name: string) => name): string {
  const name = inside ? inList : nameFor;
  const all = oneWith(l, id);
  if (all.length < 2) return name(l, id, me, lang);
  const first = me !== undefined && all.includes(me) ? me : all[0];
  const rest = all.filter((x) => x !== first);
  const who = cut(name(l, first, me, lang));
  if (rest.length === 1) return say(lang, "oneOfTwo", { who, with: cut(inList(l, rest[0], me, lang)) });
  return say(lang, "oneOfMany", { who, n: rest.length });
}

/** The day an expense was spent: the one it says, or else the day it was recorded, on this phone's calendar. */
export const spentOn = (e: Pick<Expense, "date" | "at">) => e.date ?? localDay(e.at);

/** A day as a person reads it next to today: 今天, 昨天, or the day (with its weekday when asked, its year when it isn't this one). */
export function dayLabel(day: string, today: string, lang: Lang, weekday = false): string {
  if (day === today) return say(lang, "dayToday");
  if (day === dayBefore(today)) return say(lang, "dayYesterday");
  return dayName(day, lang, Number(today.slice(0, 4)), weekday);
}

/** Expenses by the day they were spent, latest day first; within a day, the latest recorded first. */
export function byDay<E extends Pick<Expense, "date" | "at">>(expenses: readonly E[]): [string, E[]][] {
  const days = new Map<string, E[]>();
  for (const e of [...expenses].reverse()) {
    const day = spentOn(e);
    days.set(day, [...(days.get(day) ?? []), e]);
  }
  return [...days.entries()].sort(([a], [b]) => (a < b ? 1 : a > b ? -1 : 0));
}

/**
 * 总结 (summary.ts) as lines a page or a picture says: what each is, its sum, and what it is over
 * (how many expenses, or whose it is). Nothing while nothing has been spent; the tips and the tax
 * only when some expense has them. `me` is 你 on a page, and nobody on a picture the group reads.
 * When everyone in the ledger came to the most (a trip shared evenly throughout), naming them all
 * says nothing: it says 一样多, and what each came to; and of more than three, how many they are.
 */
export function summaryLines(l: Ledger, me: string | undefined, lang: Lang): { term: string; value: string; more: string }[] {
  const s = summaryOf(l);
  if (!s.count) return [];
  const sum = (n: number) => money(n, l.currency, lang);
  const counted = (n: number, one: Word, many: Word) => (n === 1 ? say(lang, one) : say(lang, many, { n }));
  const each = (m: Most) => say(lang, m.about ? "summaryEachAbout" : "summaryEach", { amount: sum(m.amount) });
  const most = (term: Word, m: Most) =>
    m.who.length > 1 && m.who.length === l.members.length
      ? { term: say(lang, term), value: say(lang, "summaryAllSame"), more: each(m) }
      : m.who.length > 3
        ? { term: say(lang, term), value: say(lang, "summarySomeSame", { n: m.who.length }), more: each(m) }
        : { term: say(lang, term), value: m.who.map((id) => nameFor(l, id, me, lang) || say(lang, "someone")).join(say(lang, "nameAnd")), more: sum(m.amount) };
  return [
    { term: say(lang, "summarySpent"), value: signedMoney(s.spent, l.currency, lang), more: counted(s.count, "summaryCountOne", "summaryCount") },
    ...(s.refunded ? [{ term: say(lang, "summaryRefunds"), value: sum(s.refunds), more: counted(s.refunded, "summaryRefundCountOne", "summaryRefundCount") }] : []),
    ...(s.tipped ? [{ term: say(lang, "summaryTips"), value: sum(s.tips), more: counted(s.tipped, "summaryOnOne", "summaryOn") }] : []),
    ...(s.taxed ? [{ term: say(lang, "summaryTax"), value: sum(s.tax), more: counted(s.taxed, "summaryOnOne", "summaryOn") }] : []),
    ...(s.paidMost ? [most("summaryPaidMost", s.paidMost)] : []),
    ...(s.spentMost ? [most("summarySpentMost", s.spentMost)] : []),
  ];
}

/**
 * One member's sums on a line, for 每个人: "付了 $120.00 · 摊 $87.50 · 已收 $20.00" (what they sent
 * or received only when there is some). Someone with nothing at all has 还没有账.
 */
export function personLine(p: Person, currency: string, lang: Lang): string {
  if (!p.paid && !p.share && !p.sent && !p.received && !p.carried && !p.offset) return say(lang, "personNothing");
  // (paid and shared count refunds the other way round, so either can be below nothing)
  const part = (w: Word, n: number) => `${say(lang, w)} ${signedMoney(n, currency, lang)}`;
  return [part("personPaid", p.paid), part("personShare", p.share), ...(p.sent ? [part("personSent", p.sent)] : []), ...(p.received ? [part("personReceived", p.received)] : []), ...(p.carried ? [part(p.carried > 0 ? "personBroughtGets" : "personBroughtOwes", Math.abs(p.carried))] : []), ...(p.offset ? [part(p.offset > 0 ? "personOffsetGets" : "personOffsetOwes", Math.abs(p.offset))] : [])].join(" · ");
}

/** Where one member stands, in a word and a sum: 该收 $12.50, 该给 $12.50, or 两清 with none. */
export const personStands = (p: Pick<Person, "net">): { word: Word; amount: number | null } =>
  p.net > 0 ? { word: "personGets", amount: p.net } : p.net < 0 ? { word: "personOwes", amount: -p.net } : { word: "personSquare", amount: null };

/** An expense's tip and tax, said in the currency it was paid in ("小费 $18.00 · 税 $5.25"); null with neither. */
export function extrasText(tip: number | null | undefined, tax: number | null | undefined, currency: string, lang: Lang): string | null {
  const parts = [tip ? say(lang, "extraTip", { amount: money(tip, currency, lang) }) : "", tax ? say(lang, "extraTax", { amount: money(tax, currency, lang) }) : ""].filter(Boolean);
  return parts.length ? parts.join(" · ") : null;
}

/**
 * Where you stand in a ledger, in words, for its card in the list: owed, owing, square, or nothing
 * recorded yet. Empty when the phone doesn't know which of the people you are.
 */
export function standing(l: Ledger, me: string | undefined, lang: Lang): string {
  if (!expensesOf(l).length) return say(lang, "nothingYet");
  const at = whereYouAre(l, me, lang);
  return at ? `${at.words}${at.net ? ` ${money(at.net, l.currency, lang)}` : ""}` : "";
}

/**
 * Where you stand in a ledger, for its page and its card: the words, the sum (above zero owed, below owing) and its tone.
 * Somebody who is paid for (代付) reads who pays, and what of it is theirs. Null when the phone doesn't know which of the
 * people you are.
 */
export function whereYouAre(l: Ledger, me: string | undefined, lang: Lang): { words: string; net: number; tone: string; /** somebody else's to pay, or to get */ by?: string } | null {
  const who = mine(l, me);
  if (!who) return null;
  const by = headOf(l, who);
  if (by !== who) {
    const net = ownParts(l)[who];
    if (net) return { words: say(lang, net < 0 ? "coverYou" : "coverYouGets", { who: nameOf(l, by) }), net, tone: "", by };
  }
  const net = balances(l)[who] ?? 0;
  return { ...balanceLabel(net, lang), net };
}

/** The words and colour for a signed balance, on the card and in the counting headline. */
export function balanceLabel(net: number, lang: Lang) {
  if (net > 0) return { words: say(lang, "youGet"), tone: "is-owed" };
  if (net < 0) return { words: say(lang, "youOwe"), tone: "is-owing" };
  return { words: say(lang, "youSquare"), tone: "" };
}

/** Who paid an expense, for its row: "你付", "小王付". */
/** Several of the ledger's people by name, in the roster's order, "you" for you: "Steve, you". */
export const namesOf = (l: Ledger, ids: Record<string, unknown>, me: string | undefined, lang: Lang) =>
  l.members
    .filter((m) => m.id in ids)
    .map((m) => (m.id === me ? say(lang, "youInList") : nameOf(l, m.id)))
    .join(say(lang, "nameAnd"));

/** A line as a sentence starts: its first letter a capital ("You, 小王 paid"). */
const asSentence = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export function paidBy(e: Expense, l: Ledger, me: string | undefined, lang: Lang): string {
  // (several who paid, or got it back: their names, 你 for you, in the roster's order)
  if (e.payers) {
    return asSentence(say(lang, e.refund ? "receivedBy" : "paidByMany", { who: namesOf(l, e.payers, me, lang) }));
  }
  // (a refund: who got it back)
  return e.refund
    ? e.payer === me
      ? say(lang, "receivedByYou")
      : say(lang, "receivedBy", { who: nameOf(l, e.payer) })
    : e.payer === me
      ? say(lang, "paidByYou")
      : say(lang, "paidBy", { who: nameOf(l, e.payer) });
}

/** How an expense was shared, in a few words for its row. */
export function sharedHow(e: Expense, l: Ledger, me: string | undefined, lang: Lang): string {
  // (一起认领: by its receipt's lines, and how many of them nobody has claimed yet)
  if (e.items) {
    const open = e.items.filter((it) => !claimed(it)).length;
    return open ? say(lang, "claimRow", { n: open }) : say(lang, "claimRowDone");
  }
  const s = e.split;
  if (s.how === "shares") return say(lang, "splitShares");
  if (s.how === "exact") return say(lang, "splitExact");
  if (s.among.length === 1) return s.among[0] === me ? say(lang, "splitOneYou") : say(lang, "splitOne", { who: nameOf(l, s.among[0]) });
  return say(lang, "splitEven", { n: s.among.length });
}

/** One transfer as this phone's owner reads it: "小李 给 你", "You pay 小王". */
export function paysLine(l: Ledger, from: string, to: string, me: string | undefined, lang: Lang): string {
  if (from === me) return say(lang, "youPay", { to: nameOf(l, to) });
  if (to === me) return say(lang, "paysYou", { from: nameOf(l, from) });
  return say(lang, "pays", { from: nameOf(l, from), to: nameOf(l, to) });
}

/** A transfer of the plan's, by those who are one with whoever makes it too: "你和小林 给 阿杰", "You & Mia pay Leo". Whoever is paid is only the one the money goes to. (Between two who are one, each is who they are.) */
export function stepLine(l: Ledger, s: Pick<Step, "from" | "to">, me: string | undefined, lang: Lang): string {
  if (oneWith(l, s.from).length < 2 || headOf(l, s.from) === headOf(l, s.to)) return paysLine(l, s.from, s.to, me, lang);
  const from = oneName(l, s.from, me, lang);
  return s.to === me ? say(lang, "payYouTogether", { from }) : say(lang, "payTogether", { from, to: nameOf(l, s.to) });
}

/** A payment made, as its row says it: "小王 转给 你", "小王 to Jason". */
export const transferLine = (l: Ledger, t: { from: string; to: string }, me: string | undefined, lang: Lang): string =>
  say(lang, "rowTransfer", { from: nameFor(l, t.from, me, lang), to: t.to === me ? say(lang, "youInList") : nameFor(l, t.to, me, lang) });

/**
 * What a payment did to the plan, when everyone settles through one person (都转给一个人) and it didn't go through them:
 * they have that much less to pass on (Steve, 2026-12-22, of a sum that had gone down: 你是不是算错了什么).
 * Only where that is all it did, and of this round: whoever paid it isn't ahead for it, and whoever was paid hasn't had too much.
 */
export function aroundLine(l: Ledger, t: Transfer, me: string | undefined, lang: Lang): string {
  const hub = hubOf(l);
  const [from, to] = [headOf(l, t.from), headOf(l, t.to)];
  if (!hub || from === hub || to === hub || from === to || !sinceSquare(l).some((x) => x.id === t.id)) return "";
  const nets = balances(l);
  if (nets[from] > 0 || nets[to] < 0) return "";
  const said = { to: t.to === me ? say(lang, "youInList") : nameFor(l, t.to, me, lang), amount: money(t.amount, l.currency, lang) };
  return hub === me ? say(lang, "paidAroundMe", said) : say(lang, "paidAround", { ...said, hub: nameFor(l, hub, me, lang) });
}

/**
 * The plan to settle up, as text for a group chat: the ledger's name, then a transfer a line (what has been paid
 * already, marked so, whether it was one of the plan's own or not), then
 * how each person still to be paid takes money, when they have said (收款方式). Real names
 * throughout, never 你: whoever reads it in the chat isn't the one who copied it.
 */
export function planText(l: Ledger, plan: Settlement, lang: Lang, now = Date.now()): string {
  const lines = [say(lang, "planTitle", { name: l.name })];
  for (const s of plan.steps) lines.push(stepText(l, s, lang, now));
  for (const t of alongside(l, plan)) lines.push(stepText(l, { ...t, paid: t.id }, lang, now));
  if (plan.clear) lines.push(say(lang, "planSquare"));
  // (过几天没转加利息: by when there is none, or how late it is)
  else if (l.late) lines.push(lateTerms(l, now, lang));
  return [...lines, ...payText(l, plan.steps, lang)].join("\n");
}

/** One transfer on a line of its own, with the interest in it and what was changed on it, and marked when it has been paid. */
function stepText(l: Ledger, s: Step, lang: Lang, now: number): string {
  const late = lateOn(l, s, now);
  const changed = s.paid ? "" : changedText(l, s, undefined, lang);
  return say(lang, oneWith(l, s.from).length < 2 ? "planLine" : "planLineTogether", { from: oneName(l, s.from, undefined, lang), to: nameOf(l, s.to), amount: money(s.amount + late, l.currency, lang) }) + (late ? say(lang, "planLate", { amount: money(late, l.currency, lang) }) : "") + (changed ? say(lang, "planChanged", { what: changed }) : "") + (s.paid ? say(lang, movedOf(l, s.paid) ? "planMoved" : "planPaid") : "");
}

/** How the people still to be paid take money, a line each, when they have said: so the group has it where the transfers are. */
const payText = (l: Ledger, steps: Step[], lang: Lang): string[] =>
  [...new Set(steps.filter((s) => !s.paid).map((s) => s.to))].flatMap((id) => {
    const pay = l.members.find((m) => m.id === id)?.pay;
    return pay ? [say(lang, "planPay", { who: nameOf(l, id), pay })] : [];
  });

/** 在群里说一声 (RemindAll.tsx): the transfers still to be made, for the group chat, said kindly; and where to look at the ledger. Real names, as in planText. */
export function askText(l: Ledger, steps: Step[], lang: Lang, now: number, link: string | null): string {
  return [
    steps.length === 1 ? say(lang, "groupAskOne", { ledger: l.name }) : say(lang, "groupAsk", { ledger: l.name, n: steps.length }),
    ...steps.map((s) => stepText(l, s, lang, now)),
    ...(l.late ? [lateTerms(l, now, lang)] : []),
    ...payText(l, steps, lang),
    say(lang, "groupAskEnd"),
    ...(link ? [say(lang, "remindTextLink", { link })] : []),
  ].join("\n");
}

const TROUBLE: Record<Trouble, Word> = { limit: "troubleLimit", gone: "troubleGone", key: "troubleKey", taken: "troubleTaken", stuck: "troubleStuck" };

/**
 * What to say about a ledger and the server, when there is something to say; null while the two
 * are in step, or a change is simply on its way (the page says nothing then). `loud` is for what
 * won't sort itself out: the phone can't go on sending, and its owner has to know. The rest is
 * for a phone with no signal, and passes when the signal is back.
 *
 * A locked ledger says so for as long as it is locked (`lock`: its mark is a lock): quietly, as
 * the state of things, and in the strong voice on a phone that recorded something before it heard,
 * which can't go up until the ledger's owner opens it. `mine`: this phone is the owner's.
 */
export function syncLine(h: Pick<Held, "made" | "waiting"> & { locked?: boolean; mine?: boolean }, s: Pick<SyncState, "away" | "trouble">, lang: Lang): { text: string; loud: boolean; lock?: true } | null {
  if (s.trouble) return { text: say(lang, TROUBLE[s.trouble]), loud: true };
  if (h.locked) {
    const n = h.waiting.length;
    if (n) return { text: n === 1 ? say(lang, "lockedUnsentOne") : say(lang, "lockedUnsent", { n }), loud: true, lock: true };
    return { text: say(lang, h.mine ? "lockedOwner" : "locked"), loud: false, lock: true };
  }
  if (!s.away) return null;
  if (!h.made) return { text: say(lang, "notMade"), loud: false };
  const n = h.waiting.length;
  return { text: n === 0 ? say(lang, "offline") : n === 1 ? say(lang, "unsentOne") : say(lang, "unsent", { n }), loud: false };
}

/**
 * A change that didn't stick, named so the one who made it knows which it was: the note and the
 * amount of an expense, who was to pay whom, the name of a person. Real names, as in the plan.
 */
export function lostLine(l: Ledger, sent: Sent, lang: Lang): string {
  const c = sent.change;
  const expense = (e: { note: string; amount: number; merchant?: string | null }) => `${tidy(e.note, NOTE_MAX) || e.merchant || say(lang, "noNote")} ${money(e.amount, l.currency, lang)}`;
  switch (c.do) {
    case "expense":
      return say(lang, "lostExpense", { what: expense(c.expense) });
    case "edit":
      return say(lang, "lostEdit", { what: expense(c.to) });
    case "transfer": {
      const from = nameOf(l, c.transfer.from);
      const to = nameOf(l, c.transfer.to);
      return from && to ? say(lang, "lostPaid", { what: say(lang, "planLine", { from, to, amount: money(c.transfer.amount, l.currency, lang) }) }) : say(lang, "lostOther");
    }
    case "member":
      return say(lang, "lostAdd", { who: tidy(c.member.name, NAME_MAX) });
    case "rename": {
      const who = nameOf(l, c.member);
      return who ? say(lang, "lostRename", { who, name: tidy(c.name, NAME_MAX) }) : say(lang, "lostOther");
    }
    case "remove": {
      const who = nameOf(l, c.member);
      return who ? say(lang, "lostRemove", { who }) : say(lang, "lostOther");
    }
    case "pay": {
      const who = nameOf(l, c.member);
      return who ? say(lang, "lostPay", { who }) : say(lang, "lostOther");
    }
    case "code": {
      const who = nameOf(l, c.member);
      return who ? say(lang, "lostCode", { who }) : say(lang, "lostOther");
    }
    default:
      return say(lang, "lostOther");
  }
}

/** The parts a sentence filled in (draft.ts, fillFrom), as the pills say them, in the order 记一笔 shows them; each with what part it is (a pill stays itself while its words change). */
export function saidParts(draft: Draft, said: Said, l: Ledger, me: string | undefined, lang: Lang, rates: Rates | null | undefined, now: number): { part: SaidPart; text: string }[] {
  const { draft: d, parts } = fillFrom(draft, said, l, rates, now);
  // (in English a pill starts with a capital, "You paid")
  const cap = (x: string) => x.replace(/^./, (c) => c.toUpperCase());
  const text: Record<SaidPart, () => string> = {
    amount: () => typed(d.text, d.currency, lang),
    currency: () => currencyName(d.currency, lang),
    payer: () => cap(say(lang, "sentencePaid", { who: nameFor(l, d.payer, me, lang) })),
    among: () => cap(d.among.length === l.members.length ? say(lang, "everyoneEven", { n: d.among.length }) : say(lang, "sentenceFor", { who: namesOf(l, Object.fromEntries(d.among.map((id) => [id, 1])), me, lang) })),
    day: () => dayLabel(d.date, localDay(now), lang),
    note: () => d.note,
  };
  const order: SaidPart[] = ["amount", "currency", "payer", "among", "day", "note"];
  return order.filter((p) => parts.includes(p)).map((part) => ({ part, text: text[part]() }));
}

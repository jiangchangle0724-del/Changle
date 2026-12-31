/**
 * 结清图: the settle plan as a picture, to send to the group chat (docs/split.md: the plan "generates a
 * picture to send to a WeChat group", and "the picture says when it was made; once more is recorded,
 * the page says the picture is out of date, so nobody pays from an old one"). What the picture says is
 * worked out here, with no canvas and no screen (tests/split-screens.test.ts); paint.ts draws it, and
 * PictureSheet.tsx shows it and sends it.
 *
 * Everyone in the group reads it, so it names people by name, never 你, as the plan copied as text
 * does (lines.ts, planText). It says when it was made as a date, not "today": it is read later.
 * Under the plan, 总结: what the ledger came to (lines.ts, summaryLines), so the group sees it too.
 *
 * Out of date: when the phone makes the picture it keeps, for that ledger, when, and the plan's
 * transfers as they were then (who pays whom, and how much). Once the plan's transfers are no longer
 * those, a picture someone may still be paying from is out of date, and the settle tab says so. A
 * transfer marked as paid since doesn't make it out of date: what it says to pay is still right.
 */
import type { Lang } from "../i18n";
import { alongside, headOf, lateOn, oneWith, type Late, type Ledger, type Settlement } from "./core";
import { money } from "./format";
import { lateTerms } from "./interest";
import { changedText, movedOf, nameFor, oneName, planText, summaryLines } from "./lines";
import { markOf, tonesOf } from "./people";
import { say, W } from "./words";
import { worldOf } from "./worldname";
import type { World } from "./worlds";

/** The picture can travel outside the group. Its code always opens the public start page. */
export const SITE = "changle.ca/split";
export const POSTER_URL = `https://${SITE}?from=poster`;

export type PictureFace = { name: string; mark: string; tone: number; /** those who are one (代付): the other half of the coin, their letter on their colour; of more than two, how many more */ with?: { mark: string; tone?: number } };

/** Everyone in a ledger as its pictures show them, in the roster's order. */
export function facesOf(l: Ledger, lang: Lang): (PictureFace & { id: string })[] {
  const tones = tonesOf(l.members);
  return l.members.map(({ id }) => {
    const name = nameFor(l, id, undefined, lang) || say(lang, "someone");
    return { id, name, mark: markOf(name), tone: tones[id] };
  });
}

/** A number from the ledger's id, for its seal's ink: the same ledger, the same seal. */
export function grainOf(l: Ledger): number {
  let grain = 0;
  for (let i = 0; i < l.id.length; i++) grain = (grain * 31 + l.id.charCodeAt(i)) >>> 0;
  return grain;
}

/** A transfer on the picture: who pays whom, how much, and whether it has been paid. */
export type PictureRow = { from: PictureFace; to: PictureFace; amount: string; status: string; paid: boolean; /** not paid: gone to another ledger, to be settled there */ moved?: true; /** not paid, and the interest for that is in the amount */ late?: true; /** not paid, and the amount was changed between the two (offset.ts) */ changed?: true };

/**
 * Transfers that go together on a picture of many: everyone who pays the same person, or everyone the
 * same person pays (what 都转给一个人's one passes on). `before` and `after` are the words on either
 * side of that person: 转给 小李, 小李 转给. `total` is what those of them on the picture come to.
 */
export type PictureGroup = { who: PictureFace; pays: boolean; before: string; after: string; total: string; rows: PictureRow[] };

/** What the picture says, top to bottom. */
export type Picture = {
  /** 两清 · All Square, at the top, in the tool's light */
  mark: string;
  /** the ledger's name, and the little world it stands on */
  name: string;
  world: World;
  /** how many transfers settle everyone; or that everyone is square, and then its seal is on it (its ink's grain) */
  head: string;
  clear: boolean;
  grain: number;
  rows: PictureRow[];
  /** the same transfers by who they go to, for a table too long for a row each (paint.ts); and those that go with no others */
  groups: PictureGroup[];
  alone: PictureRow[];
  /** 总结, and its lines: what each is, its sum, and what it is over (painted after the sum, never cut) */
  summaryHead: string;
  summary: { term: string; value: string; more: string }[];
  /** 过几天没转加利息, when it is on and somebody still has to pay: by when there is none, or how late it is, and how much a day; "" otherwise */
  late: string;
  /** when it was made, and what to go by after that */
  asOf: string;
  /** where 两清 lives */
  scan: string;
  site: string;
  /** all of it as text: what a screen reader says for the picture */
  text: string;
};

/** When the phone last made a ledger's picture, and the plan's transfers as they were then. */
export type Made = { at: number; print: string };

/** The plan's transfers, as a picture shows them: who pays whom, and how much (not whether it is paid yet, nor the interest a day adds); and 过几天没转加利息, when it is on, since the picture says that too. */
export const stepsPrint = (plan: Settlement, late?: Late): string => [...plan.steps.map((s) => `${s.from}>${s.to}:${s.amount}`), ...(late ? [`late:${late.days}:${late.rate}`] : [])].join("|");

const sorted = (print: string) => print.split("|").sort().join("|");
/** Is the picture this phone last made of a ledger out of date: has who pays whom, or how much, changed since? (Not the order they are in: 结清 lists your own first.) */
export const isStale = (made: Made | undefined, plan: Settlement, late?: Late): boolean => made !== undefined && sorted(made.print) !== sorted(stepsPrint(plan, late));

/** The day and time a picture was made, as it is read later: 11月14日 10:12, Nov 14, 10:12 a.m. */
export function dayText(at: number, lang: Lang): string {
  const when = new Date(at);
  const locale = lang === "zh" ? "zh-CN" : "en-CA";
  const day = new Intl.DateTimeFormat(locale, { month: lang === "zh" ? "long" : "short", day: "numeric" }).format(when);
  const time = new Intl.DateTimeFormat(locale, lang === "zh" ? { hour: "2-digit", minute: "2-digit", hour12: false } : { hour: "numeric", minute: "2-digit" }).format(when);
  return lang === "zh" ? `${day} ${time}` : `${day}, ${time}`;
}

/**
 * Transfers by the one they have in common, each in one place and in the plan's order: everyone who
 * pays the same person (so what is over them is all that person gets); then three or more that one
 * person makes to people nobody else pays; the rest are alone. Whoever is paid by most comes first.
 */
export function gathered<S extends { from: string; to: string }>(steps: S[]): { groups: { id: string; pays: boolean; steps: S[] }[]; alone: S[] } {
  const single = (s: S) => steps.filter((x) => x.to === s.to).length === 1;
  const passes = (s: S) => single(s) && steps.filter((x) => x.from === s.from && single(x)).length > 2;
  const groups = new Map<string, { id: string; pays: boolean; steps: S[] }>();
  for (const s of steps) {
    const pays = passes(s);
    if (single(s) && !pays) continue;
    const id = pays ? s.from : s.to;
    const group = groups.get(`${pays}:${id}`) ?? { id, pays, steps: [] };
    group.steps.push(s);
    groups.set(`${pays}:${id}`, group);
  }
  return { groups: [...groups.values()].sort((a, b) => Number(a.pays) - Number(b.pays) || b.steps.length - a.steps.length), alone: steps.filter((s) => single(s) && !passes(s)) };
}

/** The picture of a ledger's plan, made at `at`. */
export function pictureOf(l: Ledger, plan: Settlement, lang: Lang, at: number): Picture {
  const faces = new Map(facesOf(l, lang).map(({ id, ...face }) => [id, face]));
  const own = (id: string): PictureFace => faces.get(id) ?? { name: say(lang, "someone"), mark: markOf(say(lang, "someone")), tone: 0 };
  // (those who are one, as one; money goes to whoever of them pays, by their own name: `gets`)
  const face = (id: string, gets = false): PictureFace => {
    const [first, ...rest] = oneWith(l, id);
    if (!rest.length) return own(id);
    const other = own(rest[0]);
    return { ...own(first), name: gets ? own(first).name : oneName(l, first, undefined, lang), with: rest.length === 1 ? { mark: other.mark, tone: other.tone } : { mark: `+${rest.length}` } };
  };
  const summary = summaryLines(l, undefined, lang);
  // (whoever has paid stays on it, whether or not what they paid was one of the plan's own: Steve, 2026-12-22)
  const steps = [...plan.steps, ...alongside(l, plan).map((t) => ({ from: t.from, to: t.to, amount: t.amount, paid: t.id, late: t.late }))].map((s) => ({ ...s, from: headOf(l, s.from), to: headOf(l, s.to) })).filter((s) => s.from !== s.to);
  const late = plan.clear ? "" : lateTerms(l, at, lang);
  const asOf = say(lang, "pictureAsOf", { when: dayText(at, lang) });
  const scan = say(lang, "posterScan");
  const together = gathered(steps);
  const owed = (s: (typeof steps)[number]) => s.amount + lateOn(l, s, at);
  const rowOf = (s: (typeof steps)[number]): PictureRow => {
    const interest = s.paid ? 0 : lateOn(l, s, at);
    const moved = !!movedOf(l, s.paid);
    const changed = s.paid ? "" : changedText(l, s, undefined, lang);
    return {
      from: face(s.from),
      to: face(s.to, true),
      amount: money(owed(s), l.currency, lang),
      status: interest ? say(lang, "lateIn", { amount: money(interest, l.currency, lang) }) : changed || say(lang, s.paid ? (moved ? "movedStatus" : "paid") : "notPaid"),
      paid: !!s.paid,
      ...(moved ? { moved: true as const } : {}),
      ...(interest ? { late: true as const } : changed ? { changed: true as const } : {}),
    };
  };
  return {
    mark: `${W.name.zh} · ${W.name.en}`,
    name: l.name,
    world: worldOf(l),
    head: plan.clear ? say(lang, "allSquare") : steps.length === 1 ? say(lang, "transferOne") : say(lang, "transfers", { n: steps.length }),
    clear: plan.clear,
    grain: grainOf(l),
    rows: steps.map(rowOf),
    groups: together.groups.map((g) => {
      const [before, after] = say(lang, g.pays ? "groupFrom" : "groupTo").split("{who}");
      return { who: face(g.id, !g.pays), pays: g.pays, before: before.trim(), after: after.trim(), total: money(g.steps.reduce((sum, x) => sum + owed(x), 0), l.currency, lang), rows: g.steps.map(rowOf) };
    }),
    alone: together.alone.map(rowOf),
    summaryHead: say(lang, "summary"),
    summary,
    late,
    asOf,
    scan,
    site: SITE,
    text: [planText(l, plan, lang, at), ...summary.map((x) => `${x.term} ${x.value} · ${x.more}`), asOf, scan, SITE].join("\n"),
  };
}

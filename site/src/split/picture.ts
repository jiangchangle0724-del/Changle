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
import { alongside, lateOn, type Late, type Ledger, type Settlement } from "./core";
import { money } from "./format";
import { lateTerms } from "./interest";
import { movedOf, nameFor, planText, summaryLines } from "./lines";
import { markOf, tonesOf } from "./people";
import { say, W } from "./words";
import { worldOf } from "./worldname";
import type { World } from "./worlds";

/** The picture can travel outside the group. Its code always opens the public start page. */
export const SITE = "changle.ca/split";
export const POSTER_URL = `https://${SITE}?from=poster`;

export type PictureFace = { name: string; mark: string; tone: number };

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
export type PictureRow = { from: PictureFace; to: PictureFace; amount: string; status: string; paid: boolean; /** not paid: gone to another ledger, to be settled there */ moved?: true };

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

/** The picture of a ledger's plan, made at `at`. */
export function pictureOf(l: Ledger, plan: Settlement, lang: Lang, at: number): Picture {
  const faces = new Map(facesOf(l, lang).map(({ id, ...face }) => [id, face]));
  const face = (id: string): PictureFace => faces.get(id) ?? { name: say(lang, "someone"), mark: markOf(say(lang, "someone")), tone: 0 };
  const summary = summaryLines(l, undefined, lang);
  // (whoever has paid stays on it, whether or not what they paid was one of the plan's own: Steve, 2026-12-22)
  const steps = [...plan.steps, ...alongside(l, plan).map((t) => ({ from: t.from, to: t.to, amount: t.amount, paid: t.id, late: t.late }))];
  const late = plan.clear ? "" : lateTerms(l, at, lang);
  const asOf = say(lang, "pictureAsOf", { when: dayText(at, lang) });
  const scan = say(lang, "posterScan");
  return {
    mark: `${W.name.zh} · ${W.name.en}`,
    name: l.name,
    world: worldOf(l),
    head: plan.clear ? say(lang, "allSquare") : steps.length === 1 ? say(lang, "transferOne") : say(lang, "transfers", { n: steps.length }),
    clear: plan.clear,
    grain: grainOf(l),
    rows: steps.map((s) => ({
      from: face(s.from),
      to: face(s.to),
      amount: money(s.amount + lateOn(l, s, at), l.currency, lang),
      status: !s.paid && lateOn(l, s, at) ? say(lang, "lateIn", { amount: money(lateOn(l, s, at), l.currency, lang) }) : say(lang, s.paid ? (movedOf(l, s.paid) ? "movedStatus" : "paid") : "notPaid"),
      paid: !!s.paid,
      ...(movedOf(l, s.paid) ? { moved: true as const } : {}),
    })),
    summaryHead: say(lang, "summary"),
    summary,
    late,
    asOf,
    scan,
    site: SITE,
    text: [planText(l, plan, lang, at), ...summary.map((x) => `${x.term} ${x.value} · ${x.more}`), asOf, scan, SITE].join("\n"),
  };
}

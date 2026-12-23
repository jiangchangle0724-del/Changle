/**
 * 两清时刻 (2026-12-02, Steve's third of eight): the ledger squared, as a picture for the group, a
 * poster rather than a plan: its little world with the 两清 seal come down on it in red ink, everyone's
 * faces, the ledger's name, what it came to (how much, how many people and expenses, how few transfers
 * squared it) and the days it ran. What the picture says is worked out here, with no canvas and no screen (tests/split-screens.test.ts); paint.ts
 * draws it (paintMoment), MomentSheet.tsx shows it and sends it.
 *
 * Everyone in the group reads it, so it names nobody as 你, and it never says who owed whom: the
 * point of it is that nobody does any more.
 */
import type { Lang } from "../i18n";
import { alongside, expensesOf, spent, type Ledger, type Settlement } from "./core";
import { dayName, money } from "./format";
import { spentOn } from "./lines";
import { facesOf, grainOf, SITE, type PictureFace } from "./picture";
import { say, W } from "./words";
import { worldOf } from "./worldname";
import type { World } from "./worlds";

/** What the picture of a squared ledger says, top to bottom. */
export type Moment = {
  /** 两清 · All Square, at the top, in the tool's light */
  mark: string;
  /** the ledger's name, the little world it stands on, and everyone in it (their colours: nobody is named) */
  name: string;
  world: World;
  faces: Pick<PictureFace, "mark" | "tone">[];
  /** 全部两清, All square */
  head: string;
  /** what it came to: how much, how many people and expenses, how few transfers squared it */
  lines: string[];
  /** the days it ran, first to last spent */
  days: string;
  /** where 两清 lives, and what its code is for */
  scan: string;
  site: string;
  /** all of it as text: what a screen reader says for the picture */
  text: string;
  /** a number from the ledger's id, for the ink's grain: the same ledger, the same seal */
  grain: number;
};

/** The picture of a squared ledger. `thisYear` says which year goes without saying. */
export function momentOf(l: Ledger, plan: Settlement, lang: Lang, thisYear: number): Moment {
  const expenses = expensesOf(l);
  const days = expenses.map(spentOn).sort();
  const first = days[0];
  const last = days.at(-1);
  const day = (d: string) => dayName(d, lang, thisYear);
  // (one paid another way than the plan said counts too)
  const transfers = plan.steps.length + alongside(l, plan).length;
  const lines = [
    say(lang, "momentSpent", { amount: money(spent(l), l.currency, lang) }),
    expenses.length === 1 ? say(lang, "momentPeopleOne", { n: l.members.length }) : say(lang, "momentPeople", { n: l.members.length, count: expenses.length }),
    transfers === 0 ? say(lang, "momentNobody") : transfers === 1 ? say(lang, "momentOne") : say(lang, "momentTransfers", { n: transfers }),
  ];
  const span = !first || !last ? "" : first === last ? day(first) : say(lang, "momentDays", { from: day(first), to: day(last) });
  return {
    mark: `${W.name.zh} · ${W.name.en}`,
    name: l.name,
    world: worldOf(l),
    faces: facesOf(l, lang).map(({ mark, tone }) => ({ mark, tone })),
    head: say(lang, "allSquare"),
    lines,
    days: span,
    scan: say(lang, "posterScan"),
    site: SITE,
    text: [l.name, say(lang, "allSquare"), ...lines, span].filter(Boolean).join("\n"),
    grain: grainOf(l),
  };
}

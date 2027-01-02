// The home's month (2026-12-21): what it came to, how it stands against the month before and what did that, and, once
// that has painted, the last months as flowers to choose between (Bloom.tsx, 2026-12-25). The card and where the money
// went follow the month chosen.
import type { ComponentChildren } from "preact";
import { useId, useState } from "preact/hooks";
import { monthBefore, type MonthSum, type Standing } from "../../../src/app/month";
import type { Cover } from "../../../src/app/reach";
import { getLang, t, type Key } from "../first-words";
import { categoryClass, inSentence } from "./category";
import { monthName, monthSaid } from "./charts";
import { amountText, moneyText, todayHere } from "./common";
import { Figure } from "./figure";
import { Chevron } from "./glyphs";
import { standalone } from "./install";
import { dayText } from "./meters";
import { screen } from "./screen";
import { parted } from "./sentence";

export const Blooms = screen(() => import("./Bloom"), "Bloom", (m) => m.Blooms, null, () => <div class="bloom" aria-hidden="true" />);
export const MonthKeep = screen(() => import("./Keep"), "Keep", (m) => m.MonthKeep, null);
const Licences = screen(() => import("./Keep"), "Keep", (m) => m.Licences, null);

/** The way to the licences. A page of its own in a browser; an app on the home screen opens that with nothing round it, and no way out, so there they come in a sheet. */
export function LicenceLink({ class: name, children }: { class?: string; children: string }) {
  const [open, setOpen] = useState(false);
  return <>
    <a class={name} href="/licences.txt" target="_blank" rel="noopener noreferrer" onClick={(e) => { if (standalone()) e.preventDefault(), setOpen(true); }}>{children}</a>
    {open && <Licences heading={children} back={() => setOpen(false)} />}
  </>;
}

/** A sentence with one part set apart: the words around it come from the translation, in its own order. */
function set(key: Key, values: Record<string, string>, part: string, as: ComponentChildren) {
  const [before, after] = t(key, { ...values, [part]: "\0" }).split("\0");
  return <>{parted(before!)}{as}{parted(after!)}</>;
}

/** How much of a time the statements tell of, where that is not all of it. */
export function coverText({ since = "", to = "", some, heard }: Cover): string {
  const today = todayHere();
  return [t(since && to ? (some ? "coverSinceSome" : "coverSpan") : some ? "coverSome" : to ? "coverTo" : "coverSince", { since: since && dayText(since, today), to: to && dayText(to, today) }), ...(heard ? [t("coverHeard")] : [])].join(getLang() === "zh" ? "" : " ");
}

/**
 * How the month stands against the one before, in a sentence: more or less, by how much, and the category that did most
 * of it. While some account's statements are still to come, it says that it goes by those already in. With nothing to
 * set it against, it says how much of the month they tell of, when that is not all. The overview and the review say it
 * too, so that a month reads the same wherever it is told.
 */
export function Story({ standing, month, currency, categoryText }: { standing: Standing | Cover; month: string; currency: string; categoryText: (id: string | null) => string }) {
  if (!("by" in standing)) return <p class="month-story">{parted(coverText(standing))}</p>;
  const { by, near, span, why } = standing;
  const before = monthName(monthBefore(month));
  const said = span === "today" ? t("storyThen") : span === "reach" ? t("storyThenSame", { month: before }) : t("storyThenWhole", { month: before });
  // ("11 月" is one word: no line ends in the middle of it)
  const then = getLang() === "zh" ? said.replace(/ /g, "\u00a0") : said;
  const way = by > 0 ? "is-up" : "is-down";
  return <p class="month-story" data-stands>
    {span === "reach" && parted(t("storyReach"))}
    {near ? parted(t("storyNear", { then })) : <>
      {set(by > 0 ? "storyMore" : "storyLess", { then }, "amount", <strong class={way}>{amountText(Math.abs(by), currency)}</strong>)}
      {why && parted(t(why.by > 0 ? "storyWhyMore" : "storyWhyLess", { category: inSentence(why.category, categoryText(why.category)), amount: amountText(Math.abs(why.by), currency) }))}
    </>}
    {t("storyEnd")}
  </p>;
}

/** What a month's figure is: what was spent; or, when more was given back than went out, that. */
export const spentWords = (month: string, amount: number): string => t(amount < 0 ? "monthBack" : "monthSpent", { month: monthSaid(month) });

/** What came in, and what was left of it; or that the records do not say (reach.ts, `paidOver`). */
export function CameIn({ sum, currency }: { sum: Pick<MonthSum, "income" | "net" | "known">; currency: string }) {
  return sum.known === false ? <p class="month-blind">{parted(t("monthBlind"))}</p> : <dl class="overview-totals wallet-totals">
    <div><dt>{t("overviewIn")}</dt><dd>{amountText(sum.income, currency)}</dd></div>
    <div><dt>{t("overviewNet")}</dt><dd>{moneyText(sum.net, currency)}</dd></div>
  </dl>;
}

/** The card's own light (C74): its periwinkle glow, and the month's largest category, faint, beside it (styles.css). */
export function Light({ shares }: { shares: MonthSum["shares"] }) {
  const top = shares.find((s) => s.amount > 0 && s.category !== null);
  return <span class={top ? `wallet-light ${categoryClass(top.category)}` : "wallet-light"} aria-hidden="true" />;
}

export function MonthCard({ of, months, month, choose, currency, standing, categoryText, overview, open, asked, pick, note }: {
  of: string; months: MonthSum[]; month: string; choose: (month: string) => void; currency: string; standing: Standing | Cover | null;
  categoryText: (id: string | null) => string; overview: (month: string) => void;
  /** The lines of one category of the month shown. */
  open?: (category: string | null) => void;
  /** The category pointed at in the list beside it. */
  asked?: string | null;
  /** More than one currency: which one is shown, beside the heading. */
  pick?: ComponentChildren;
  /** What of it was in other currencies, under how it stands. */
  note?: ComponentChildren;
}) {
  const heading = useId();
  const [run, setRun] = useState(false);
  const shown = months.find((m) => m.month === month) ?? months.at(-1)!;
  return <section class={`wallet-front dashboard-month${run ? " is-running" : ""}`} aria-labelledby={heading}>
    <Light shares={shown.shares} />
    <div class="month-top">
      <h2 class="month-name" id={heading}>{spentWords(shown.month, shown.spending)}</h2>
      {pick}
      <button type="button" class="more-link month-more" onClick={() => overview(shown.month)}><span>{t("overviewLink")}</span><Chevron /></button>
    </div>
    <p class="wallet-amount">
      <Figure text={amountText(Math.abs(shown.spending), currency)} value={shown.spending} read="dashboard-amount" minor />
    </p>
    {standing ? <Story standing={standing} month={shown.month} currency={currency} categoryText={categoryText} />
      : shown.lines === 0 && <p class="month-story">{t("monthNothing")}</p>}
    {note}
    {months.some((m) => m.lines > 0) && <Blooms of={of} months={months} month={shown.month} choose={choose} currency={currency} categoryText={categoryText} open={open} asked={asked} running={setRun} />}
    {(shown.known !== false || shown.lines > 0) && <CameIn sum={shown} currency={currency} />}
  </section>;
}

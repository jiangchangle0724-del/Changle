// The home's months as flowers (Steve, 2026-12-25): 「花」 is to spend, and a flower. A petal is so much spent, in its
// category's colour, a seed so much kept. The months stand in a row on their stems, the taller the more went out, and
// the one chosen has risen out of the row, large enough to look into. A tap on a petal says what it is; a finger turns
// the flower, or runs along the months. Where the browser cannot draw them, the months are the bars they were. SVG
// geometry is numbers; every colour and type size comes from the tokens.
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "preact/hooks";
import { bloomOf, worthOf, type Bloom } from "../../../src/app/bloom";
import { type MonthSum } from "../../../src/app/month";
import { namedOf, stackOf } from "../../../src/app/monthbars";
import { getLang, t } from "../i18n";
import { HEART, stage, type Plant, type Stage } from "./bloomstage";
import { categoryClass } from "./category";
import { bar, monthText, shareText, shortMonth } from "./charts";
import { amountText } from "./common";
import { Chevron, Swatch } from "./glyphs";
import { columnAt, useSize } from "./line";
import { gestures } from "./motion";
import { inksOf, PETAL, roundText } from "./petals";
import { onStage } from "./stagecraft";

/** The space between two parts of a bar, and between a bar's top and the room above it. */
const GAP = 2, HEAD = 4, BAR = 24;
/** A part thinner than this is drawn with the rest. */
const THIN = 6;

/**
 * The flowers as they were last drawn, and whose. Once they have grown before the person's eyes they are simply there,
 * and what has come in since is seen to grow, what was filed to take its colour. With a month that was not there
 * before, they all grow again.
 */
const seen: { months?: { whose: string; plants: Plant[] } | undefined; trips?: { whose: string; plants: Plant[] } | undefined } = {};
const said = ({ look }: Plant): string => [look.seeds, ...look.petals.map((p) => p.ink)].join();

/** What of the flower is asked about: a category (null, the unsorted), or what was kept. */
type Part = { category: string | null } | "kept";

export function Blooms({ of, months, month, choose = () => {}, currency, categoryText, open, running = () => {}, asked, alone, lend, named }: {
  /** The vault they are of. */
  of: string;
  months: MonthSum[]; month: string; choose?: (month: string) => void; currency: string; categoryText: (id: string | null) => string;
  /** The lines of one category of the month shown. */
  open?: (category: string | null) => void;
  running?: (on: boolean) => void;
  /** The category pointed at in the list beside it (null, the unsorted). */
  asked?: string | null;
  /** One month by itself (a month told, Review.tsx): it opens each time it is told, and is handed over for its picture. */
  alone?: (flower: Stage | null) => void;
  /** One of several is handed over for its picture too: the one in sight (Trips.tsx). */
  lend?: (flower: Stage | null) => void;
  /** What they are called where they are no months (a year's trips, Trips.tsx): under its flower, and read out. */
  named?: (month: string) => { short: string; said: string };
}) {
  const host = useRef<HTMLDivElement>(null), kind = named ? "trips" : "months";
  const root = useRef<HTMLDivElement>(null);
  const scene = useRef<Stage | null>(null);
  const ink = useRef<ReturnType<typeof inksOf>>();
  const [flat, setFlat] = useState(false);
  const [picked, pick] = useState<Part | null>(null);
  const [over, hover] = useState<Part | null>(null);
  const { worth, blooms, order } = useMemo(() => {
    const worth = worthOf(months), blooms = months.map((m) => bloomOf(m, worth));
    // (a category keeps its number from month to month, so that the one brought forward stays forward)
    return { worth, blooms, order: [...new Set(blooms.flatMap((b) => b.parts.map((p) => p.category)))] };
  }, [months]);
  const at = Math.max(0, months.findIndex((m) => m.month === month)), shown = blooms[at]!, sum = months[at]!;
  const plants = (): Plant[] => {
    const most = Math.max(1, ...blooms.map((b) => b.petals)), top = Math.max(1, ...months.map((m) => m.spending));
    return blooms.map((b: Bloom, i) => ({
      tall: Math.max(0, months[i]!.spending) / top,
      look: { most, seeds: b.seeds, petals: b.parts.flatMap((p) => Array.from({ length: p.petals }, () => ({ ink: ink.current!(p.category), group: order.indexOf(p.category) }))) },
    }));
  };
  // (as it all stands now: a phone that took the canvas back from a page it had put away gives it again hours later, and a month may have come since)
  const held = { order, at, plants, whose: [of, currency, ...months.map((m) => m.month)].join() }, now = useRef(held);
  now.current = held;
  // (before the page is shown: come back to, it has its flower from the first moment)
  useLayoutEffect(() => {
    const partOf = (group: number | null): Part | null => (group === null ? null : group === HEART ? "kept" : { category: now.current.order[group] ?? null });
    ink.current = inksOf(root.current!);
    let later: ReturnType<typeof setTimeout> | undefined;
    const off = onStage(host.current!, (it) => {
      const { plants, whose, at } = now.current, here = plants(), last = alone ? undefined : seen[kind], known = last?.whose === whose ? last.plants : null;
      scene.current = stage(it, {
        grown: !!known, failed: () => setFlat(true),
        bed: alone ? null : { foot: 0, head: 48, reach: 72, top: 0, side: 8 },
        tapped: (group) => { gestures?.tick(); pick((was) => { const next = partOf(group); return JSON.stringify(next) === JSON.stringify(was) ? null : next; }); },
        over: (group) => hover((was) => { const next = partOf(group); return JSON.stringify(next) === JSON.stringify(was) ? was : next; }),
      });
      if (!scene.current) return setFlat(true), null;
      if (alone) return scene.current.plant(here, 0), alone(scene.current), scene.current;
      const was = known?.some((p, i) => said(p) !== said(here[i]!)) ? known : null;
      scene.current.plant(was ?? here, at);
      if (was) later = setTimeout(() => scene.current?.plant(now.current.plants(), now.current.at), 900);
      seen[kind] = { whose, plants: here };
      lend?.(scene.current);
      return scene.current;
    });
    return () => { clearTimeout(later); off(); scene.current = null; (alone ?? lend)?.(null); };
  }, []);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) return void (first.current = false);
    const here = plants();
    scene.current?.plant(here, at);
    // (whose they are as well: with a month that came and went again there are not as many of them)
    if (!alone && seen[kind]) seen[kind] = { whose: held.whose, plants: here };
  }, [blooms]);
  useEffect(() => { scene.current?.choose(at); }, [at]);

  const part = asked === undefined ? over ?? picked : { category: asked }, one = part && part !== "kept" ? shown.parts.find((p) => p.category === part.category) : undefined;
  // (a category with nothing in this month is not held forward, nor what was kept where nothing was)
  const kept = part === "kept" && shown.seeds > 0, group = one ? order.indexOf(one.category) : kept ? HEART : null;
  useEffect(() => { scene.current?.focus(group); }, [group, at, blooms]);
  const total = shown.parts.reduce((sum, p) => sum + p.amount, 0);

  return <div class={flat ? "bloom is-flat" : "bloom"} ref={root}>
    {!flat && <>
      <p class="bloom-key" key={one || kept ? "one" : "all"}>
        {one || kept ? <Asked one={one} sum={sum} total={total} currency={currency} categoryText={categoryText} open={open} />
          : shown.petals > 0 && <Worth of={shown} amount={roundText(worth, currency)} />}
      </p>
      <div class="bloom-stage" ref={host} role="img" aria-label={shown.petals
        ? t("bloomLabel", { list: shown.parts.slice(0, 6).map((p) => `${categoryText(p.category)} ${shareText(p.amount, total)}`).join(getLang() === "zh" ? "、" : ", ") })
        : t("bloomNone")} />
    </>}
    {!alone && (flat || months.length > 1) && <Months months={months} month={shown.month} choose={choose} currency={currency} running={running} flat={flat} named={named} />}
  </div>;
}

/** What a petal is worth, and a seed. */
function Worth({ of, amount }: { of: Bloom; amount: string }) {
  return <span class="bloom-worth">
    <span><svg class={categoryClass(of.parts[0]!.category)} viewBox="0 0 12 16" aria-hidden="true"><path d={PETAL} /></svg>{t("bloomSpent", { amount })}</span>
    {of.seeds > 0 && <span><span class="bloom-seed" aria-hidden="true" />{t("bloomSaved", { amount })}</span>}
  </span>;
}

/** What the petal asked about stands for, and the way to its lines; or, asked about its seeds, what was kept. */
function Asked({ one, sum, total, currency, categoryText, open }: { one: Bloom["parts"][number] | undefined; sum: MonthSum; total: number; currency: string; categoryText: (id: string | null) => string; open?: (category: string | null) => void }) {
  if (!one) return <span class="bloom-pick">
    <span class="bloom-seed" aria-hidden="true" /><span>{t("bloomKept")}</span><strong>{amountText(sum.net, currency)}</strong><span class="bloom-part">{shareText(sum.net, sum.income)}</span>
  </span>;
  return <button type="button" class="bloom-pick" onClick={() => open?.(one.category)} disabled={!open}>
    <Swatch category={one.category} size="sm" /><span>{categoryText(one.category)}</span><strong>{amountText(one.amount, currency)}</strong><span class="bloom-part">{shareText(one.amount, total)}</span>{open && <Chevron />}
  </button>;
}

/**
 * The months to choose between, under their flowers; where flowers cannot be drawn, each is a bar of its categories
 * from the largest up. Each one's whole column is a button; a finger that runs across them chooses as it goes, and
 * one that moves up or down scrolls the page as ever.
 */
function Months({ months, month, choose, currency, running, flat, named }: { months: MonthSum[]; month: string; choose: (month: string) => void; currency: string; running: (on: boolean) => void; flat: boolean; named?: (month: string) => { short: string; said: string } }) {
  const spot = useRef<HTMLSpanElement>(null), at = months.findIndex((m) => m.month === month);
  // (the light behind the month chosen slides to it: its place is set here, the rest is the stylesheet's)
  useLayoutEffect(() => {
    if (!spot.current) return;
    spot.current.style.inlineSize = `${100 / months.length}%`;
    spot.current.style.transform = `translateX(${at * 100}%)`;
  }, [at, months.length]);
  const run = useRef<{ id: number; x: number; y: number; on: boolean } | null>(null);
  const end = (event: PointerEvent): void => {
    if (run.current?.id !== event.pointerId) return;
    if (run.current.on) running(false);
    run.current = null;
  };
  return <div class={flat ? "months is-flat" : "months"} role="group" aria-label={t(named ? "tripsLabel" : "monthsLabel", { currency })}
    onPointerDown={(event) => { if (event.isPrimary && event.button === 0) run.current = { id: event.pointerId, x: event.clientX, y: event.clientY, on: false }; }}
    onPointerMove={(event) => {
      const r = run.current;
      if (!r || r.id !== event.pointerId) return;
      if (!r.on) {
        const across = Math.abs(event.clientX - r.x);
        if (across < 8 || across <= Math.abs(event.clientY - r.y)) return;
        r.on = true;
        event.currentTarget.setPointerCapture(event.pointerId);
        running(true);
      }
      const box = event.currentTarget.getBoundingClientRect();
      const next = months[columnAt(event.clientX - box.left, box.width, months.length)]!.month;
      if (next === month) return;
      gestures?.tick();
      choose(next);
    }}
    onPointerUp={end} onPointerCancel={end}>
    <span class="months-spot" ref={spot} aria-hidden="true" />
    {flat && <Bars months={months} at={at} />}
    {/* (the name read out begins with the word that is seen: "Nov 2026", 2026年11月) */}
    <div class="months-row">{months.map((m) => <button type="button" key={m.month} aria-pressed={m.month === month} onClick={() => choose(m.month)}
      aria-label={t("monthsOne", { month: named ? named(m.month).said : getLang() === "zh" ? monthText(m.month) : `${shortMonth(m.month)} ${m.month.slice(0, 4)}`, amount: amountText(m.spending, currency) })}>
      <span aria-hidden="true">{named ? named(m.month).short : shortMonth(m.month)}</span>
    </button>)}</div>
  </div>;
}

/** The months as bars, in one order and one colour for each category, the smaller ones as one part. */
function Bars({ months, at }: { months: MonthSum[]; at: number }) {
  const id = useId(), plot = useRef<SVGSVGElement>(null), [width, height] = useSize(plot, [310, 108]);
  const named = namedOf(months), sums = months.map((m) => m.shares.reduce((sum, s) => sum + Math.max(0, s.amount), 0));
  const top = Math.max(1, ...sums), slot = width / months.length, thick = Math.min(BAR, slot * 0.5);
  return <svg class="months-plot" ref={plot} viewBox={`0 0 ${width} ${height}`} aria-hidden="true" focusable="false">
    {months.map((m, i) => {
      const tall = sums[i]! / top * (height - HEAD), x = slot * (i + 0.5) - thick / 2, stack = stackOf(m.shares, named, top * THIN / height);
      let y = height;
      return <g key={m.month} class={i === at ? "months-bar is-at" : "months-bar"}>
        <clipPath id={`${id}-${i}`}><path d={bar(x, thick, height, height - tall)} /></clipPath>
        <g clip-path={`url(#${id}-${i})`}>
          {stack.map((part, k) => {
            const size = part.amount / sums[i]! * tall, gap = k === stack.length - 1 ? 0 : GAP;
            y -= size;
            return <rect key={part.rest ? "rest" : part.category} class={part.rest ? "months-rest" : categoryClass(part.category)} x={x} y={y + gap} width={thick} height={Math.max(1, size - gap)} />;
          })}
        </g>
      </g>;
    })}
  </svg>;
}

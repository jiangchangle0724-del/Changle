// The home's months as flowers (Steve, 2026-12-25): 「花」 is to spend, and a flower. A petal is so much spent, in its
// category's colour, a seed so much kept. The months stand in a row on their stems, the taller the more went out, and
// the one chosen has risen out of the row, large enough to look into. A tap on a petal says what it is; a finger turns
// the flower, or runs along the months. Where the browser cannot draw them, the months are the bars they were. SVG
// geometry is numbers; every colour and type size comes from the tokens.
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "preact/hooks";
import { bloomOf, worthOf, type Bloom } from "../../../src/app/bloom";
import { namedOf, stackOf, type MonthSum } from "../../../src/app/month";
import { exponentOf } from "../../../src/core/money";
import { getLang, t } from "../i18n";
import { HEART, stage, type Plant, type Stage } from "./bloomstage";
import { categoryClass } from "./category";
import { bar, monthText, shareText, shortMonth } from "./charts";
import { amountText } from "./common";
import type { Rgb } from "./flower3d";
import { Chevron, Swatch } from "./glyphs";
import { columnAt, useSize } from "./line";
import { gestures } from "./motion";

/** The space between two parts of a bar, and between a bar's top and the room above it. */
const GAP = 2, HEAD = 4, BAR = 24;
/** A part thinner than this is drawn with the rest. */
const THIN = 6;

const linear = (c: number): number => { const x = c / 255; return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; };
/** The petals' colours, as the stylesheet has them (Bloom.css: `.petal`): asked for by painting a dot of each. */
function inks(within: HTMLElement): (category: string | null) => Rgb {
  const known = new Map<string | null, Rgb>(), dot = document.createElement("canvas");
  dot.width = dot.height = 1;
  const pen = dot.getContext("2d", { willReadFrequently: true })!;
  return (category) => {
    let ink = known.get(category);
    if (ink) return ink;
    const probe = document.createElement("span");
    probe.className = `petal ${categoryClass(category)}`;
    within.append(probe);
    pen.fillStyle = getComputedStyle(probe).color;
    pen.fillRect(0, 0, 1, 1);
    probe.remove();
    const [r, g, b] = pen.getImageData(0, 0, 1, 1).data;
    known.set(category, ink = [linear(r!), linear(g!), linear(b!)]);
    return ink;
  };
}

/** "$50": what a petal is worth, which is always a round amount. */
const roundText = (minor: number, currency: string): string => amountText(minor, currency).replace(exponentOf(currency) ? /\.0+$/ : /$^/, "");

/** A petal, for the line that says what one is worth. */
const PETAL = "M6 16C2.6 12.6.8 9.2.8 5.8.8 2.6 3 .4 6 .4s5.2 2.2 5.2 5.4c0 3.4-1.8 6.8-5.2 10.2Z";

/** Whether they have grown before the person's eyes since the page was opened: after that they are simply there. */
let grown = false;

/** What of the flower is asked about: a category (null, the unsorted), or what was kept. */
type Part = { category: string | null } | "kept";

export function Blooms({ months, month, choose, currency, categoryText, open, running, asked }: {
  months: MonthSum[]; month: string; choose: (month: string) => void; currency: string; categoryText: (id: string | null) => string;
  /** The lines of one category of the month shown. */
  open?: (category: string | null) => void;
  running: (on: boolean) => void;
  /** The category pointed at in the list beside it (null, the unsorted). */
  asked?: string | null;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const root = useRef<HTMLDivElement>(null);
  const scene = useRef<Stage | null>(null);
  const ink = useRef<ReturnType<typeof inks>>();
  const [flat, setFlat] = useState(false);
  const [picked, pick] = useState<Part | null>(null);
  const [over, hover] = useState<Part | null>(null);
  const { worth, blooms, order } = useMemo(() => {
    const worth = worthOf(months), blooms = months.map((m) => bloomOf(m, worth));
    // (a category keeps its number from month to month, so that the one brought forward stays forward)
    return { worth, blooms, order: [...new Set(blooms.flatMap((b) => b.parts.map((p) => p.category)))] };
  }, [months]);
  const at = Math.max(0, months.findIndex((m) => m.month === month)), shown = blooms[at]!, sum = months[at]!;
  const now = useRef({ order, at });
  now.current = { order, at };

  const plants = (): Plant[] => {
    const most = Math.max(1, ...blooms.map((b) => b.petals)), top = Math.max(1, ...months.map((m) => m.spending));
    return blooms.map((b: Bloom, i) => ({
      tall: Math.max(0, months[i]!.spending) / top,
      look: { most, seeds: b.seeds, petals: b.parts.flatMap((p) => Array.from({ length: p.petals }, () => ({ ink: ink.current!(p.category), group: order.indexOf(p.category) }))) },
    }));
  };
  useEffect(() => {
    const it = canvas.current!, partOf = (group: number | null): Part | null => (group === null ? null : group === HEART ? "kept" : { category: now.current.order[group] ?? null });
    let live = true;
    ink.current = inks(root.current!);
    const start = (): void => {
      scene.current = stage(it, {
        grown, failed: () => setFlat(true),
        bed: { foot: 0, head: 48, reach: 72, top: 0, side: 8 },
        tapped: (group) => { gestures?.tick(); pick((was) => { const next = partOf(group); return JSON.stringify(next) === JSON.stringify(was) ? null : next; }); },
        over: (group) => hover((was) => { const next = partOf(group); return JSON.stringify(next) === JSON.stringify(was) ? was : next; }),
      });
      if (scene.current) scene.current.plant(plants(), now.current.at); else setFlat(true);
      grown = true;
    };
    start();
    // (a phone takes the picture's memory back from a page it has put away, and says when it may be made again)
    const lost = (e: Event): void => e.preventDefault(), again = (): void => { if (live) scene.current?.stop(true), start(); };
    it.addEventListener("webglcontextlost", lost);
    it.addEventListener("webglcontextrestored", again);
    return () => { live = false; it.removeEventListener("webglcontextlost", lost); it.removeEventListener("webglcontextrestored", again); scene.current?.stop(); scene.current = null; };
  }, []);
  const first = useRef(true);
  useEffect(() => { if (first.current) first.current = false; else scene.current?.plant(plants(), at); }, [blooms]);
  useEffect(() => { scene.current?.choose(at); }, [at]);

  const part = asked === undefined ? over ?? picked : { category: asked }, one = part && part !== "kept" ? shown.parts.find((p) => p.category === part.category) : undefined;
  // (a category with nothing in this month is not held forward, nor what was kept where nothing was)
  const kept = part === "kept" && shown.seeds > 0, group = one ? order.indexOf(one.category) : kept ? HEART : null;
  useEffect(() => { scene.current?.focus(group); }, [group, at, blooms]);
  const total = shown.parts.reduce((sum, p) => sum + p.amount, 0);

  return <div class="bloom" ref={root}>
    {!flat && <>
      <p class="bloom-key" key={one || kept ? "one" : "all"}>
        {one || kept ? <Asked one={one} sum={sum} total={total} currency={currency} categoryText={categoryText} open={open} />
          : shown.petals > 0 && <Worth of={shown} amount={roundText(worth, currency)} />}
      </p>
      <canvas class="bloom-stage" ref={canvas} role="img" aria-label={shown.petals
        ? t("bloomLabel", { list: shown.parts.slice(0, 6).map((p) => `${categoryText(p.category)} ${shareText(p.amount, total)}`).join(getLang() === "zh" ? "、" : ", ") })
        : t("bloomNone")} />
    </>}
    {(flat || months.length > 1) && <Months months={months} month={shown.month} choose={choose} currency={currency} running={running} flat={flat} />}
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
function Months({ months, month, choose, currency, running, flat }: { months: MonthSum[]; month: string; choose: (month: string) => void; currency: string; running: (on: boolean) => void; flat: boolean }) {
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
  return <div class={flat ? "months is-flat" : "months"} role="group" aria-label={t("monthsLabel", { currency })}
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
      aria-label={t("monthsOne", { month: getLang() === "zh" ? monthText(m.month) : `${shortMonth(m.month)} ${m.month.slice(0, 4)}`, amount: amountText(m.spending, currency) })}>
      <span aria-hidden="true">{shortMonth(m.month)}</span>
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

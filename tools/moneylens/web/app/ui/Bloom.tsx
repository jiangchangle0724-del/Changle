// The home's month as a flower (Steve, 2026-12-25): 「花」 is to spend, and a flower. A petal is so much spent, in its
// category's colour, a seed so much kept, and the months stand under it on their stems, the taller the more went out.
// A tap on a petal says what it is; a finger turns the flower, or runs along the months. Where the browser cannot draw
// it, the months are the bars they were. SVG geometry is numbers; every colour and type size comes from the tokens.
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "preact/hooks";
import { bloomOf, worthOf, type Bloom as Blooming } from "../../../src/app/bloom";
import { namedOf, stackOf, type MonthSum } from "../../../src/app/month";
import { exponentOf } from "../../../src/core/money";
import { getLang } from "../first-words";
import { t } from "../i18n";
import { stage, type Stage } from "./bloomstage";
import { categoryClass } from "./category";
import { bar, monthText, percent, shortMonth } from "./charts";
import { amountText } from "./common";
import type { Look, Rgb } from "./flower3d";
import { Chevron, Swatch } from "./glyphs";
import { columnAt, useSize } from "./line";
import { gestures } from "./motion";

/** The space between two parts of a bar, and between a bar's top and the room above it. */
const GAP = 2, HEAD = 4, BAR = 24;
/** A part thinner than this is drawn with the rest. */
const THIN = 6;
/** A month's own flower, across, and the shortest stem one stands on. */
const HEADS = 46, STEM = 10;

const linear = (c: number): number => { const x = c / 255; return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; };
/** The petals' colours, as the stylesheet has them (Bloom.css: `.petal`): asked for by drawing a dot of each. */
function inks(within: HTMLElement): (category: string | null) => Rgb {
  const known = new Map<string | null, Rgb>(), probe = document.createElement("span"), dot = document.createElement("canvas");
  dot.width = dot.height = 1;
  const pen = dot.getContext("2d", { willReadFrequently: true })!;
  return (category) => {
    const had = known.get(category);
    if (had) return had;
    probe.className = `petal ${categoryClass(category)}`;
    within.append(probe);
    pen.fillStyle = getComputedStyle(probe).color;
    pen.fillRect(0, 0, 1, 1);
    probe.remove();
    const [r, g, b] = pen.getImageData(0, 0, 1, 1).data;
    const ink: Rgb = [linear(r!), linear(g!), linear(b!)];
    known.set(category, ink);
    return ink;
  };
}

/** "$50": what a petal is worth, which is always a round amount. */
const roundText = (minor: number, currency: string): string => amountText(minor, currency).replace(exponentOf(currency) ? /\.0+$/ : /$^/, "");

export function Bloom({ months, month, choose, currency, categoryText, open, running }: {
  months: MonthSum[]; month: string; choose: (month: string) => void; currency: string; categoryText: (id: string | null) => string;
  /** The lines of one category of the month shown. */
  open?: (category: string | null) => void;
  running: (on: boolean) => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null), root = useRef<HTMLDivElement>(null), scene = useRef<Stage | null>(null);
  const [flat, setFlat] = useState(false);
  const [picked, pick] = useState<string | null | undefined>(undefined);
  const { worth, blooms, order } = useMemo(() => {
    const worth = worthOf(months), blooms = months.map((m) => bloomOf(m, worth));
    // (a category keeps its number from month to month, so that the one brought forward stays forward)
    return { worth, blooms, order: [...new Set(blooms.flatMap((b) => b.parts.map((p) => p.category)))] };
  }, [months]);
  const at = Math.max(0, months.findIndex((m) => m.month === month)), shown = blooms[at]!;
  const most = Math.max(1, ...blooms.map((b) => b.petals));
  const ink = useRef<ReturnType<typeof inks> | null>(null);
  const look = (b: Blooming): Look => ({ most, seeds: b.seeds, petals: b.parts.flatMap((p) => Array.from({ length: p.petals }, () => ({ ink: ink.current!(p.category), group: order.indexOf(p.category) }))) });
  const [stills, setStills] = useState<ImageData[] | null>(null);

  useEffect(() => {
    const it = canvas.current!;
    let live = true;
    ink.current = inks(root.current!);
    const start = (): void => {
      scene.current = stage(it, {
        still: matchMedia("(prefers-reduced-motion: reduce)").matches, aside: 0,
        tapped: (group) => { gestures?.tick(); pick((was) => { const now = group === null ? undefined : order[group]!; return now === was ? undefined : now; }); },
      });
      if (!scene.current) setFlat(true);
    };
    start();
    // (a phone takes the picture's memory back from a page it has put away: it is made again when it gives it back)
    const lost = (e: Event): void => e.preventDefault();
    const back = (): void => { if (live) scene.current?.stop(), start(), scene.current?.show(look(shown)); };
    it.addEventListener("webglcontextlost", lost);
    it.addEventListener("webglcontextrestored", back);
    return () => { live = false; it.removeEventListener("webglcontextlost", lost); it.removeEventListener("webglcontextrestored", back); scene.current?.stop(); scene.current = null; };
  }, []);
  // the months' own small flowers, all drawn at once
  useEffect(() => {
    if (!scene.current) return;
    const size = Math.round(HEADS * Math.min(3, window.devicePixelRatio || 1));
    setStills(scene.current.stills(blooms.map(look), size));
  }, [blooms]);
  useEffect(() => { scene.current?.show(look(shown)); }, [shown]);
  const mine = picked === undefined ? undefined : shown.parts.find((p) => p.category === picked);
  useEffect(() => { scene.current?.focus(mine ? order.indexOf(mine.category) : null); }, [mine, shown]);
  // (one with no petal this month is not held forward)
  const total = shown.parts.reduce((sum, p) => sum + p.amount, 0);

  const list = getLang() === "zh" ? "、" : ", ";
  return <div class="bloom" ref={root}>
    {!flat && <div class="bloom-stage">
      <canvas ref={canvas} role="img" aria-label={shown.petals ? t("bloomLabel", { list: shown.parts.slice(0, 6).map((p) => `${categoryText(p.category)} ${percent(p.amount, total)}`).join(list) }) : t("monthNothing")} />
      <p class="bloom-key" key={mine ? "one" : "all"}>
        {mine ? <button type="button" class="bloom-pick" onClick={() => open?.(mine.category)} disabled={!open}>
          <Swatch category={mine.category} /><span>{categoryText(mine.category)}</span><strong>{amountText(mine.amount, currency)}</strong><span class="bloom-part">{percent(mine.amount, total)}</span>{open && <Chevron />}
        </button> : shown.petals > 0 && <span class="hint">{t(shown.known ? "bloomKey" : "bloomKeyOnly", { amount: roundText(worth, currency) })}</span>}
      </p>
    </div>}
    {months.length > 1 && <Months months={months} month={shown.month} choose={choose} currency={currency} running={running} stills={flat ? null : stills} flat={flat} />}
  </div>;
}

/**
 * The last months: each a flower on its stem, the taller the more went out, or, where flowers cannot be drawn, a bar
 * of its categories from the largest up. Each one's whole column is a button; a finger that runs across them chooses
 * as it goes, and one that moves up or down scrolls the page as ever.
 */
function Months({ months, month, choose, currency, running, stills, flat }: { months: MonthSum[]; month: string; choose: (month: string) => void; currency: string; running: (on: boolean) => void; stills: ImageData[] | null; flat: boolean }) {
  const id = useId();
  const plot = useRef<SVGSVGElement>(null), spot = useRef<HTMLSpanElement>(null), row = useRef<HTMLDivElement>(null);
  const [width, height] = useSize(plot, [310, 108]);
  const at = months.findIndex((m) => m.month === month);
  const sums = months.map((m) => m.shares.reduce((sum, s) => sum + Math.max(0, s.amount), 0));
  const top = Math.max(1, ...sums), slot = width / months.length;
  // (the light behind the month chosen slides to it: its place is set here, the rest is the stylesheet's)
  useLayoutEffect(() => {
    if (!spot.current) return;
    spot.current.style.inlineSize = `${100 / months.length}%`;
    spot.current.style.transform = `translateX(${at * 100}%)`;
  }, [at, months.length]);
  const heads = Math.min(HEADS, slot * 0.92), tall = (i: number): number => sums[i] ? STEM + sums[i]! / top * (height - heads / 2 - STEM) : 0;
  useLayoutEffect(() => {
    if (!stills) return;
    row.current!.querySelectorAll("canvas").forEach((head, i) => {
      const still = stills[i];
      if (!still) return;
      if (head.width !== still.width || !head.dataset.drawn) (head.width = still.width), (head.height = still.height), (head.dataset.drawn = "1");
      head.getContext("2d")!.putImageData(still, 0, 0);
      head.style.inlineSize = head.style.blockSize = `${heads}px`;
      head.style.insetBlockEnd = `calc(var(--space-8) + ${tall(i) - heads / 2}px)`;
    });
  }, [stills, width, height, months]);
  const run = useRef<{ id: number; x: number; y: number; on: boolean } | null>(null);
  const end = (event: PointerEvent): void => {
    if (run.current?.id !== event.pointerId) return;
    if (run.current.on) running(false);
    run.current = null;
  };
  const named = flat ? namedOf(months) : [], thick = Math.min(BAR, slot * 0.5);
  return <div class="months" role="group" aria-label={t("monthsLabel", { currency })}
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
    <svg class="months-plot" ref={plot} viewBox={`0 0 ${width} ${height}`} aria-hidden="true" focusable="false">
      {!flat ? months.map((m, i) => {
        const x = slot * (i + 0.5), h = tall(i), bend = (i % 2 ? 1 : -1) * Math.min(5, slot * 0.1);
        return h > 0 && <path key={m.month} class={i === at ? "months-stem is-at" : "months-stem"} d={`M${x} ${height + 4}C${x + bend} ${height - h * 0.4} ${x + bend} ${height - h * 0.7} ${x} ${height - h}`} />;
      }) : months.map((m, i) => {
        const h = sums[i]! / top * (height - HEAD), x = slot * (i + 0.5) - thick / 2, stack = stackOf(m.shares, named, top * THIN / height);
        let y = height;
        return <g key={m.month} class={i === at ? "months-bar is-at" : "months-bar"}>
          <clipPath id={`${id}-${i}`}><path d={bar(x, thick, height, height - h)} /></clipPath>
          <g clip-path={`url(#${id}-${i})`}>
            {stack.map((part, k) => {
              const size = part.amount / sums[i]! * h, gap = k === stack.length - 1 ? 0 : GAP;
              y -= size;
              return <rect key={part.rest ? "rest" : part.category} class={part.rest ? "months-rest" : categoryClass(part.category)} x={x} y={y + gap} width={thick} height={Math.max(1, size - gap)} />;
            })}
          </g>
        </g>;
      })}
    </svg>
    {/* (the name read out begins with the word that is seen: "Nov 2026", 2026年11月) */}
    <div class="months-row" ref={row}>{months.map((m, i) => <button type="button" key={m.month} aria-pressed={m.month === month} onClick={() => choose(m.month)}
      aria-label={t("monthsOne", { month: getLang() === "zh" ? monthText(m.month) : `${shortMonth(m.month)} ${m.month.slice(0, 4)}`, amount: amountText(m.spending, currency) })}>
      {!flat && sums[i]! > 0 && <canvas class="months-flower" aria-hidden="true" />}
      <span aria-hidden="true">{shortMonth(m.month)}</span>
    </button>)}</div>
  </div>;
}

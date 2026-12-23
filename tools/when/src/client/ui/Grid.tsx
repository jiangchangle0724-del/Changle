// The times of a gathering: days across the top, periods down the side, seven days to a band
// (engine/blocks.ts), in the reader's own days and hours where it's a call between places
// (engine/lay.ts). Two grids stand on the same frame: the one to fill in, where a tap or a
// swipe paints with the brush in hand and cells painted side by side run into one, and everyone's,
// where each cell fills up like a cup with the share of people who are free.
import type { ComponentChildren, JSX, Ref } from "preact";
import { Pointer } from "lucide-preact";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "preact/hooks";
import { addDays, allFree, brushed, clockShort, columnsOf, dateLabel, dayLabel, dayNotes, hoursSaid, parseSlot, partLabel, reason, VANCOUVER, weekday, weekdayLabel, widest } from "../../engine";
import type { Answer, Answers, Block, Day, Lang, Lay, Part, Person, Reader, Row, SlotKey, Span, Tally, Times } from "../../engine";
import { t } from "../i18n";
import { useRoom, viewHeight } from "../room";
import { IconCheck, IconStar, still, useLang } from "./common";
import type { Ping } from "./pings";

/** A finger that holds still this long on a cell paints from there whichever way it goes next. */
const HOLD_MS = 260;
/** How far a finger goes before it is a swipe (across: paints) or a scroll (up or down). */
const SLOP = 7;
/** The lowest a cell gets where there's little height: a finger's size. */
const CELL_LEAST = 44;

const WEEK_SHORT: Record<Lang, readonly string[]> = { zh: ["日", "一", "二", "三", "四", "五", "六"], en: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] };
const month = (day: Day, lang: Lang) => (lang === "zh" ? String(Number(day.slice(5, 7))) : dateLabel(day, "en").slice(0, 3));
/** The months a band runs over: "12月", "12–1月", "Dec", "Dec–Jan". */
function monthsOf(block: Block, lang: Lang): string {
  const days = columnsOf(block).filter((day): day is Day => day !== null);
  const [a, b] = [month(days[0], lang), month(days[days.length - 1], lang)];
  return `${a === b ? a : `${a}–${b}`}${lang === "zh" ? "月" : ""}`;
}

/** `slot`: which time it is, as it is kept: in a call its day can be another than the one it stands under here. */
type Place = { slot: SlotKey; part: Part; /** where it is: band, column, row */ b: number; c: number; r: number; column: string };
type FrameProps = {
  /** how the days and the hours stand, and how a time is said */
  lay: Lay;
  say: Reader;
  today: Day;
  class: string;
  /** what stands over a column and beside a row; the plain words when nothing else is given */
  dayAs?: (day: Day, inner: JSX.Element) => JSX.Element | null;
  partAs?: (row: Row, slots: SlotKey[], inner: JSX.Element) => JSX.Element | null;
  cell: (at: Place) => JSX.Element;
  children?: ComponentChildren;
  box?: Ref<HTMLDivElement>;
};

/** The bands with their days, periods and notes; each grid brings its own cells. */
function Frame({ lay, say, today, class: name, dayAs, partAs, cell, children, box, ...rest }: FrameProps & JSX.HTMLAttributes<HTMLDivElement>) {
  const lang = useLang();
  const { bands, days } = lay;
  // every band is laid out like the widest one (the first, nearly always), so a weekday is one column
  // all the way down; a narrow track goes between two weeks that stand side by side
  const across = widest(bands.map((band) => band.block));
  const tracks: string[] = ["var(--grid-side)"];
  const columns: number[] = [];
  bands.find((band) => columnsOf(band.block).length === across)?.block.forEach((group, g) => {
    if (g > 0) tracks.push("var(--grid-week)");
    for (const _ of group) columns.push(tracks.push("minmax(0, 1fr)"));
  });
  const minutes = bands.some(({ rows }) => rows.some(({ hours }) => hours?.some((m) => m % 60 > 0)));
  return (
    <div ref={box} class={`grid ${name}`} data-cols={columns.length} data-bands={bands.length > 1 ? "" : undefined} data-call={say.call ? (minutes ? "minutes" : "") : undefined} {...rest}>
      {bands.map(({ block, rows, slotAt }, b) => {
        const cols = columnsOf(block);
        const asked = cols.filter((day): day is Day => day !== null);
        // (B.C.'s holidays: whoever reads it by another place's clock has other ones)
        const notes = say.tz !== VANCOUVER ? [] : asked.map((day) => ({ day, notes: dayNotes(day, days, lang) })).filter((x) => x.notes.length > 0);
        return (
          <div class="grid-band" key={`${b} ${asked[0]}`} role="group" aria-label={asked.length > 1 ? t("rangeTo", { from: dayLabel(asked[0], lang), to: dayLabel(asked[asked.length - 1], lang) }) : dayLabel(asked[0], lang)} style={{ gridTemplateColumns: tracks.join(" ") }}>
            <span class="grid-month" aria-hidden="true">
              {monthsOf(block, lang)}
            </span>
            {cols.map((day, c) => {
              if (!day) return null;
              const noted = notes.some((x) => x.day === day);
              // where a day or a period is a button, its label says all of it
              const inner = (
                <>
                  <small aria-hidden={dayAs ? "true" : undefined}>{day === today ? t("todayShort") : WEEK_SHORT[lang][weekday(day)]}</small>
                  <b aria-hidden={dayAs ? "true" : undefined}>{Number(day.slice(8, 10))}</b>
                  {noted && <i class="grid-dot" />}
                </>
              );
              const weekend = weekday(day) % 6 === 0 ? "" : undefined;
              return (
                <div class="grid-day" key={day} data-head={day} data-weekend={weekend} data-today={day === today ? "" : undefined} style={{ gridColumn: String(columns[c]) }}>
                  {dayAs?.(day, inner) ?? <span class="grid-day-in">{inner}</span>}
                </div>
              );
            })}
            {rows.map((row, r) => {
              const { part } = row;
              const { name, under } = say.row(part, row.hours);
              const inner = (
                <>
                  <b aria-hidden={partAs ? "true" : undefined}>{part === "day" ? t("wholeDay") : name}</b>
                  {under && <small aria-hidden={partAs ? "true" : undefined}>{under}</small>}
                </>
              );
              const slots = cols.map((day) => day && slotAt(day, part));
              return [
                <div class="grid-part" key={part}>
                  {partAs?.(
                    row,
                    slots.filter((slot): slot is SlotKey => slot !== null),
                    inner,
                  ) ?? <span class="grid-part-in">{inner}</span>}
                </div>,
                ...slots.map((slot, c) => slot && cell({ part, slot, b, c, r, column: String(columns[c]) })),
              ];
            })}
            {notes.length > 0 && (
              <p class="grid-notes">
                {notes.map(({ day, notes }) => (
                  <span key={day}>
                    <i class="grid-dot" aria-hidden="true" />
                    <b>{lang === "zh" ? `${Number(day.slice(8, 10))}日` : dateLabel(day, lang)}</b> {notes.map((note) => note.text).join(" · ")}
                  </span>
                ))}
              </p>
            )}
          </div>
        );
      })}
      {children}
    </div>
  );
}

// ---------- filling in ----------

/** A stroke over the grid while the finger is down: the cells it covers and what they become. */
export type Stroke = { slots: SlotKey[]; answer: Answer | undefined };
type Press = {
  id: number;
  touch: boolean;
  /** painting: a mouse at once, a finger once it swipes across or has held still */
  armed: boolean;
  moved: boolean;
  x0: number;
  y0: number;
  answer: Answer | undefined;
  /** the band's cells by row and column, and where the rows and columns are on the screen */
  cells: { slot: SlotKey; c: number; r: number }[];
  xs: [number, number][];
  ys: [number, number][];
  from: { c: number; r: number };
  to: { c: number; r: number };
};
const nearest = (lines: readonly [number, number][], at: number): number => lines.reduce((best, line) => (Math.abs(line[1] - at) < Math.abs(best[1] - at) ? line : best))[0];

/**
 * My times. `brush`: what a tap gives a cell; a cell that has it already is cleared. A swipe across
 * paints every cell from where it began to where the finger is, as a rectangle, and up and down
 * still scrolls the page; holding still first paints any way. `over`: a time that has gone by.
 */
export function FillGrid({
  lay,
  say,
  rangeOf,
  today,
  mine,
  times,
  brush,
  wave,
  over,
  teach,
  onPaint,
  onStroke,
  onTaught,
}: {
  lay: Lay;
  say: Reader;
  /** the minutes a time stands for; null where it has none */
  rangeOf: (slot: SlotKey) => Span | null;
  today: Day;
  mine: Answers;
  times: Times;
  brush: Answer;
  /** many cells filled at once light up one after another: when each does, in milliseconds */
  wave: ReadonlyMap<SlotKey, number> | null;
  over: (day: Day, part: Part) => boolean;
  /** show how, once: a hand swipes over the first cells of a row */
  teach: boolean;
  onPaint: (slots: SlotKey[], answer: Answer | undefined) => void;
  onStroke: (stroke: Stroke | null) => void;
  onTaught: () => void;
}) {
  const lang = useLang();
  const days = lay.days.join();
  /** the most rows any band has */
  const tall = Math.max(...lay.bands.map((band) => band.rows.length));
  const box = useRef<HTMLDivElement>(null);
  const press = useRef<Press | null>(null);
  const hold = useRef<ReturnType<typeof setTimeout>>();
  const noClickUntil = useRef(0);
  const [stroke, setStroke] = useState<Stroke | null>(null);
  const covered = useMemo(() => new Set(stroke?.slots), [stroke]);
  const show = (next: Stroke | null) => (setStroke(next), onStroke(next));

  // where there's little height, the first week takes what's left between its days' names and the
  // button, as long as a finger still fits: nobody has to find out that the evenings are further down
  const room = useRoom();
  useLayoutEffect(() => {
    const el = box.current!;
    el.style.removeProperty("--cell");
    const [cell, foot] = [el.querySelector<HTMLElement>(".cell"), document.querySelector<HTMLElement>(".foot-in")];
    if (room === "plenty" || !cell || !foot) return;
    const button = foot.offsetHeight + parseFloat(getComputedStyle(foot.parentElement!).paddingBottom);
    const top = cell.getBoundingClientRect().top + scrollY;
    // (4 px between the rows, and a little under the last)
    const fits = Math.floor((viewHeight() - button - 8 - top) / tall) - 4;
    if (fits < cell.offsetHeight) el.style.setProperty("--cell", `${Math.max(CELL_LEAST, fits)}px`);
  }, [room, tall, days, lang]);

  // a finger that is painting doesn't scroll the page: only a listener that may say so can stop it
  useEffect(() => {
    const el = box.current!;
    const keep = (e: TouchEvent) => void (press.current?.armed && e.cancelable && e.preventDefault());
    el.addEventListener("touchmove", keep, { passive: false });
    return () => el.removeEventListener("touchmove", keep);
  }, []);

  const under = (now: Press): Stroke => {
    const [c0, c1] = [now.from.c, now.to.c].sort((a, b) => a - b);
    const [r0, r1] = [now.from.r, now.to.r].sort((a, b) => a - b);
    return { slots: now.cells.filter((cell) => cell.c >= c0 && cell.c <= c1 && cell.r >= r0 && cell.r <= r1).map((cell) => cell.slot), answer: now.answer };
  };

  function down(e: PointerEvent) {
    if (press.current || (e.pointerType === "mouse" && e.button !== 0)) return;
    const el = (e.target as Element).closest<HTMLElement>(".cell[data-slot]");
    const band = el?.closest<HTMLElement>(".grid-band");
    if (!el || !band || (el as HTMLButtonElement).disabled) return;
    const slot = el.dataset.slot as SlotKey;
    const [xs, ys] = [new Map<number, number>(), new Map<number, number>()];
    const cells: Press["cells"] = [];
    for (const cell of band.querySelectorAll<HTMLButtonElement>(".cell[data-slot]")) {
      const [c, r] = [Number(cell.dataset.c), Number(cell.dataset.r)];
      const at = cell.getBoundingClientRect();
      xs.set(c, at.left + at.width / 2);
      ys.set(r, at.top + at.height / 2);
      if (!cell.disabled) cells.push({ slot: cell.dataset.slot as SlotKey, c, r });
    }
    const from = { c: Number(el.dataset.c), r: Number(el.dataset.r) };
    const touch = e.pointerType !== "mouse";
    const now: Press = { id: e.pointerId, touch, armed: !touch, moved: false, x0: e.clientX, y0: e.clientY, answer: brushed(mine[slot], brush), cells, xs: [...xs], ys: [...ys], from, to: from };
    press.current = now;

    const arm = () => {
      if (now.armed) return;
      now.armed = true;
      navigator.vibrate?.(8);
      show(under(now));
    };
    const moving = (ev: PointerEvent) => {
      if (ev.pointerId !== now.id) return;
      const [dx, dy] = [Math.abs(ev.clientX - now.x0), Math.abs(ev.clientY - now.y0)];
      if (!now.armed) {
        if (dx > SLOP && dx > dy) arm();
        // up or down before it has held still: the page is scrolling
        else if (dy > SLOP) return end(false);
        else return;
      }
      const to = { c: nearest(now.xs, ev.clientX), r: nearest(now.ys, ev.clientY) };
      if (to.c === now.to.c && to.r === now.to.r) return;
      now.to = to;
      now.moved ||= to.c !== now.from.c || to.r !== now.from.r;
      navigator.vibrate?.(3);
      show(under(now));
    };
    const end = (keep: boolean) => {
      clearTimeout(hold.current);
      removeEventListener("pointermove", moving);
      removeEventListener("pointerup", up);
      removeEventListener("pointercancel", cancel);
      press.current = null;
      const done = under(now);
      show(null);
      // a press that never became a stroke is a click, which the cell answers itself
      if (!keep || !now.armed || (!now.touch && !now.moved)) return;
      noClickUntil.current = performance.now() + 500;
      onPaint(done.slots, done.answer);
    };
    const up = (ev: PointerEvent) => ev.pointerId === now.id && end(true);
    const cancel = (ev: PointerEvent) => ev.pointerId === now.id && end(false);
    addEventListener("pointermove", moving);
    addEventListener("pointerup", up);
    addEventListener("pointercancel", cancel);
    if (touch) hold.current = setTimeout(arm, HOLD_MS);
  }
  useEffect(() => () => clearTimeout(hold.current), []);

  /** What a cell shows: under the finger what it becomes, otherwise my answer. */
  const answerAt = (slot: SlotKey): Answer | undefined => (covered.has(slot) ? stroke!.answer : mine[slot]);
  /** The part of a cell's time that is mine, from its top to its bottom, 0 to 1; null for all of it. */
  const spanAt = (slot: SlotKey): [number, number] | null => {
    const [range, given] = [rangeOf(slot), covered.has(slot) ? undefined : times[slot]];
    if (!range || !given) return null;
    const whole = range[1] - range[0];
    return [(given[0] - range[0]) / whole, (given[1] - range[0]) / whole];
  };
  /** Which of its neighbours a painted cell runs into. */
  const joins = ({ slot, b, c, r }: Place): string => {
    const answer = answerAt(slot);
    const { block, rows, slotAt } = lay.bands[b];
    const cols = columnsOf(block);
    // a space between two weeks keeps them apart
    const groups = block.flatMap((group, g) => group.map(() => g));
    const like = (cc: number, rr: number): boolean => {
      const [day, row] = [cols[cc], rows[rr]];
      if (!day || !row || groups[cc] !== groups[c]) return false;
      const other = slotAt(day, row.part);
      return !!other && answerAt(other) === answer && !spanAt(other);
    };
    if (!answer || spanAt(slot)) return "";
    const [right, below] = [like(c + 1, r), like(c, r + 1)];
    return `${right ? "r" : ""}${like(c - 1, r) ? "l" : ""}${below ? "b" : ""}${like(c, r - 1) ? "t" : ""}${right && below && like(c + 1, r + 1) ? "c" : ""}`;
  };

  /** A whole day, or a period of this band's days: free, or, when all of it is already, cleared. */
  const fill = (slots: SlotKey[]) => {
    const open = slots.filter((slot) => {
      const at = parseSlot(slot)!;
      return !over(at.day, at.part);
    });
    if (open.length > 0) onPaint(open, open.every((slot) => mine[slot] === brush) ? undefined : brush);
  };

  return (
    <Frame
      lay={lay}
      say={say}
      today={today}
      class="grid-fill"
      box={box}
      onPointerDown={down}
      onContextMenu={(e) => e.preventDefault()}
      data-stroke={stroke ? "" : undefined}
      dayAs={(day, inner) => {
        const slots = lay.quick({ kind: "day", day });
        return (
          <button type="button" class="grid-day-in" aria-label={t("quickDay", { day: dayLabel(day, lang) })} aria-pressed={allFree(mine, slots)} onClick={() => fill(slots)}>
            {inner}
          </button>
        );
      }}
      partAs={
        lay.bands[0]?.rows[0]?.part === "day"
          ? undefined
          : ({ part, hours }, slots, inner) => (
              <button type="button" class="grid-part-in" aria-label={t("quickPart", { part: say.call ? hoursSaid({ from: hours![0], to: hours![1] }, lang) : partLabel(part, lang) })} aria-pressed={allFree(mine, slots)} onClick={() => fill(slots)}>
                {inner}
              </button>
            )
      }
      cell={(at) => {
        const { day, part } = parseSlot(at.slot)!;
        const answer = answerAt(at.slot);
        const span = answer ? spanAt(at.slot) : null;
        const given = span ? times[at.slot] : null;
        const past = over(day, part);
        const lit = wave?.get(at.slot);
        return (
          <button
            key={at.slot}
            type="button"
            class="cell"
            data-slot={at.slot}
            data-c={at.c}
            data-r={at.r}
            data-mine={answer === 2 ? "yes" : answer === 1 ? "maybe" : "no"}
            data-under={covered.has(at.slot) ? "" : undefined}
            disabled={past}
            aria-pressed={answer !== undefined}
            aria-label={`${say.full(day, part)}${given ? ` ${say.span(day, [given[0], given[1]])}` : ""}: ${t(past ? "slotOver" : answer === 2 ? "legendFree" : answer === 1 ? "legendMaybe" : "legendNo")}`}
            style={{ gridColumn: at.column }}
            onClick={() => performance.now() > noClickUntil.current && onPaint([at.slot], brushed(mine[at.slot], brush))}
          >
            {answer && (
              <i class="paint" data-join={joins(at) || undefined} style={{ ...(span ? { top: `${span[0] * 100}%`, bottom: `${(1 - span[1]) * 100}%` } : {}), ...(lit === undefined ? {} : { animationDelay: `${lit}ms` }) }}>
                {given ? <small>{given.map((time, i) => <span key={i}>{clockShort(((time + say.lead(day, time)) % 1440 + 1440) % 1440, lang)}</span>)}</small> : answer === 2 ? <IconCheck size={18} /> : null}
              </i>
            )}
          </button>
        );
      }}
    >
      {teach && <Lesson box={box} days={lay.days} onDone={onTaught} />}
    </Frame>
  );
}

/**
 * 教一下: the first time a phone fills in, once the grid is in view and the page is still, a hand
 * presses a cell of the last row in view and swipes over the ones beside it, which show what they'd
 * become. Nothing is answered, and any touch, wheel or key ends it. Once per phone, and never with
 * less motion.
 */
function Lesson({ box, days, onDone }: { box: { current: HTMLDivElement | null }; days: readonly Day[]; onDone: () => void }) {
  useLang();
  const [at, setAt] = useState<{ x: number; y: number; dx: number; h: number; cells: { left: number; top: number; width: number; height: number }[] } | null>(null);
  const hand = useRef<HTMLElement>(null);
  useEffect(() => {
    if (still()) return;
    const stops = ["pointerdown", "wheel", "keydown"];
    let timer: ReturnType<typeof setTimeout>;
    const quit = () => {
      clearTimeout(timer);
      removeEventListener("scroll", wait);
      stops.forEach((type) => removeEventListener(type, quit, true));
      setAt(null);
    };
    const begin = () => {
      const grid = box.current;
      if (!grid || document.querySelector('[role="dialog"]') || document.activeElement?.matches("input, textarea")) return wait();
      const all = [...grid.querySelectorAll<HTMLButtonElement>(".cell:not(:disabled)")].filter((cell) => cell.dataset.mine === "no");
      const rows = new Map<string, DOMRect[]>();
      for (const cell of all) {
        const [rect, row] = [cell.getBoundingClientRect(), `${cell.closest(".grid-band")?.getAttribute("aria-label")}${cell.dataset.r}`];
        if (rect.top < 64 || rect.bottom > innerHeight - 110) continue;
        rows.set(row, [...(rows.get(row) ?? []), rect]);
      }
      const row = [...rows.values()].filter((rects) => rects.length >= 2).pop();
      if (!row) return wait();
      const some = row.slice(0, 3);
      const g = grid.getBoundingClientRect();
      const [first, last] = [some[0], some[some.length - 1]];
      const mid = (rect: DOMRect) => rect.left + rect.width / 2 - g.left;
      setAt({ x: mid(first), y: first.top + first.height / 2 - g.top, dx: mid(last) - mid(first), h: first.height, cells: some.map((rect) => ({ left: rect.left - g.left, top: rect.top - g.top, width: rect.width, height: rect.height })) });
      timer = setTimeout(() => (quit(), onDone()), 3200);
    };
    const wait = () => (clearTimeout(timer), (timer = setTimeout(begin, 900)));
    wait();
    addEventListener("scroll", wait, { passive: true });
    stops.forEach((type) => addEventListener(type, quit, true));
    return quit;
  }, [days.join()]);
  useEffect(() => {
    if (!at || !hand.current?.animate) return;
    hand.current.animate(
      [
        { opacity: 0, transform: "translate(0, 0) scale(1.2)" },
        { opacity: 1, transform: "translate(0, 0) scale(1.2)", offset: 0.12 },
        { opacity: 1, transform: "translate(0, 0) scale(0.92)", offset: 0.2 },
        { opacity: 1, transform: `translate(${at.dx}px, 0) scale(0.92)`, offset: 0.6 },
        { opacity: 1, transform: `translate(${at.dx}px, 0) scale(1.15)`, offset: 0.7 },
        { opacity: 1, transform: `translate(${at.dx}px, 0) scale(1.15)`, offset: 0.88 },
        { opacity: 0, transform: `translate(${at.dx}px, 0) scale(1.15)` },
      ],
      { duration: 3000, easing: "ease-in-out", fill: "both" },
    );
  }, [at]);
  if (!at) return null;
  return (
    <div class="lesson" aria-hidden="true">
      {at.cells.map((cell, i) => (
        <i key={i} class="lesson-paint" data-i={i} style={{ left: `${cell.left}px`, top: `${cell.top}px`, width: `${cell.width}px`, height: `${cell.height}px` }} />
      ))}
      <i class="lesson-hand" ref={hand} style={{ left: `${at.x}px`, top: `${at.y}px` }}>
        <Pointer size={34} strokeWidth={1.8} />
      </i>
      <span class="lesson-tip" style={{ top: `${at.y - at.h / 2}px` }}>
        {t("lessonPaint")}
      </span>
    </div>
  );
}

// ---------- everyone's ----------

/**
 * Everyone's times: each cell fills up with the share of people who are free, with those who will
 * try in stripes above them, and the number on it; full, with everyone free, it turns to ink. The
 * best time has a ring. A tap opens who it is; on a computer the mouse resting on one shows it.
 */
export function HeatGrid({
  lay,
  say,
  today,
  tallies,
  people,
  best,
  settled,
  pings,
  over,
  onOpen,
  onHover,
}: {
  lay: Lay;
  say: Reader;
  today: Day;
  tallies: readonly Tally[];
  people: readonly Person[];
  best: SlotKey | null;
  settled: SlotKey | null;
  pings: ReadonlyMap<SlotKey, Ping>;
  over: (day: Day, part: Part) => boolean;
  onOpen: (slot: SlotKey) => void;
  onHover: (at: { slot: SlotKey; x: number; top: number; bottom: number } | null) => void;
}) {
  const lang = useLang();
  const of = useMemo(() => new Map(tallies.map((x) => [x.slot, x])), [tallies]);
  const total = people.length;
  return (
    <Frame
      lay={lay}
      say={say}
      today={today}
      class="grid-all"
      cell={(at) => {
        const x = of.get(at.slot)!;
        const [yes, maybe] = [x.yes.length, x.maybe.length];
        const full = total > 1 && yes === total;
        const ping = pings.get(at.slot);
        return (
          <button
            key={at.slot}
            type="button"
            class="cell"
            data-slot={at.slot}
            data-full={full ? "" : undefined}
            data-best={at.slot === best ? "" : undefined}
            data-set={at.slot === settled ? "" : undefined}
            data-over={over(x.day, x.part) ? "" : undefined}
            aria-label={`${say.full(x.day, x.part)}: ${reason(x, people, lang)}`}
            style={{ gridColumn: at.column }}
            onClick={() => onOpen(at.slot)}
            onMouseEnter={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              onHover({ slot: at.slot, x: rect.left + rect.width / 2, top: rect.top, bottom: rect.bottom });
            }}
            onMouseLeave={() => onHover(null)}
          >
            {maybe > 0 && <i class="cup cup-try" style={{ transform: level((yes + maybe) / total) }} />}
            <i class="cup" style={{ transform: level(total ? yes / total : 0) }} />
            {yes + maybe > 0 && (
              <span class="cell-n" aria-hidden="true" data-crowd={yes > 9 && maybe > 0 ? "" : undefined}>
                {yes > 0 && <Count n={yes} />}
                {maybe > 0 && <small>+{maybe}</small>}
              </span>
            )}
            {at.slot === best && (
              <i class="cell-best" aria-hidden="true">
                <IconStar size={11} />
              </i>
            )}
            {ping && (
              <i class="cell-ping" key={ping.n} aria-hidden="true">
                {ping.tag && <span>{ping.name}</span>}
              </i>
            )}
          </button>
        );
      }}
    />
  );
}

/** How far down a cup stands for this much of it to show: moved, not squeezed, so its stripes keep their slant. */
export const level = (share: number): string => `translateY(${Math.round((1 - share) * 1000) / 10}%)`;

/** A number that rolls to its new value the way it went, when it changes while it's on the page (as Rallly's scores do). */
function Count({ n }: { n: number }) {
  const was = useRef(n);
  const way = useRef<"up" | "down" | undefined>();
  if (was.current !== n) {
    way.current = n > was.current ? "up" : "down";
    was.current = n;
  }
  return (
    <b key={n} data-roll={way.current}>
      {n}
    </b>
  );
}

/** Days a grid covers, said short, for the line at the bottom while a stroke is going: "周五到周日 · 晚上", "Fri–Sun, evening". */
export function strokeLabel(slots: readonly SlotKey[], say: Reader): string {
  const { lang } = say;
  const at = slots.map((slot) => parseSlot(slot)!);
  const days = [...new Set(at.map((x) => say.dayOf(x.day, x.part)))].sort();
  const parts = [...new Map(at.map((x) => [x.part, x])).values()];
  const one = (day: Day) => weekdayLabel(day, lang);
  const run = days.length > 1 && days.every((day, i) => i === 0 || day === addDays(days[i - 1], 1));
  const [first, last] = [one(days[0]), one(days[days.length - 1])];
  const which = days.length === 1 ? first : run ? (lang === "zh" ? `${first}到${last}` : `${first}–${last}`) : lang === "zh" ? `${days.length} 天` : `${days.length} days`;
  if (parts[0].part === "day") return which;
  // (in a call one row is its hours, and several are what part of the day they are here)
  if (say.call && parts.length === 1) return `${which} ${say.hoursOf(parts[0].day, parts[0].part)}`;
  const [from, to] = [say.period(parts[0].day, parts[0].part), say.period(parts[parts.length - 1].day, parts[parts.length - 1].part)];
  const when = from === to ? from : lang === "zh" ? `${from}到${to}` : `${from} to ${to}`;
  return lang === "zh" ? (days.length === 1 && from === to ? `${which}${when}` : `${which} ${when}`) : `${which}, ${when}`;
}

// How a gathering's times stand on the grid: the bands of days across (blocks.ts), and which hours
// each row is. Most are read in Vancouver's time and stand as they are kept. A call between places
// (call.ts) stands by the clock of whoever reads it: their own days across, their own hours down, so
// a Saturday evening in Vancouver is under Sunday morning for someone in China. Every cell is still
// the same slot for everyone.
import { gridBlocks, type Block } from "./blocks";
import { periodOf, slotThere, type There } from "./call";
import type { Span } from "./minutes";
import { quickSlots, type Quick } from "./quick";
import { partRange, slotKey } from "./slots";
import { weekday } from "./time";
import type { Day, EventState, Part, SlotKey } from "./types";
import { VANCOUVER } from "./zone";

/** A row: its period as it is kept, and its hours by the reader's clock (null where a part has none, a half day or a whole one). */
export type Row = { part: Part; hours: Span | null };
export type Band = { block: Block; rows: Row[] };
export type Lay = {
  bands: Band[];
  /** the reader's days, in order */
  days: Day[];
  /** the slot under one of the reader's days in the row of a period; null where nothing is asked about */
  slotAt: (day: Day, part: Part) => SlotKey | null;
  /** what filling many at once covers: a day, the weekends, the evenings, all of it */
  quick: (quick: Quick) => SlotKey[];
};

type Asked = Pick<EventState, "days" | "grain" | "hours" | "places">;

/** `parts`: the periods with a row; `tz`: whose clock it is read by. */
export function layOf(asked: Asked, parts: readonly Part[], tz: string = VANCOUVER): Lay {
  const { days, grain, hours, places } = asked;
  if (!places?.length) {
    const rows = parts.map((part): Row => ({ part, hours: partRange(grain, part) }));
    const has = new Set(days);
    return {
      bands: gridBlocks(days).map((block) => ({ block, rows })),
      days: [...days],
      slotAt: (day, part) => (has.has(day) ? slotKey(day, part) : null),
      quick: (quick) => quickSlots(quick, days, grain),
    };
  }

  const cells = new Map<Day, Map<Part, There & { slot: SlotKey }>>();
  for (const day of days) {
    for (const part of parts) {
      const at = slotThere(tz, { grain, hours }, day, part);
      const of = cells.get(at.day) ?? new Map<Part, There & { slot: SlotKey }>();
      cells.set(at.day, of.set(part, { ...at, slot: slotKey(day, part) }));
    }
  }
  const own = [...cells.keys()].sort();
  // Days in a row share their rows as long as the hours are the same; where the clocks change there,
  // new bands start, with the hours as they are from then on.
  const runs: { days: Day[]; rows: Map<Part, There> }[] = [];
  for (const day of own) {
    const here = [...cells.get(day)!];
    let run = runs[runs.length - 1];
    if (!run || here.some(([part, { from }]) => (run.rows.get(part)?.from ?? from) !== from)) runs.push((run = { days: [], rows: new Map() }));
    run.days.push(day);
    for (const [part, at] of here) run.rows.set(part, at);
  }
  const quickly = (want: (day: Day, at: There) => boolean): SlotKey[] => own.flatMap((day) => [...cells.get(day)!.values()].filter((at) => want(day, at)).map((at) => at.slot));
  return {
    bands: runs.flatMap((run) => {
      const rows = [...run.rows].sort((a, b) => a[1].from - b[1].from).map(([part, { from, to }]): Row => ({ part, hours: [from, to!] }));
      return gridBlocks(run.days).map((block) => ({ block, rows }));
    }),
    days: own,
    slotAt: (day, part) => cells.get(day)?.get(part)?.slot ?? null,
    quick: (quick) =>
      quickly((day, at) =>
        quick.kind === "all" ? true : quick.kind === "day" ? day === quick.day : quick.kind === "weekends" ? weekday(day) % 6 === 0 : periodOf(at) === "eve",
      ),
  };
}

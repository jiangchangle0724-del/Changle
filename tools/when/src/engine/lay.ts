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
export type Band = {
  block: Block;
  rows: Row[];
  /** the slot under one of its days in the row of a period; null where nothing is asked about */
  slotAt: (day: Day, part: Part) => SlotKey | null;
};
export type Lay = {
  bands: Band[];
  /** the reader's days, in order */
  days: Day[];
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
    const slotAt = (day: Day, part: Part) => (has.has(day) ? slotKey(day, part) : null);
    return {
      bands: gridBlocks(days).map((block) => ({ block, rows, slotAt })),
      days: [...days],
      quick: (quick) => quickSlots(quick, days, grain),
    };
  }

  const all = days
    .flatMap((day) => parts.map((part) => ({ ...slotThere(tz, { grain, hours }, day, part), part, slot: slotKey(day, part) })))
    .sort((a, b) => (a.day === b.day ? a.from - b.from : a.day < b.day ? -1 : 1));
  // Days in a row share their rows as long as the hours are the same. Where the clocks change there,
  // a new band starts, with the hours as they are from then on; the day of the change can be in both
  // (in Sydney's autumn a row that began at midnight begins at eleven that same night).
  const runs: { days: Set<Day>; rows: Map<Part, There>; slots: Map<string, SlotKey> }[] = [];
  for (const at of all) {
    let run = runs[runs.length - 1];
    if (!run || (run.rows.get(at.part)?.from ?? at.from) !== at.from) runs.push((run = { days: new Set(), rows: new Map(), slots: new Map() }));
    run.days.add(at.day);
    run.rows.set(at.part, at);
    run.slots.set(`${at.day} ${at.part}`, at.slot);
  }
  return {
    bands: runs.flatMap((run) => {
      const rows = [...run.rows].sort((a, b) => a[1].from - b[1].from).map(([part, { from, to }]): Row => ({ part, hours: [from, to!] }));
      return gridBlocks([...run.days]).map((block) => ({ block, rows, slotAt: (day, part) => run.slots.get(`${day} ${part}`) ?? null }));
    }),
    days: [...new Set(all.map((at) => at.day))],
    quick: (quick) =>
      all
        .filter((at) => (quick.kind === "all" ? true : quick.kind === "day" ? at.day === quick.day : quick.kind === "weekends" ? weekday(at.day) % 6 === 0 : periodOf(at) === "eve"))
        .map((at) => at.slot),
  };
}

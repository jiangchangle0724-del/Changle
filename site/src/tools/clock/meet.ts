/**
 * A time that suits everyone: the hours to come when the most of the cities are awake, the kindest
 * first. "Awake" is seven in the morning to eleven at night by that city's own clock.
 */
import { offsetMin } from "../tz";

const HALF_HOUR = 30 * 60_000;
/** how far ahead to look */
const AHEAD = 48 * 60 * 60_000;

/** How well an hour of someone's day suits a call: 1 through the day and evening, less at its two ends, 0 in the night. */
export function ease(hour: number): number {
  const h = ((hour % 24) + 24) % 24;
  if (h >= 9 && h < 21) return 1;
  if ((h >= 8 && h < 9) || (h >= 21 && h < 22)) return 0.8;
  if ((h >= 7 && h < 8) || (h >= 22 && h < 23)) return 0.5;
  return 0;
}

export type Slot = {
  /** when it starts and ends (the half hours in a row that are just as good) */
  from: number;
  to: number;
  /** the moment in it to show: the kindest of them, the earliest when several are */
  best: number;
  /** the places still asleep at that moment, as they stand in the list given */
  asleep: number[];
};

/**
 * The slots of the next two days with the most places awake (if everyone can be, none with somebody
 * asleep), the kindest first and then the earliest: six in the evening for you and nine in the
 * morning for them comes before seven in the morning and ten at night.
 */
export function slots(zones: string[], now: number): Slot[] {
  if (!zones.length) return [];
  const start = Math.ceil(now / HALF_HOUR) * HALF_HOUR;
  const steps: { at: number; awake: number; sum: number; low: number; asleep: number[] }[] = [];
  for (let at = start; at < start + AHEAD; at += HALF_HOUR) {
    const e = zones.map((tz) => ease(((at / 60_000 + offsetMin(tz, at)) / 60) % 24));
    const asleep = e.flatMap((v, i) => (v === 0 ? [i] : []));
    const awake = e.filter((v) => v > 0);
    steps.push({ at, awake: awake.length, sum: awake.reduce((a, b) => a + b, 0), low: Math.min(...(awake.length ? awake : [0])), asleep });
  }
  const most = Math.max(...steps.map((s) => s.awake));
  if (!most) return [];
  const out: (Slot & { low: number; sum: number })[] = [];
  let run: typeof steps = [];
  const close = () => {
    if (!run.length) return;
    const top = run.reduce((a, b) => (b.low > a.low || (b.low === a.low && b.sum > a.sum + 1e-9) ? b : a));
    out.push({ from: run[0].at, to: run[run.length - 1].at + HALF_HOUR, best: top.at, asleep: top.asleep, low: top.low, sum: top.sum });
    run = [];
  };
  for (const s of steps) {
    // a slot is one stretch with the same places asleep
    if (s.awake === most && (!run.length || run[0].asleep.join() === s.asleep.join())) run.push(s);
    else {
      close();
      if (s.awake === most) run.push(s);
    }
  }
  close();
  return out.sort((a, b) => b.low - a.low || b.sum - a.sum || a.from - b.from).map(({ from, to, best, asleep }) => ({ from, to, best, asleep }));
}

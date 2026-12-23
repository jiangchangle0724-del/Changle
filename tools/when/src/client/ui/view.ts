// What a gathering's screens show, worked out once from what the server and this phone know: which
// times are still ahead, how many can make each, the best three, who sits at the table then.
import { activityOf, atTime, best, clock, counted, dateLabel, everyoneIn, hoursLabel, leftOf, parseSlot, partLabel, partRange, partsOf, slotBegins, slotKey, slotOver, spanLabel, tally, vancouverDay, weatherAt, weekdayLabel } from "../../engine";
import type { Day, Forecast, Lang, Part, SlotKey, Span, Tally, Weather } from "../../engine";
import { UNNAMED, type Gathering } from "../gathering";
import { t } from "../i18n";
import type { Guest } from "./Table";
import { inReach } from "./Weather";

export function viewOf(g: Gathering, { forecast, asking }: { forecast: Forecast; asking: boolean }, lang: Lang, now: number) {
  const state = g.state!;
  const { days, grain, settled } = state;
  const people = g.everyone;
  const over = (day: Day, part: Part) => slotOver(day, part, grain, now);
  const tallies = tally({ days, grain, people, minPeople: state.minPeople });
  const ahead = tallies.filter((x) => !over(x.day, x.part));
  // someone who hasn't said who they are yet isn't counted among those who answered
  const named = people.filter((p) => p.id !== UNNAMED);
  const answered = named.length;
  const settledSlot = settled ? slotKey(settled.day, settled.part) : null;
  const setOne = settledSlot ? tallies.find((x) => x.slot === settledSlot) : undefined;
  // the time that was set, counting who is free for all of it (by the period, to the minute)
  const settledTally = setOne && settled ? atTime(setOne, people, grain, settled.from, settled.to) : null;
  const whoComes = settledTally && counted(settledTally);
  const tones = new Map(state.people.map((p, i) => [p.id, i] as const));
  tones.set(UNNAMED, state.people.length);
  const left = leftOf(state, named);
  const waiting = left.names;
  const top = best(ahead);
  const mine = g.me?.id ?? (people.some((p) => p.id === UNNAMED) ? UNNAMED : null);
  const looking = new Set(g.here?.ids ?? []);

  /** Who sits at the table at a time, whoever holds the phone first; at none, nobody does. */
  const guestsAt = (x: Tally | null): Guest[] => {
    const who = x && counted(x);
    const rows = mine ? [...people.filter((p) => p.id === mine), ...people.filter((p) => p.id !== mine)] : people;
    return [
      ...rows.map((p): Guest => ({ id: p.id, name: p.name || t("youShort"), tone: tones.get(p.id) ?? 0, at: who?.yes.includes(p.id) ? "yes" : who?.maybe.includes(p.id) ? "maybe" : "no", here: looking.has(p.id), must: p.must })),
      ...waiting.map((name, i): Guest => ({ id: `waiting:${name}`, name, tone: state.people.length + i, at: "waiting" })),
      // chairs nobody has taken, where the host only said how many there will be: whoever joins next
      // takes the first (and whoever is filling in without a name yet is on one)
      ...Array.from({ length: state.invited.length ? 0 : Math.max(0, state.seats - people.length) }, (_, i): Guest => ({ id: `waiting:#${people.length + i}`, name: "", tone: 0, at: "waiting" })),
    ];
  };
  return {
    state,
    people,
    parts: partsOf(grain),
    today: vancouverDay(now),
    over,
    /** every time asked about has gone by */
    done: ahead.length === 0,
    tallies,
    top,
    /** the best three have none though someone answered: because of who must be there, or too few */
    none: ahead.some((x) => x.yes.length + x.maybe.length > 0) ? (ahead.some((x) => x.out === "must") ? ("must" as const) : ("few" as const)) : null,
    answered,
    tones,
    /** who was asked by name and hasn't answered; `left`: everyone still to answer, where the host said who or how many */
    waiting,
    left: left.n,
    /** the host said who comes, or how many */
    known: left.known,
    /** and every one of them has answered */
    allIn: everyoneIn(state, named),
    /** they have, and all of them can make the best time: it's there to be set, with nothing to wait for */
    ready: everyoneIn(state, named) && !!top[0] && counted(top[0]).yes.length === people.length,
    /** who has answered, by name */
    named,
    mine: mine !== null,
    guestsAt,
    activity: activityOf(state.title),
    settledSlot,
    settledTally,
    /** who the ticket counts: free then, or trying to be */
    coming: whoComes ? people.filter((p) => whoComes.yes.includes(p.id) || whoComes.maybe.includes(p.id)) : [],
    /** the time that was set has come */
    begun: !!settled && now >= slotBegins(settled, grain),
    tallyOf: (slot: SlotKey) => tallies.find((x) => x.slot === slot)!,
    /** The minutes a slot stands for, by the period; null otherwise. */
    rangeOf: (slot: SlotKey): Span | null => {
      const at = parseSlot(slot);
      return at && partRange(grain, at.part);
    },
    /** The weather at a time, where the forecast reaches it. */
    weatherOf: (day: Day, part: Part, from?: number, to?: number): Weather | null => weatherAt(forecast, { day, grain, part, from, to }, now),
    /** The forecast is on its way, and will reach this day. */
    weatherSoon: (day: Day): boolean => asking && inReach(vancouverDay(now), day),
  };
}
export type View = ReturnType<typeof viewOf>;

/** "周六晚上", "Sat evening"; a whole day is just the day. */
export const shortWhen = (day: Day, part: Part, lang: Lang): string => (part === "day" ? weekdayLabel(day, lang) : lang === "zh" ? `${weekdayLabel(day, lang)}${partLabel(part, lang)}` : `${weekdayLabel(day, lang)} ${partLabel(part, lang)}`);

/** The hours of it: the minutes when it has them ("19:30–22:00", "19:30 开始"), a period's own otherwise ("18–24 点", "6 pm–midnight"), nothing for a half or a whole day. */
export function hoursOf(grain: View["state"]["grain"], part: Part, lang: Lang, from?: number, to?: number): string {
  if (from !== undefined && to !== undefined) return spanLabel([from, to], lang);
  if (from !== undefined) return t("startsAt", { time: clock(from, lang) });
  const range = partRange(grain, part);
  return range ? (lang === "zh" ? `${hoursLabel(range, lang)} 点` : spanLabel(range, lang)) : "";
}
/** "12月26日 · 18–24 点". */
export const dateAndHours = (view: View, day: Day, part: Part, lang: Lang, from?: number, to?: number): string => [dateLabel(day, lang), hoursOf(view.state.grain, part, lang, from, to)].filter(Boolean).join(" · ");

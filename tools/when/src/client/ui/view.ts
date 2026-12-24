// What a gathering's screens show, worked out once from what the server and this phone know: which
// times are still ahead, how many can make each, the best three, who sits at the table then.
import { atTime, best, counted, dishOf, everyoneIn, isNamed, leftOf, offClock, onMap, onMapById, parseSlot, partRange, partsOf, readerOf, slotKey, slotOver, tally, turnOf, vancouverDay, weatherAt } from "../../engine";
import type { Day, EventState, Forecast, Lang, Part, SlotKey, Span, Tally, Weather } from "../../engine";
import type { TableSays } from "../eat";
import { UNNAMED, type Gathering } from "../gathering";
import { t } from "../i18n";
import type { Guest } from "./Table";
import { inReach } from "./Weather";

/** Where it is, as the page can say it. */
export type Where =
  /** `map` and `way`: on a map, and the way there; not for somebody's home. `google`: a name Google's map gave, which has to say so */
  | { kind: "known"; name: string; map?: string; way?: string; google?: boolean }
  /** being chosen in 随便, at this table; `asked`: the table hasn't answered yet */
  | { kind: "choosing"; table: string; asked?: boolean };

function whereOf({ spot, people, invited }: EventState, table: TableSays | null): Where | null {
  if (!spot) return null;
  if (isNamed(spot)) return { kind: "known", name: spot.name, ...onMap(spot, [...people.map((p) => p.name), ...invited]) };
  if (!table) return { kind: "choosing", table: spot.table, asked: true };
  if (table.at === "gone") return null;
  if (table.at === "choosing") return { kind: "choosing", table: spot.table };
  return { kind: "known", name: table.name, ...(table.place ? { ...onMapById(table.name, table.place), google: true } : onMap({ name: table.name })) };
}

/** `zone`: whose clock a call between places is read by; every other gathering is in Vancouver's time. `table`: what 随便 says of the table on the ticket. */
export function viewOf(g: Gathering, { forecast, asking }: { forecast: Forecast; asking: boolean }, lang: Lang, now: number, zone: string, table: TableSays | null = null) {
  const state = g.state!;
  const { days, grain, settled, hours } = state;
  const say = readerOf(state, zone, lang, offClock(days));
  const people = g.everyone;
  const over = (day: Day, part: Part) => slotOver(day, part, grain, now, hours);
  const tallies = tally({ days, grain, hours, people, minPeople: state.minPeople });
  const ahead = tallies.filter((x) => !over(x.day, x.part));
  // someone who hasn't said who they are yet isn't counted among those who answered
  const named = people.filter((p) => p.id !== UNNAMED);
  const answered = named.length;
  const settledSlot = settled ? slotKey(settled.day, settled.part) : null;
  // (in a call that is every week the ticket is for the one that is next; who can make it goes by the first)
  const turn = turnOf(state, now);
  const setOne = settledSlot ? tallies.find((x) => x.slot === settledSlot) : undefined;
  // the time that was set, counting who is free for all of it (by the period, to the minute)
  const settledTally = setOne && settled ? atTime(setOne, people, grain, settled.from, settled.to, hours) : null;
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
    /** how its times are said to whoever holds the phone */
    say,
    /** where it is (去哪儿), or that it's being chosen; null while there's nothing to say of it */
    where: whereOf(state, table),
    parts: partsOf(grain, hours),
    today: say.today(now),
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
    activity: dishOf(state),
    settledSlot,
    settledTally,
    /** who the ticket counts: free then, or trying to be */
    coming: whoComes ? people.filter((p) => whoComes.yes.includes(p.id) || whoComes.maybe.includes(p.id)) : [],
    /** what the ticket is for: the time that was set, or the one that is next in a call that is every week; `turn`: how many weeks after the first */
    set: turn?.set ?? null,
    turn: turn?.n ?? 0,
    /** it has come; and gone by */
    begun: !!turn && now >= turn.begins,
    past: !!turn && now >= turn.ends,
    tallyOf: (slot: SlotKey) => tallies.find((x) => x.slot === slot)!,
    /** The minutes a slot stands for, by the period; null otherwise. */
    rangeOf: (slot: SlotKey): Span | null => {
      const at = parseSlot(slot);
      return at && partRange(grain, at.part, hours);
    },
    /** The weather at a time, where the forecast reaches it. (In a call nobody goes anywhere.) */
    weatherOf: (day: Day, part: Part, from?: number, to?: number): Weather | null => (say.call ? null : weatherAt(forecast, { day, grain, part, from, to }, now)),
    /** The forecast is on its way, and will reach this day. */
    weatherSoon: (day: Day): boolean => !say.call && asking && inReach(vancouverDay(now), day),
  };
}
export type View = ReturnType<typeof viewOf>;

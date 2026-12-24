// What a gathering's screens show, worked out once from what the server and this phone know: which
// times are still ahead, how many can make each, the best three, who sits at the table then.
import { atTime, awayOnce, best, counted, dishOf, everyoneIn, isNamed, leftOf, offClock, onMap, onMapById, parseSlot, partRange, partsOf, readerOf, slotKey, slotOver, spotOnce, tally, tallyOnce, turnBefore, turnOf, turnsToCome, vancouverDay, weatherAt } from "../../engine";
import type { Day, EventState, Forecast, Lang, Part, SlotKey, Span, Spot, Tally, Weather } from "../../engine";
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

/** `spot`: this one's own, or where they always are. */
function whereOf(state: EventState, spot: Spot | null, table: TableSays | null): Where | null {
  if (!spot) return null;
  if (isNamed(spot)) return { kind: "known", name: spot.name, ...onMap(spot, [...state.people.map((p) => p.name), ...state.invited]) };
  if (!table) return { kind: "choosing", table: spot.table, asked: true };
  // (its table in 随便 is gone: they are where they always are, if that's anywhere)
  if (table.at === "gone") return state.spot && isNamed(state.spot) ? whereOf(state, state.spot, null) : null;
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
  // (where it is every week the ticket is for the one that is next)
  const turn = turnOf(state, now);
  const n = turn?.n ?? 0;
  const setOne = settledSlot ? tallies.find((x) => x.slot === settledSlot) : undefined;
  // the time that was set, counting who is free for all of it (by the period, to the minute): who comes, or who does every week
  const usual = setOne && settled ? atTime(setOne, people, grain, settled.from, settled.to, hours) : null;
  /** Who comes to the one so many weeks after the first. */
  const tallyAt = (n: number): Tally | null => usual && tallyOnce(usual, people, state.once?.[n]);
  const comingTo = (tally: Tally | null) => {
    const who = tally && counted(tally);
    return who ? people.filter((p) => who.yes.includes(p.id) || who.maybe.includes(p.id)) : [];
  };
  const settledTally = tallyAt(n);
  const last = turnBefore(state, now);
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
    where: whereOf(state, spotOnce(state, n), table),
    /** that is where this one is, and no other of those that are every week */
    whereOnce: !!state.weekly && !!state.once?.[n]?.spot,
    parts: partsOf(grain, hours),
    today: say.today(now),
    over,
    /** every time asked about has gone by */
    done: ahead.length === 0,
    /** the days it was chosen from say nothing any more: they have, or it is every week and past the first of them */
    behind: ahead.length === 0 || n > 0,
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
    /** who comes every week, whatever they have said of this one; `regular`: this phone's person does */
    usual,
    regular: !!g.me && comingTo(usual).some((p) => p.id === g.me!.id),
    /** what they have said of this one alone */
    said: g.me ? state.once?.[n]?.who?.[g.me.id] : undefined,
    /** who the ticket counts: free then, or trying to be */
    coming: comingTo(settledTally),
    /** who is there every week, and can't make this one */
    away: usual && state.once?.[n] ? awayOnce(usual, state.once[n]).map((id) => people.find((p) => p.id === id)?.name ?? "").filter(Boolean) : [],
    /** what the ticket is for: the time that was set, or the one that is next where it is every week; `turn`: how many weeks after the first */
    set: turn?.set ?? null,
    turn: n,
    /** where it is every week, those to come: whether they're on, how many come, and whether I do (null: this phone's person isn't one of them) */
    ahead: turnsToCome(state, now).map(({ n, set }) => {
      const who = counted(tallyAt(n)!);
      const id = g.me?.id;
      return { n, set, off: !!state.once?.[n]?.off, coming: who.yes.length + who.maybe.length, me: !id ? null : who.yes.includes(id) ? ("yes" as const) : who.maybe.includes(id) ? ("maybe" as const) : ("no" as const) };
    }),
    /** and the one before this, with who was there: nobody may have said yet what it came to */
    last: last && { ...last, coming: comingTo(tallyAt(last.n)) },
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

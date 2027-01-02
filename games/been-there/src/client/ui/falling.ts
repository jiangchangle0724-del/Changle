// 空投 as this page shows it (the fall: room/drop.ts; where that is on a screen: world3d/fall.ts). One drop at a time, its
// clock, what this phone has caught of it, what the others have as the room tells it, and how it came out. Apart from the
// app's state: the other phones' catches come several times a second, and only the drop's own layer (ui/Drop.tsx) is
// drawn again for them, never the board.
import { useEffect, useState } from "preact/hooks";
import { BIG, DROP, fallOf, shareBy, worthOf, type DropLook, type Falling } from "../../room/drop";
import type { RoomView, ServerMsg } from "../../room/protocol";
import { onCaught, send, serverNow } from "../store";

export interface Drop {
  id: number;
  look: DropLook;
  fall: Falling[];
  /** When the first parcel sets out here (performance.now()), and how long its times are (1: as they are). */
  at: number;
  pace: number;
  /** While the game stands still, where it stands (ms into the fall). */
  stopped: number | null;
  /** What this phone has caught, and when (ms into the fall); knocks on the big one. */
  got: { i: number; t: number }[];
  knocks: { n: number; t: number };
  /** What other phones have caught, as it was told (ms into the fall, here), and for which seat. */
  theirs: { i: number; t: number; seat: number }[];
  /** What each seat has, as last told; the computers' are settled, and count up as the parcels fall. */
  sums: number[];
  bots: number[];
  /** How it came out: the event's number, when this page heard (performance.now()), who had what, and when the money shows
   * at the teams (the server's time). */
  end: { id: number; at: number; got: number[]; best: number[]; more: number; pays: number } | null;
}

let now: Drop | null = null;
const subs = new Set<() => void>();
const tell = () => {
  for (const f of subs) f();
};
/** Called when what somebody has changes. */
export const onDrop = (f: () => void): (() => void) => {
  subs.add(f);
  return () => void subs.delete(f);
};
/** The drop on this screen as it is now. */
export const theDrop = (): Drop | null => now;

/** Ms into the fall (below zero: the plane is still coming over). */
export const dropTime = (d: Drop): number => d.stopped ?? (performance.now() - d.at) / d.pace;
/** Who had what has been seen: the money goes to the teams, and the table is back, this long after (ms)… */
export const PAYS = 2150;
/** …whether that's still to come… */
export const dropShows = (d: Drop | null): boolean => !!d && !(d.end && performance.now() >= d.end.at + PAYS * d.pace);
/** …and when the game goes on (performance.now()). */
export const dropOver = (d: Drop): number => (d.end ? d.end.at + DROP.show * d.pace : Infinity);
/** An event this old is history: a page that has just been opened (ms). */
const FRESH = 4000;

/** Bring it up to date with the room's latest view. The same answer however often it's asked. */
export function dropNow(v: RoomView): Drop | null {
  const g = v.game;
  const d = g?.drop ?? null;
  const at = performance.now();
  if (d) {
    const starts = at + (d.at - serverNow());
    if (now?.id !== d.id) {
      now = {
        id: d.id,
        look: d.look,
        fall: fallOf(d.seed),
        at: starts,
        pace: d.pace,
        stopped: null,
        // (this page was loaded again in the middle of it: what it had is still gone)
        got: d.mine.map((i) => ({ i, t: -1e6 })),
        knocks: { n: d.mine.includes(BIG) ? DROP.knocks : 0, t: -1e6 },
        theirs: [],
        sums: d.bots.map(() => 0),
        bots: d.bots,
        end: null,
      };
    }
    now.stopped = g!.frozenAt === null ? null : (g!.frozenAt - d.at) / d.pace;
    // (its clock is the room's; not so much as a blink of it is made up for, or the parcels would jump)
    if (Math.abs(starts - now.at) > 120) now.at = starts;
  } else if (now && !now.end) {
    const f = v.feed.filter((f) => f.t === "game" && f.e.t === "drop").at(-1);
    if (f && f.t === "game" && f.e.t === "drop" && serverNow() - f.at < FRESH) now.end = { id: f.id, at, got: f.e.got, best: f.e.best, more: f.e.more, pays: serverNow() + PAYS * now.pace };
    else now = null;
  }
  if (now && at >= dropOver(now)) now = null;
  return now;
}

/** `dropNow`, drawn again as the fall begins and ends, as the money is paid, and once it's all over. */
export function useDrop(v: RoomView): Drop | null {
  const d = dropNow(v);
  const [, tick] = useState(0);
  const at = performance.now();
  const next = d && d.stopped === null ? [d.at, d.at + DROP.fall * d.pace, d.end ? d.end.at + PAYS * d.pace : 0, dropOver(d)].filter((x) => x > at && x < Infinity).sort((a, b) => a - b)[0] : undefined;
  useEffect(() => {
    if (next === undefined) return;
    const id = window.setTimeout(() => tick((n) => n + 1), Math.max(0, next - performance.now()) + 4);
    return () => clearTimeout(id);
  }, [next]);
  return d;
}

/** What seat `seat` has by now, to show: a person's as last told, this phone's own at once, a computer's going up. */
export function sumOf(d: Drop, seat: number, mine: boolean): number {
  if (d.end) return d.end.got[seat] ?? 0;
  const own = mine ? worthOf(d.got.map((x) => x.i)) : 0;
  const bot = d.bots[seat] ? Math.round((d.bots[seat] * shareBy(dropTime(d))) / DROP.each) * DROP.each : 0;
  return Math.max(own, bot, d.sums[seat] ?? 0);
}

// ---------- telling the room ----------

let sent = { id: 0, n: 0, at: 0, done: false };
let later = 0;
/** This often at most (the room takes one every 220 ms: TIMING.catchEvery). */
const EVERY = 260;

/** Tell the room what this phone has: at once if it has been quiet, else with the next. `done`: that's all. */
export function report(d: Drop, done = false) {
  const ids = d.got.map((x) => x.i);
  const at = performance.now();
  if (sent.id !== d.id) sent = { id: d.id, n: 0, at: 0, done: false };
  if (sent.done || (!done && sent.n === ids.length)) return;
  const wait = sent.at + EVERY - at;
  clearTimeout(later);
  if (!done && wait > 0) {
    later = window.setTimeout(() => now === d && report(d), wait);
    return;
  }
  sent = { id: d.id, n: ids.length, at, done };
  send({ t: "catch", id: d.id, got: ids, ...(done ? { done } : {}) });
}

/** Another phone's catch, as the room tells it (store.ts). */
function caughtThere(m: Extract<ServerMsg, { t: "caught" }>) {
  if (!now || now.id !== m.id || now.end) return;
  const t = dropTime(now);
  now.sums[m.seat] = Math.max(now.sums[m.seat] ?? 0, m.sum);
  // (told a moment after: a little apart, as they were)
  now.theirs.push(...m.got.map((i, k) => ({ i, t: t + k * 60, seat: m.seat })));
  if (now.theirs.length > 200) now.theirs.splice(0, now.theirs.length - 200);
  tell();
}

onCaught(caughtThere);

/** This phone has caught number `i`. */
export function caughtHere(d: Drop, i: number, t: number) {
  d.got.push({ i, t });
  report(d);
  tell();
}

// 拿错行李 as this page shows it (the rule: engine/fortune.ts; its times and places: world3d/claim.ts). One clock for
// all there is to it on a screen: the carousel in the middle of the board, the buttons over its cases, the card that
// counts what's out, the money, the sounds. It comes up once the token that came to the airport is down and the
// camera is home, and stays a moment after three alike, while the server is already on to what comes next: what
// this phone is asked then waits for it (ui/Game.tsx).
import { useEffect, useState } from "preact/hooks";
import type { GameEvent } from "../../engine";
import type { RoomView } from "../../room/protocol";
import { serverNow } from "../store";
import { CLAIM } from "../world3d/claim";
import { teamOf } from "./common";
import { planMove, withTimes } from "./ridePlan";

export interface Claim {
  key: string;
  /** Who opens the cases, and whose they are (seats). */
  who: number;
  from: number;
  /** When it starts to come up here (performance.now(), ms). */
  up: number;
  /** What's open, in the order it was opened: when, in ms after `up`. */
  open: { slot: number; kind: number; at: number }[];
  /** Three alike: which, when (ms after `up`), and what they came to. */
  win: { kind: number; at: number; amount: number } | null;
  /** What the owner had as it began: three alike never take more (-1: each team's money is hidden). */
  has: number;
  /** The server's time the coins leave its owner for whoever opened it (with the burst), or 0. */
  pays: number;
}

/** Cases opened in one go (the computer opening them for a team that isn't there) open one after another here. */
const APART = 170;
/** Three alike are called once the last of them is out of its case. */
const CALLED = 260;
/** Something in the feed this old is history (ms). */
const FRESH = 2500;

type Bags = Extract<GameEvent, { t: "bags" }>;
type Pend = { who: number; from: number; bags: readonly number[]; open: readonly number[] };

/** What the page hears: the cases on the table now (`live`, with the decision's number), and the last three alike. */
export interface News {
  live: (Pend & { key: string }) | null;
  done: { id: number; age: number; e: Bags } | null;
}

/** When everything of it is off this screen again (performance.now(), ms). */
export const goneAt = (c: Claim): number => (c.win ? c.up + c.win.at + CLAIM.show + CLAIM.down : Infinity);
/** When the coins leave its owner for whoever opened it (performance.now(), ms): with the burst. */
export const paidAt = (c: Claim): number => (c.win ? c.up + c.win.at + CLAIM.burst : Infinity);

/** The claim a moment on: `was`, with what's new in it, at `now`; one that's new comes up at `from`. `played`: the
 * results already shown (their ids); a result is added to it as it's taken up. */
export function nextClaim(was: Claim | null, news: News, now: number, from: number, played: Set<number>, cash: (seat: number) => number = () => -1): Claim | null {
  const { live, done } = news;
  let c = was;
  const opened = (c: Claim, p: Pick<Pend, "bags" | "open">): Claim => {
    const more = p.open.slice(c.open.length);
    if (!more.length) return c;
    // (one that comes by itself opens at once, however soon after the last: that's a quick finger)
    const first = Math.max(now - c.up, CLAIM.ready);
    return { ...c, open: [...c.open, ...more.map((slot, i) => ({ slot, kind: p.bags[slot], at: first + i * APART }))] };
  };
  if (live && c?.key !== live.key) {
    // (a page that comes in the middle of one finds it up, with what's open already)
    const late = live.open.length > 0;
    c = { key: live.key, who: live.who, from: live.from, up: late ? now - CLAIM.ready - 1000 : from, open: live.open.map((slot) => ({ slot, kind: live.bags[slot], at: 0 })), win: null, has: cash(live.from), pays: 0 };
  } else if (live && c) c = opened(c, live);
  if (done && !played.has(done.id)) {
    const { e } = done;
    const mine = c && !c.win && c.who === e.p && c.from === e.from;
    if (mine || done.age < FRESH) {
      // (its owner has paid already, in the room's own numbers)
      if (!mine) c = { key: `e${done.id}`, who: e.p, from: e.from, up: from, open: [], win: null, has: cash(e.from) < 0 ? -1 : cash(e.from) + e.amount, pays: 0 };
      c = opened(c!, e);
      c = { ...c, win: { kind: e.kind, at: Math.max(...c.open.map((o) => o.at)) + CALLED, amount: e.amount } };
    }
    played.add(done.id);
  }
  if (c && !live && !c.win) return null;
  if (c?.win && now >= goneAt(c)) return null;
  return c;
}

let now: Claim | null = null;
const played = new Set<number>();
/** The page has been here since the game began, or came in the middle of it: what had happened by then isn't shown. */
let met = false;

const isBot = (v: RoomView, seat: number) => !!teamOf(v, seat)?.bot;

/** The claim on this screen now, or null. Read from the room's latest view; the same answer however often it's asked. */
export function claimNow(v: RoomView): Claim | null {
  const g = v.game;
  if (!g) {
    now = null;
    return null;
  }
  // (in fast forward the computers' go by without it: the coins cross the table, the log says what it was)
  const shown = (seat: number) => !(v.hurry && isBot(v, seat));
  const pd = g.s.pending;
  const live = pd?.k === "bags" && shown(pd.who) ? { ...pd, key: `${g.startedAt}:${g.decision}` } : null;
  let done: News["done"] = null;
  for (let i = v.feed.length - 1; i >= 0 && i >= v.feed.length - 24; i--) {
    const f = v.feed[i];
    if (f.t !== "game" || f.e.t !== "bags") continue;
    if (shown(f.e.p)) done = { id: f.id, age: met ? serverNow() - f.at : Infinity, e: f.e };
    break;
  }
  met = true;
  const at = performance.now();
  // (the move that brought the team there first: its token down, and the camera home)
  let from = at;
  if ((live && now?.key !== live.key) || (done && !played.has(done.id))) {
    const move = planMove(v, null);
    if (move) from = at + Math.max(0, move.start + withTimes(move).t.end - serverNow());
  }
  now = nextClaim(now, { live, done }, at, from, played, (seat) => g.s.ps[seat].cash);
  if (now?.win && !now.pays) now = { ...now, pays: serverNow() + paidAt(now) - at };
  return now;
}

/** `claimNow`, drawn again as it comes up, can be opened, and is over. */
export function useClaim(v: RoomView): Claim | null {
  const c = claimNow(v);
  const [, tick] = useState(0);
  const at = performance.now();
  const next = c ? [c.up, c.up + CLAIM.ready, ...c.open.map((o) => c.up + o.at), c.win ? c.up + c.win.at : 0, paidAt(c), c.win ? goneAt(c) - CLAIM.down : 0, goneAt(c)].filter((x) => x > at && x < Infinity).sort((a, b) => a - b)[0] : undefined;
  useEffect(() => {
    if (next === undefined) return;
    const id = window.setTimeout(() => tick((n) => n + 1), Math.max(0, next - performance.now()) + 4);
    return () => clearTimeout(id);
  }, [next]);
  return c;
}

/** Whether the page is still showing how it came out (what's asked next waits for it). */
export const showing = (c: Claim | null): boolean => !!c?.win && performance.now() < goneAt(c) - CLAIM.down * 0.4;

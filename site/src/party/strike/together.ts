/**
 * 趁热打铁 with a phone each: this device's part in it, for as long as the game is open. It keeps the lines to the others
 * (link.ts), lays each match when the table starts one, and is the hub or a seat (net.ts) as the table says: when the hub's
 * phone goes, another goes on from what it knows, and everyone gets the table from it.
 */
import type { StrikeView } from "../../shared/protocol";
import { MODES } from "../../shared/strike/rules";
import { HubSide, Rewind, Seat, type Shown } from "./net";
import type { Play } from "./play";
import { Star } from "./link";
import { newGame, TICK, type Laid, type Table } from "./sim";

/** The hub silent for so long: the table is told, and may name another. */
const LOST_MS = 2500;
const TELL_MS = 2000;
/** Ticks between two messages through the server, by how many go that way: together they never say more than a few people drawing do. */
const rare = (n: number) => (n <= 3 ? 4 : n <= 6 ? 6 : n <= 10 ? 8 : 10);

export type Outside = {
  /** through the table's own line */
  post: (bytes: ArrayBuffer) => boolean;
  act: (x: string, rest?: Record<string, unknown>) => void;
  /** the table's clock, in ms */
  now: () => number;
  /** this page is older than the others' */
  old?: () => void;
  noDirect?: boolean;
};

export class Together {
  match: Match | null = null;
  private star: Star | null = null;
  private v: StrikeView | null = null;
  private readonly out: Outside;

  constructor(out: Outside) {
    this.out = out;
  }

  /** The table has changed. */
  update(v: StrikeView) {
    const was = this.v;
    this.v = v;
    if (v.line < 0) return;
    const hub = v.lines.indexOf(v.hub);
    const moved = !this.star || this.star.o.term !== v.term || this.star.o.hub !== hub || this.star.o.me !== v.line;
    if (moved) {
      this.star?.close();
      this.star = new Star({ me: v.line, hub, term: v.term, post: this.out.post, old: this.out.old, noDirect: this.out.noDirect, hear: (line, bytes, direct) => this.match?.hear(line, bytes, direct) });
    }
    if (!v.match || v.phase === "ready") {
      this.match = null;
      return;
    }
    if (!this.match || was?.match?.round !== v.match.round) this.match = new Match(this.out, v);
    this.match.sit(v, this.star!, moved);
  }

  /** What came down the table's line that isn't words. */
  hear(raw: ArrayBuffer) {
    this.star?.take(raw);
  }
  /** Phones linked straight to this one. */
  get links() {
    return this.star?.links ?? 0;
  }
  close() {
    this.star?.close();
    this.star = null;
    this.match = null;
  }
}

/** One match, as this device has it. */
export class Match implements Play {
  readonly r: Rewind;
  readonly round: number;
  /** the places of whoever is on this phone (none: it only watches) */
  mine: number[] = [];
  seat: Seat | null = null;
  hub: HubSide | null = null;
  private star: Star | null = null;
  private readonly out: Outside;
  private readonly at: number;
  private hubLine = 0;
  private term = 0;
  /** the last goal is certain, and the table has been told */
  private over = false;
  private toldAt = 0;
  private lostAt = 0;
  private cost = 0;
  private turn = 0;
  private born = performance.now();

  constructor(out: Outside, v: StrikeView) {
    const m = v.match!;
    this.out = out;
    this.round = m.round;
    this.at = m.at;
    this.r = new Rewind(newGame(laidOf(v)));
  }

  private ticks() {
    return (this.out.now() - this.at) / 1000 / TICK;
  }

  /** Who stands where now, and whose phone is the hub. `moved`: another one than before. */
  sit(v: StrikeView, star: Star, moved: boolean) {
    const men = v.match!.men;
    const me = v.lines[v.line];
    const first = !this.seat && !this.hub;
    this.star = star;
    this.hubLine = star.o.hub;
    this.term = v.term;
    this.mine = me ? men.flatMap((p, i) => (p === me ? [i] : [])) : [];
    if (first || moved) {
      const at = first ? this.ticks() : this.clock();
      if (v.line === this.hubLine) {
        this.seat = null;
        this.hub = new HubSide({
          r: this.r,
          now: () => performance.now(),
          at,
          send: (line, b, sure) => void (star.send(line, b, sure) || star.through([line], b)),
          relay: (lines, b) => void star.through(lines, b),
        });
      } else {
        this.hub = null;
        this.seat = new Seat({
          r: this.r,
          mine: this.mine,
          line: v.line,
          now: () => performance.now(),
          at,
          // straight whenever there is a line, and through the server too as long as nothing has come back on it
          send: (b) => {
            const sent = star.send(this.hubLine, b);
            if (!sent || !star.direct(this.hubLine)) star.through([this.hubLine], b);
          },
        });
        this.seat.heard = performance.now();
      }
    }
    if (this.seat) this.seat.mine = this.mine;
    if (this.hub) {
      const hands = (id: string) => (id ? men.flatMap((p, i) => (p === id ? [i] : [])) : []);
      this.hub.seat(v.lines.flatMap((id, line) => (line === v.line ? [] : [{ line, hands: hands(id) }])));
      // (the others may be a moment ahead of this phone, or behind it: from now on they have what it has)
      if (moved && !first) this.hub.whole();
    }
  }

  hear(line: number, bytes: ArrayBuffer, direct: boolean) {
    if (this.hub) this.hub.hear(line, bytes, direct);
    else if (line === this.hubLine) this.seat?.hear(bytes);
  }

  clock() {
    return this.hub?.clock() ?? this.seat?.clock() ?? this.ticks();
  }

  frame(_dt: number, hand: (i: number) => number): Shown {
    const t0 = performance.now();
    // a phone that can't keep up puts the others' hands right every other picture, or every third
    const every = this.cost > 13 ? 3 : this.cost > 7 ? 2 : 1;
    const again = ++this.turn % every === 0;
    let out: Shown;
    if (this.hub) {
      const far = [...this.hub.lines.values()].filter((q) => !q.direct && q.hands.length).length;
      this.hub.slow = rare(far);
      this.hub.again = again;
      out = this.hub.frame(hand);
    } else {
      const seat = this.seat!;
      seat.every = this.star?.direct(this.hubLine) ? 2 : rare(seat.company);
      seat.again = again;
      out = seat.frame(this.mine.map(hand));
      this.listen(seat, t0);
    }
    this.cost += (performance.now() - t0 - this.cost) * 0.05;
    if (out.sure.some((e) => e.k === "over")) this.over = true;
    if (this.over && this.hub && t0 - this.toldAt > 3000) {
      // (said again if the table doesn't answer: it may have missed it)
      this.toldAt = t0;
      this.out.act("over", { round: this.round, ...outcomeOf(this.r.g) });
    }
    return out;
  }

  /** Nothing from the hub for a while, though this phone's own line to the table is up: the table is told. */
  private listen(seat: Seat, t: number) {
    if (!this.mine.length || this.over || this.clock() < 0 || t - Math.max(seat.heard, this.born) < LOST_MS || t - this.lostAt < TELL_MS) return;
    this.lostAt = t;
    this.out.act("lost", { term: this.term });
  }
}

export const laidOf = (v: StrikeView): Laid => ({ seed: v.match!.seed, n: v.n, mode: MODES.indexOf(v.mode), lead: v.match!.lead, level: v.who, sky: v.sky && v.n > 1 && MODES.indexOf(v.mode) < 3 });

/** How it ended, for the table (shared/engine/games/strike.ts checks every number). */
export function outcomeOf(g: Table) {
  return {
    over: g.over,
    score: [g.score[0], g.score[1]] as [number, number],
    rounds: g.round,
    secs: Math.max(0, Math.round(g.t - g.lead)),
    men: g.men.map((M) => [M.shots, M.hot, M.hits, M.goals, M.saves, M.lit]),
  };
}

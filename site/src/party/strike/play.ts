/**
 * 趁热打铁: who runs the table. On one phone the phone does, picture by picture, and it stands still whenever the page does
 * (here). At a table with a phone each it goes by the hub's clock (together.ts).
 */
import { Rewind, type Shown } from "./net";
import { newGame, TICK, type Laid } from "./sim";

export interface Play {
  /** the table (a new one after `again`) */
  readonly r: Rewind;
  /** which tick it is, with the part of the next one that has gone by */
  clock(): number;
  /** Bring the table up to now. `hand(i)`: what the i-th person is doing, asked only of those this device plays for. */
  frame(dt: number, hand: (i: number) => number): Shown;
  /** straight past the explanation: only where nobody else would miss it */
  skip?(): boolean;
  /** the next one, for a table that plays by itself */
  again?(): void;
  /** nobody but this phone plays at it: it may stand still */
  readonly own?: boolean;
}

export class Alone implements Play {
  r: Rewind;
  readonly own = true;
  private ticks = 0;
  private readonly next?: () => Laid;

  /** `next`: what to lay when it is over (behind the menu, where the house plays on and on). */
  constructor(laid: Laid, next?: () => Laid) {
    this.r = new Rewind(newGame(laid));
    this.next = next;
  }
  clock() {
    return this.ticks;
  }
  frame(dt: number, hand: (i: number) => number): Shown {
    const { r } = this;
    const { g } = r;
    this.ticks = Math.min(this.ticks + dt / TICK, g.k + 4);
    const out: Shown = { now: [], sure: [] };
    while (g.k < Math.floor(this.ticks)) {
      const k = g.k + 1;
      for (let i = 0; i < g.men.length; i++) r.put(i, k, hand(i));
      const one = r.run(k);
      out.now.push(...one.now);
      out.sure.push(...one.sure);
    }
    return out;
  }
  skip() {
    const { g } = this.r;
    if (g.t >= g.lead) return false;
    g.lead = Math.min(g.lead, g.t + 0.45);
    return true;
  }
  again() {
    if (!this.next) return;
    this.r = new Rewind(newGame(this.next()));
    this.ticks = 0;
  }
}

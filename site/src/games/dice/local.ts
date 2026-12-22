import { useMemo, useReducer, useRef } from "react";
import type { T } from "../../i18n";
import { randInt } from "../../lib/random";
import type { Api } from "../../shared/engine/api";
import { after, dice } from "../../shared/engine/games/dice";
import type { DiceView, PenaltyKind } from "../../shared/protocol";

/*
 * One phone's own rooms server: the very rules everyone's phones play by (shared/engine/games/dice.ts),
 * run right here for the people on this phone, with no network. One set of rules, so a table can start
 * on one phone and go on with everyone's without learning anything new.
 */

export type LocalPenalty = { who: string[]; kind: PenaltyKind; note?: T; much?: T; glass?: [number, number]; times?: number };
type State = ReturnType<typeof dice.init>;
/** What a game under way keeps on the phone, to pick up after a reload. */
export type Kept = { s: State; told: Told };
/** What the tally can tell at the end. */
export type Told = { throws: number; /** glasses drunk (or times the table's own penalty was done), by player */ drunk: Record<string, number>; spills: Record<string, number>; /** the boldest pour that held */ bold: { who: string; much: number } | null; /** the longest run of drinking */ row: { who: string; n: number } | null };
const NOTHING: Told = { throws: 0, drunk: {}, spills: {}, bold: null, row: null };

class LocalTable {
  s!: State;
  told: Told = NOTHING;
  ids: string[] = [];
  custom = false;
  onChange = () => {};
  onPenalty: (p: LocalPenalty) => void = () => {};
  private timers = new Map<string, number>();
  /** somebody is drinking: the table waits for them, however long it takes */
  private paying = false;

  private api(): Api {
    const has = (id: string) => this.ids.includes(id);
    const no = () => {};
    return {
      now: Date.now(),
      customPenalty: this.custom,
      rand: Math.random,
      int: (n) => randInt(0, n - 1),
      shuffle: (a) => a.slice(),
      ids: () => this.ids.slice(),
      has,
      online: has,
      // (everyone round one phone: whoever holds it may do anything)
      isHost: () => true,
      isOwner: () => false,
      next: (id) => after(this.ids, id ?? "", 1),
      prev: (id) => after(this.ids, id, -1),
      penalty: (who, kind, note, o) => {
        const p: LocalPenalty = { who, kind, note, much: o?.much, glass: o?.glass, times: o?.times };
        const show = () => {
          this.paying = true;
          this.clear("next");
          const n = this.custom ? (p.times ?? 1) : Math.max(0, (p.glass?.[0] ?? 1) - (p.glass?.[1] ?? 0));
          const drunk = { ...this.told.drunk };
          for (const id of who) drunk[id] = (drunk[id] ?? 0) + n;
          this.told = { ...this.told, drunk };
          this.onPenalty(p);
          this.onChange();
        };
        if (o?.delay) this.timer("penalty", o.delay, show);
        else show();
      },
      fx: no,
      won: no,
      spin: no,
      timer: (key, at, data) => this.timer(key, at - Date.now(), () => this.run((api) => dice.timer!(this.s, key, data, api))),
      clear: (key) => this.clear(key),
      resetStrokes: no,
      light: no,
      quiet: no,
    };
  }
  private timer(key: string, ms: number, fn: () => void) {
    this.clear(key);
    // (and round one phone there is always somebody to pour: the bottle waits, too)
    if ((key === "next" && this.paying) || key === "idle") return;
    this.timers.set(
      key,
      window.setTimeout(() => {
        this.timers.delete(key);
        fn();
      }, Math.max(0, ms)),
    );
  }
  private clear(key: string) {
    const id = this.timers.get(key);
    if (id !== undefined) window.clearTimeout(id);
    this.timers.delete(key);
  }
  private run(fn: (api: Api) => void) {
    // (a copy: what was drawn from the old one stays as it was)
    this.s = JSON.parse(JSON.stringify(this.s)) as State;
    fn(this.api());
    this.onChange();
  }

  open(kept: Kept | null) {
    if (kept && this.ids.includes(kept.s.turn)) {
      this.s = kept.s;
      this.told = kept.told;
      // no clock was running while the phone was away: whatever was on its way has been and gone
      if (this.s.phase === "result") this.run((api) => dice.act(this.s, this.s.turn, { x: "next" }, { ...api, now: Number.MAX_SAFE_INTEGER / 4 }));
      this.s.pour = null;
    } else this.s = dice.init(this.api());
  }
  act(x: string, rest: Record<string, unknown> = {}) {
    const was = this.s;
    this.run((api) => dice.act(this.s, this.s.turn, { x, ...rest }, api));
    const s = this.s;
    if (x === "roll" && s.roll !== was.roll) this.told = { ...this.told, throws: this.told.throws + 1 };
    if (x === "pour" && was.phase === "pour" && s.phase === "result") {
      const who = was.turn;
      if (s.over) this.told = { ...this.told, spills: { ...this.told.spills, [who]: (this.told.spills[who] ?? 0) + 1 } };
      else {
        const much = this.custom ? (s.pot ?? 1) - (was.pot ?? 1) : s.level - was.level;
        if (much > (this.told.bold?.much ?? 0)) this.told = { ...this.told, bold: { who, much } };
      }
    }
    if ((s.again ?? 0) > Math.max(1, this.told.row?.n ?? 1)) this.told = { ...this.told, row: { who: s.turn, n: s.again! } };
  }
  /** They have drunk it: on goes the game. */
  done() {
    this.paying = false;
    this.run((api) => dice.act(this.s, this.s.turn, { x: "next" }, { ...api, now: Number.MAX_SAFE_INTEGER / 4 }));
  }
  view(): DiceView {
    return dice.view(this.s, this.s.turn, this.api()) as DiceView;
  }
  close() {
    for (const id of this.timers.values()) window.clearTimeout(id);
    this.timers.clear();
  }
}

/** The game on this phone: what it shows, and what a tap does. */
export function useLocalDice(kept: Kept | null, players: { id: string }[], custom: boolean, onPenalty: (p: LocalPenalty, done: () => void) => void) {
  const [, draw] = useReducer((n: number) => n + 1, 0);
  const ref = useRef<LocalTable | null>(null);
  const first = !ref.current;
  const table = (ref.current ??= new LocalTable());
  table.ids = players.map((p) => p.id);
  table.custom = custom;
  table.onChange = draw;
  table.onPenalty = (p) => onPenalty(p, () => table.done());
  if (first) table.open(kept);
  const act = useMemo(() => (x: string, rest?: Record<string, unknown>) => table.act(x, rest), [table]);
  const close = useMemo(() => () => table.close(), [table]);
  return { v: table.view(), act, close, kept: { s: table.s, told: table.told } satisfies Kept, told: table.told };
}

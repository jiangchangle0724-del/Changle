/**
 * 趁热打铁: the old smith who calls the match. What happened on the table goes in, a line comes out. He says one thing at a
 * time, drops what can wait, and lets the big moments cut him short. The words are in lines.ts, the recordings in voice.ts.
 */
import type { Lang } from "../../i18n";
import { LINES } from "./lines";
import { DUEL, EATEN, FIVE, LAMP, MILL, NIAN, SLAIN, TIME, type Happened, type Table } from "./sim";

/** On the screen already, or too short to write out. */
const SKIP = new Set(["ready", "go", "n1", "n2", "n3", "n4", "n5"]);
/** What he keeps in mind for one match. */
const blank = () => ({
  lead: -1,
  goal: 0,
  low: [0, 0],
  saves: 0,
  saveAt: -9,
  count: 99,
  half: false,
  late: false,
  light: false,
  back: 6,
  rows: 0,
  touch: new Map<number, { t: number; m: number; s: number }[]>(),
});
/** `prio` 1: only if nothing else is being said; 2: over the small things; 3: over everything. `wait`: how long it may stand in line; `rest`: seconds before he says it again. */
type How = { prio?: 1 | 2 | 3; wait?: number; rest?: number };
export type Caller = ReturnType<typeof caller>;

/** `play(id)` says a line and gives back its length in seconds (0: no voice just now); `show(text)` writes it under the score. */
export function caller({ play, show, lang }: { play: (id: string) => number; show: (text: string) => void; lang: () => Lang }) {
  let t = 0;
  let until = 0;
  let top = 0;
  let next: { id: string; prio: 1 | 2 | 3; by: number } | null = null;
  let last: Record<string, number> = {};
  let m = blank();
  const text = (id: string) => LINES[id][lang() === "zh" ? 0 : 1];
  const len = (id: string) => 0.5 + text(id).length * (lang() === "zh" ? 0.17 : 0.062);

  const say = (id: string, { prio = 2, wait = 0, rest = 5 }: How = {}): boolean => {
    if (!LINES[id] || (last[id] !== undefined && t - last[id] < rest)) return false;
    if (t < until && prio <= top) {
      if (wait && (!next || prio >= next.prio)) next = { id, prio, by: t + wait };
      return false;
    }
    last[id] = t;
    until = t + (play(id) || len(id)) * 0.94;
    top = prio;
    if (!SKIP.has(id)) show(text(id));
    return true;
  };
  const tick = (dt: number) => {
    t += dt;
    if (!next || t < until) return;
    const n = next;
    next = null;
    if (t > n.by) return;
    delete last[n.id];
    say(n.id, { prio: n.prio });
  };
  const stop = () => {
    until = 0;
    next = null;
    top = 0;
  };
  /** A new match: forget the old one. */
  const fresh = () => {
    stop();
    last = {};
    m = blank();
  };

  /** Something happened on the table (the puck hits as they come, the rest once it is sure: net.ts). */
  const hear = (e: Happened, g: Table) => {
    const win = g.mode === MILL ? 2 : g.size.win;
    const [a, b] = g.score;
    const side = e.s ?? 0;
    if (e.k === "goal") {
      m.goal = t;
      m.saves = 0;
      const lead = a > b ? 0 : b > a ? 1 : -1;
      const behind = [Math.max(0, b - a), Math.max(0, a - b)];
      let turned = false;
      for (const s of [0, 1]) {
        if (behind[s] > m.low[s]) m.low[s] = behind[s];
        if (lead === s && m.low[s] >= 2) {
          turned = true;
          m.low[s] = 0;
        }
      }
      if (g.over >= 0) return;
      const run = e.run ?? 1;
      say(e.own ? "own" : e.two ? "both" : run >= 5 ? "s5" : run === 4 ? "s4" : run === 3 ? "s3" : run === 2 && win > 3 ? "s2" : side ? "jade" : "gold", {
        prio: 3,
        rest: 0.6,
      });
      if (a === win - 1 && b === win - 1) say("last", { wait: 3.2 });
      else if (turned) say("turn", { wait: 2.6 });
      else if (g.score[side] === win - 1) say(side ? "pj" : "pg", { wait: 2.6 });
      else if (a === b) say("tie", { wait: 2.2 });
    } else if (e.k === "save") {
      m.saves = t - m.saveAt < 9 ? m.saves + 1 : 1;
      m.saveAt = t;
      if (g.n < 3 || m.saves > 1 || t - m.goal > 8) say(m.saves > 1 ? "save2" : t % 3 < 1 ? "close" : "save", { rest: 11 });
    } else if (e.k === "puck" && g.n > 1 && g.mode <= MILL && (e.hard ?? 0) > 0.45) {
      // three different people on the same puck within a moment: that is teamwork
      const now = (m.touch.get(e.p!) ?? []).filter((x) => t - x.t < 0.4 && x.m !== e.m && x.s === side);
      now.push({ t, m: e.m!, s: side });
      m.touch.set(e.p!, now);
      if (now.length >= 3) say("team", { prio: 1, rest: 26 });
    } else if (e.k === "sky") say(["", "snow", "rain", "dark"][e.n!], { prio: 3, rest: 1 });
    else if (e.k === "even") say("extra", { prio: 3 });
    else if (e.k === "turn") say(side ? "toj" : "tog", { rest: 3, wait: 0.8 });
    else if (e.k === "spit") say("ice", { prio: 1, rest: 15 });
    else if (e.k === "rage") say("rage", { prio: 3 });
    else if (e.k === "bite") {
      if (!e.left) return;
      say("lost", { prio: 3, rest: 1 });
      if (e.left === 1) say("one", { wait: 2.6 });
    } else if (e.k === "home") {
      say(["metal", "wood", "water", "fire", "earth"][e.p!], { rest: 1, wait: 0.7 });
      if (e.n === 4) say("f1", { wait: 2 });
    } else if (e.k === "lost5") say("easy");
    else if (e.k === "ring") {
      say("fwin", { prio: 3, rest: 1 });
      say("fnext", { wait: 4, rest: 1 });
    }
  };

  /** Every frame: the clock, the count, who is ahead, and a word when nothing happens. */
  const watch = (g: Table, seat: number, dt: number) => {
    const play = g.t - g.lead;
    if (g.over >= 0 || play < 0) return;
    if (!m.goal) m.goal = t;
    if (g.mode === LAMP || g.mode === FIVE) {
      const s = Math.ceil(g.left);
      if (s !== m.count) {
        m.count = s;
        if (s === 30) say("thirty");
        if (s === 10) say("ten", { prio: 3 });
        if (s <= 5 && s > 0) say("n" + s, { prio: 3, rest: 0.5 });
      }
    }
    if (g.mode === LAMP && g.left > 6) {
      const d = g.count[0] - g.count[1];
      const lead = d > 1 ? 0 : d < -1 ? 1 : m.lead;
      if (lead !== m.lead) {
        if (play > 4) say(lead ? "jup" : "gup", { rest: 7 });
        m.lead = lead;
      }
      // (a whole row lit by one side)
      const rows = new Map<number, number[]>();
      for (const l of g.lamps) rows.set(l.z, [...(rows.get(l.z) ?? []), l.own]);
      const full = [...rows.values()].filter((r) => r[0] >= 0 && r.every((o) => o === r[0])).length;
      if (play > 8 && full > m.rows && Math.random() < 0.5) say("row", { prio: 1, rest: 16 });
      m.rows = full;
    }
    if (g.mode <= MILL) {
      if (g.late && !m.late) {
        m.late = true;
        say("late", { wait: 2 });
      }
      if (g.mode === MILL && play > 27 && !m.light) {
        m.light = true;
        say("light", { wait: 2 });
      }
      if (t - m.goal > 32) say("hurry", { prio: 1, rest: 30 });
    }
    if (g.mode === NIAN) {
      if (g.hp < g.full * 0.72 && !m.half) {
        m.half = true;
        say("scared", { prio: 1, wait: 2 });
      }
      if (g.to !== seat && (m.back -= dt) < 0) {
        m.back = 13;
        say("back", { prio: 1, rest: 12 });
      }
    }
  };

  /** It is over: who won. */
  const end = (g: Table) => {
    const o = g.over;
    stop();
    if (o === SLAIN) say("nwin", { prio: 3 });
    else if (o === EATEN) say("nlose", { prio: 3 });
    else if (o === TIME) say(g.round ? "time" : "flose", { prio: 3 });
    else {
      if (g.mode === LAMP) say("time", { prio: 3, rest: 0 });
      say(o ? "jwin" : "gwin", { prio: 3, wait: 2 });
      if (g.mode === DUEL && g.score[1 - o] === 0) say("zero", { wait: 3 });
    }
  };
  return { say, tick, stop, fresh, hear, watch, end };
}

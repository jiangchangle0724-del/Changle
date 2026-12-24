import type { DiceFling, DiceOutcome, DiceView } from "../../protocol";
import { byPenalty, intIn, num, t, type Api, type GameDef } from "../api";

/*
 * 七八九. Two dice, one shared glass. The rules are the ones a table really plays by (2026-12-22): a
 * seven pours into the glass, as much as whoever threw it dares; an eight drinks half; a nine drinks
 * it all; double ones, pick who drinks it all; any other pair turns the direction round; and whoever
 * drank throws next. Pour it over the rim and it's yours. 只玩七八九 (`full` off) leaves out the last
 * three: a seven adds a fixed amount, pairs are safe, the turn always passes.
 *
 * One phone (games/Dice789.tsx) and the rooms server play by the same functions below.
 */

/** From the throw to the dice lying still: every screen's dice take this long (games/dice/throw.ts fits them to it). */
export const ROLL_MS = 1500;
/** The number is up this long before the stamp, or before the turn moves on. */
export const LOOK_MS = 750;
const SAFE_MS = 1250;
const TURN_ROUND_MS = 1900;
/** After a pour that held; and the time a pour that didn't takes to run down the glass. */
const POURED_MS = 1500;
export const SPILL_MS = 1650;
/** A stamp is up about this long on the phones that only watch (online/Overlays.tsx). */
const PAID_MS = 4300;
/** Whoever drinks tells how far they have got (`sip`): the table waits this long for the first of it, this long for more, and once it's gone only until their phone is back from their lips. */
const WAIT_MS = 20_000;
const SIP_MS = 6000;
const GONE_MS = 3000;
/** Nobody touches the bottle: it pours a little by itself (a phone gone dark, or an older page). */
const POUR_IDLE_MS = 20_000;

/** What always stands in the glass when it is somebody's turn. */
export const BASE = 0.3;
/** Under this much there is nothing to drink: it is topped up to BASE. */
const LOW = 0.2;
/** How fast it pours, in glasses a second; the least a pour can be; and how much the head still rises once the bottle is up. */
export const POUR_RATE = 0.28;
export const POUR_MIN = 0.05;
export const SWELL = 0.07;
/** 只玩七八九: what a seven adds. */
const FIXED = 0.25;

/** With the table's own penalty the glass holds this many of it, and holding the button drops one in this often. */
export const POT_MAX = 6;
export const POT_MS = 620;

/** What a throw means. Eight is eight, a pair of fours too. */
export function outcomeOf(a: number, b: number, full = true): DiceOutcome {
  const sum = a + b;
  if (a === 1 && b === 1) return "ones";
  if (sum === 7) return "seven";
  if (sum === 8) return "eight";
  if (sum === 9) return "nine";
  return full && a === b ? "double" : "safe";
}

/** The glass after somebody drank from it: topped up when next to nothing is left. */
export const topped = (level: number) => (level < LOW ? BASE : level);

/** The rim gives way: the head it still grows takes it over. */
export const spills = (level: number) => level + SWELL > 1;

/** How much is in it after pouring for `ms`. */
export const poured = (from: number, ms: number) => from + Math.max(POUR_MIN, (POUR_RATE * ms) / 1000);
/** And how many a held button has dropped in, with the table's own penalty: one at once, then one every POT_MS. */
export const dropped = (ms: number) => 1 + Math.floor(Math.max(0, ms) / POT_MS);

/**
 * With the table's own penalty the shared glass is a pot counted in times of it: it starts at 1, a 7
 * adds (one, or as many as were dropped in), an 8 takes half (rounded up), a 9 or double ones takes it
 * all; emptied, it's back to 1.
 */
export function potStep(pot: number, o: DiceOutcome, add = 1): { take: number; pot: number } {
  if (o === "seven") return { take: 0, pot: pot + add };
  if (o === "eight") {
    const take = Math.ceil(pot / 2);
    return { take, pot: Math.max(1, pot - take) };
  }
  if (o === "nine" || o === "ones") return { take: pot, pot: 1 };
  return { take: 0, pot };
}

/** Whose throw comes after `who`'s among `ids`, going round this way. */
export function after(ids: readonly string[], who: string, dir: 1 | -1): string {
  const i = ids.indexOf(who);
  if (i < 0) return ids[0] ?? "";
  return ids[(i + dir + ids.length) % ids.length];
}

/** A full glass is this many sips: what half of it comes to, said in sips, for a table drinking from its own glasses. */
export const SIPS = 6;
export const sipsOf = (amount: number) => Math.max(1, Math.round(amount * SIPS));

/** The words under a stamp, and its small second line: how much of the glass. */
export const NOTE: Record<"eight" | "nine" | "ones" | "over", ReturnType<typeof t>> = {
  eight: t("八，喝一半", "Eight: drink half"),
  nine: t("九，全喝", "Nine: drink it all"),
  ones: t("双一，点到你了", "Snake eyes: they picked you"),
  over: t("倒溢出来了，自己喝", "You spilled it, you drink it"),
};
/** With the table's own penalty, the shared glass is a pot of it. */
export const NOTE_CUSTOM: typeof NOTE = {
  eight: t("八，罚一半", "Eight: half the pot"),
  nine: t("九，全罚", "Nine: the whole pot"),
  ones: t("双一，点到你，全罚", "Snake eyes: they picked you for all of it"),
  over: t("装不下了，全罚你", "Too many: you take them all"),
};
/** What it comes to, under the stamp's big word: half of the glass, or all of it, and about how many sips. */
export const much = (o: "half" | "all", amount: number) => {
  const n = sipsOf(amount);
  return o === "half" ? t(`喝一半，约 ${n} 口`, `Half: about ${n} ${n === 1 ? "sip" : "sips"}`) : t(`全喝，约 ${n} 口`, `All of it: about ${n} ${n === 1 ? "sip" : "sips"}`);
};

type S = {
  turn: string;
  level: number;
  /** the pot, in times of the table's own penalty (drinking ignores it) */
  pot?: number;
  phase: DiceView["phase"];
  dice: [number, number];
  roll: number;
  rolledAt: number;
  outcome: DiceOutcome | null;
  /** which way round it goes, and whether the whole set of table rules is on (older rooms: both as before) */
  dir?: 1 | -1;
  full?: boolean;
  /** how many times in a row whoever has the dice has drunk: they throw again */
  again?: number;
  /** a pair with two at the table: they throw again as well */
  stays?: boolean;
  /** the pour under way: what the glass held, and since when */
  pour?: { from: number; at: number } | null;
  /** the last pour went over the rim */
  over?: boolean;
  /** whoever has the glass now, and how much of it they say is gone (hundredths) */
  drinks?: string;
  sipped?: number;
  /** how the dice left the hand, so that every screen sees the same throw */
  fling?: DiceFling | null;
  /** which turn this is, so a timer left over from the last one does nothing */
  n?: number;
  /** who sat here, in order, when this turn began: whoever comes after one who leaves */
  order?: string[];
};

/** A fresh throw for `who`. */
function start(s: S, who: string, api: Api, again = 0) {
  s.turn = who;
  s.phase = "roll";
  s.outcome = null;
  s.pour = null;
  s.over = false;
  s.drinks = undefined;
  s.sipped = undefined;
  s.again = again;
  s.stays = false;
  s.n = (s.n ?? 0) + 1;
  s.order = api.ids();
}

const way = (s: S) => s.dir ?? 1;

/** Whoever comes next this way round (turns pass over a phone that is away). */
const onward = (s: S, api: Api) => (way(s) === 1 ? api.next(s.turn) : api.prev(s.turn));

/** Nothing left to do this turn: the next throw comes by itself in a while (or at once, with a tap). */
function over(s: S, api: Api, ms: number) {
  s.phase = "result";
  api.timer("next", api.now + ms, s.n ?? 0);
}

/** The turn is done: whoever drank throws again (if their phone is still here), or on it goes. */
function onto(s: S, api: Api) {
  const again = s.again ?? 0;
  const here = api.online(s.turn) || !api.ids().some((id) => api.online(id));
  if ((again || s.stays) && api.has(s.turn) && here) return start(s, s.turn, api, again);
  start(s, onward(s, api), api);
}

/** The bottle is up again, the glass this full. */
function endPour(s: S, api: Api, to: { level?: number; add?: number }) {
  const from = s.level;
  const wait = s.pour ? 0 : 200;
  s.pour = null;
  if (api.customPenalty) {
    const pot = (s.pot ?? 1) + Math.max(1, to.add ?? 1);
    s.over = pot > POT_MAX;
    if (!s.over) {
      s.pot = pot;
      return over(s, api, POURED_MS);
    }
    api.penalty([s.turn], "full", NOTE_CUSTOM.over, { delay: SPILL_MS + wait, times: POT_MAX });
    s.pot = 1;
  } else {
    const level = Math.max(from + POUR_MIN, to.level ?? 0);
    s.over = spills(level);
    if (!s.over) {
      s.level = level;
      return over(s, api, POURED_MS);
    }
    api.penalty([s.turn], "full", NOTE.over, { delay: SPILL_MS + wait, much: much("all", 1), glass: [1, 0] });
    s.level = BASE;
  }
  // whoever drinks throws next
  s.drinks = s.turn;
  s.again = (s.again ?? 0) + 1;
  over(s, api, SPILL_MS + wait + PAID_MS);
}

/** `who` drinks the whole glass because of double ones, and has the dice next. */
function finish(s: S, api: Api, who: string, delay = 0) {
  const pot = potStep(s.pot ?? 1, "ones");
  api.penalty([who], "full", byPenalty(api, NOTE.ones, NOTE_CUSTOM.ones), { delay, times: api.customPenalty ? pot.take : undefined, much: much("all", s.level), glass: [s.level, 0] });
  s.pot = pot.pot;
  s.level = BASE;
  s.drinks = who;
  if (s.full !== false) {
    s.turn = who;
    s.again = 1;
  }
  over(s, api, delay + PAID_MS);
}

/** What a thrower's phone says about the throw: small whole numbers, so that every screen works out the same one. */
function flingOf(g: Record<string, unknown>, api: Api): DiceFling {
  const f: DiceFling = { x: intIn(g.x1, -100, 100) ?? 0, z: intIn(g.z1, -100, 100) ?? 0, seed: intIn(g.seed, 0, 0xffffff) ?? api.int(0xffffff) };
  const [a, b] = [intIn(g.fx, -100, 100), intIn(g.fz, -100, 100)];
  if (g.fx !== undefined && a !== null && b !== null) f.from = [a, b];
  return f;
}

export const dice: GameDef<S> = {
  id: "dice",
  min: 2,
  init(api) {
    const s: S = { turn: "", level: BASE, pot: 1, phase: "roll", dice: [5, 6], roll: 0, rolledAt: 0, outcome: null, dir: 1, full: true };
    start(s, api.ids()[0], api);
    return s;
  },

  act(s, pid, g, api) {
    const host = api.isHost(pid);
    const mine = pid === s.turn || host;
    switch (g.x) {
      case "roll": {
        if (s.phase !== "roll" || !mine) return;
        const full = s.full !== false;
        const a = 1 + api.int(6);
        const b = 1 + api.int(6);
        s.dice = [a, b];
        s.roll += 1;
        s.rolledAt = api.now;
        s.fling = flingOf(g as Record<string, unknown>, api);
        const o = outcomeOf(a, b, full);
        s.outcome = o;
        // (for the older pages, which play their own dice sounds)
        api.fx("dice", s.turn, [a, b]);
        const landed = ROLL_MS + LOOK_MS;
        const pot = potStep(s.pot ?? 1, o === "eight" || o === "nine" ? o : "safe");
        const times = api.customPenalty ? pot.take : undefined;
        switch (o) {
          case "safe":
            s.again = 0;
            return over(s, api, ROLL_MS + SAFE_MS);
          case "double": {
            const two = api.ids().length < 3;
            // (with two at the table the other way round is the same one: throw again instead)
            if (two) s.stays = true;
            else s.dir = way(s) === 1 ? -1 : 1;
            s.again = 0;
            return over(s, api, ROLL_MS + TURN_ROUND_MS);
          }
          case "seven":
            s.again = 0;
            if (!full) {
              s.level = Math.min(1, s.level + FIXED);
              s.pot = Math.min(POT_MAX, (s.pot ?? 1) + 1);
              return over(s, api, ROLL_MS + SAFE_MS);
            }
            s.phase = "pour";
            s.pour = null;
            api.timer("idle", api.now + ROLL_MS + POUR_IDLE_MS, s.n ?? 0);
            return;
          case "eight":
          case "nine": {
            const half = o === "eight";
            const left = half ? s.level / 2 : 0;
            api.penalty([s.turn], half ? "two" : "full", byPenalty(api, NOTE[o], NOTE_CUSTOM[o]), { delay: landed, times, much: much(half ? "half" : "all", s.level - left), glass: [s.level, left] });
            s.level = topped(left);
            s.pot = pot.pot;
            s.drinks = s.turn;
            s.again = full ? (s.again ?? 0) + 1 : 0;
            return over(s, api, landed + PAID_MS);
          }
          case "ones": {
            const others = api.ids().filter((id) => id !== s.turn);
            // (with one other at the table it can only be them)
            if (others.length === 1) return finish(s, api, others[0], landed);
            s.phase = "assign";
            return;
          }
        }
        return;
      }
      case "pour": {
        if (s.phase !== "pour" || !mine) return;
        if (g.on === true) {
          if (s.pour) return;
          s.pour = { from: s.level, at: api.now };
          api.clear("idle");
          // held for good: it runs over by itself
          const room = api.customPenalty ? (POT_MAX - (s.pot ?? 1)) * POT_MS + 200 : ((1.02 - s.level) / POUR_RATE) * 1000;
          api.timer("brim", api.now + Math.max(300, room) + 400, s.n ?? 0);
          return;
        }
        // The phone that pours says where it stopped: it is what everyone there saw. Not more than the
        // time allows (and a little for the line), so nobody can claim a drop.
        const held = s.pour ? api.now - s.pour.at : 0;
        api.clear("brim");
        api.clear("idle");
        const most = poured(s.level, held + 500);
        endPour(s, api, { level: Math.min(most, num(g.level, 0, 2) ?? 0), add: Math.min(dropped(held + 500), intIn(g.add, 1, POT_MAX + 1) ?? 1) });
        return;
      }
      case "assign": {
        const target = String(g.target ?? "");
        // (someone else: the one who threw it can't drink their own snake eyes)
        if (s.phase !== "assign" || !mine || !api.has(target) || target === s.turn) return;
        finish(s, api, target);
        return;
      }
      case "sip": {
        // whoever drinks says how far they have got and how they hold the glass: every other screen drinks
        // along (an event, a few a second: nothing here changes, nothing is sent again or stored)
        api.quiet();
        const k = intIn(g.k, 0, 100);
        if (s.phase !== "result" || pid !== s.drinks || k === null) return;
        api.fx("sip", pid, [k, intIn(g.tip, -180, 180) ?? 0]);
        if (k <= (s.sipped ?? -1)) return;
        s.sipped = k;
        api.timer("next", api.now + (k >= 100 ? GONE_MS : k > 0 ? SIP_MS : s.full !== false ? WAIT_MS : PAID_MS), s.n ?? 0);
        return;
      }
      case "next": {
        if (s.phase !== "result" || !mine) return;
        // (not over the dice still in the air)
        if (api.now < s.rolledAt + ROLL_MS) return;
        onto(s, api);
        return;
      }
      case "rules": {
        // the host's choice: the whole set, or just 7, 8 and 9
        if (!host || s.phase !== "roll") return;
        s.full = g.full !== false;
        if (!s.full) {
          s.dir = 1;
          s.again = 0;
        }
        return;
      }
      case "skip": {
        // (the turn the host meant to skip: a second tap, or one sent late, mustn't skip the next player too)
        if (!host || (g.at !== undefined && g.at !== `${s.phase}:${s.turn}`)) return;
        start(s, onward(s, api), api);
        return;
      }
    }
  },

  timer(s, key, d, api) {
    if (d !== undefined && d !== (s.n ?? 0)) return;
    if (key === "next" && s.phase === "result") onto(s, api);
    if (key === "idle" && s.phase === "pour" && !s.pour) endPour(s, api, { level: s.level + 0.12, add: 1 });
    if (key === "brim" && s.phase === "pour") endPour(s, api, { level: 1.1, add: POT_MAX });
  },

  leave(s, pid, api) {
    if (s.turn !== pid) return;
    // the dice go to whoever would have been next, not back to the first seat
    const round = s.order ?? [];
    let who = pid;
    for (let i = 0; i < round.length; i++) {
      who = after(round, who, way(s));
      if (api.has(who)) return start(s, who, api);
    }
    start(s, api.ids()[0] ?? "", api);
  },

  view(s, _pid, api): DiceView {
    return {
      id: "dice",
      turn: s.turn,
      level: s.level,
      pot: s.pot ?? 1,
      phase: s.phase,
      dice: s.dice,
      roll: s.roll,
      rolledAt: s.rolledAt,
      outcome: s.outcome,
      dir: way(s),
      full: s.full !== false,
      again: s.again ?? 0,
      pour: s.pour ?? null,
      over: !!s.over,
      fling: s.fling ?? null,
      next: s.phase === "result" && (s.again || s.stays) ? s.turn : onward(s, api),
    };
  },
};

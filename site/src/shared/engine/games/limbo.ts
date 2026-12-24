import type { LimboBar, LimboKind, LimboView } from "../../protocol";
import { t, type Api, type GameDef } from "../api";

/**
 * Limbo, with the phone as the judge. Hold the phone upright against your chest and lean
 * back until you reach the bar's angle, then hold it there. Each level the bar drops (the
 * angle grows). Miss it in time and you're out; and lean much further than the bar asks and you go
 * over backwards, out as well (the phone says so: `fail` with `fell`; the line is the phones',
 * src/party/limbo/measure.ts). The phone is the judge: a game starts only once every player's phone
 * has its motion sensor on, and a phone without one watches that game (`judge` stays as the host's
 * safety net; the app no longer shows it).
 *
 * Blind lean (盲仰): each round shows a target angle but not your own lean. Lean back to what
 * feels like it and hold still; the phone locks your angle. Whoever ends up furthest from the
 * target is out and drinks. It needs every player's motion sensor (no one can judge degrees by
 * eye), so phones without one watch that game; and since targets stay moderate, a few drinks in
 * it stays safe.
 *
 * Three variants of a bar, each picked before the game like blind lean:
 * - Hold steady (稳住): reach the bar's angle, then hold perfectly still. Any wobble starts the
 *   hold again, and every bar needs a longer hold.
 * - Moving bar (跟着动的杆): the bar floats up and down and you follow it, leaning further and
 *   coming back up. Lose it for more than a second and you're out. Its path is worked out from
 *   the bar's start time, so every phone shows it in the same place.
 * - Tilt through (歪着过): lean back to the bar's angle and tilt left or right as well. The side
 *   is random each bar.
 * Party (派对) picks one of classic and those three for each bar, at random, never the same twice
 * running. Blind lean isn't in the draw: it ranks players instead of passing or failing them.
 *
 * And for whoever is stiff, small or old (Steve, 2026-12-23): a bar of their own, two notches higher
 * than everybody else's at every bar (`easedAngle`). They pick it before the game, everyone sees it,
 * and it changes nothing else: the last one standing wins. (Not in blind lean, which has no bar.)
 */

export const LIMBO_ANGLES = [20, 30, 38, 45, 51, 56, 60, 64, 67, 70, 73, 76, 79, 82, 85, 88, 90];
/**
 * Hold steady and tilt through stop getting deeper here. Their lean is read off how near flat the
 * phone is whichever way it tips (sensors.ts `leanAndSide`), so 88 would ask for a phone within two
 * degrees of dead flat and 90 for one exactly flat, and that close to flat a sideways tilt is too
 * small to tell from the shake. They get harder their own way (a longer hold, a bigger tilt).
 */
export const POSE_DEEPEST = 82;
const poseOnly = (mode: string) => mode === "steady" || mode === "tilt";
/** Blind lean targets: moderate on purpose, the skill is the feel, not the depth. */
export const BLIND_TARGETS = [25, 30, 35, 40, 45, 50, 55, 60];

export type LimboMode = LimboKind | "party" | "blind";
/** Every way to play, in the order the pickers show them. */
export const LIMBO_MODES: LimboMode[] = ["classic", "steady", "moving", "tilt", "party", "blind"];
/** What party mode draws from, a new one each bar. */
export const PARTY_KINDS: LimboKind[] = ["classic", "steady", "moving", "tilt"];

/** Hold steady: the first bar's hold; each bar after it is this much longer, up to the most. */
const STEADY_FIRST_MS = 2000;
const STEADY_STEP_MS = 500;
const STEADY_MOST_MS = 6000;
/** Tilt through: how far to tilt sideways, bar by bar (after the last, it stays there). */
export const TILT_SIDES = [15, 18, 20, 22, 25];
/** Moving bar: it waits at its top this long, then sways down to the bar's angle and back up, twice. */
export const MOVE_LEAD_MS = 1500;
const MOVE_SWING = 20;
/**
 * Moving bar: within this many degrees of it you're with it; away from it for longer than LOST_MS,
 * you're out. Three seconds, because the player hears the bar rather than seeing it (the phone is
 * on their chest) and needs time to move after the cue: one second lost people before they could
 * react, and two was still too tight (Steve, 2026-11-12 and 11-19). The band stays 12 degrees: any
 * wider and the first bar's small sway never leaves it, so standing still would do.
 */
export const FOLLOW_DEG = 12;
export const LOST_MS = 3000;
/** Moving bar: the grace clock only runs once you've caught the bar (been with it once), or from this long in if you never do. */
export const CATCH_MS = 6000;
/** Moving bar: once it stops, this long for the phones to say how it went and for the host to judge. */
const MOVE_TAIL_MS = 5000;

type S = {
  phase: "ready" | "go" | "result" | "end";
  mode: LimboMode;
  /** the bar now: its variant and what it asks for (blind: a classic one) */
  bar: LimboBar;
  /** blind lean: this round's target, and each player's locked angle */
  target: number;
  locks: Record<string, number>;
  level: number;
  musicAt: number;
  startAt: number;
  endsAt: number;
  alive: string[];
  passed: string[];
  failed: string[];
  /** who, of the failed, went over backwards (a table saved before there was such a thing has none) */
  fell?: string[];
  out: string[];
  best: Record<string, number>;
  /** Moving bar: mean distance from the bar in degrees, to a hundredth (older phones send none; shown to a tenth). */
  gap?: Record<string, number>;
  /** everyone's lean right now, this bar (a few times a second from each phone; the TV and the others' stages lean with it) */
  leans: Record<string, number>;
  sensors: string[];
  /** the hairstyle each player picked for themselves (a number the phones know the meaning of); none: the seat's */
  looks?: Record<string, number>;
  /** whose own bar is two notches higher (`easedAngle`): each picks it for themselves before a game (a table saved before there was such a thing has none) */
  ease?: string[];
  winner: string | null;
};

const COUNT_MS = 3500;
/** The first bar's: three seconds more, for the phones to get from everyone's hands onto their chests. */
const FIRST_COUNT_MS = 6500;
const WINDOW_MS = 15_000;
const BETWEEN_MS = 7000;

/**
 * How far back to lean at this level (bar 1 is level 0) in a game of this mode: down the ladder to
 * 90, the phone flat, which is as far as it can read; a game of hold steady or of tilt through stops
 * at POSE_DEEPEST. (Party mode goes all the way down: past that depth it stops drawing those two.)
 */
export const limboAngle = (level: number, mode: string = "classic") => {
  const a = LIMBO_ANGLES[Math.min(level, LIMBO_ANGLES.length - 1)];
  return poseOnly(mode) ? Math.min(a, POSE_DEEPEST) : a;
};

/** How many notches higher somebody's own bar is, when they've picked that. */
export const EASE_NOTCHES = 2;
/**
 * Their first two bars, shallower than anyone else's: over what standing straight may read (10,
 * measure.ts STAND_FREE), so there is a lean in it, and close under where the next one starts.
 */
export const EASE_FIRST = [14, 17];

/**
 * The bar for somebody whose own is two notches higher: everyone's bar of two levels ago. Once the
 * bar is on the floor (`atFloor`) theirs stays where that puts it, two notches up from the floor.
 */
export const easedAngle = (level: number, mode: string = "classic") => {
  const floor = LIMBO_ANGLES.indexOf(limboAngle(LIMBO_ANGLES.length, mode));
  const l = Math.min(level, floor) - EASE_NOTCHES;
  return l < 0 ? EASE_FIRST[l + EASE_NOTCHES] : LIMBO_ANGLES[l];
};

/** The angle one player has to reach at this level. */
export const angleFor = (level: number, mode: string, eased: boolean) => (eased ? easedAngle(level, mode) : limboAngle(level, mode));

/** The bar as somebody with their own `angle` gets it: a moving one floats down to that angle and no further (and is never upright). The same one when there is nothing to change. */
export function barTo(bar: LimboBar, angle: number): LimboBar {
  const swing = Math.min(bar.swing, angle - 8);
  return bar.kind !== "moving" || swing === bar.swing ? bar : { ...bar, swing };
}

/**
 * Is the bar as low as this game's goes (Steve, 2026-12-04: it used to stop at 82 and three people
 * lay there passing it for ever)? From there on, a bar everyone gets under puts the slowest of them
 * out, so the game ends.
 */
export const atFloor = (level: number, mode: string = "classic") => limboAngle(level, mode) >= limboAngle(LIMBO_ANGLES.length, mode);

/** How far a blind lean ended from the target; no lock at all counts as the worst. */
export const blindError = (lock: number | undefined, target: number) => (lock === undefined ? 90 : Math.abs(lock - target));

/** A bar that asks for nothing but the lean. */
export const classicBar = (): LimboBar => ({ kind: "classic", hold: 0, side: 0, swing: 0, period: 0, moveMs: 0 });

/** Hold steady: how long this level's hold is. */
export const steadyMs = (level: number) => Math.min(STEADY_MOST_MS, STEADY_FIRST_MS + STEADY_STEP_MS * level);

/** A bar of this kind at this level; `int(n)` picks 0 to n-1 (which side a tilt goes). */
export function barFor(kind: LimboKind, level: number, int: (n: number) => number): LimboBar {
  const bar = { ...classicBar(), kind };
  if (kind === "steady") bar.hold = steadyMs(level);
  else if (kind === "tilt") bar.side = TILT_SIDES[Math.min(level, TILT_SIDES.length - 1)] * (int(2) ? 1 : -1);
  else if (kind === "moving") {
    // from a little way back (never upright) down to the level's angle; a bit quicker each bar
    bar.swing = Math.min(MOVE_SWING, limboAngle(level) - 8);
    bar.period = Math.max(3600, 6000 - 400 * level);
    bar.moveMs = MOVE_LEAD_MS + 2 * bar.period;
  }
  return bar;
}

/**
 * The next bar's variant: the mode's own, or in party mode a random one, never the one just played;
 * and at a `level` deeper than hold steady and tilt through go (POSE_DEEPEST), not those two, so a
 * party's bar never comes back up.
 */
export function kindFor(mode: LimboMode, last: LimboKind | null, int: (n: number) => number, level = 0): LimboKind {
  if (mode !== "party") return PARTY_KINDS.find((k) => k === mode) ?? "classic";
  const deep = limboAngle(level) > POSE_DEEPEST;
  const choices = PARTY_KINDS.filter((k) => k !== last && !(deep && poseOnly(k)));
  return choices[int(choices.length)];
}

/**
 * Moving bar: how far back the bar is `ms` after the start. It waits at its top (the bar's angle
 * less the swing), sways down to the bar's angle and back up once a period, and stops at the top.
 * Every phone works it out from the same start time, so they all show it in the same place.
 */
export function barAngleAt(angle: number, bar: LimboBar, ms: number) {
  if (bar.kind !== "moving" || bar.period <= 0) return angle;
  const t = Math.min(Math.max(0, ms - MOVE_LEAD_MS), bar.moveMs - MOVE_LEAD_MS);
  return angle - bar.swing + (bar.swing * (1 - Math.cos((2 * Math.PI * t) / bar.period))) / 2;
}

/** How long a bar stays open after the count-in: a longer hold gets longer; a moving bar, until it stops and the phones report. */
export function barWindowMs(bar: LimboBar) {
  return bar.kind === "moving" ? bar.moveMs + MOVE_TAIL_MS : WINDOW_MS + bar.hold;
}

/** The bar now (a table saved before there were variants has none: a classic one). */
const barOf = (s: S) => s.bar ?? classicBar();

/** The angle this player has to reach at the bar now. */
const angleOf = (s: S, pid: string) => angleFor(s.level, s.mode, !!s.ease?.includes(pid));

/** From when a pass counts: nobody has kept up with a moving bar until it stops. */
function passFrom(s: S) {
  const bar = barOf(s);
  return bar.kind === "moving" ? s.startAt + bar.moveMs - 400 : s.startAt - 400;
}

function startLevel(s: S, api: Api) {
  if (!s.musicAt) s.musicAt = api.now + 600;
  if (s.mode === "blind") {
    // a fresh target each round, never the same twice in a row
    const choices = BLIND_TARGETS.filter((a) => a !== s.target);
    s.target = choices[api.int(choices.length)];
    s.locks = {};
    s.bar = classicBar();
  } else s.bar = barFor(kindFor(s.mode, s.phase === "ready" ? null : barOf(s).kind, api.int, s.level), s.level, api.int);
  const first = s.phase === "ready";
  s.phase = "go";
  s.startAt = api.now + (first ? FIRST_COUNT_MS : COUNT_MS);
  s.endsAt = s.startAt + (s.mode === "blind" ? WINDOW_MS : barWindowMs(s.bar));
  s.passed = [];
  s.failed = [];
  s.fell = [];
  s.best = {};
  s.gap = {};
  s.leans = {};
  api.clear("next");
  api.timer("end", s.endsAt);
}

/**
 * How long a drink card for these players waits (ms). Every phone shows it, over the stage, so for
 * someone who went over backwards it waits until they have hit the floor (figure.ts: a teeter of
 * 0.22 s and a drop of 0.42 s, then the bounce and the dust) and the table has seen it.
 */
const cardAfter = (s: S, pids: string[]) => (pids.some((pid) => s.fell?.includes(pid)) ? 1500 : 600);

/** The line on a penalty for these players, who didn't get under: all of them over backwards, or not. */
const missed = (s: S, pids: string[]) => (pids.length && pids.every((pid) => s.fell?.includes(pid)) ? t("林波舞：仰过头，摔了", "Limbo: leaned too far and fell") : t("林波舞：没过去", "Limbo: didn't make it under"));

function settle(s: S, api: Api) {
  api.clear("end");
  const failed = s.alive.filter((pid) => !s.passed.includes(pid));
  s.failed = failed;
  s.phase = "result";
  if (failed.length && failed.length === s.alive.length) {
    // nobody made it: whoever came closest to their own bar wins (the same bar for everyone: the deepest lean)
    const tried = failed.filter((pid) => (s.best[pid] ?? 0) > 0);
    const short = (pid: string) => angleOf(s, pid) - (s.best[pid] ?? 0);
    if (!tried.length) {
      // and nobody leaned at all (no readings, nobody judged a pass): there's no closest, so
      // everyone takes the penalty and tries the same bar again, as on one phone (the first seat
      // used to win the game for nothing)
      api.penalty(failed, "sip", t("林波舞：谁都没过，这一杆再来", "Limbo: nobody made it, same bar again"), { delay: 600 });
      api.timer("next", api.now + BETWEEN_MS);
      return;
    }
    const least = Math.min(...tried.map(short));
    const winners = tried.filter((pid) => short(pid) === least);
    s.out.push(...failed.filter((pid) => !winners.includes(pid)));
    s.alive = winners;
    s.phase = "end";
    s.winner = winners[0] ?? null;
    const losers = failed.filter((pid) => !winners.includes(pid));
    if (losers.length) api.penalty(losers, "sip", missed(s, losers), { delay: cardAfter(s, losers) });
    api.won(winners);
    api.fx("win", s.winner ?? undefined);
    return;
  }
  if (failed.length) {
    s.alive = s.alive.filter((pid) => !failed.includes(pid));
    s.out.push(...failed);
    api.fx("out", failed[0]);
    api.penalty(failed, "sip", missed(s, failed), { delay: cardAfter(s, failed) });
  } else if (atFloor(s.level, s.mode) && s.alive.length > 1 && barOf(s).kind === "moving") {
    // Everyone kept up: compare control, once every phone has sent a measured gap.
    if (s.alive.every((pid) => s.gap?.[pid] !== undefined)) {
      const worst = Math.max(...s.alive.map((pid) => s.gap![pid]));
      const losers = s.alive.filter((pid) => s.gap![pid] === worst);
      if (losers.length < s.alive.length) {
        s.alive = s.alive.filter((pid) => !losers.includes(pid));
        s.out.push(...losers);
        api.fx("out", losers[0]);
        api.penalty(losers, "sip", t(`林波舞：杆子到底了，跟得最松（平均差 ${worst.toFixed(1)}°）的出局`, `Limbo: the bar's on the floor, the loosest follower is out (${worst.toFixed(1)}° off on average)`), { delay: 600 });
      } else api.fx("level");
    } else api.fx("level");
  } else if (atFloor(s.level, s.mode) && s.alive.length > 1) {
    // the bar can't go lower and everyone got under it: the last one under is out (`passed` is in
    // the order the phones reported; a moving bar's are all reported when it stops, so not there)
    const last = s.passed[s.passed.length - 1];
    s.alive = s.alive.filter((pid) => pid !== last);
    s.out.push(last);
    api.fx("out", last);
    api.penalty([last], "sip", t("林波舞：杆子到底了，最慢到位的出局", "Limbo: the bar's on the floor, the slowest under is out"), { delay: 600 });
  } else api.fx("level");
  if (s.alive.length <= 1 && s.out.length) {
    s.phase = "end";
    s.winner = s.alive[0] ?? null;
    api.won(s.alive);
    api.fx("win", s.winner ?? undefined);
    return;
  }
  s.level += 1;
  api.timer("next", api.now + BETWEEN_MS);
}

/** Blind lean: everyone's locked (or time is up). Furthest from the target is out and drinks. */
function settleBlind(s: S, api: Api) {
  api.clear("end");
  s.phase = "result";
  const err = (pid: string) => blindError(s.locks[pid], s.target);
  const worst = Math.max(...s.alive.map(err));
  const losers = s.alive.filter((pid) => err(pid) === worst);
  if (losers.length === s.alive.length) {
    // all exactly as far off: everyone drinks, and the same people go again at a new target
    api.penalty(losers, "sip", t(`盲仰：大家差得一样多（${worst}°）`, `Blind lean: all ${worst}° off`), { delay: 600 });
  } else {
    s.alive = s.alive.filter((pid) => !losers.includes(pid));
    s.out.push(...losers);
    api.fx("out", losers[0]);
    api.penalty(losers, "sip", t(`盲仰：差了 ${worst}°`, `Blind lean: ${worst}° off`), { delay: 600 });
  }
  if (s.alive.length <= 1) {
    s.phase = "end";
    s.winner = s.alive[0] ?? null;
    api.won(s.alive);
    api.fx("win", s.winner ?? undefined);
    return;
  }
  s.level += 1;
  api.timer("next", api.now + BETWEEN_MS);
}

function check(s: S, api: Api) {
  if (s.phase !== "go") return;
  if (s.mode === "blind") {
    if (s.alive.every((pid) => s.locks[pid] !== undefined)) settleBlind(s, api);
  } else if (s.alive.every((pid) => s.passed.includes(pid) || s.failed.includes(pid))) settle(s, api);
}

export const limbo: GameDef<S> = {
  id: "limbo",
  min: 2,
  init(api) {
    return { phase: "ready", mode: "classic", bar: classicBar(), target: 0, locks: {}, level: 0, musicAt: 0, startAt: 0, endsAt: 0, alive: api.ids(), passed: [], failed: [], fell: [], out: [], best: {}, gap: {}, leans: {}, sensors: [], winner: null };
  },

  act(s, pid, g, api) {
    const host = api.isHost(pid);
    const deg = Math.round(Math.max(0, Math.min(90, Number(g.deg) || 0)));
    switch (g.x) {
      case "mode": {
        if (!host || (s.phase !== "ready" && s.phase !== "end")) return;
        s.mode = LIMBO_MODES.find((m) => m === g.mode) ?? "classic";
        return;
      }
      case "go": {
        if (!host || (s.phase !== "ready" && s.phase !== "result")) return;
        if (s.phase === "ready") {
          // only phones with motion sensing on play (the phone is the judge); the others watch this game
          const players = s.alive.filter((pid) => s.sensors.includes(pid));
          if (players.length < 2) return;
          s.alive = players;
        }
        startLevel(s, api);
        return;
      }
      case "lock": {
        if (s.mode !== "blind" || s.phase !== "go" || !s.alive.includes(pid) || s.locks[pid] !== undefined || api.now < s.startAt - 400) return;
        s.locks[pid] = deg;
        check(s, api);
        return;
      }
      case "best": {
        // (once someone is under or out their bar is over: a deepest lean that turns up late doesn't undo a fall's 0)
        if (s.phase !== "go" || !s.alive.includes(pid) || s.passed.includes(pid) || s.failed.includes(pid)) return;
        s.best[pid] = Math.max(s.best[pid] ?? 0, deg);
        return;
      }
      case "lean": {
        // where they are right now, for the other stages: sent now, saved with the next change
        // (blind lean keeps everyone's angle to themselves)
        if (s.mode === "blind" || s.phase !== "go" || !s.alive.includes(pid)) return api.quiet();
        const d = Math.max(0, Math.min(90, Math.round(deg)));
        s.leans ??= {}; // (a table saved before leans existed)
        if (s.leans[pid] === d) return api.quiet();
        s.leans[pid] = d;
        api.light();
        return;
      }
      case "pass": {
        if (s.mode === "blind" || s.phase !== "go" || !s.alive.includes(pid) || s.passed.includes(pid) || s.failed.includes(pid) || api.now < passFrom(s)) return;
        s.passed.push(pid);
        s.best[pid] = Math.max(s.best[pid] ?? 0, deg || angleOf(s, pid));
        if (barOf(s).kind === "moving" && typeof g.gap === "number" && Number.isFinite(g.gap) && g.gap >= 0) {
          (s.gap ??= {})[pid] = Math.round(g.gap * 100) / 100;
        }
        check(s, api);
        return;
      }
      case "fail": {
        if (s.mode === "blind" || s.phase !== "go" || !s.alive.includes(pid) || s.passed.includes(pid) || s.failed.includes(pid)) return;
        s.failed.push(pid);
        if (g.fell) {
          // over backwards: a fall is nobody's deepest lean (when nobody gets under, whoever came closest
          // takes the bar, and that can't be somebody flat on their back)
          (s.fell ??= []).push(pid);
          s.best[pid] = 0;
        }
        // a moving bar lost: how deep it went while they were with it (the tiebreak)
        else if (deg) s.best[pid] = Math.max(s.best[pid] ?? 0, deg);
        check(s, api);
        return;
      }
      case "judge": {
        const target = String(g.pid ?? "");
        if (!host || s.mode === "blind" || s.phase !== "go" || !s.alive.includes(target)) return;
        if (g.ok && api.now < passFrom(s)) return;
        s.passed = s.passed.filter((p) => p !== target);
        s.failed = s.failed.filter((p) => p !== target);
        s.fell = s.fell?.filter((p) => p !== target);
        if (g.ok) {
          s.passed.push(target);
          s.best[target] = Math.max(s.best[target] ?? 0, angleOf(s, target));
        } else s.failed.push(target);
        check(s, api);
        return;
      }
      case "sensor": {
        if (g.on) {
          if (!s.sensors.includes(pid)) s.sensors.push(pid);
        } else s.sensors = s.sensors.filter((p) => p !== pid);
        return;
      }
      case "look": {
        const n = typeof g.n === "number" && Number.isInteger(g.n) ? g.n : -1;
        if (n < 0 || n > 63 || s.looks?.[pid] === n) return api.quiet();
        (s.looks ??= {})[pid] = n;
        return;
      }
      case "ease": {
        // their own bar two notches higher, or not: before a game only, so nobody's bar moves in the middle of one
        const on = g.on === true;
        const has = !!s.ease?.includes(pid);
        if (s.phase !== "ready" || has === on) return api.quiet();
        s.ease = on ? [...(s.ease ?? []), pid] : s.ease!.filter((p) => p !== pid);
        return;
      }
      case "again": {
        if (!host || s.phase !== "end") return;
        Object.assign(s, { phase: "ready", bar: classicBar(), level: 0, musicAt: 0, target: 0, locks: {}, alive: api.ids(), passed: [], failed: [], fell: [], out: [], best: {}, gap: {}, leans: {}, winner: null });
        return;
      }
    }
  },

  timer(s, key, _data, api) {
    if (key === "end" && s.phase === "go") (s.mode === "blind" ? settleBlind : settle)(s, api);
    else if (key === "next" && s.phase === "result") startLevel(s, api);
  },

  join(s, pid) {
    if (s.phase === "ready" && !s.alive.includes(pid)) s.alive.push(pid);
  },

  leave(s, pid, api) {
    s.alive = s.alive.filter((p) => p !== pid);
    s.sensors = s.sensors.filter((p) => p !== pid);
    s.passed = s.passed.filter((p) => p !== pid);
    s.failed = s.failed.filter((p) => p !== pid);
    s.fell = s.fell?.filter((p) => p !== pid);
    if (s.looks) delete s.looks[pid];
    s.ease = s.ease?.filter((p) => p !== pid);
    if (s.phase !== "ready" && s.phase !== "end" && s.alive.length <= 1 && s.out.length) {
      api.clear("end");
      api.clear("next");
      s.phase = "end";
      s.winner = s.alive[0] ?? null;
      return;
    }
    check(s, api);
  },

  view(s): LimboView {
    const blind = s.mode === "blind";
    return {
      id: "limbo",
      phase: s.phase,
      mode: s.mode ?? "classic",
      bar: barOf(s),
      // locked angles stay hidden until the round is over
      locked: blind ? Object.keys(s.locks) : [],
      locks: blind && s.phase !== "go" ? s.locks : {},
      level: s.level,
      angle: blind ? s.target || BLIND_TARGETS[0] : limboAngle(s.level, s.mode),
      musicAt: s.musicAt,
      startAt: s.startAt,
      endsAt: s.endsAt,
      alive: s.alive,
      passed: s.passed,
      failed: s.failed,
      fell: s.fell ?? [],
      out: s.out,
      best: s.best,
      gap: s.gap ?? {},
      leans: s.leans ?? {},
      sensors: s.sensors,
      looks: s.looks ?? {},
      ease: s.ease ?? [],
      winner: s.winner,
    };
  },
};

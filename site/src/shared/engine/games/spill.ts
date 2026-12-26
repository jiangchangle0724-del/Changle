import type { SpillView } from "../../protocol";
import { AWAY_MS, LEAD_MS, LONGEST, order, plan, type Fall, type RoundLog, type Stretch } from "../../spill/rules";
import { t, type Api, type GameDef } from "../api";

/**
 * 端稳了 · Don't Spill at a table: everyone's phone is a bowl of soup. Each phone judges itself
 * (party/spill/judge.ts) and tells the table only that it spilled, and when. The table keeps the
 * round's changes of gear, so every phone and the big screen change at the same moment, decides who
 * outlasted whom, and gives a phone that went away five seconds to come back.
 */

type Side = "red" | "clear";
type S = {
  phase: "ready" | "play" | "result" | "end";
  teams: boolean;
  sides: Record<string, Side>;
  /** phones that feel themselves move, and so may play */
  sensors: string[];
  round: number;
  musicAt: number;
  stretches: Stretch[];
  in: string[];
  fell: Fall[];
  /** phones away from the game, and when their five seconds are up */
  away: Record<string, number>;
  /** who has used their 上菜啦, and the last one */
  shook: string[];
  shake: { by: string; at: number } | null;
  log: RoundLog[];
  points: Record<string, number>;
  wins: Record<string, number>;
  nextAt: number;
};

/** the last bowl may have gone over a moment before the one that ended the round: its phone gets this long to say so */
const SETTLE_MS = 450;
const NEXT_MS = 14_000;
/** the splash and the golden bowl are seen before the stamp */
const SEEN_MS = 2600;
export const TEAMS_FROM = 6;
export const ROUNDS = 3;
const SIDES: Side[] = ["red", "clear"];

const seated = (s: S, api: Api) => api.ids().filter((p) => s.sensors.includes(p));
const up = (s: S) => s.in.filter((p) => !s.fell.some((f) => f.pid === p));
const sideUp = (s: S) => SIDES.filter((x) => up(s).some((p) => s.sides[p] === x));
const over = (s: S) => (s.teams ? sideUp(s).length <= 1 : up(s).length <= 1);

function deal(s: S, api: Api) {
  api.shuffle(api.ids()).forEach((p, i) => (s.sides[p] = SIDES[i % 2]));
}
function sit(s: S, pid: string, api: Api) {
  const n = (x: Side) => api.ids().filter((p) => p !== pid && s.sides[p] === x).length;
  s.sides[pid] = n("red") <= n("clear") ? "red" : "clear";
}

function start(s: S, api: Api) {
  api.clear("next");
  s.phase = "play";
  s.round += 1;
  s.in = seated(s, api);
  for (const p of s.in) if (!s.sides[p]) sit(s, p, api);
  s.fell = [];
  s.shook = [];
  s.shake = null;
  s.away = {};
  s.nextAt = 0;
  s.musicAt = api.now + LEAD_MS;
  s.stretches = plan(() => api.rand());
  api.timer("longest", s.musicAt + LONGEST);
  for (const p of s.in) if (!api.online(p)) gone(s, p, api);
}

/** A phone in the round is away: five seconds, and not before the music. */
function gone(s: S, pid: string, api: Api) {
  if (s.phase !== "play" || !up(s).includes(pid) || s.away[pid]) return;
  s.away[pid] = Math.max(api.now, s.musicAt) + AWAY_MS;
  api.timer(`away:${pid}`, s.away[pid]);
}
function back(s: S, pid: string, api: Api) {
  delete s.away[pid];
  api.clear(`away:${pid}`);
}

function spill(s: S, pid: string, at: number, api: Api) {
  if (s.phase !== "play" || !up(s).includes(pid)) return;
  s.fell.push({ pid, at: Math.max(0, Math.round(at - s.musicAt)) });
  back(s, pid, api);
  api.fx("out", pid);
  if (over(s)) api.timer("settle", api.now + SETTLE_MS);
}

function finish(s: S, api: Api) {
  if (s.phase !== "play") return;
  api.clear("settle");
  api.clear("longest");
  for (const p of Object.keys(s.away)) back(s, p, api);
  const line = order(s.in, s.fell);
  const last = up(s);
  // (everybody left at the end shares it; when the last two went over together, the one who held a moment longer)
  let winners = last.length ? last : line.slice(0, 1);
  if (s.teams) {
    const side = last.length ? sideUp(s) : [s.sides[line[0]]];
    winners = side.length === 1 ? s.in.filter((p) => s.sides[p] === side[0]) : [];
  }
  const ms = last.length ? Math.max(0, Math.min(LONGEST, api.now - s.musicAt)) : Math.max(0, ...s.fell.map((f) => f.at));
  s.log.push({ in: s.in, fell: s.fell, ms, winners });
  for (const p of s.in) {
    // a point for everyone you outlasted; for a team, one for the round
    s.points[p] = (s.points[p] ?? 0) + (s.teams ? (winners.includes(p) ? 1 : 0) : line.length - 1 - line.indexOf(p));
    if (winners.includes(p)) s.wins[p] = (s.wins[p] ?? 0) + 1;
  }
  const losers = s.teams ? (winners.length ? s.in.filter((p) => !winners.includes(p)) : []) : line.slice(-1).filter((p) => !winners.includes(p));
  if (losers.length) api.penalty(losers, "sip", s.teams ? t("端稳了：你们队全洒了", "Don't Spill: your whole team spilled") : t("端稳了：第一个洒的", "Don't Spill: first to spill"), { delay: SEEN_MS });
  const done = s.log.length >= ROUNDS || s.in.some((p) => (s.wins[p] ?? 0) >= 2);
  s.phase = done ? "end" : "result";
  if (done) {
    const w = champions(s);
    api.fx("win", w[0]);
    if (w.length) api.won(w);
  } else {
    api.fx("correct", winners[0]);
    s.nextAt = api.now + NEXT_MS;
    api.timer("next", s.nextAt);
  }
}

/** Two rounds won, or the most points after three; the same points: more rounds won, then both. */
function champions(s: S): string[] {
  const all = [...new Set(s.log.flatMap((r) => r.in))];
  const two = all.filter((p) => (s.wins[p] ?? 0) >= 2);
  if (two.length) return two;
  const score = (p: string) => (s.points[p] ?? 0) * 100 + (s.wins[p] ?? 0);
  const best = Math.max(0, ...all.map(score));
  return best ? all.filter((p) => score(p) === best) : [];
}

function fresh(s: S, api: Api) {
  for (const k of ["next", "settle", "longest"]) api.clear(k);
  for (const p of Object.keys(s.away)) back(s, p, api);
  Object.assign(s, { phase: "ready", round: 0, in: [], fell: [], shook: [], shake: null, log: [], points: {}, wins: {}, nextAt: 0, stretches: [] });
  if (s.teams && api.ids().length < TEAMS_FROM) s.teams = false;
}

export const spillGame: GameDef<S> = {
  id: "spill",
  min: 2,
  init(api) {
    const s: S = { phase: "ready", teams: false, sides: {}, sensors: [], round: 0, musicAt: 0, stretches: [], in: [], fell: [], away: {}, shook: [], shake: null, log: [], points: {}, wins: {}, nextAt: 0 };
    deal(s, api);
    return s;
  },
  act(s, pid, g, api) {
    const host = api.isHost(pid);
    switch (g.x) {
      case "sensor":
        if (g.on) {
          if (!s.sensors.includes(pid)) s.sensors.push(pid);
        } else s.sensors = s.sensors.filter((p) => p !== pid);
        return;
      case "teams":
        if (!host || s.phase !== "ready" || (g.on && api.ids().length < TEAMS_FROM)) return;
        s.teams = !!g.on;
        return;
      case "mix":
        if (host && s.phase === "ready") deal(s, api);
        return;
      case "side":
        if (s.phase === "ready" && (g.side === "red" || g.side === "clear")) s.sides[pid] = g.side;
        return;
      case "go": {
        if (!host || (s.phase !== "ready" && s.phase !== "result")) return;
        const who = seated(s, api);
        if (who.length < 2) return;
        // (a team nobody with a bowl is on)
        if (s.teams && SIDES.some((x) => !who.some((p) => s.sides[p] === x))) deal(s, api);
        if (s.teams && SIDES.some((x) => !who.some((p) => s.sides[p] === x))) return;
        start(s, api);
        return;
      }
      case "spill": {
        // when it happened, by the phone's idea of the table's clock: never later than now, nor long ago
        const at = typeof g.at === "number" && Number.isFinite(g.at) ? Math.min(api.now, Math.max(api.now - 3000, g.at)) : api.now;
        if (api.now >= s.musicAt && g.round === s.round) spill(s, pid, at, api);
        return;
      }
      case "away":
        if (g.on) gone(s, pid, api);
        else back(s, pid, api);
        return;
      case "shake":
        // 上菜啦: once a round, for whoever is out of it. It shakes the picture, never the judging
        if (s.phase !== "play" || api.now < s.musicAt || !api.has(pid) || up(s).includes(pid) || s.shook.includes(pid)) return;
        s.shook.push(pid);
        s.shake = { by: pid, at: api.now };
        return;
      case "again":
        if (host && s.phase === "end") fresh(s, api);
        return;
      case "stop":
        if (host && s.phase !== "ready") fresh(s, api);
        return;
    }
  },
  timer(s, key, _data, api) {
    if (key === "settle" || key === "longest") finish(s, api);
    else if (key.startsWith("away:")) {
      const pid = key.slice(5);
      if (s.away[pid]) spill(s, pid, api.now, api);
    } else if (key === "next" && s.phase === "result") {
      if (seated(s, api).filter((p) => api.online(p)).length >= 2) start(s, api);
      else s.nextAt = 0;
    }
  },
  presence(s, pid, on, api) {
    if (on) back(s, pid, api);
    else gone(s, pid, api);
  },
  join(s, pid, api) {
    sit(s, pid, api);
  },
  leave(s, pid, api) {
    s.sensors = s.sensors.filter((p) => p !== pid);
    spill(s, pid, api.now, api);
    // (a round still going has to know whose side they were on)
    if (s.phase === "ready") delete s.sides[pid];
    if (s.phase === "ready" && api.ids().length < TEAMS_FROM) s.teams = false;
  },
  view(s): SpillView {
    return {
      id: "spill",
      phase: s.phase,
      teams: s.teams,
      sides: s.sides,
      sensors: s.sensors,
      round: s.round,
      rounds: ROUNDS,
      musicAt: s.musicAt,
      stretches: s.stretches,
      in: s.in,
      fell: s.fell,
      away: s.away,
      shook: s.shook,
      shake: s.shake,
      log: s.log,
      points: s.points,
      wins: s.wins,
      champions: s.phase === "end" ? champions(s) : [],
      nextAt: s.nextAt,
    };
  },
};

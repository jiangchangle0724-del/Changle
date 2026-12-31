import type { TopoffView } from "../../protocol";
import { AWAY_MS, awards, COUNT_MS, ENDS, GLASS_IDS, GLASSES, LIMITS, other, runnerAt, SIDES, tripsOf, tub, winner, type End, type Glass, type Pose, type Side, type Trip } from "../../topoff/rules";
import { byPenalty, intIn, num, t, type Api, type GameDef } from "../api";

/**
 * 顶住了 · Top It Off at a table: two teams, a runner from each at a time (or one after the other), every phone the
 * glass on its owner's forehead. The phone judges itself (party/topoff/judge.ts) and tells the table what is left;
 * the table keeps the order, the clock and the two tubs. Nothing here is a secret.
 */
type Runner = { side: Side; pid: string; st: "place" | "set" | "run" | "done"; left: number };
type S = {
  phase: "ready" | "place" | "run" | "result" | "end";
  glass: Glass;
  pose: Pose;
  limit: number;
  /** a runner from each team at once, or one after the other */
  both: boolean;
  teams: Record<Side, string[]>;
  first: Side;
  /** trips a team makes, and which heat this is (from 0) */
  trips: number;
  heat: number;
  up: Runner[];
  goAt: number;
  away: Record<string, number>;
  log: (Trip & { heat: number })[];
  nextAt: number;
};

/** the phone counts down for itself; the table's word has to reach it first */
const LEAD_MS = COUNT_MS + 700;
/** pouring it out, after the last second */
const TAIL_MS = 11_000;
const NEXT_MS = 12_000;
/** what is left is written down each time this much more has gone (shares of a glass) */
const STEP = 0.02;
const SEEN_MS = 3200;

const heats = (s: S) => s.trips * (s.both ? 1 : 2);

function deal(s: S, api: Api) {
  s.teams = { pink: [], mint: [] };
  api.shuffle(api.ids()).forEach((p, i) => s.teams[SIDES[i % 2]].push(p));
}
const sideOf = (s: S, pid: string): Side | null => SIDES.find((x) => s.teams[x].includes(pid)) ?? null;
function sit(s: S, pid: string, side?: Side) {
  for (const x of SIDES) s.teams[x] = s.teams[x].filter((p) => p !== pid);
  s.teams[side ?? (s.teams.pink.length <= s.teams.mint.length ? "pink" : "mint")].push(pid);
}

/** Who carries in this heat. */
function runners(s: S, heat: number): Runner[] {
  const who = (side: Side, i: number): Runner[] => {
    const pid = runnerAt(s.teams[side], i);
    return pid ? [{ side, pid, st: "place", left: 1 }] : [];
  };
  if (s.both) return SIDES.flatMap((x) => who(x, heat));
  return who(heat % 2 ? other(s.first) : s.first, heat >> 1);
}

function call(s: S, api: Api) {
  still(s, api);
  s.log = s.log.filter((x) => x.heat !== s.heat);
  s.phase = "place";
  s.up = runners(s, s.heat);
  s.goAt = 0;
  s.nextAt = 0;
  if (!s.up.length) finish(s, api);
}
function still(s: S, api: Api) {
  for (const k of ["go", "late", "next"]) api.clear(k);
  for (const p of Object.keys(s.away)) back(s, p, api);
}
function gone(s: S, pid: string, api: Api) {
  if (s.phase !== "run" || s.away[pid] || !s.up.some((r) => r.pid === pid && r.st === "run")) return;
  s.away[pid] = api.now + AWAY_MS;
  api.timer(`away:${pid}`, s.away[pid]);
}
function back(s: S, pid: string, api: Api) {
  delete s.away[pid];
  api.clear(`away:${pid}`);
}

function done(s: S, r: Runner, end: End, ml: number, ms: number, api: Api) {
  if (r.st === "done") return;
  const got = end === "home" ? Math.max(0, Math.min(GLASSES[s.glass].ml, Math.round(ml))) : 0;
  r.st = "done";
  r.left = got / GLASSES[s.glass].ml;
  back(s, r.pid, api);
  s.log.push({ side: r.side, pid: r.pid, ml: got, ms: Math.max(0, Math.min(s.limit * 1000 + TAIL_MS, Math.round(ms))), end, heat: s.heat });
  api.fx(end === "home" ? "correct" : "out", r.pid);
  if (s.up.every((x) => x.st === "done")) rest(s, api);
}
function rest(s: S, api: Api) {
  still(s, api);
  if (s.heat + 1 >= heats(s)) return finish(s, api);
  s.phase = "result";
  s.nextAt = api.now + NEXT_MS;
  api.timer("next", s.nextAt);
}
function finish(s: S, api: Api) {
  still(s, api);
  s.phase = "end";
  s.up = [];
  const w = winner(s.log);
  if (!w) return;
  const here = (side: Side) => s.teams[side].filter((p) => api.has(p));
  api.fx("win", here(w)[0]);
  if (here(w).length) api.won(here(w));
  if (here(other(w)).length) api.penalty(here(other(w)), "sip", byPenalty(api, t("顶住了：你们的桶浅，一人一口", "Top It Off: your tub came up short, a sip each"), t("顶住了：你们的桶浅，全队受罚", "Top It Off: your tub came up short, the whole team pays")), { delay: SEEN_MS });
}

function fresh(s: S, api: Api) {
  still(s, api);
  Object.assign(s, { phase: "ready", heat: 0, trips: 0, up: [], log: [], goAt: 0, nextAt: 0 });
}

export const topoffGame: GameDef<S> = {
  id: "topoff",
  min: 2,
  init(api) {
    const s: S = { phase: "ready", glass: "large", pose: "lie", limit: 60, both: true, teams: { pink: [], mint: [] }, first: api.int(2) ? "pink" : "mint", trips: 0, heat: 0, up: [], goAt: 0, away: {}, log: [], nextAt: 0 };
    deal(s, api);
    return s;
  },
  act(s, pid, g, api) {
    const host = api.isHost(pid);
    const mine = s.up.find((r) => r.pid === pid && r.st !== "done");
    switch (g.x) {
      case "set":
        if (!host || s.phase !== "ready") return;
        if (GLASS_IDS.includes(g.glass as Glass)) s.glass = g.glass as Glass;
        if (g.pose === "lie" || g.pose === "sit") s.pose = g.pose;
        if ((LIMITS as readonly unknown[]).includes(g.limit)) s.limit = g.limit as number;
        if (typeof g.both === "boolean") s.both = g.both;
        return;
      case "mix":
        if (host && s.phase === "ready") deal(s, api);
        return;
      case "side":
        if (s.phase === "ready" && api.has(pid) && (g.side === "pink" || g.side === "mint")) sit(s, pid, g.side);
        return;
      case "go":
        if (!host || s.phase !== "ready" || api.ids().length < 2) return;
        if (SIDES.some((x) => !s.teams[x].length)) deal(s, api);
        s.trips = tripsOf([s.teams.pink.length, s.teams.mint.length]);
        s.heat = 0;
        s.log = [];
        call(s, api);
        return;
      case "settle": {
        if (s.phase !== "place" || !mine) return;
        mine.st = g.on ? "set" : "place";
        if (s.up.every((r) => r.st !== "place")) {
          s.goAt = api.now + LEAD_MS;
          api.timer("go", s.goAt);
        } else {
          s.goAt = 0;
          api.clear("go");
        }
        return;
      }
      case "w": {
        // how they hold their glass and what is left in it, several times a second, for the others to watch: an event
        // to every screen, and nothing stored. The table itself keeps up in steps, for whoever comes in the middle
        const left = num(g.left, 0, 1);
        if (!mine || left === null) return api.quiet();
        const [x, y, near] = Array.isArray(g.at) ? [num(g.at[0], -1, 1), num(g.at[1], -1, 1), num(g.at[2], 0, 1)] : [null, null, null];
        if (x !== null && y !== null) api.fx("lean", pid, [x, y, left, near ?? 0, g.home ? 1 : 0]);
        if (s.phase !== "run" || Math.abs(mine.left - left) < STEP) return api.quiet();
        mine.left = left;
        return api.light();
      }
      case "end": {
        if (s.phase !== "run" || !mine || g.heat !== s.heat || !ENDS.includes(g.end as End)) return;
        done(s, mine, g.end as End, intIn(g.ml, 0, GLASSES[s.glass].ml) ?? 0, intIn(g.ms, 0, 600_000) ?? 0, api);
        return;
      }
      case "away":
        if (g.on) gone(s, pid, api);
        else back(s, pid, api);
        return;
      case "foul": {
        // 扶了: from the other team, or the host. While they carry it, and until the next pair lies down
        if (!SIDES.includes(g.side as Side) || !(host || sideOf(s, pid) === other(g.side as Side))) return;
        if (s.phase === "run") {
          const r = s.up.find((x) => x.side === g.side && x.st === "run");
          if (r) done(s, r, "hand", 0, api.now - s.goAt, api);
        } else if (s.phase === "result") {
          const trip = s.log.find((x) => x.heat === s.heat && x.side === g.side && x.end === "home");
          if (trip) Object.assign(trip, { end: "hand", ml: 0 });
        }
        return;
      }
      case "skip":
        if (!host || (s.phase !== "place" && s.phase !== "run")) return;
        for (const r of s.up) if (r.st === "place" || r.st === "run") done(s, r, "away", 0, 0, api);
        // (whoever lay ready alone goes now)
        if (s.phase === "place" && s.up.some((r) => r.st === "set")) {
          s.goAt = api.now + LEAD_MS;
          api.timer("go", s.goAt);
        }
        return;
      case "redo":
        if (!host || s.phase === "ready" || s.phase === "end") return;
        call(s, api);
        return;
      case "next":
        if (!host || s.phase !== "result") return;
        s.heat += 1;
        call(s, api);
        return;
      case "again":
        if (host && s.phase === "end") {
          s.first = other(s.first);
          fresh(s, api);
        }
        return;
      case "stop":
        if (host && s.phase !== "ready") fresh(s, api);
        return;
    }
  },
  timer(s, key, _data, api) {
    if (key === "go" && s.phase === "place") {
      s.phase = "run";
      for (const r of s.up) if (r.st === "set") r.st = "run";
      api.timer("late", s.goAt + s.limit * 1000 + TAIL_MS);
      for (const r of s.up) if (r.st === "run" && !api.online(r.pid)) gone(s, r.pid, api);
    } else if (key === "late" && s.phase === "run") {
      for (const r of [...s.up]) if (r.st === "run") done(s, r, "late", 0, s.limit * 1000, api);
    } else if (key === "next" && s.phase === "result") {
      s.heat += 1;
      call(s, api);
    } else if (key.startsWith("away:")) {
      const r = s.up.find((x) => x.pid === key.slice(5) && x.st === "run");
      if (r && s.away[r.pid]) done(s, r, "away", 0, api.now - s.goAt, api);
    }
  },
  presence(s, pid, on, api) {
    if (on) back(s, pid, api);
    else gone(s, pid, api);
  },
  join(s, pid) {
    sit(s, pid);
  },
  leave(s, pid, api) {
    for (const x of SIDES) s.teams[x] = s.teams[x].filter((p) => p !== pid);
    if (s.phase === "ready" || s.phase === "end") return;
    if (SIDES.some((x) => !s.teams[x].length)) return finish(s, api);
    const r = s.up.find((x) => x.pid === pid && x.st !== "done");
    if (r && s.phase === "run") done(s, r, "away", 0, api.now - s.goAt, api);
    // (not off the mat yet: the next of the team lies down instead)
    else if (r) call(s, api);
  },
  view(s): TopoffView {
    return {
      id: "topoff",
      phase: s.phase,
      glass: s.glass,
      pose: s.pose,
      limit: s.limit,
      both: s.both,
      teams: s.teams,
      heat: s.heat,
      heats: heats(s),
      trips: s.trips,
      up: s.up,
      next: s.phase === "result" ? runners(s, s.heat + 1).map((r) => ({ side: r.side, pid: r.pid })) : [],
      goAt: s.goAt,
      away: s.away,
      log: s.log,
      tubs: { pink: tub(s.log, "pink"), mint: tub(s.log, "mint") },
      winner: s.phase === "end" ? winner(s.log) : null,
      awards: s.phase === "end" ? awards(s.log, GLASSES[s.glass].ml) : null,
      nextAt: s.nextAt,
    };
  },
};

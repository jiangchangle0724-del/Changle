import { AWAY_MS, DECK, LEAD_MS, LINE_MS, LINES, LONGEST, order, ROUNDS, VOTE_MS, type Fall, type RoundLog } from "../../crack/rules";
import type { CrackView } from "../../protocol";
import { t, type Api, type GameDef } from "../api";

/**
 * 憋住别笑 · Don't Crack at a table: everyone's own phone watches its owner's face (party/crack/judge.ts) and tells the
 * table only that they laughed. No picture and no reading of anybody's face comes here. The table shows everyone the
 * same line at the same moment, and when a phone isn't sure, everybody else says whether that was a laugh. Someone
 * without a camera can play too: the people beside them are the camera.
 */

type S = {
  phase: "ready" | "play" | "result" | "end";
  /** who is playing, and what watches them: their phone's camera, or everybody's eyes */
  how: Record<string, "cam" | "eyes">;
  round: number;
  startAt: number;
  /** while the table makes up its mind the round's clock stands still, since then */
  pausedAt: number | null;
  /** this round's lines, by their place in the deck; and every one this table has had */
  lines: number[];
  had: number[];
  in: string[];
  fell: Fall[];
  away: Record<string, number>;
  review: { pid: string; by: string | null; votes: Record<string, boolean>; until: number } | null;
  /** who has already pointed at whom in this round for nothing */
  cried: string[];
  log: RoundLog[];
  points: Record<string, number>;
  wins: Record<string, number>;
  nextAt: number;
};

/** another phone may have seen a laugh a moment before the one that ended the round */
const SETTLE_MS = 450;
const NEXT_MS = 14_000;
const SEEN_MS = 2600;

const ready = (s: S, api: Api) => api.ids().filter((p) => s.how[p]);
const up = (s: S) => s.in.filter((p) => !s.fell.some((f) => f.pid === p));
const msOf = (s: S, api: Api) => Math.max(0, Math.min(LONGEST, Math.round((s.pausedAt ?? api.now) - s.startAt)));

function start(s: S, api: Api) {
  api.clear("next");
  s.phase = "play";
  s.round += 1;
  s.in = ready(s, api);
  s.fell = [];
  s.cried = [];
  s.away = {};
  s.review = null;
  s.pausedAt = null;
  s.nextAt = 0;
  s.startAt = api.now + LEAD_MS;
  const all = Array.from({ length: DECK }, (_, i) => i);
  if (all.filter((i) => !s.had.includes(i)).length < LINES) s.had = [];
  s.lines = api.shuffle(all.filter((i) => !s.had.includes(i))).slice(0, LINES);
  api.timer("longest", s.startAt + LONGEST);
  for (const p of s.in) if (!api.online(p)) gone(s, p, api);
}

/** A phone in the round is away: five seconds to come back, and not before the round has begun. */
function gone(s: S, pid: string, api: Api) {
  if (s.phase !== "play" || !up(s).includes(pid) || s.away[pid]) return;
  s.away[pid] = Math.max(api.now, s.startAt) + AWAY_MS;
  api.timer(`away:${pid}`, s.away[pid]);
}
function back(s: S, pid: string, api: Api) {
  delete s.away[pid];
  api.clear(`away:${pid}`);
}

function crack(s: S, pid: string, api: Api) {
  if (s.phase !== "play" || !up(s).includes(pid)) return;
  const at = msOf(s, api);
  s.fell.push({ pid, at, line: Math.min(LINES - 1, Math.floor(at / LINE_MS)) });
  back(s, pid, api);
  api.fx("out", pid);
  if (s.review?.pid === pid) resume(s, api);
  if (up(s).length <= 1) api.timer("settle", api.now + SETTLE_MS);
}

function ask(s: S, pid: string, by: string | null, api: Api) {
  s.review = { pid, by, votes: by ? { [by]: true } : {}, until: api.now + VOTE_MS };
  s.pausedAt = api.now;
  api.clear("longest");
  api.timer("vote", s.review.until);
  count(s, api);
}
/** the round goes on from where it stood */
function resume(s: S, api: Api) {
  if (s.pausedAt !== null) s.startAt += api.now - s.pausedAt;
  s.pausedAt = null;
  s.review = null;
  api.clear("vote");
  api.timer("longest", s.startAt + LONGEST);
}
/** Once everybody who is here has said, or the time is up. A tie is no laugh. */
function count(s: S, api: Api, now = false) {
  const r = s.review;
  if (!r) return;
  const jury = api.ids().filter((p) => p !== r.pid && api.online(p));
  if (!now && jury.some((p) => r.votes[p] === undefined)) return;
  const said = Object.values(r.votes);
  const yes = said.filter(Boolean).length;
  if (yes > said.length - yes) return crack(s, r.pid, api);
  if (r.by) s.cried.push(`${r.by}>${r.pid}`);
  resume(s, api);
}

function finish(s: S, api: Api) {
  if (s.phase !== "play") return;
  for (const k of ["settle", "longest", "vote"]) api.clear(k);
  for (const p of Object.keys(s.away)) back(s, p, api);
  const line = order(s.in, s.fell);
  const last = up(s);
  const ms = last.length > 1 ? LONGEST : Math.max(0, ...s.fell.map((f) => f.at));
  const winners = last.length ? last : line.slice(0, 1);
  s.review = null;
  s.pausedAt = null;
  s.log.push({ in: s.in, fell: s.fell, ms, lines: s.lines, winners });
  s.had.push(...s.lines.slice(0, Math.floor(ms / LINE_MS) + 1));
  for (const p of s.in) {
    // a point for everyone who laughed before you
    const mine = s.fell.find((f) => f.pid === p)?.at ?? Infinity;
    s.points[p] = (s.points[p] ?? 0) + s.fell.filter((f) => f.pid !== p && f.at < mine).length;
    if (winners.includes(p)) s.wins[p] = (s.wins[p] ?? 0) + 1;
  }
  const first = s.fell.length ? line.slice(-1).filter((p) => !winners.includes(p)) : [];
  if (first.length) api.penalty(first, "sip", t("憋住别笑：第一个笑的", "Don't Crack: first to laugh"), { delay: SEEN_MS });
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
  for (const k of ["next", "settle", "longest", "vote"]) api.clear(k);
  for (const p of Object.keys(s.away)) back(s, p, api);
  Object.assign(s, { phase: "ready", round: 0, pausedAt: null, lines: [], in: [], fell: [], review: null, cried: [], log: [], points: {}, wins: {}, nextAt: 0 });
}

export const crackGame: GameDef<S> = {
  id: "crack",
  min: 2,
  init: () => ({ phase: "ready", how: {}, round: 0, startAt: 0, pausedAt: null, lines: [], had: [], in: [], fell: [], away: {}, review: null, cried: [], log: [], points: {}, wins: {}, nextAt: 0 }),
  act(s, pid, g, api) {
    const host = api.isHost(pid);
    switch (g.x) {
      case "ready":
        if (g.how === "cam" || g.how === "eyes") s.how[pid] = g.how;
        else delete s.how[pid];
        return;
      case "go":
        if (host && (s.phase === "ready" || s.phase === "result") && ready(s, api).length >= 2) start(s, api);
        return;
      case "crack":
        if (s.phase !== "play" || g.round !== s.round || api.now < s.startAt || !up(s).includes(pid)) return;
        if (g.sure) crack(s, pid, api);
        else if (!s.review) ask(s, pid, null, api);
        return;
      case "point": {
        // somebody nobody's camera is watching: whoever saw them laugh says so
        const who = typeof g.pid === "string" ? g.pid : "";
        if (s.phase !== "play" || s.review || api.now < s.startAt || !api.has(pid) || who === pid || s.how[who] !== "eyes" || !up(s).includes(who) || s.cried.includes(`${pid}>${who}`)) return;
        ask(s, who, pid, api);
        return;
      }
      case "vote":
        if (!s.review || !api.has(pid) || s.review.pid === pid) return;
        s.review.votes[pid] = !!g.yes;
        count(s, api);
        return;
      case "away":
        if (g.on) gone(s, pid, api);
        else back(s, pid, api);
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
    else if (key === "vote") count(s, api, true);
    else if (key.startsWith("away:")) {
      const pid = key.slice(5);
      if (s.away[pid]) crack(s, pid, api);
    } else if (key === "next" && s.phase === "result") {
      if (ready(s, api).filter((p) => api.online(p)).length >= 2) start(s, api);
      else s.nextAt = 0;
    }
  },
  presence(s, pid, on, api) {
    if (on) back(s, pid, api);
    else gone(s, pid, api);
    count(s, api);
  },
  leave(s, pid, api) {
    delete s.how[pid];
    crack(s, pid, api);
    count(s, api);
  },
  view(s): CrackView {
    return {
      id: "crack",
      phase: s.phase,
      how: s.how,
      round: s.round,
      rounds: ROUNDS,
      startAt: s.startAt,
      pausedAt: s.pausedAt,
      lines: s.lines,
      in: s.in,
      fell: s.fell,
      away: s.away,
      review: s.review,
      cried: s.cried,
      log: s.log,
      points: s.points,
      wins: s.wins,
      champions: s.phase === "end" ? champions(s) : [],
      nextAt: s.nextAt,
    };
  },
};

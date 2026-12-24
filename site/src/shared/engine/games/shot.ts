import type { ShotView } from "../../protocol";
import { SHOT_POSES } from "../../shot/poses";
import { awards, LEARN_MS, losers, move, PICS, randomLine, scoreOf, SHOOT_MS, split, SQUAD_MAX, squadsFor, standings, type Mark, type Pic, type Spot, type Turn } from "../../shot/rules";
import { byPenalty, t, type Api, type GameDef } from "../api";

/**
 * 追着镜头跑 · In the Shot at a table (the rules are shared/shot/rules.ts, as on one phone). The others set the line on
 * their own phones, and one of them has the camera. Its pictures never come here, only how many it has taken and
 * who was in them; the squad that is up isn't told what they are being given until they are shown.
 */
type S = {
  squads: string[][];
  rounds: number;
  still: boolean;
  phase: ShotView["phase"];
  line: Spot[];
  /** whose phone is the camera */
  cam: string | null;
  until: number;
  snaps: number;
  marks: Pic[] | null;
  turns: Turn[];
};
/** the phone with the camera has gone quiet: people judge */
const LATE_MS = 12_000;
const NEXT_MS = 15_000;
const SEEN_MS = 2600;

const up = (s: S) => s.turns.length % s.squads.length;
const isUp = (s: S, pid: string) => s.squads[up(s)]?.includes(pid) ?? false;
function still(s: S, api: Api) {
  for (const k of ["shoot", "late", "next"]) api.clear(k);
  s.until = 0;
}
function arrange(s: S, api: Api) {
  still(s, api);
  s.phase = "arrange";
  s.cam = null;
  s.snaps = 0;
  s.marks = null;
  s.line = randomLine(
    s.squads[up(s)].filter((p) => api.has(p)),
    (n) => api.int(n),
    s.turns.flatMap((x) => x.line.map((l) => l.pose)),
  );
}
function ready(s: S, api: Api, squads = s.squads.length) {
  still(s, api);
  Object.assign(s, { phase: "ready", line: [], cam: null, snaps: 0, marks: null, turns: [] } satisfies Partial<S>);
  s.squads = split(api.ids(), squads, (n) => api.int(n));
}
const unsure = (s: S): Pic[] => Array.from({ length: PICS }, () => s.line.map((): Mark => ({ seen: true, ok: true, sure: false })));
function judge(s: S, api: Api) {
  still(s, api);
  s.phase = "judge";
  s.marks ??= unsure(s);
}
/** What a phone says about three pictures, if it can be read as that. */
function readMarks(x: unknown, n: number): Pic[] | null {
  if (!Array.isArray(x) || x.length !== PICS) return null;
  const out: Pic[] = [];
  for (const p of x) {
    if (!Array.isArray(p) || p.length !== n) return null;
    out.push(p.map((m: Partial<Mark> | null) => ({ seen: m?.seen === true, ok: m?.seen === true && m.ok === true, sure: m?.sure === true })));
  }
  return out;
}

export const shotGame: GameDef<S> = {
  id: "shot",
  min: 4,
  init(api) {
    const s: S = { squads: [], rounds: 1, still: false, phase: "ready", line: [], cam: null, until: 0, snaps: 0, marks: null, turns: [] };
    ready(s, api, 2);
    return s;
  },
  act(s, pid, g, api) {
    const host = api.isHost(pid);
    const rival = api.has(pid) && !isUp(s, pid);
    switch (g.x) {
      case "set":
        if (!host || s.phase !== "ready") return;
        if (g.rounds === 1 || g.rounds === 2 || g.rounds === 3) s.rounds = g.rounds;
        if (typeof g.still === "boolean") s.still = g.still;
        if (g.squads === 2 || g.squads === 3 || g.squads === 4) ready(s, api, g.squads);
        return;
      case "mix":
        if (host && s.phase === "ready") ready(s, api);
        return;
      case "go":
        if (!host || s.phase !== "ready" || api.ids().length < 4) return;
        if (s.squads.some((q) => !q.length)) ready(s, api);
        arrange(s, api);
        return;
      case "pose": {
        const [i, k] = [g.i as number, g.pose as number];
        if (s.phase === "arrange" && rival && s.line[i] && Number.isInteger(k) && SHOT_POSES[k]) s.line[i] = { ...s.line[i], pose: k };
        return;
      }
      case "move": {
        const i = s.line.findIndex((l) => l.pid === g.pid);
        if (s.phase === "arrange" && rival && i >= 0 && (g.by === 1 || g.by === -1)) s.line = move(s.line, i, g.by);
        return;
      }
      case "random":
        if (s.phase === "arrange" && rival) arrange(s, api);
        return;
      // (its camera is on already, or it has said it will do without)
      case "show":
        if (s.phase !== "arrange" || !rival || !s.line.length) return;
        s.cam = pid;
        s.phase = "learn";
        s.until = api.now + LEARN_MS;
        api.timer("shoot", s.until);
        return;
      case "snap":
        if (s.phase === "shoot" && s.cam === pid && s.snaps < PICS) s.snaps++;
        return;
      case "shot":
        if (s.phase === "shoot" && s.cam === pid) judge(s, api);
        return;
      // stopped half-way, or the phone lost its pictures: the same line again
      case "back":
        if ((s.phase !== "learn" && s.phase !== "shoot") || (s.cam !== pid && !host)) return;
        still(s, api);
        s.phase = "arrange";
        s.cam = null;
        s.snaps = 0;
        return;
      case "marks":
        if (s.phase === "judge" && (s.cam === pid || (host && !(s.cam && api.online(s.cam))))) s.marks = readMarks(g.marks, s.line.length) ?? s.marks;
        return;
      case "ok": {
        if (s.phase !== "judge" || (s.cam !== pid && !host)) return;
        const pics = s.marks ?? unsure(s);
        s.turns = [...s.turns, { squad: up(s), line: s.line, pics, score: scoreOf(pics) }];
        if (s.turns.length >= s.squads.length * s.rounds) {
          s.phase = "end";
          const table = standings(s.squads, s.turns);
          const low = losers(table);
          const here = (k: number) => s.squads[k].filter((p) => api.has(p));
          if (low.length) {
            const top = here(table[0].squad);
            api.fx("win", top[0]);
            if (top.length) api.won(top);
            const pay = low.flatMap(here);
            if (pay.length) api.penalty(pay, "sip", byPenalty(api, t("追着镜头跑：镜头追丢了，一人一口", "In the Shot: the camera got away, a sip each"), t("追着镜头跑：镜头追丢了，全队受罚", "In the Shot: the camera got away, the whole squad pays")), { delay: SEEN_MS });
          }
          return;
        }
        s.phase = "board";
        s.until = api.now + NEXT_MS;
        api.timer("next", s.until);
        return;
      }
      case "next":
        if (host && s.phase === "board") arrange(s, api);
        return;
      case "again":
        if (host && s.phase === "end") {
          s.turns = [];
          if (s.squads.some((q) => !q.length)) ready(s, api);
          arrange(s, api);
        }
        return;
      case "stop":
        if (host && s.phase !== "ready") ready(s, api);
        return;
    }
  },
  timer(s, key, _data, api) {
    if (key === "shoot" && s.phase === "learn") {
      s.phase = "shoot";
      s.until = api.now + SHOOT_MS;
      api.timer("late", s.until + LATE_MS);
    } else if (key === "late" && s.phase === "shoot") judge(s, api);
    else if (key === "next" && s.phase === "board") arrange(s, api);
  },
  // into the smallest squad; with every squad full they help the others set the line until the next game
  join(s, pid, api) {
    if (s.phase === "ready") return ready(s, api);
    const small = [...s.squads].sort((a, b) => a.length - b.length)[0];
    if (small.length < SQUAD_MAX) small.push(pid);
  },
  leave(s, pid, api) {
    s.squads = s.squads.map((q) => q.filter((p) => p !== pid));
    if (s.phase === "ready") return ready(s, api);
    if (s.phase === "end") return;
    if (s.squads.some((q) => !q.length)) return ready(s, api);
    if (s.cam === pid && (s.phase === "learn" || s.phase === "shoot")) return arrange(s, api);
    if (s.phase === "arrange" || s.phase === "learn") {
      s.line = s.line.filter((l) => l.pid !== pid);
      if (!s.line.length) arrange(s, api);
    }
  },
  view(s, pid, api): ShotView {
    const over = s.phase === "end";
    // (the ones who are up, and the big screen they can see, learn it when they're shown)
    const hide = s.phase === "arrange" && (!api.has(pid) || isUp(s, pid));
    return {
      id: "shot",
      squads: s.squads,
      range: squadsFor(api.ids().length),
      rounds: s.rounds,
      still: s.still,
      phase: s.phase,
      up: over || s.phase === "ready" ? 0 : s.phase === "board" ? s.turns[s.turns.length - 1].squad : up(s),
      line: hide || s.phase === "ready" ? null : s.line,
      cam: s.cam,
      until: s.until,
      snaps: s.snaps,
      marks: s.phase === "judge" ? s.marks : null,
      turns: s.turns,
      table: standings(s.squads, s.turns),
      awards: over ? awards(s.turns) : null,
    };
  },
};

/**
 * 国王游戏 · a turn of another game, at an online table (the orders: data/kingPlay.ts). It's the real game: its own
 * rules (draw.ts, tune.ts), for one word or three songs, played by the ones in it and run by the king, kept inside
 * the king's round. No laps, no podium, nobody's record of the night: only how it came out goes back to the king's
 * game, and what that costs is the order's to say (shared/kingPlay.ts).
 */
import { DRAW_WORDS } from "../../../data/drawGuess";
import type { Play } from "../../../data/kingKit";
import { BACK_MS, drawn, NEXT_MS, raced, SONGS } from "../../kingPlay";
import type { DrawView, GameAction, KingPlayed, TuneView } from "../../protocol";
import type { Api, GameDef } from "../api";
import { draw } from "./draw";
import { tune } from "./tune";

const GAMES = { draw: draw as GameDef<unknown>, tune: tune as GameDef<unknown> };
/** Their clocks: they run under names of their own beside the king's, and stop when the turn's over. */
const CLOCKS = { draw: ["draw", "hint1", "hint2", "back"], tune: ["listen", "answer", "whose", "next"] } as const;

/** The little this has to know of what those two keep. */
type Drawing = { drawer: string; phase: DrawView["phase"]; word: number | null; solved: string[]; left?: string | null; alone?: boolean; decks: Record<1 | 2 | 3, number[]>; choices?: number[] };
type Naming = { phase: TuneView["phase"]; picked?: boolean; pool: string; quiz: boolean; total: number; scores: Record<string, number>; played: number[]; log?: { id: number; pts: Record<string, number> }[] };

/** What has been drawn and played tonight: not again. */
export type Had = { words: number[]; songs: number[] };

export type Turn = {
  at: number;
  rule: Play;
  /** the ones called, in that order (a name twice when a number's holder was called twice over), and all who are in it */
  called: string[];
  who: string[];
  all?: boolean;
  /** that game's own state, while it's on */
  s: unknown;
  /** a drawing that's done goes back to the court by itself, then */
  back?: number;
  over?: KingPlayed;
};

/** What the other game gets to work with: the ones in it are the table, the king runs it, and its clocks and stamps stay in here. */
function within(t: Turn, runs: (pid: string) => boolean, api: Api): Api {
  const ids = () => api.ids().filter((id) => t.who.includes(id));
  const only = (among?: string[]) => (among ? among.filter((id) => t.who.includes(id)) : ids());
  return {
    ...api,
    ids,
    has: (pid) => t.who.includes(pid) && api.has(pid),
    isHost: runs,
    next: (after, among) => api.next(after, only(among)),
    prev: (before, among) => api.prev(before, only(among)),
    // (a wrong title is a sip, there as here; what losing costs is the order's)
    penalty: (who, kind, note, opts) => {
      if (t.rule.game === "tune" && kind === "sip") api.penalty(who, kind, note, opts);
    },
    won: () => {},
    timer: (key, at, data) => api.timer(`p:${key}`, key === "next" ? Math.min(at, api.now + NEXT_MS) : at, data),
    clear: (key) => api.clear(`p:${key}`),
  };
}

/** It starts: `called`, the ones the order called who are still up for it, in that order; `who`, everyone in it (crew). */
export function begin(rule: Play, { called, who, all }: { called: string[]; who: string[]; all?: boolean }, had: Had, runner: string, runs: (pid: string) => boolean, api: Api): Turn {
  const t: Turn = { at: api.now, rule, called, who, ...(all ? { all: true } : {}), s: null };
  const sub = within(t, runs, api);
  api.resetStrokes();
  if (rule.game === "draw") {
    const s = draw.init(sub) as unknown as Drawing;
    s.drawer = called[0];
    for (const i of s.choices ?? []) s.decks[DRAW_WORDS[i].d as 1 | 2 | 3].push(i);
    s.choices = ([1, 2, 3] as const).map((d) => {
      const fresh = s.decks[d].filter((i) => !had.words.includes(i));
      if (fresh.length) s.decks[d] = fresh;
      return s.decks[d].pop()!;
    });
    t.s = s;
    return t;
  }
  const s = tune.init(sub) as unknown as Naming;
  Object.assign(s, { picked: true, pool: `#${rule.rec ?? "hits"}`, quiz: who.length < 2, total: SONGS, played: [...had.songs] });
  t.s = s;
  tune.act(t.s as never, runner, { x: "go" }, sub);
  return t;
}

/** Somebody in it does something. True when that was the end of it. */
export function play(t: Turn, pid: string, g: GameAction, had: Had, runs: (pid: string) => boolean, api: Api): boolean {
  if (!t.s || typeof g?.x !== "string") return false;
  // (传画, 你画我猜's other way to play, takes a table and ten minutes: not in the court)
  if (g.x === "way") return false;
  // (on from the answer: to the next one drawing there, back to the court here)
  if (t.rule.game === "draw" && g.x === "next") {
    const s = t.s as Drawing;
    if (s.phase !== "result" || (pid !== t.called[0] && !runs(pid))) return false;
    end(t, had, api);
    return true;
  }
  GAMES[t.rule.game].act(t.s, pid, g, within(t, runs, api));
  return ended(t, had, api);
}

export function tick(t: Turn, key: string, data: unknown, had: Had, runs: (pid: string) => boolean, api: Api): boolean {
  if (!t.s) return false;
  if (key === "back") {
    end(t, had, api);
    return true;
  }
  GAMES[t.rule.game].timer?.(t.s, key, data, within(t, runs, api));
  return ended(t, had, api);
}

/** Someone's seat is gone. Whoever was drawing: it's over, and doesn't count (unless they had just finished). */
export function gone(t: Turn, pid: string, had: Had, runs: (pid: string) => boolean, api: Api): boolean {
  if (!t.s || !t.who.includes(pid)) return false;
  if (t.rule.game === "draw" && pid === t.called[0]) {
    end(t, had, api, (t.s as Drawing).phase !== "result");
    return true;
  }
  GAMES[t.rule.game].leave?.(t.s, pid, within(t, runs, api));
  // (a race with one left in it is nobody's race)
  if (t.rule.game === "tune" && t.who.length > 1 && api.ids().filter((id) => t.who.includes(id)).length < 2) {
    end(t, had, api, true);
    return true;
  }
  return ended(t, had, api);
}

function ended(t: Turn, had: Had, api: Api): boolean {
  if (t.rule.game === "draw") {
    // (the word is out: a good look at it, and then back)
    if ((t.s as Drawing).phase === "result" && !t.back) api.timer("p:back", (t.back = api.now + BACK_MS));
    return false;
  }
  if ((t.s as Naming).phase !== "end") return false;
  end(t, had, api);
  return true;
}

/** It's over: how it came out, and the other game goes back in its box. */
export function end(t: Turn, had: Had, api: Api, off = false) {
  if (!t.s) return;
  for (const key of CLOCKS[t.rule.game]) api.clear(`p:${key}`);
  if (t.rule.game === "draw") {
    const s = t.s as Drawing;
    const w = s.word === null ? null : DRAW_WORDS[s.word];
    if (s.word !== null) had.words = [...had.words, s.word].slice(-200);
    // (nobody left to guess: nobody's fault)
    const word = w ? { word: { zh: w.zh, en: w.en } } : {};
    const here = (ids: readonly string[]) => ids.filter((id) => api.has(id));
    t.over = off || s.phase !== "result" || s.left || s.alone ? { win: [], lose: [], off: true, ...word } : { ...drawn(t.rule, here(t.called), here(s.solved)), ...word };
  } else {
    const s = t.s as Naming;
    had.songs = [...new Set([...had.songs, ...(s.log ?? []).map((r) => r.id)])].slice(-200);
    const who = api.ids().filter((id) => t.who.includes(id));
    t.over = off || !who.length ? { win: [], lose: [], off: true } : raced(who, s.scores, { all: t.all, named: (s.log ?? []).filter((r) => (r.pts[who[0]] ?? 0) > 0).length });
  }
  t.s = null;
}

/** That game as this phone sees it (the ones who aren't in it look on). */
export function seen(t: Turn, pid: string, runs: (pid: string) => boolean, api: Api): DrawView | TuneView | null {
  return t.s ? { ...(GAMES[t.rule.game].view(t.s, pid, within(t, runs, api)) as DrawView | TuneView), once: true } : null;
}

export const mayDraw = (t: Turn | null | undefined, pid: string) => !!t?.s && t.rule.game === "draw" && !!draw.canStroke?.(t.s as never, pid);

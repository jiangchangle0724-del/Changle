import { pkStyle } from "../../data/dramaKit";
import { INNOCENT } from "../../data/dramaScriptIds";
import type { RoleScript } from "../../data/dramaScripts";
import { GENERIC_BEATS } from "../../data/dramaTips";
import type { T } from "../../i18n";
import { cueAt, type CueKind } from "../../shared/dramaCue";
import type { DramaView } from "../../shared/protocol";
import { roleGuide, roleScript, sceneGuide, sceneScript } from "./book";

/*
 * 跟读: what each cue of the act on now says (`shared/dramaCue.ts` has how an act is cut up; the
 * rules only keep the number). Worked out on every screen from the scene's own script, so the
 * actor's phone, the others' and the big screen all have the same line at the same moment.
 */

export type LiveCue = {
  kind: CueKind;
  i: number;
  n: number;
  /** since when, on the table's clock */
  at: number;
  /** when its words start: after the slate on the first, after the twist on the twist's */
  starts: number;
  /** the twist has the stage until then (0: none on this cue) */
  twistUntil: number;
  /** past the last cue: the stage is free */
  free: boolean;
  /** the story's step, 0 to 3 */
  step: number;
  /** whose turn it is (null: everyone's) and who is after them */
  who: string | null;
  next: string | null;
  /** the line, and the question thrown after it */
  say: T | null;
  ask: T | null;
  /** who the question is for (null: anyone) */
  to: string | null;
  /** what happens in this step */
  beat: T | null;
  /** the thing the actor keeps doing all the way through; in a duel, how the style is played */
  trait: T | null;
};

type V = Pick<DramaView, "mode" | "scene" | "cast" | "classic" | "read" | "pk" | "cue"> & { twist?: T | null; voice?: boolean };

/** The slate claps and the curtain opens before the first line. */
const SLATE_MS = 2600;
/** A breath before every other line. */
const BREATH_MS = 250;
/**
 * 剧情反转 has the stage until everyone has read it, or the narrator has said it: the sting, 「剧情反转！」, then
 * the twist, in whichever language takes longer. A built-in scene's comes with the cue (`hold`: as long as its
 * recording); this is for one written at the table, which the browser's own voice reads. The same on every screen.
 */
export const twistMs = (t: T, told: boolean) =>
  told ? Math.min(15_000, Math.max(6000, 3300 + Math.max(Array.from(t.zh).length * 206, t.en.length * 65))) : Math.min(9000, Math.max(5000, 1800 + Array.from(t.zh).length * 175));

/** How long the twist of the act on now has the stage. */
const heldFor = (v: Pick<V, "cue" | "twist" | "voice">) => (v.twist ? (v.voice !== false && v.cue?.hold) || twistMs(v.twist, v.voice !== false) : 0);

/**
 * When the music turns into its second piece, on the table's clock (0: not yet): as the twist has been told, or as a
 * famous scene gets to its third step.
 */
export const turnOf = (v: Pick<V, "cue" | "twist" | "voice">): number => (v.cue?.turned ? v.cue.turned + Math.max(300, heldFor(v) - 450) : 0);

/** The lines haven't reached this phone yet (`book.ts`). */
const LATE: T = { zh: "（台词还在路上，先用自己的话说）", en: "(Your line is on its way: use your own words for now)" };

/** The four steps of the scene (or famous scene) on now. */
export function beatsOf(v: Pick<DramaView, "scene" | "classic">): T[] {
  return v.classic ? v.classic.beats : v.scene ? (v.scene.lines?.beats ?? sceneGuide(v.scene.id)?.beats ?? GENERIC_BEATS) : [];
}

/** What the actor in the cast's place `j` has been given to say: written with the scene, or in the script book. */
export const scriptAt = (v: Pick<DramaView, "scene" | "cast">, j: number): RoleScript | undefined => v.scene?.lines?.roles[j] ?? roleScript(v.scene?.id, v.cast[j]?.role);

/**
 * Who a question is thrown at: the role it calls by name, whole (大孙子，……) or short (舅舅，…… for
 * 接电话的舅舅); with two on stage, the other one. Null: nobody in particular (你们俩，……).
 */
export function askedOf(ask: T, cast: V["cast"], from: string): string | null {
  const others = cast.filter((c) => c.pid !== from);
  if (others.length === 1) return others[0].pid;
  const named = others.filter((c) => ask.zh.includes(c.role.zh)).sort((a, b) => ask.zh.indexOf(a.role.zh) - ask.zh.indexOf(b.role.zh))[0];
  if (named) return named.pid;
  const call = /^(?:（[^）]*）)?([^，。！？…：]{2,5})[，！]/.exec(ask.zh)?.[1];
  const short = call ? others.filter((c) => c.role.zh.includes(call.replace(/的$/, ""))) : [];
  return short.length === 1 ? short[0].pid : null;
}

/** Cue `i` of the act on now (one past the last is the free stage). */
export function cueOf(v: V, i: number): LiveCue | null {
  const c = v.cue;
  if (!c || !v.cast.length) return null;
  const { kind, n, at } = c;
  const free = i >= n;
  const { step, who } = cueAt(kind, Math.min(i, n - 1), v.cast.length);
  const beats = beatsOf(v);
  const pid = free || who === null ? null : (v.cast[who]?.pid ?? null);
  const after = i + 1 < n ? cueAt(kind, i + 1, v.cast.length).who : null;
  const hold = !free && c.twist !== null && i === c.twist ? heldFor(v) : 0;
  const base: LiveCue = { kind, i, n, at, starts: at + (hold || (i === 0 ? SLATE_MS : BREATH_MS)), twistUntil: hold ? at + hold : 0, free, step, who: pid, next: after === null ? null : (v.cast[after]?.pid ?? null), say: null, ask: null, to: null, beat: beats[step] ?? null, trait: null };
  if (free) return base;
  const me = who === null ? null : v.cast[who];
  if (kind === "read") return { ...base, say: v.read?.lines[i] ?? null };
  if (kind === "turn") return { ...base, say: v.pk?.line ?? null, trait: me ? (pkStyle(me.role)?.how ?? null) : null };
  if (kind === "line" && me) {
    const script = scriptAt(v, who ?? 0);
    const st = script?.steps[step];
    if (!script || !st) return { ...base, say: LATE };
    // alone on stage: the line, then the question, a cue each
    if (v.cast.length === 1) return { ...base, say: i % 2 ? st.ask : st.say, trait: script.trait };
    return { ...base, say: st.say, ask: st.ask, to: (st.to !== undefined && v.cast[st.to]?.pid !== me.pid ? v.cast[st.to]?.pid : null) ?? askedOf(st.ask, v.cast, me.pid), trait: script.trait };
  }
  return base;
}

/** The cue the act is on. */
export const liveCue = (v: V): LiveCue | null => (v.cue ? cueOf(v, v.cue.i) : null);

/** Someone's next turn after the one on now, to have a look at while the others talk. */
export function nextTurn(v: V, pid: string): LiveCue | null {
  if (!v.cue) return null;
  for (let i = v.cue.i + 1; i < v.cue.n; i++) {
    const c = cueOf(v, i);
    if (c?.who === pid) return c;
  }
  return null;
}

/**
 * What else to slip in at this step, on the actor's own phone only: the culprit's (in a monologue, the
 * actor's, who has the real secret), or everyone else's, in the same box.
 */
export function extraAt(v: Pick<DramaView, "scene" | "options">, step: number, culprit: boolean): T | null {
  const list = (culprit || !!v.options) && v.scene ? (v.scene.lines?.culprit ?? sceneScript(v.scene.id)?.culprit ?? []) : INNOCENT;
  return list[step - 1] ?? null;
}

/** The line a role opens with, for a scene in the actors' own words. */
export const opener = (v: Pick<DramaView, "scene">, role: T): T | null => roleGuide(v.scene?.id, role)?.first ?? null;

/* ------------------------------------------------------------------ the pace of reading aloud */

/** A piece of a line: a character (a word, in English) with how long it takes to say, or a direction in brackets. */
export type Bit = { s: string; ms: number; dir?: boolean };

const ZH_MS = 205;
/** the breath a mark of punctuation takes */
const PAUSE: Record<string, number> = { "，": 170, "、": 120, "：": 170, "；": 220, "。": 380, "！": 340, "？": 360, "…": 220, ",": 170, ".": 340, "!": 320, "?": 340, ":": 170, ";": 200 };
const DIRECTION = /（[^）]*）|\([^)]*\)/g;

/** How long a cue's words take to say, the question included. */
export function spokenMs(c: LiveCue, zh: boolean): number {
  const ms = (x: T | null) => (x ? bitsMs(bitsOf(zh ? x.zh : x.en, zh)) : 0);
  return ms(c.say) + (c.ask ? ASK_GAP_MS + ms(c.ask) : 0);
}
/** Between a line and the question after it. */
export const ASK_GAP_MS = 250;

/** A line cut up for the karaoke sweep, at an easy reading pace. */
export function bitsOf(text: string, zh: boolean): Bit[] {
  const out: Bit[] = [];
  const speech = (s: string) => {
    if (zh) for (const ch of Array.from(s)) out.push({ s: ch, ms: PAUSE[ch] ?? (/\s/.test(ch) ? 0 : /[a-z0-9]/i.test(ch) ? 90 : ZH_MS) });
    else
      for (const w of s.match(/\S+\s*|\s+/g) ?? []) {
        const word = w.trim();
        out.push({ s: w, ms: word ? Math.max(170, word.replace(/[^\p{L}\p{N}]/gu, "").length * 62) + (PAUSE[word.slice(-1)] ?? 0) : 0 });
      }
  };
  let from = 0;
  for (const m of text.matchAll(DIRECTION)) {
    speech(text.slice(from, m.index));
    out.push({ s: m[0], ms: 650, dir: true });
    from = m.index + m[0].length;
  }
  speech(text.slice(from));
  return out;
}

export const bitsMs = (bits: Bit[]) => bits.reduce((n, b) => n + b.ms, 0);

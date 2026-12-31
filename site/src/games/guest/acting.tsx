import { Clapperboard } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import type { Heat } from "../../data/truthDare";
import { PLAYS, type Guest } from "../../data/truthGuests";
import { scriptOf, type PlayScript } from "../../data/truthPlays";
import type { Lang, T } from "../../i18n";
import { AV_COLORS } from "../../lib/people";
import { confetti } from "../../lib/confetti";
import { reduced } from "../../lib/motion";
import { sfx } from "../../lib/sfx";
import { bitsOf, type LiveCue } from "../../party/drama/cues";
import { ktvMs } from "../../party/drama/Ktv";
import { HEARD_FACE } from "../../party/drama/moods";
import { Backdrop, Cast, Curtain, dressIn, stageOf, type Actor } from "../../party/drama/parts";
import type { Mood } from "../../party/drama/puppetArt";
import { hit, lookOf, useFoley, useStaging, type Look } from "../../party/drama/scape";
import { useDramaMusic } from "../../party/drama/score";
import { dramaSfx } from "../../party/drama/sound";
import type { DramaView, SeatView } from "../../shared/protocol";
import type { GuestPerson } from "./GuestStage";
import "../../styles/drama.css";
import "../../party/drama/act.css";

/*
 * 戏精大赏 for a dare: what the phone that plays a piece and the big screen have in common. The set, the puppets in their costumes, the
 * curtain, the light and all that is heard are that game's own (party/drama/); it is handed one of the pieces of data/truthPlays.ts, written
 * down the way it knows a scene (`DramaView`), so nothing of it is made twice.
 */

type Acting = Extract<Guest, { game: "act" }>;
/** title: the curtain is down; play: line by line; bow: it's over */
export type PlayStep = "title" | "play" | "bow";
/** Where the play is: `at`, since when (ms, on the clock of whoever asks: `now`). */
export type PlayAt = { step: PlayStep; line: number; at: number };
/** Whoever is on stage: a player, or only 对面的人 where nobody knows who that is. */
export type Onstage = GuestPerson | { id: ""; name: string };

const NOBODY: T = { zh: "", en: "" };
/** the slate claps and the curtain opens before the first line; a breath before the others */
export const OPEN_MS = 2300;
const BREATH_MS = 200;
/** what somebody is told to do takes longer than its words (`bitsOf` gives them a moment each) */
const DOING_MS = 1100;
/** a person acting is slower than one reading */
const PACE = 0.86;
/** 演完了: the applause, before the card is back */
export const BOW_MS = 5200;

export const playOf = (guest: Guest) => PLAYS[(guest as Acting).play];
export function useScript(guest: Guest, heat: Heat, seed: number): PlayScript {
  const id = (guest as Acting).play;
  return useMemo(() => scriptOf(id, heat, seed)!, [id, heat, seed]);
}
/** One person has all the words, and no other line is waited for: it goes on by itself. */
export const byItself = (guest: Guest) => !playOf(guest).two && (guest as Acting).play !== "faces";
/** How long a line is given when it goes on by itself. */
export const lineMs = (say: T, zh: boolean) => {
  const text = zh ? say.zh : say.en;
  return ktvMs(text, zh) / PACE + bitsOf(text, zh).filter((b) => b.dir).length * DOING_MS + 1000;
};

/** A seat for the puppet to have: a table's own, or one made up for a name on one phone. */
const seatFor = (p: Onstage, i: number, seats: readonly SeatView[] | undefined): SeatView => seats?.find((s) => s.id === p.id) ?? { id: p.id || `tg-${i}`, name: p.name, on: true, ...("color" in p && AV_COLORS.includes(p.color) ? { c: AV_COLORS.indexOf(p.color) } : {}), ...("hat" in p ? { h: p.hat } : {}) };

export type Playing = { v: DramaView; cue: LiveCue | null; actors: Actor[]; look: Look | null; moods: Record<string, Mood>; talking: boolean; who: number | null };

/** The play as 戏精大赏 sees one, and everything heard of it where `plays`. */
export function usePlay({ guest, script, cast, seats, where, seed, lang, plays, now }: { guest: Guest; script: PlayScript; cast: Onstage[]; seats?: readonly SeatView[]; where: PlayAt; seed: number; lang: Lang; plays: boolean; now: () => number }): Playing {
  const zh = lang === "zh";
  const play = playOf(guest);
  const id = (guest as Acting).play;
  const n = script.lines.length;
  const { step } = where;
  const i = Math.min(where.line, n - 1);
  const line = script.lines[i];
  const began = useRef(0);
  if (step === "title") began.current = 0;
  else if (!began.current) began.current = where.at;
  /** the joke: when they got to it, and with it the music's second half */
  const turned = useRef(0);
  if (step === "title" || i < script.turn) turned.current = 0;
  else if (!turned.current) turned.current = where.at;

  const pids = cast.map((p, k) => p.id || `tg-${k}`);
  const key = pids.join();
  const v = useMemo<DramaView>(() => {
    const pk = play.set === "pk";
    const roles = script.roles.map((_, k) => ({ trait: NOBODY, steps: script.lines.filter((l) => l.by === k).map((l) => ({ say: l.say, ask: NOBODY })) }));
    return {
      id: "drama",
      phase: "brief",
      mode: pk ? "pk" : "show",
      level: "all",
      diff: "starter",
      pen: "drink",
      scape: true,
      round: seed % 9973,
      total: 1,
      scene: pk ? null : { id: `tg-${id}`, kind: play.set.startsWith("palace") ? "palace" : "show", title: play.name, setup: NOBODY, ask: NOBODY, culprit: NOBODY, art: play.set, lines: { beats: [], roles, culprit: [] } },
      cast: script.roles.map((r, k) => ({ pid: pids[k] ?? `tg-${k}`, role: r.name, brief: NOBODY, ...(r.dress ? { dress: r.dress } : {}) })),
      pk: pk ? { line: script.lines[0].say, styles: {} } : null,
      me: null,
      ready: [],
      endsAt: 0,
      actMs: 0,
      twistAt: 0,
      twist: null,
      voted: [],
      myVote: null,
      result: null,
    } as unknown as DramaView;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, seed, script, key]);
  const live: DramaView = { ...v, phase: step === "title" ? "brief" : "act", endsAt: began.current, cue: step === "title" ? null : { kind: "line", n, i, at: where.at, twist: null, ...(turned.current ? { turned: turned.current } : {}) } };
  const cue: LiveCue | null =
    step === "title"
      ? null
      : {
          kind: "line",
          i,
          n,
          at: where.at,
          starts: where.at + (i ? BREATH_MS : OPEN_MS),
          twistUntil: 0,
          free: step === "bow",
          step: Math.min(3, Math.floor((i / n) * 4)),
          who: step === "bow" ? null : (pids[line.by] ?? null),
          next: script.lines[i + 1] ? (pids[script.lines[i + 1].by] ?? null) : null,
          say: line.say,
          ask: null,
          to: null,
          beat: null,
          trait: null,
        };

  // the set's own place and light, under this piece's own music; the sounds of its lines are fetched with it
  const base = useStaging(live);
  const st = useMemo(() => base && { ...base, tune: script.tune, now: [], steps: [[], [], [], []] as [string[], string[], string[], string[]], twist: script.lines.flatMap((l) => l.fx ?? []) }, [base, script]);
  useDramaMusic(live, plays, now, { st, cue, alone: true });
  useFoley(live, st, cue, plays, now);
  // each line's own sound, as its words begin
  const said = useRef("");
  useEffect(() => {
    if (step !== "play" || !cue) return;
    const k = `${seed}|${i}`;
    if (said.current === k) return;
    const wait = Math.max(0, cue.starts - now());
    const t = window.setTimeout(() => {
      said.current = k;
      if (plays && line.fx) hit(line.fx, 0.9);
    }, wait);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, i, plays]);
  useEffect(() => {
    if (step === "bow" && plays) sfx.applause(2.6, 0.9);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step]);

  // (a puppet's mouth moves while its words are lit, and then it waits)
  const [, look] = useState(0);
  const from = cue?.starts ?? 0;
  const till = cue && step === "play" ? from + ktvMs(zh ? line.say.zh : line.say.en, zh) / PACE + 500 : 0;
  const t = now();
  const next = t < from ? from - t : t < till ? till - t : 0;
  useEffect(() => {
    if (next <= 0) return;
    const id = window.setTimeout(() => look((k) => k + 1), next + 20);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, i, where.at, next > 0, t < from]);

  const actors: Actor[] = cast.map((p, k) => {
    const seat = seatFor(p, k, seats);
    return { pid: seat.id, role: script.roles[k].name, name: p.name, face: () => null, seat, ...dressIn({ pid: seat.id, role: script.roles[k].name, brief: NOBODY, ...(script.roles[k].dress ? { dress: script.roles[k].dress } : {}) }) };
  });
  const mood = line.fx ? HEARD_FACE[line.fx] : undefined;
  const moods: Record<string, Mood> = step === "bow" ? Object.fromEntries(actors.map((a) => [a.pid, "proud" as Mood])) : step === "play" && mood && t >= from ? { [actors[line.by]?.pid ?? ""]: mood } : {};
  return { v: live, cue, actors, look: lookOf(st, cue?.step ?? 0, cast.length), moods, talking: step === "play" && t >= from && t < till, who: step === "play" ? line.by : null };
}

/** The set with them on it; until the play begins the curtain is down, with its title on. */
export function PlayStage({ p, step, line, sound, title, children }: { p: Playing; step: PlayStep; line: number; sound: boolean; /** on the curtain, before it opens */ title?: ReactNode; children?: ReactNode }) {
  const open = step !== "title";
  /** (a screen that's opened in the middle of it: the clapperboard was a while ago) */
  const late = useRef(open && line > 0);
  const paper = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (step === "bow" && !reduced()) confetti(paper.current, { x: 0.5, y: 0.9, angle: -90, spread: 100, count: 110 });
  }, [step]);
  const stage = stageOf(p.v);
  return (
    <Backdrop {...stage} live={open} look={open ? p.look : null}>
      <Cast actors={p.actors} speaking={p.who === null ? undefined : p.actors[p.who]?.pid} talking={p.talking} moods={p.moods} palace={stage.kind === "palace"} best={step === "bow" ? [] : undefined} />
      <Curtain open={open} sound={sound} />
      {!open && title && <div className="tg-act-title">{title}</div>}
      {step === "play" && !late.current && <Slate sound={sound} />}
      <canvas ref={paper} className="tg-act-paper" aria-hidden="true" />
      {children}
    </Backdrop>
  );
}

/** 开拍！, as the curtain goes up. */
function Slate({ sound }: { sound: boolean }) {
  const [gone, setGone] = useState(false);
  useEffect(() => {
    if (sound) dramaSfx.clapper();
    const ids = [window.setTimeout(() => sound && sfx.showtime(0.8), 260), window.setTimeout(() => setGone(true), 1500)];
    return () => ids.forEach((id) => window.clearTimeout(id));
    // once, as it opens
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  if (gone) return null;
  return (
    <div className="tg-slate" aria-hidden="true">
      <span>
        <Clapperboard />
      </span>
      <strong lang="zh">开拍！</strong>
      <strong lang="en">Action!</strong>
    </div>
  );
}

/** how long a line has been going, worked out once for each: a late screen joins in step, and none starts it over */
export function useSince(key: string, read: () => number): number {
  const kept = useRef({ key: "", ms: 0 });
  if (kept.current.key !== key) kept.current = { key, ms: read() };
  return kept.current.ms;
}
export const whoColor = (color: string | undefined): CSSProperties => ({ "--who": color ?? "var(--neon)" }) as CSSProperties;

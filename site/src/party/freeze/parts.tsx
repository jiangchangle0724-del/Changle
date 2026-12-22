import type { CSSProperties } from "react";
import { useEffect, useMemo, useState } from "react";
import { Lineup, type Pose } from "../../components/Figure";
import { GROOVES, type GrooveId } from "../../lib/music";
import type { SeatView } from "../../shared/protocol";
import { useStore } from "../../store";
import { poseName, PosePic } from "./poses";

export const TRACKS: { id: GrooveId; zh: string; en: string }[] = [
  { id: "disco", zh: "迪斯科", en: "Disco" },
  { id: "house", zh: "浩室", en: "House" },
  { id: "funk", zh: "放克", en: "Funk" },
  { id: "electro", zh: "电音", en: "Electro" },
  { id: "hiphop", zh: "嘻哈", en: "Hip-hop" },
];
export const trackName = (id: string, zh: boolean) => {
  const t = TRACKS.find((x) => x.id === id);
  return t ? (zh ? t.zh : t.en) : id;
};
export const bpmOf = (groove: string) => GROOVES[groove as GrooveId]?.bpm ?? 120;

/** The floor's light tiles, 7 across and 4 deep: which beat of the bar lights each, and its gel. */
const TILE_GELS = ["var(--gel)", "var(--gel-pink)", "var(--gel-amber)", "var(--gel-violet)"];
/** in slow motion the floor goes cold */
const SLOW_GELS = ["var(--gel-violet)", "var(--gel-blue)"];
const TILES = Array.from({ length: 28 }, (_, n) => {
  const row = Math.floor(n / 7);
  const col = n % 7;
  return { k: (row + col * 3) % 4, c: TILE_GELS[(row * 3 + col) % 4] };
});

/**
 * The club around the dancers: a disco floor whose tiles flash on the beat and two light beams that
 * sweep over every two bars. Everything runs on the music's own grid (`startPerf`, when its first
 * beat lands), so the floor flashes with the kick on every phone at once. Frozen, it stops dead.
 */
export function StageLights({ groove, startPerf, seg, frozen = false, idle = false }: { groove: string; startPerf?: number; seg?: BeatSeg; frozen?: boolean; idle?: boolean }) {
  const style = useBeat(groove, startPerf, seg);
  const slow = !!seg?.slow;
  return (
    <span className={`fz-lights ${frozen ? "is-frozen" : ""} ${idle ? "is-idle" : ""} ${slow ? "is-slow" : ""}`} style={style} aria-hidden="true">
      <span className="fz-beams">
        <i />
        <i />
      </span>
      <span className="fz-floor">
        {TILES.map((t, n) => (
          <i key={n} style={{ ["--k" as string]: t.k, ["--c" as string]: slow ? SLOW_GELS[n % 2] : t.c }} />
        ))}
      </span>
    </span>
  );
}

/** The beat's grid in one part of a round: where its beat 0 would have been (performance.now ms), and whether it runs at half speed. */
export type BeatSeg = { origin: number; slow: boolean };

/**
 * CSS timing for a groove's beat, lined up with when it starts. The animations are taken to start
 * when `startPerf` changes (a new round); a later `seg` (the slow stretch, and after it) changes
 * their speed and delay as if they had had them all along, which is how browsers apply a change to
 * a running animation, so the floor carries on from the beat it was on.
 */
export function useBeat(groove: string, startPerf?: number, seg?: BeatSeg): CSSProperties {
  const beat = 60 / bpmOf(groove);
  const mount = useMemo(() => performance.now(), [startPerf]);
  const origin = seg?.origin ?? startPerf;
  // negative: the animations start part-way through, on the music's own grid
  const delay = origin == null ? 0 : Math.round(origin - mount);
  return { ["--beat" as string]: `${seg?.slow ? beat * 2 : beat}s`, ["--beat-delay" as string]: `${delay}ms` };
}

export type SlowPart = "before" | "slow" | "after";

/** Where the music is against the round's slow stretch (performance.now ms); stands still unless `live`. */
export function useSlowPart(slowAtPerf: number | undefined, slowEndPerf: number | undefined, live: boolean): SlowPart {
  const calc = (): SlowPart => {
    const t = performance.now();
    return !slowAtPerf || !slowEndPerf || t < slowAtPerf ? "before" : t < slowEndPerf ? "slow" : "after";
  };
  const [part, setPart] = useState<SlowPart>(calc);
  useEffect(() => {
    if (!live) return;
    setPart(calc());
    if (!slowAtPerf || !slowEndPerf) return;
    const t = performance.now();
    const ids = [slowAtPerf, slowEndPerf].filter((x) => x > t).map((x) => window.setTimeout(() => setPart(calc()), x - t + 5));
    return () => ids.forEach((id) => window.clearTimeout(id));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slowAtPerf, slowEndPerf, live]);
  return part;
}

/** The beat's grid in the slow stretch (at half speed) and after it, carrying on from the beat it reached. */
export function beatSeg(groove: string, startPerf: number | undefined, slowAtPerf: number | undefined, slowEndPerf: number | undefined, part: SlowPart): BeatSeg | undefined {
  if (startPerf == null || !slowAtPerf || !slowEndPerf || part === "before") return undefined;
  const beatMs = 60000 / bpmOf(groove);
  const b0 = Math.round((slowAtPerf - startPerf) / beatMs);
  if (part === "slow") return { origin: slowAtPerf - b0 * 2 * beatMs, slow: true };
  const b1 = b0 + Math.round((slowEndPerf - slowAtPerf) / (2 * beatMs));
  return { origin: slowEndPerf - b1 * beatMs, slow: false };
}

export type StagePhase = "idle" | "dance" | "freeze" | "photo";

/**
 * The dance floor, with everyone on it. Dancing, the figures bop on the beat (neighbours on the
 * off-beat); the moment the music cuts, everything stops exactly where it was: a camera flash, frost,
 * the viewfinder's corners, 定住！ and a bar draining for as long as they must hold. After the
 * judging it stays as the photo of that moment, with whoever moved toppled and tagged.
 */
export function Stage({
  groove,
  phase,
  startPerf,
  people,
  round,
  left,
  caught = false,
  nudge = false,
  compact = false,
  holdEndsPerf,
  holdMs,
  slowAtPerf,
  slowEndPerf,
  fast = false,
}: {
  groove: string;
  phase: StagePhase;
  startPerf?: number;
  people: { seat: SeatView; pose: Pose }[];
  round?: number;
  /** knockout: how many are still dancing */
  left?: number;
  /** this phone was caught */
  caught?: boolean;
  /** this phone has stood still a while the music plays */
  nudge?: boolean;
  compact?: boolean;
  /** freeze: when the hold ends (performance.now ms) and how long it is */
  holdEndsPerf?: number;
  holdMs?: number;
  /** this round's slow stretch (performance.now ms), if it has one */
  slowAtPerf?: number;
  slowEndPerf?: number;
  /** this phone moved too fast in the slow stretch */
  fast?: boolean;
}) {
  const { lang } = useStore();
  const zh = lang === "zh";
  const part = useSlowPart(slowAtPerf, slowEndPerf, phase === "dance");
  const seg = beatSeg(groove, startPerf, slowAtPerf, slowEndPerf, part);
  const slow = phase === "dance" && part === "slow";
  const beat = useBeat(groove, startPerf, seg);
  const holdDelay = useMemo(() => (holdEndsPerf == null || !holdMs ? 0 : Math.round(holdEndsPerf - holdMs - performance.now())), [holdEndsPerf, holdMs]);
  const frozen = phase === "freeze" || phase === "photo";
  const style = {
    ...beat,
    ["--hold" as string]: `${holdMs ?? 0}ms`,
    ["--hold-delay" as string]: `${holdDelay}ms`,
    ["--fz-caught-word" as string]: phase === "dance" ? (zh ? '"太快"' : '"too fast"') : zh ? '"动了"' : '"moved"',
  };
  const n = people.length;
  return (
    <div className={`fz-stage side-picture is-${phase} ${slow ? "is-slow" : ""} ${compact ? "is-compact" : ""} ${caught ? "is-caught" : ""} ${n > 11 ? "is-packed" : n > 7 ? "is-crowded" : ""}`} style={style}>
      {/* new lights for each part of the round, so their animations start on its grid */}
      <StageLights key={`${round ?? 0}-${part}`} groove={groove} startPerf={startPerf} seg={seg} frozen={frozen} idle={phase === "idle"} />
      {phase !== "idle" && (
        <div className="fz-stage-top">
          {!!round && <span className="fz-chip tabular">{zh ? `第 ${round} 轮` : `Round ${round}`}</span>}
          {left != null && <span className="fz-chip tabular">{zh ? `还剩 ${left} 人` : `${left} left`}</span>}
          <span className="fz-chip fz-track">
            <span className="fz-eq" aria-hidden="true">
              <i />
              <i />
              <i />
            </span>
            {trackName(groove, zh)}
            <small className="tabular">{slow ? `${bpmOf(groove) / 2}` : bpmOf(groove)}</small>
          </span>
        </div>
      )}
      {phase === "dance" &&
        (fast ? (
          <span className="fz-word is-fast" role="alert">
            {zh ? "太快了！" : "Too fast!"}
          </span>
        ) : slow ? (
          <span className="fz-word is-slow" role="status">
            {zh ? "慢动作" : "Slow motion"}
            <small>{zh ? "慢慢动，快了算动" : "Move slowly. Fast counts as moving"}</small>
          </span>
        ) : (
          <span className="fz-word">{zh ? "跳起来" : "Dance"}</span>
        ))}
      {phase === "freeze" && (
        <span className="fz-word is-stop" role="alert" key={caught ? "caught" : "stop"}>
          {caught ? (zh ? "你动了！" : "You moved!") : zh ? "定住！" : "Freeze!"}
        </span>
      )}
      <Lineup key={round ?? 0} items={people} className="fz-dancers" />
      {frozen && (
        <>
          <span className="fz-ice" aria-hidden="true" />
          <span className="fz-shutter" aria-hidden="true" />
          <span className="fz-corners" aria-hidden="true">
            <i />
            <i />
            <i />
            <i />
          </span>
        </>
      )}
      {phase === "freeze" && !!holdMs && (
        <span className="fz-hold" aria-hidden="true">
          <i />
        </span>
      )}
      {nudge && phase === "dance" && !slow && !fast && <span className="fz-nudge">{zh ? "动起来！" : "Keep moving!"}</span>}
    </div>
  );
}

/** Each figure's pose on the stage: dancing (stopped mid-move once the music cuts), or toppled if caught (in the slow stretch, at once). */
export function stagePose(phase: StagePhase, moved: boolean): Pose {
  if (phase === "idle") return "idle";
  return moved ? "caught" : "dance";
}

/** This round's freeze pose: shown while they dance (so they can snap into it), big at the freeze. */
export function PoseCard({ pose, now = false }: { pose: number; now?: boolean }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  if (pose < 0) return null;
  return (
    <div className={`fz-pose ${now ? "is-now" : ""}`}>
      <PosePic pose={pose} />
      <span className="fz-pose-text">
        <small>{now ? (zh ? "摆好造型，别动" : "Hold this pose") : zh ? "音乐一停，摆这个" : "When it stops, strike this"}</small>
        <strong>{poseName(pose, zh)}</strong>
      </span>
    </div>
  );
}

/** How still this phone is being held: full bar is perfectly still. */
export function StillMeter({ still }: { still: number }) {
  const { lang } = useStore();
  return (
    <div className="still">
      <span className="still-label">{lang === "zh" ? "稳不稳" : "Steady"}</span>
      <span className="still-track">
        <span className={`still-fill ${still < 0.45 ? "is-low" : ""}`} style={{ width: `${Math.round(still * 100)}%` }} />
      </span>
    </div>
  );
}

/** The players on this phone (one-phone mode) as table seats, so they stand on the floor as figures, each in their own color (`i`: their place on the list). */
export const seatOf = (p: { id: string; name: string }, i: number): SeatView => ({ id: p.id, name: p.name, on: true, ac: Math.max(0, i) });

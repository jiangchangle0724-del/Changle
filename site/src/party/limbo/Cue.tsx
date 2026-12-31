import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Footprints, type LucideIcon } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { FOLLOW_DEG } from "../../shared/engine/games/limbo";
import type { LimboKind } from "../../shared/protocol";
import { handover, heldAt } from "./measure";
import type { useFollow, useLean, usePose, useWalk } from "./parts";

/**
 * What the whole room sees while someone leans. The phone is on their chest with its screen out, so
 * the screen isn't theirs, it's everyone else's: read from across a room, in a second. So: how far
 * back they are, as big as the screen is wide (the giant word, Backdrop.tsx); the game's colour coming
 * up over the water as they near the bar, and the whole picture in it at the bar; one word of what to
 * do now, for the friends shouting it; and the hold running round the edge of the screen.
 */

export type Way = "down" | "up" | "left" | "right" | "hold" | "walk";
export type Reading = {
  /** how near the bar (0 to 1) */
  near: number;
  /** the whole picture lit: at the bar, or (the colour of a miss) much too far past it */
  flood: number;
  tone: "gel" | "stop";
  /** how far round the edge of the screen the hold has run, and in which light */
  round: number;
  roundTone: "hold" | "stop" | "calm";
  way: Way;
  say: string;
};

const DARK: Reading = { near: 0, flood: 0, tone: "gel", round: 0, roundTone: "hold", way: "hold", say: "" };
const secs = (ms: number) => String(Math.round(ms / 100) / 10);

/** A plain lean, a hold dead still, a lean and a tilt. */
export function readPose(kind: Exclude<LimboKind, "moving" | "walk">, target: number, m: ReturnType<typeof useLean> | ReturnType<typeof usePose>, o: { want?: number; holdMs?: number }, zh: boolean): Reading {
  const near = Math.max(0, Math.min(1, m.lean / Math.max(1, target)));
  if (m.danger > 0) return { near: 1, flood: 1, tone: "stop", round: 0, roundTone: "stop", way: "up", say: zh ? "回来一点！" : "Come up!" };
  if (!m.over) return { ...DARK, near: near * 0.94, way: "down", say: zh ? "再往后仰" : "Lean back" };
  if (kind === "tilt" && "sideOver" in m && !m.sideOver) {
    const right = (o.want ?? 0) > 0;
    return { ...DARK, near: 0.97, way: right ? "right" : "left", say: zh ? `再往${right ? "右" : "左"}歪` : `Tilt ${right ? "right" : "left"}` };
  }
  if (kind === "steady") {
    const slipped = "wobbleAt" in m && m.wobbleAt > 0 && performance.now() - m.wobbleAt < 700;
    if (slipped) return { ...DARK, near: 0.97, way: "hold", say: zh ? "晃了，重来" : "You moved!" };
    return { near: 1, flood: 1, tone: "gel", round: m.hold, roundTone: "hold", way: "hold", say: zh ? `别动 ${secs(Math.max(0, 1 - m.hold) * (o.holdMs ?? 0))}` : `Still ${secs(Math.max(0, 1 - m.hold) * (o.holdMs ?? 0))}` };
  }
  return { near: 1, flood: 1, tone: "gel", round: m.hold, roundTone: "hold", way: "hold", say: zh ? "撑住！" : "Hold it!" };
}

/** Walking under: down to the bar first; then every step takes the light a stretch further round the edge, and coming up into it is as red as going over. */
export function readWalk(target: number, m: ReturnType<typeof useWalk>, zh: boolean): Reading {
  if (m.danger > 0) return { near: 1, flood: 1, tone: "stop", round: m.hold, roundTone: "stop", way: "up", say: zh ? "回来一点！" : "Come up!" };
  if (!m.over) return { ...DARK, near: Math.max(0, Math.min(1, m.lean / Math.max(1, target))) * 0.94, way: "down", say: zh ? "再往后仰" : "Lean back" };
  if (m.low > 0) return { near: 1, flood: 1, tone: "stop", round: m.hold, roundTone: "stop", way: "down", say: zh ? "别起来！" : "Stay low!" };
  const left = m.need - m.n;
  return { near: 1, flood: 1, tone: "gel", round: m.hold, roundTone: "hold", way: "walk", say: !m.n ? (zh ? "往前走！" : "Walk!") : left === 1 ? (zh ? "最后一步！" : "One more!") : zh ? `再走 ${left} 步` : `${left} to go` };
}

/** A moving bar: with it (the picture lit), or off it (how long that may go on runs round the edge). */
export function readFollow(f: ReturnType<typeof useFollow>, zh: boolean): Reading {
  const d = f.lean - f.at;
  const off = Math.abs(d);
  if (off <= FOLLOW_DEG) return { near: 1, flood: 1, tone: "gel", round: 0, roundTone: "hold", way: "hold", say: zh ? "跟住！" : "Stay with it!" };
  return { near: Math.max(0, 1 - off / 40) * 0.94, flood: 0, tone: "gel", round: f.lost, roundTone: "stop", way: d < 0 ? "down" : "up", say: d < 0 ? (zh ? "再往后仰" : "Lean back") : zh ? "起来一点" : "Come up" };
}

/** Blind lean: the angle asked for and whether they're holding still, never how far back they are. */
export function readBlind(target: number, steady: number, zh: boolean): Reading {
  return { ...DARK, round: steady, roundTone: "calm", say: steady > 0 ? (zh ? "别动" : "Hold still") : zh ? `凭感觉仰到 ${target}°` : `Feel for ${target}°` };
}

const ARROW: Partial<Record<Way, LucideIcon>> = { down: ArrowDown, up: ArrowUp, left: ArrowLeft, right: ArrowRight, walk: Footprints };

/** The one word, on a sign that reads on any colour behind it. The numbers it goes by are on the element for the checks' stand-in player (scripts/party_test.py). */
export function CueSign({ r, target, band, fall, want, steps }: { r: Reading; target?: number; band?: number; fall?: number | null; want?: number; /** walking under: how many they have taken */ steps?: number }) {
  const Arrow = ARROW[r.way];
  return (
    <div className={`gauge lb-cue ${r.flood && r.tone === "gel" ? "is-over" : ""} ${r.tone === "stop" ? "is-far" : ""}`} data-target={target?.toFixed(1)} data-band={band} data-fall={fall ?? undefined} data-want={want || undefined} data-steps={steps}>
      {Arrow && (
        <span className={`lb-cue-arrow is-${r.way}`} key={r.way} aria-hidden="true">
          <Arrow size={40} strokeWidth={3.4} />
        </span>
      )}
      <span className="gauge-note">{r.say}</span>
    </div>
  );
}

/** The hold, climbing both edges of the screen from the middle of its foot until the two ends meet at the top. */
export function EdgeRing({ k, tone }: { k: number; tone: Reading["roundTone"] }) {
  const svg = useRef<SVGSVGElement>(null);
  const [box, setBox] = useState({ w: 0, h: 0 });
  useLayoutEffect(() => {
    const el = svg.current;
    if (!el) return;
    // (clientWidth: on a page turned against the phone, its own width)
    const fit = () => setBox({ w: el.clientWidth || el.getBoundingClientRect().width, h: el.clientHeight || el.getBoundingClientRect().height });
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const { w, h } = box;
  const m = 7;
  const r = 40;
  const side = (s: 1 | -1) => {
    const x = s > 0 ? w - m : m;
    return `M${w / 2} ${h - m}H${x - s * r}A${r} ${r} 0 0 ${s > 0 ? 0 : 1} ${x} ${h - m - r}V${m + r}A${r} ${r} 0 0 ${s > 0 ? 0 : 1} ${x - s * r} ${m}H${w / 2}`;
  };
  return (
    <svg ref={svg} className={`lb-ring is-${tone}`} aria-hidden="true" style={{ opacity: k > 0 ? 1 : 0 }}>
      {w > 0 && [1 as const, -1 as const].map((s) => <path key={s} d={side(s)} pathLength="100" strokeDasharray={`${Math.min(1, k) * 100} 200`} />)}
    </svg>
  );
}

/** This phone gives the compass part of its readings (known from the first one that has it). */
let compass = false;

/**
 * Whether the phone has just been put on somebody's chest (measure.ts `handover`), through a game's
 * turns: `ready` and `count` it watches, as `play` starts it learns the chest it's on, and from `done`
 * on it waits for the phone to leave that chest first (unless it's the `same` player again: somebody
 * practising alone). `can` is false on a phone that can't tell. `on`, `off` and `taken` go up each time
 * it goes onto a chest, comes off again before the lean, and is taken off the last player's after it.
 * `again()`: wherever it is now, it has to be read and put on a chest once more.
 */
export function useChest(on: boolean, stage: "ready" | "count" | "play" | "done", turn: number, same = false) {
  const [st, setSt] = useState({ can: compass, k: 0, on: 0, off: 0, taken: 0 });
  const hand = useRef(handover());
  const now = useRef(stage);
  const learnt = useRef(-1);
  useEffect(() => {
    now.current = stage;
    // (no telling how it faced on that chest: as good as off it already)
    if (stage === "done" && !hand.current.over()) setSt((s) => ({ ...s, taken: s.taken + 1 }));
  }, [stage, turn]);
  const n = useRef(turn);
  n.current = turn;
  const alone = useRef(same);
  alone.current = same;
  useEffect(() => {
    if (!on) {
      hand.current.again();
      learnt.current = -1;
      return;
    }
    let was = 0;
    const read = (e: DeviceOrientationEvent) => {
      if (typeof e.alpha !== "number" || typeof e.beta !== "number" || typeof e.gamma !== "number") return;
      if (!compass) {
        compass = true;
        setSt((s) => ({ ...s, can: true }));
      }
      const h = heldAt(e.alpha, e.beta, e.gamma);
      if (now.current === "play") {
        // (once a turn, as it begins: standing straight with the phone on)
        if (learnt.current !== n.current) {
          learnt.current = n.current;
          hand.current.played(h);
        }
        return;
      }
      const r = hand.current.add(h, performance.now(), alone.current);
      if (r.off) setSt((s) => ({ ...s, k: 0, off: s.off + 1 }));
      if (r.taken) setSt((s) => ({ ...s, taken: s.taken + 1 }));
      const k = Math.round(r.on * 20) / 20;
      if (k !== was) {
        was = k;
        setSt((s) => ({ ...s, k, on: k >= 1 ? s.on + 1 : s.on }));
      }
    };
    window.addEventListener("deviceorientation", read);
    return () => window.removeEventListener("deviceorientation", read);
  }, [on]);
  const again = useRef(() => {
    hand.current.again();
    setSt((s) => ({ ...s, k: 0 }));
  }).current;
  return { ...st, again };
}

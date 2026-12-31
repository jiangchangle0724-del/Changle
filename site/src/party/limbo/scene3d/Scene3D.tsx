import { useEffect, useRef, type RefObject } from "react";
import { reduced } from "../../../lib/anim";
import { barAngleAt } from "../../../shared/engine/games/limbo";
import type { BackdropHandle } from "../Backdrop";
import type { Hour } from "../hours";
import { boom, plop, splash } from "../music";
import type { Sway } from "../parts";
import { festiveNow } from "../season";
import type { FigurePose } from "./figure";
import { RATIOS, ratio, watchFrames } from "./gl";
import type { ShotName } from "./shots";
import type { FigureSpec, World } from "./world";

/** Someone on the stage: who they are and how they look, where they are, what they're doing, and (their own phone) how far back they really are. */
export type StagePerson = {
  id: string;
  name: string;
  /** after their name, in the bar's colour (ease.ts: theirs is two notches higher) */
  mark?: string;
  color: string;
  seat: number;
  hair: number;
  at: FigureSpec["at"];
  pose: FigurePose;
  lean?: number;
  side?: number;
  /** walking under the bar (走过去): how much of the way they have gone (0 to 1) */
  go?: number;
  /** out: they watch sitting down */
  sit?: boolean;
  /** they have the phone (on the chest, in the hand held up) */
  phone?: boolean;
  /** a miss knocks the bar right off its pegs (one phone: only one goes at a time) */
  full?: boolean;
};

export type Scene = {
  angle: number;
  side?: number;
  sway?: Sway;
  people: StagePerson[];
  shot: ShotName;
  hour: Hour;
  flood: number;
  floodTone: "gel" | "stop";
  names: boolean;
  celebrate: boolean;
  /** fireworks with it */
  fire: boolean;
  /** how loud what falls in the water is here (0 to 1) */
  loud: number;
  /** goes up when the picture jumps to something else at once (a replay) */
  cut: number;
  /** nobody is looking: it stands still, and the phone has its hands free */
  rest: boolean;
};

export type SceneHandle = Pick<World, "drag" | "release" | "tip" | "pick" | "hop" | "still">;

/** The free part of the stage in its own pixels: whatever `el` covers. */
export function freeOf(el: HTMLElement | null, stage: HTMLElement) {
  const W = stage.clientWidth;
  const H = stage.clientHeight;
  if (!el) return { x: W / 2, y: H / 2, w: W, h: H };
  if (document.documentElement.dataset.turned === undefined) {
    const a = el.getBoundingClientRect();
    const b = stage.getBoundingClientRect();
    // (the big screen's page is scaled to fit it: tv/Frame.tsx)
    const k = b.width / Math.max(1, W) || 1;
    return { x: (a.left - b.left + a.width / 2) / k, y: (a.top - b.top + a.height / 2) / k, w: a.width / k, h: a.height / k };
  }
  // the page is turned against the phone (portrait.ts): rectangles are measured on the phone's glass, offsets on the page
  let x = 0;
  let y = -document.body.scrollTop;
  for (let o: HTMLElement | null = el; o; o = o.offsetParent as HTMLElement | null) {
    x += o.offsetLeft;
    y += o.offsetTop;
  }
  return { x: x + el.offsetWidth / 2, y: y + el.offsetHeight / 2, w: el.offsetWidth, h: el.offsetHeight };
}

/** How often the pace is looked at, in frames; slower than this (ms a frame, the middle one; the drawn stage only asks for thirty a second) and there's too much to draw; slower than that with nothing left to leave out, and the drawn stage takes over. */
const LOOK = 45;
const SLOW_MS = 24;
const DRAWN_SLOW_MS = 52;
const HOPELESS_MS = 55;
/** The phone has taken the 3D away (it keeps few such pictures, and fewer for a page that was out of sight) and hasn't given it back in this long with the page in front: the drawn stage takes over. */
const LOST_MS = 2000;

type Dev = { __limboManual?: boolean; __limboRun?: (seconds: number, fps?: number) => unknown; __limboSlow?: number; __limbo3d?: unknown };

/** The same for the drawn stage: only how sharp it is. */
const SHARP = [2, 1.5, 1];

/**
 * The stage in 3D (Steve, Nov 18: "做 3D 建模，更贴切更真实的动画效果"; Dec 21: "见过世面的最惊艳的产品"):
 * a see-through canvas over the page's sky, built in world.ts. three.js loads only here, after the
 * page. Every frame it hands the world what the game wants now, and tells the sky where the horizon
 * is. A phone that can't keep up is drawn less sharp, then without the mirror in the water; if that
 * still isn't enough, or there is no graphics chip: `onFail`, and the same stage is `drawn` flat
 * instead (painter.ts). If three.js itself can't load, `onFail` again, and the sky and the words do.
 */
export function Scene3D({ scene, drawn = false, free, stage, backdrop, handle, onReady, onFail }: { scene: Scene; drawn?: boolean; free: RefObject<HTMLElement | null>; stage: RefObject<HTMLElement | null>; backdrop: RefObject<BackdropHandle | null>; handle: RefObject<SceneHandle | null>; onReady: () => void; onFail: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const latest = useRef(scene);
  latest.current = scene;
  const cb = useRef({ onReady, onFail });
  cb.current = { onReady, onFail };
  useEffect(() => {
    const cv = canvas.current;
    const el = stage.current;
    if (!cv || !el) return;
    let gone = false;
    let raf = 0;
    let world: World | null = null;
    let ro: ResizeObserver | null = null;
    let lost = 0;
    const taken = () => {
      window.clearTimeout(lost);
      lost = window.setTimeout(() => (document.visibilityState === "hidden" ? taken() : cb.current.onFail()), LOST_MS);
    };
    const given = () => window.clearTimeout(lost);
    cv.addEventListener("webglcontextlost", taken);
    cv.addEventListener("webglcontextrestored", given);
    const dev = import.meta.env.DEV ? (window as unknown as Dev) : null;
    void (async () => {
      try {
        const { createWorld } = await import("./world");
        if (gone) return;
        const gelNow = () => getComputedStyle(el).getPropertyValue("--gel").trim() || "#b6e83a";
        const stopNow = () => getComputedStyle(el).getPropertyValue("--stop").trim() || "#ff4d6d";
        let gel = gelNow();
        const stop = stopNow();
        const w = createWorld(cv, { gel, hour: latest.current.hour, reduced: reduced(), drawn, festive: festiveNow(), heard: (what) => ({ splash, plop, boom })[what](latest.current.loud) });
        world = w;
        handle.current = { drag: w.drag, release: w.release, tip: w.tip, pick: w.pick, hop: w.hop, still: w.still };

        // how much of it this phone can draw: how sharp, and whether the water mirrors
        let tier = 0;
        let free0 = "";
        const size = () => {
          const v = freeOf(free.current, el);
          w.resize(Math.max(1, el.clientWidth), Math.max(1, el.clientHeight), Math.min(ratio(), drawn ? SHARP[tier] : RATIOS[tier].dpr), v);
        };
        const refit = () => {
          // (what the words leave free changes with them, without anything here changing size)
          const v = freeOf(free.current, el);
          const k = `${Math.round(v.x)}|${Math.round(v.y)}|${Math.round(v.w)}|${Math.round(v.h)}`;
          if (k !== free0) {
            free0 = k;
            size();
          }
        };
        size();
        ro = new ResizeObserver(size);
        ro.observe(el);

        let synced = "";
        let barWas = "";
        let shotWas = "";
        let hourWas: Hour | null = null;
        let partyWas = "";
        let cutWas = latest.current.cut;
        const apply = (first: boolean) => {
          const p = latest.current;
          const jump = p.cut !== cutWas;
          cutWas = p.cut;
          const key = p.people.map((f) => `${f.id}|${f.color}|${f.name}|${f.mark ?? ""}|${f.seat}|${f.hair}|${f.at}|${f.sit ? 1 : 0}`).join(",");
          if (key !== synced) {
            synced = key;
            w.sync(p.people.map((f): FigureSpec => ({ id: f.id, color: f.color, name: f.name, mark: f.mark, seat: f.seat, hair: f.hair, at: f.at, sit: f.sit })));
          }
          if (p.hour !== hourWas) {
            hourWas = p.hour;
            w.light(gel, p.hour);
          }
          let now = p.angle;
          if (p.sway && p.sway.bar.kind === "moving") {
            now = barAngleAt(p.angle, p.sway.bar, p.sway.clock() - p.sway.startAt);
            w.swayBar(now);
            barWas = "";
          } else {
            const k = `${p.angle}|${p.side ?? 0}`;
            if (k !== barWas) {
              barWas = k;
              w.setBar(p.angle, p.side ?? 0, first || jump);
            }
          }
          for (const f of p.people) w.pose(f.id, { pose: f.pose, lean: f.lean ?? (f.pose === "lean" || f.pose === "pass" || f.pose === "fail" || f.pose === "fall" ? now : 0), side: f.side ?? (f.pose === "lean" ? (p.side ?? 0) : 0), go: f.go, phone: f.phone }, f.full);
          w.names(p.names);
          w.flood(p.floodTone === "stop" ? stop : gel, p.flood);
          if (p.shot !== shotWas) {
            w.shot(p.shot, first);
            shotWas = p.shot;
          }
          const party = `${p.celebrate}|${p.fire}`;
          if (party !== partyWas) {
            partyWas = party;
            w.celebrate(p.celebrate, p.fire);
          }
          if (jump) w.cut();
        };

        let shown = false;
        let look = 0;
        const draw = (seconds: number) => {
          // (the game's colour can be changed by the room; the free part by the words)
          if (look++ % 20 === 0) {
            const g = gelNow();
            if (g !== gel) {
              gel = g;
              w.light(gel, latest.current.hour);
            }
          }
          refit();
          apply(!shown);
          const st = w.frame(seconds);
          backdrop.current?.place(w.horizon(), w.yaw());
          if (!shown) {
            shown = true;
            cb.current.onReady();
          }
          // (the checks read what it draws and what drawing it costs: limbo3d_check.py)
          if (dev) dev.__limbo3d = { ...st, drawn, poses: latest.current.people.map((f) => ({ id: f.id, pose: f.pose, lean: f.lean, go: f.go, at: f.at, hair: f.hair, mark: f.mark })) };
          return st;
        };

        // the checks can wind the stage's clock on by hand, to photograph a move without drawing what's between
        if (dev?.__limboManual) {
          let clock = 0;
          dev.__limboRun = (seconds, fps = 30) => {
            const n = Math.max(1, Math.round(seconds * fps));
            let st: unknown = null;
            for (let i = 0; i < n; i++) st = draw((clock += 1 / fps));
            return st;
          };
          dev.__limboRun(0.05);
          return;
        }

        const watching = watchFrames();
        let prev = performance.now();
        const gaps: number[] = [];
        let tried = 0; // the pace before the last step down: no better after it, and the phone holds everything to that pace (low power)
        let settled = !watching;
        const pace = (gap: number) => {
          if (settled || gap > 400) return;
          gaps.push(gap);
          if (gaps.length < LOOK) return;
          const mid = gaps.sort((x, y) => x - y)[LOOK >> 1];
          gaps.length = 0;
          if (tried && mid > tried * 0.88 && tier > 0 && mid < HOPELESS_MS) {
            // it made no difference: put it back, and leave it
            tier--;
            settled = true;
          } else if (mid > (drawn ? DRAWN_SLOW_MS : SLOW_MS) && tier < (drawn ? SHARP : RATIOS).length - 1) {
            tried = mid;
            tier++;
          } else if (mid > HOPELESS_MS && !drawn) {
            cb.current.onFail();
            return;
          } else return;
          w.plain(drawn || RATIOS[tier].mirror ? 0 : 1);
          size();
        };
        const frame = () => {
          const t = performance.now();
          raf = requestAnimationFrame(frame);
          // (a screen that shows 120 pictures a second gets every other one, and the drawn stage, on a
          // phone without much to spare, thirty: it stays cool, and the sensor and the music come first)
          if (t - prev < (drawn ? 30 : 11)) return;
          if (latest.current.rest) {
            prev = t;
            return;
          }
          pace(t - prev);
          prev = t;
          draw((t / 1000) * (dev?.__limboSlow || 1));
        };
        frame();
      } catch {
        if (!gone) cb.current.onFail();
      }
    })();
    return () => {
      gone = true;
      cancelAnimationFrame(raf);
      given();
      cv.removeEventListener("webglcontextlost", taken);
      cv.removeEventListener("webglcontextrestored", given);
      ro?.disconnect();
      handle.current = null;
      world?.dispose();
      world = null;
    };
    // (the stage is built once; what it shows is read from `latest` every frame)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return <canvas ref={canvas} className="lbs-3d" aria-hidden="true" />;
}

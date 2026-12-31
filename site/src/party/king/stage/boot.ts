/**
 * 国王游戏 · the 3D court, fetched only when a phone is going to draw it (three.js comes with it).
 * It keeps its own time, and lowers how sharp it draws before it ever lets a frame drag.
 */
import * as THREE from "three";
import { fontsReady } from "./kit";
import { makePace } from "./pace";
import { makeStage, type Stage } from "./stage";

export type Booted = {
  stage: Stage;
  canvas: HTMLCanvasElement;
  resize: () => void;
  /** something's happening: every frame */
  wake: () => void;
  /** drawn for a moment where nobody sees it (the drawn court is still up): can this screen keep up? */
  tryOut: () => Promise<boolean>;
  /** it's on */
  start: () => void;
  /** something covers it all (a dance): nothing's drawn till that's gone, and then it's as it was */
  rest: (on: boolean) => void;
  stop: () => void;
};

/** nobody has touched it and nothing has happened for this long (ms): fewer frames, for a phone that lies on the table (or is the TV) all evening */
const IDLE = 9000;
/** trying a screen out: the first few pictures are its own affair, then so many, or this long (ms); slower than this and it can't */
const TRY = { skip: 3, frames: 12, ms: 1400, slow: 66 };

export async function boot(
  o: Omit<Parameters<typeof makeStage>[0], "renderer"> & {
    box: HTMLElement;
    sharp: () => number;
    onLost: (why: "slow" | "taken") => void;
    gone: () => boolean;
    /** never given up on for being slow (a check drawing it with the processor) */
    patient?: boolean;
    /** a big screen: seen from across the room, it may get less sharp than a phone in the hand before it's given up on */
    big?: boolean;
    /** half the pictures: thirty a second, and twenty while nothing happens */
    half?: boolean;
  },
): Promise<Booted | null> {
  await fontsReady();
  if (o.gone()) return null;
  const canvas = document.createElement("canvas");
  canvas.className = "kg-canvas";
  canvas.setAttribute("aria-hidden", "true");
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  renderer.toneMapping = THREE.NeutralToneMapping;
  let ratio = o.sharp();
  renderer.setPixelRatio(ratio);
  let stopped = false;
  const stage = makeStage({ ...o, renderer });
  const size = () => {
    const w = o.box.clientWidth;
    const h = o.box.clientHeight;
    if (w && h) stage.size(w, h);
  };
  size();
  o.box.prepend(canvas);
  canvas.addEventListener("webglcontextlost", (e) => {
    e.preventDefault();
    if (!stopped) o.onLost("taken");
  });
  try {
    await stage.ready();
  } catch {
    // compiled as it goes, then
  }
  if (o.gone()) {
    stage.dispose();
    canvas.remove();
    return null;
  }

  let last = 0;
  let until = 0;
  let busy = 0;
  const pace = makePace(o.half);
  const least = Math.min(ratio, o.big ? 0.75 : 1);
  const sharpen = (to: number) => {
    ratio = to;
    renderer.setPixelRatio(ratio);
    size();
  };
  const frame = (now: number) => {
    const ms = last ? now - last : 16;
    const idle = now > busy;
    // (and a screen that runs at 120 gets 60: the same show, half the heat)
    if (last && ms < (o.half ? (idle ? 46 : 30) : idle ? 30 : 10)) return;
    last = now;
    // (with nothing moving, a still court is drawn only while something has just changed)
    if (o.calm && now > until) return;
    // a slow phone draws fewer pictures of the same show, not a slower one
    for (let rest = Math.min(ms, 700); rest > 0; rest -= 34) stage.step(Math.min(rest, 34) / 1000);
    stage.render();
    if (idle || document.hidden) return pace.rest();
    const slow = pace.took(ms);
    if (!slow) return;
    if (ratio > least) {
      sharpen(slow === "far" ? least : Math.max(least, ratio * (slow === "much" ? 0.62 : 0.8)));
      pace.changed();
    } else if (slow === "far" && !o.patient) o.onLost("slow");
  };
  const wake = () => {
    until = performance.now() + 1400;
    busy = until + IDLE;
  };
  return {
    stage,
    canvas,
    resize: () => {
      size();
      wake();
    },
    wake,
    tryOut: () =>
      new Promise((tell) => {
        const gaps: number[] = [];
        let was = 0;
        let from = 0;
        let skip = TRY.skip;
        let crawl = 0;
        renderer.setAnimationLoop((now: number) => {
          const ms = now - was;
          was = now;
          if (o.gone()) {
            renderer.setAnimationLoop(null);
            return tell(false);
          }
          stage.step(0.016);
          stage.render();
          // (the better part of a second for one picture, three times running: no need to look any longer)
          crawl = from && ms > 700 ? crawl + 1 : 0;
          if (crawl === 3) {
            renderer.setAnimationLoop(null);
            return tell(false);
          }
          if (skip-- > 0) {
            from = now;
            return;
          }
          // (one long gap is the page's own, or it was away; nothing but long ones is this screen)
          if (ms < 1000 || now - from > 4000) gaps.push(ms);
          if (gaps.length < TRY.frames && (now - from < TRY.ms || gaps.length < 4)) return;
          const mid = gaps.sort((a, b) => a - b)[gaps.length >> 1];
          if (mid > TRY.slow && ratio > least) {
            sharpen(least);
            gaps.length = 0;
            skip = TRY.skip;
            return;
          }
          renderer.setAnimationLoop(null);
          tell(mid <= TRY.slow);
        });
      }),
    start() {
      wake();
      renderer.setAnimationLoop(frame);
    },
    rest(on) {
      if (stopped) return;
      last = 0;
      pace.rest();
      renderer.setAnimationLoop(on ? null : frame);
      if (!on) wake();
    },
    stop() {
      stopped = true;
      renderer.setAnimationLoop(null);
      stage.dispose();
      canvas.remove();
    },
  };
}

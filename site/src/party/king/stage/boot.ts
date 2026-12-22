/**
 * 国王游戏 · the 3D court, fetched only when a phone is going to draw it (three.js comes with it).
 * It keeps its own time, and lowers how sharp it draws before it ever lets a frame drag.
 */
import * as THREE from "three";
import { fontsReady } from "./kit";
import { makeStage, type Stage } from "./stage";

export type Booted = { stage: Stage; canvas: HTMLCanvasElement; resize: () => void; /** something's happening: every frame */ wake: () => void; /** it's on */ start: () => void; stop: () => void };

/** a frame this long (ms), on average, and it's drawn less sharp; at its least sharp, this long and it's given up */
const SLOW = 25;
const TOO_SLOW = 62;
/** nobody has touched it and nothing has happened for this long (ms): half the frames, for a phone that lies on the table all evening */
const IDLE = 9000;

export async function boot(o: Omit<Parameters<typeof makeStage>[0], "renderer"> & { box: HTMLElement; sharp: () => number; onLost: (why: "slow" | "taken") => void; gone: () => boolean; /** never given up on for being slow (a check drawing it with the processor) */ patient?: boolean }): Promise<Booted | null> {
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
  let sum = 0;
  let n = 0;
  let warm = 0;
  const frame = (now: number) => {
    const ms = last ? now - last : 16;
    const idle = now > busy;
    // (and a screen that runs at 120 gets 60: the same show, half the heat)
    if (ms < (idle ? 30 : 10)) return;
    last = now;
    // (with nothing moving, a still court is drawn only while something has just changed)
    if (o.calm && now > until) return;
    // a slow phone draws fewer pictures of the same show, not a slower one
    for (let rest = Math.min(ms, 700); rest > 0; rest -= 34) stage.step(Math.min(rest, 34) / 1000);
    stage.render();
    // a hidden page or a sheet opening isn't a slow phone
    if (ms > 400 || idle || document.hidden) {
      sum = 0;
      n = 0;
      return;
    }
    if (++warm < 40) return;
    sum += ms;
    if (++n < 45) return;
    const mean = sum / n;
    sum = 0;
    n = 0;
    if (mean <= SLOW) return;
    if (ratio > 1) {
      ratio = Math.max(1, ratio * (mean > 40 ? 0.62 : 0.8));
      renderer.setPixelRatio(ratio);
      size();
      warm = 20;
    } else if (mean > TOO_SLOW && !o.patient) o.onLost("slow");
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
    start() {
      wake();
      renderer.setAnimationLoop(frame);
    },
    stop() {
      stopped = true;
      renderer.setAnimationLoop(null);
      stage.dispose();
      canvas.remove();
    },
  };
}

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { reduced } from "../../lib/motion";
import { useRoomEvent } from "../../online/RoomContext";
import type { TopoffView } from "../../shared/protocol";
import { GLASSES, SIDES, type Side } from "../../shared/topoff/rules";
import { Far, TIPPED } from "./far";
import { mlSay } from "./say";
import { FROM } from "./Tubs";
import { Water } from "./Water";

type Pair = { of: Record<Side, Far>; round: number };

/** The two glasses on their way, for a screen that is neither: a new pair each time somebody lies down. */
export function useFar(v: TopoffView): Pair {
  const pair = useRef<Pair>(null as unknown as Pair);
  const was = useRef("");
  if (was.current !== v.phase) {
    // (a screen that comes in the middle starts with what is left by then)
    const left = (side: Side) => v.up.find((r) => r.side === side)?.left ?? 1;
    if (v.phase === "place" || !pair.current) pair.current = { of: { pink: new Far(left("pink")), mint: new Far(left("mint")) }, round: (pair.current?.round ?? 0) + 1 };
    was.current = v.phase;
  }
  const up = useRef(v.up);
  up.current = v.up;
  useRoomEvent((e) => {
    if (e.k !== "fx" || e.fx !== "lean" || !e.data) return;
    const r = up.current.find((x) => x.pid === e.pid);
    if (r) pair.current.of[r.side].hear(e.data);
  });
  return pair.current;
}

/** once it is empty: how long it takes to go, and then to leave its place to the tub */
const GOES_MS = { gone: 420, lost: 1000 };
const LEAVES_MS = 500;

/**
 * One of them beside its tub: a phone with the water in it that is on somebody's head. It leans as theirs does, runs
 * over where theirs does, falls when theirs falls, and once they are there it goes over to the tub and is tipped out
 * into it. `pouring`: the tub is being filled right now; `full`: and has what they brought.
 */
export function FarGlass({ far, v, side, pouring, full, zh, name }: { far: Far; v: TopoffView; side: Side; pouring: boolean; full: boolean; zh: boolean; name: string }) {
  const box = useRef<HTMLSpanElement>(null);
  const spray = useRef<HTMLCanvasElement>(null);
  const cup = useRef(far);
  const trip = v.log.find((t) => t.heat === v.heat && t.side === side);
  // (a screen that comes in when it is over has missed it. What is still to be poured it sees)
  const late = useRef(!!trip && (trip.end !== "home" || full));
  const [there, setThere] = useState(false);
  const [left, setLeft] = useState<"" | "leaving" | "left">("");
  useEffect(() => far.arrives(() => setThere(true)), [far]);

  const home = trip ? trip.end === "home" : there;
  const poured = useRef(false);
  if (pouring && home) poured.current = true;
  const stage = trip && !home ? "lost" : !home ? "on" : pouring ? "pour" : trip && (poured.current || full) ? "gone" : "there";
  const way = side === "pink" ? 1 : -1;
  const fell = trip?.end === "drop";
  const had = (trip?.ml ?? 0) / GLASSES[v.glass].ml;
  useLayoutEffect(() => {
    if (stage === "lost") {
      if (fell) far.fall(way === 1 ? -1 : 1);
      else far.lose();
    }
    if (stage === "there") far.hold();
    if (stage === "pour") far.pour(way, had);
    if (stage !== "lost" && stage !== "gone") return;
    const ids = [window.setTimeout(() => setLeft("leaving"), GOES_MS[stage]), window.setTimeout(() => setLeft("left"), GOES_MS[stage] + LEAVES_MS)];
    return () => ids.forEach((id) => window.clearTimeout(id));
  }, [stage, far, way, fell, had]);

  // over the tub: with its lowest corner, once it is tipped, where the tub's own picture has the water begin (Tubs.tsx)
  useLayoutEffect(() => {
    const el = box.current;
    const tub = el?.parentElement?.querySelector("svg");
    if (!el || !tub || (stage !== "there" && stage !== "pour")) return;
    const [a, b] = [el.parentElement!.getBoundingClientRect(), tub.getBoundingClientRect()];
    // (the big screen's stage is a picture 1600 wide, made to fit)
    const k = a.width / el.parentElement!.offsetWidth || 1;
    const from = FROM(side);
    const size = Number(getComputedStyle(el).getPropertyValue("--over")) || 1;
    const [w, h] = [(el.offsetWidth / 2) * size, (el.offsetHeight / 2) * size];
    const [sin, cos] = [Math.sin(TIPPED), Math.cos(TIPPED)];
    el.style.setProperty("--over-x", `${(b.left - a.left + from.x * b.width) / k - (h * sin + w * cos) * way - el.offsetLeft - el.offsetWidth / 2}px`);
    el.style.setProperty("--over-y", `${(b.top - a.top + from.y * b.height) / k - (w * sin - h * cos) - el.offsetTop - el.offsetHeight / 2}px`);
  }, [stage, side, way]);

  // the picture turns with the water in it, whoever is under it sways with it, and what runs over is seen to
  const drops = useRef<Drop[]>([]);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const tub = el.closest<HTMLElement>(".tio-tub");
    let id = 0;
    let last = performance.now();
    const turn = (t: number) => {
      id = requestAnimationFrame(turn);
      const dt = Math.min(0.05, Math.max(0, (t - last) / 1000));
      last = t;
      el.style.setProperty("--turn", `${far.turn.toFixed(3)}rad`);
      el.style.setProperty("--near", far.danger.toFixed(2));
      tub?.style.setProperty("--sway", `${(far.x * 38).toFixed(1)}deg`);
      if (spray.current) drops.current = sprinkle(spray.current, drops.current, dt);
    };
    id = requestAnimationFrame(turn);
    return () => {
      cancelAnimationFrame(id);
      tub?.style.removeProperty("--sway");
    };
  }, [far]);
  const spill = (x: number, y: number, to: { x: number; y: number }) => {
    if ((stage !== "on" && stage !== "lost") || fell || drops.current.length > 90 || reduced()) return;
    // (from the edge it goes over)
    const off = (at: number, size: number, d: number) => (d > 0 ? (size - at) / d : d < 0 ? at / -d : 9);
    const out = Math.max(0, Math.min(off(x, 1, to.x), off(y * TALL, TALL, to.y)));
    const [fast, aside] = [0.5 + Math.random() * 1.1, (Math.random() - 0.5) * 0.7];
    drops.current.push({ x: x + to.x * out, y: y * TALL + to.y * out, u: to.x * fast - to.y * aside, v: to.y * fast + to.x * aside, r: 0.012 + Math.random() ** 2 * 0.034, age: 0 });
  };

  if (late.current || left === "left") return null;
  const ml = mlSay(trip?.ml ?? Math.round((v.up.find((r) => r.side === side)?.left ?? 1) * GLASSES[v.glass].ml));
  return (
    <span className="tio-far" ref={box} data-stage={left || stage} data-end={trip?.end}>
      <canvas ref={spray} className="tio-spray" aria-hidden="true" />
      <span>
        <Water far cup={cup} side={side} glass={v.glass} onSpill={spill} label={zh ? `${name} 顶着的水，还剩 ${ml}` : `What ${name} is carrying: ${ml} left`} />
      </span>
    </span>
  );
}

/** a drop outside the glass: where it is and how fast it goes (glass widths, from its top left; a second), and how big */
type Drop = { x: number; y: number; u: number; v: number; r: number; age: number };
const LASTS = 0.75;
/** a glass is as tall as a phone, in its own widths (topoff.css) */
const TALL = 1 / 0.462;
/** how far round the glass there is room for them, in glass widths */
const ROUND = 1.1;
/** Them, `dt` later. */
function sprinkle(el: HTMLCanvasElement, drops: Drop[], dt: number): Drop[] {
  if (!drops.length && !el.dataset.wet) return drops;
  const k = Math.min(2, window.devicePixelRatio || 1);
  const [w, h] = [Math.round(el.clientWidth * k), Math.round(el.clientHeight * k)];
  if (el.width !== w || el.height !== h) [el.width, el.height] = [w, h];
  const g = el.getContext("2d")!;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, w, h);
  const wide = w / (1 + 2 * ROUND);
  g.setTransform(wide, 0, 0, wide, ROUND * wide, ROUND * wide);
  g.fillStyle = getComputedStyle(el).color;
  for (const d of drops) {
    d.age += dt / LASTS;
    d.v += 3.4 * dt;
    d.x += d.u * dt;
    d.y += d.v * dt;
    g.globalAlpha = Math.max(0, Math.min(1, 2.4 * (1 - d.age)));
    g.beginPath();
    g.arc(d.x, d.y, d.r * (1.1 - 0.5 * d.age), 0, Math.PI * 2);
    g.fill();
  }
  const stay = drops.filter((d) => d.age < 1);
  if (stay.length) el.dataset.wet = "";
  else {
    delete el.dataset.wet;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, w, h);
  }
  return stay;
}

/** Both, each to go beside its tub. `none`: this phone is one of them, with the whole screen for it. */
export function farGlasses({ far, v, ml, pouring, zh, name, none }: { far: Pair; v: TopoffView; ml: Record<Side, number>; pouring: Side[]; zh: boolean; name: (pid: string) => string; none?: boolean }) {
  if (none || v.phase === "ready") return undefined;
  return Object.fromEntries(
    SIDES.flatMap((side) => {
      const pid = v.log.find((t) => t.heat === v.heat && t.side === side)?.pid ?? v.up.find((r) => r.side === side)?.pid;
      return pid ? [[side, <FarGlass key={`${far.round}-${pid}`} far={far.of[side]} v={v} side={side} pouring={pouring.includes(side)} full={ml[side] >= v.tubs[side]} zh={zh} name={name(pid)} />]] : [];
    }),
  );
}

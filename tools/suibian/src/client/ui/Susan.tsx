// The table with its lazy Susan, seen from above: 随便's one picture, from the home page to the
// result (2026-12-21). On the home page a finger can throw it; at the table everyone sits around it;
// on a tie it turns and the dish that stops in front of 骰子团子 is where the table eats.
//
// The disc is turned by one transform, written straight on the element. While a finger holds it, it
// is the finger; let go, it keeps the finger's speed, slows down by friction and lands with a dish in
// front; caught again on the way, it stops where it is (physics.ts).
import type { ComponentChildren } from "preact";
import { useEffect, useImperativeHandle, useLayoutEffect, useRef } from "preact/hooks";
import type { MutableRef } from "preact/hooks";
import { Dish, type DishId } from "../art/dish";
import { buzz, reduced } from "../motion";
import { Trail, glide, reach, spring, type Run } from "../physics";

export interface Plate {
  key: string;
  dish: DishId;
  /** What a reader hears: the dish's name. */
  label: string;
  /** Picked. */
  on?: boolean;
}

export type How = "held" | "thrown" | "set";

export interface SusanHandle {
  /** Throw it, as a finger would. */
  spin(): void;
  /** Bring a dish to the front. */
  turnTo(i: number): void;
}

const mod = (a: number, n: number) => ((a % n) + n) % n;

export function Susan(p: {
  plates: Plate[];
  /** What's in the middle: a button, the invite, a name. */
  hub?: ComponentChildren;
  /** Around the table: seats, 骰子团子. */
  children?: ComponentChildren;
  /** A finger can turn it. */
  loose?: boolean;
  onPlate?: (i: number) => void;
  /** Which dish is in front, as it turns: under a finger, by itself, or just set there. */
  onFront?: (i: number, how: How) => void;
  /** It came to rest after being thrown. */
  onLand?: (i: number) => void;
  /** A finger is on it: it may be thrown in a moment. */
  onHold?: () => void;
  /** Turned from outside (the tie's wheel, on the server's clock): degrees, every frame. */
  angle?: MutableRef<((step: (deg: number) => void) => () => void) | null>;
  handle?: MutableRef<SusanHandle | null>;
  /** No tick for each dish that passes the front: it turns by itself, and nobody is choosing. */
  quiet?: boolean;
  class?: string;
  label?: string;
}) {
  const root = useRef<HTMLDivElement>(null);
  const disc = useRef<HTMLDivElement>(null);
  const deg = useRef(0);
  const front = useRef(0);
  const motion = useRef<Run | null>(null);
  const latest = useRef(p);
  latest.current = p;
  const n = p.plates.length || 1;
  const step = 360 / n;

  const show = (a: number, how: How = "thrown") => {
    deg.current = a;
    if (disc.current) disc.current.style.transform = `rotate(${a}deg)`;
    const i = mod(Math.round(-a / step), n);
    if (i !== front.current) {
      front.current = i;
      if (how !== "set" && !latest.current.quiet) {
        buzz(4);
        root.current?.querySelector<HTMLElement>(".chopsticks")?.animate?.([{ transform: "rotate(0)" }, { transform: "rotate(-7deg)" }, { transform: "rotate(0)" }], { duration: 120 });
      }
      latest.current.onFront?.(i, how);
    }
  };
  const stop = () => {
    motion.current?.stop();
    motion.current = null;
  };
  /** The angle nearest `near` that has a dish in front (dish `i`, when one is asked for). */
  const landing = (near: number, i?: number) => (i === undefined ? Math.round(near / step) * step : -i * step + 360 * Math.round((near + i * step) / 360));

  const turnTo = (i: number, land = false) => {
    stop();
    const to = landing(deg.current, i);
    const done = () => {
      motion.current = null;
      if (land) latest.current.onLand?.(front.current);
    };
    if (reduced()) return show(to, "set"), done();
    motion.current = spring({ from: deg.current, to, response: 480, near: 0.05 }, (a) => show(a), done);
  };
  /** Thrown at `v` degrees per ms: it lands where friction would take it, on the nearest dish. */
  const thrown = (v: number) => {
    stop();
    const to = landing(deg.current + reach(v, 640));
    const done = () => {
      motion.current = null;
      latest.current.onLand?.(front.current);
    };
    if (reduced()) return show(to, "set"), done();
    motion.current = glide({ from: deg.current, to, v, near: 0.05 }, (a) => show(a), done);
  };
  useImperativeHandle(p.handle ?? { current: null }, () => ({
    spin: () => thrown((Math.random() < 0.5 ? -1 : 1) * (1.1 + Math.random() * 0.7)),
    turnTo: (i) => turnTo(i),
  }), [n]);

  // Other dishes on it: it starts over with the first in front.
  useLayoutEffect(() => {
    stop();
    front.current = 0;
    show(0, "set");
    latest.current.onFront?.(0, "set");
  }, [n]);
  useLayoutEffect(() => p.angle?.current?.((a) => show(a)) ?? undefined, [n]);
  useEffect(() => stop, []);

  // Where the page has nothing to scroll, the table takes every drag; where it does, up and down stay the page's.
  useEffect(() => {
    const el = disc.current;
    if (!el || !p.loose) return;
    const fit = () => el.classList.toggle("fits", document.documentElement.scrollHeight <= innerHeight + 1);
    const seen = new ResizeObserver(fit);
    seen.observe(document.body);
    addEventListener("resize", fit);
    fit();
    return () => {
      seen.disconnect();
      removeEventListener("resize", fit);
    };
  }, [p.loose]);

  const hold = useRef<{ id: number; cx: number; cy: number; x: number; y: number; last: number; turned: boolean; trail: Trail } | null>(null);
  const angleOf = (x: number, y: number, h: { cx: number; cy: number }) => (Math.atan2(y - h.cy, x - h.cx) * 180) / Math.PI;
  const down = (e: PointerEvent) => {
    if (!p.loose || !e.isPrimary || e.button !== 0) return;
    const box = disc.current!.getBoundingClientRect();
    const h = { id: e.pointerId, cx: box.left + box.width / 2, cy: box.top + box.height / 2, x: e.clientX, y: e.clientY, last: 0, turned: !!motion.current, trail: new Trail() };
    // Caught while it was turning: it stops under the finger, and letting go is not a tap on a dish.
    stop();
    h.last = angleOf(e.clientX, e.clientY, h);
    h.trail.add(deg.current, 0, e.timeStamp);
    hold.current = h;
    p.onHold?.();
  };
  const move = (e: PointerEvent) => {
    const h = hold.current;
    if (!h || h.id !== e.pointerId) return;
    if (!h.turned) {
      if (Math.hypot(e.clientX - h.x, e.clientY - h.y) < 7) return;
      h.turned = true;
      // From here on, not from where it was touched: no jump.
      h.last = angleOf(e.clientX, e.clientY, h);
    }
    if (!disc.current!.hasPointerCapture(e.pointerId)) disc.current!.setPointerCapture(e.pointerId);
    const a = angleOf(e.clientX, e.clientY, h);
    show(deg.current + (mod(a - h.last + 180, 360) - 180), "held");
    h.last = a;
    h.trail.add(deg.current, 0, e.timeStamp);
  };
  /** Brought to rest with a dish in front, as if nothing had been asked. */
  const settle = () => {
    const to = landing(deg.current);
    motion.current = reduced() ? (show(to, "set"), null) : spring({ from: deg.current, to, response: 420, near: 0.05 }, (a) => show(a, "held"), () => (motion.current = null));
  };
  const up = (e: PointerEvent, cancel = false) => {
    const h = hold.current;
    if (!h || h.id !== e.pointerId) return;
    hold.current = null;
    if (!h.turned) return;
    // The page took the finger to scroll: that wasn't a throw, and picks nothing.
    if (cancel) return settle();
    // (the click that follows a drag is not a pick)
    const swallow = (c: Event) => (c.stopPropagation(), c.preventDefault());
    disc.current!.addEventListener("click", swallow, { capture: true, once: true });
    setTimeout(() => disc.current?.removeEventListener("click", swallow, { capture: true }), 60);
    const v = h.trail.speed(e.timeStamp).x;
    if (Math.abs(v) < 0.03) return settle();
    thrown(Math.max(-2.6, Math.min(2.6, v)));
  };

  return (
    <div class={`susan ${p.class ?? ""}`} ref={root} role="group" aria-label={p.label}>
      <div class="susan-table" aria-hidden="true" />
      <div class={`susan-disc${p.loose ? " loose" : ""}`} ref={disc} onPointerDown={down} onPointerMove={move} onPointerUp={(e) => up(e)} onPointerCancel={(e) => up(e, true)}>
        {p.plates.map((plate, i) => (
          <div key={plate.key} class={`susan-plate${plate.on ? " on" : ""}`} style={`--a:${step * i}deg`}>
            {p.onPlate ? (
              <button type="button" class="plate press" aria-label={plate.label} aria-pressed={!!plate.on} onClick={() => p.onPlate!(i)}>
                <Dish id={plate.dish} />
              </button>
            ) : (
              <span class="plate">
                <Dish id={plate.dish} />
              </span>
            )}
          </div>
        ))}
      </div>
      {p.hub && <div class="susan-hub">{p.hub}</div>}
      {p.children}
    </div>
  );
}

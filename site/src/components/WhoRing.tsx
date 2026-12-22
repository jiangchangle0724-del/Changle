import { useCallback, useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import type { Person } from "../lib/crowd";
import { haptic } from "../lib/homeAudio";
import { play, reduced } from "../lib/motion";
import { seatNumber } from "../lib/people";
import { fetchFaces, Guest } from "../online/table/Guest";
import { useStore } from "../store";
import { LOW, nameRoom, part, placeOf, round, sizeFor, spot } from "./ring";
import "./WhoRing.css";

/** Where somebody is: their place on the way round and how fast they go, how far off it a finger left them, how big. */
type Body = { u: number; v: number; dx: number; dy: number; k: number; x: number; y: number; w: number };
type Hand = { id: string; pointer: number; sx: number; sy: number; ox: number; oy: number; x: number; y: number; on: boolean };

/** How far a finger goes before it has picked somebody up; how quickly people step along the table's edge (1/s). */
const LIFT = 7;
const PACE = 10;

const SQUISH: Keyframe[] = [
  { transform: "none" },
  { transform: "scale(1.2, 0.7)", offset: 0.18, easing: "ease-out" },
  { transform: "translateY(-8%) scale(0.9, 1.12)", offset: 0.5, easing: "ease-in-out" },
  { transform: "none" },
];

/**
 * Tonight's people round a small table, 骰子团子 every one: the first at the front, the next to their left.
 * A tap chooses someone; held and dragged they change places, the others stepping along the edge of the table
 * to let them in (never across it). Positions are written straight to the elements, and only while something
 * moves. With a keyboard: the arrows move whoever has the focus.
 */
export function WhoRing({ people, chosen, onChoose, onMove, hub }: { people: Person[]; chosen?: string; onChoose: (id?: string) => void; onMove: (id: string, to: number) => void; /** what stands in the middle of the table */ hub: ReactNode }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  const box = useRef<HTMLDivElement>(null);
  const seats = useRef(new Map<string, HTMLElement>()).current;
  const names = useRef(new Map<string, HTMLElement>()).current;
  const bodies = useRef(new Map<string, Body>()).current;
  const now = useRef({ people, onMove }).current;
  now.people = people;
  now.onMove = onMove;
  const m = useRef({ unit: 1, w: 390, h: 272, raf: 0, last: 0 }).current;
  const hand = useRef<Hand | null>(null);
  const dragged = useRef(false);
  const [held, setHeld] = useState<string>();
  const [glad, setGlad] = useState<string>();
  useEffect(fetchFaces, []);

  /** Someone where they are now: standing at their place, or in hand. */
  const put = useCallback(
    (id: string, b: Body) => {
      const el = seats.get(id);
      if (!el) return;
      const s = spot(b.u);
      const h = hand.current?.id === id && hand.current.on ? hand.current : null;
      b.x = h ? h.x : m.w / 2 + s.x * m.unit + b.dx;
      b.y = h ? h.y : m.h / 2 + (s.y + LOW) * m.unit + b.dy;
      el.style.transform = `translate(${b.x.toFixed(1)}px, ${b.y.toFixed(1)}px) scale(${(b.k * s.k * m.unit * (h ? 1.12 : 1)).toFixed(3)})`;
      el.style.zIndex = String(h ? 200 : s.z);
      const tag = names.get(id);
      if (!tag) return;
      // (a name at the edge of the screen comes in a little, to be read whole)
      const x = Math.max(4, Math.min(m.w - 4 - b.w, b.x - b.w / 2));
      tag.style.transform = `translate(${x.toFixed(1)}px, ${(b.y - 5).toFixed(1)}px)`;
      tag.style.zIndex = String(h ? 201 : 100 + s.z);
    },
    [m, names, seats],
  );

  const step = useCallback(
    (dt: number) => {
      const n = now.people.length;
      const size = sizeFor(n);
      let busy = false;
      now.people.forEach((p, i) => {
        const b = bodies.get(p.id);
        if (!b) return;
        const inHand = hand.current?.id === p.id && hand.current.on;
        if (!inHand) {
          const d = round(b.u, i / n);
          b.v += (d * PACE * PACE - 2 * PACE * b.v) * dt;
          b.u = part(b.u + b.v * dt);
          const e = Math.exp(-dt / 0.09);
          b.dx *= e;
          b.dy *= e;
          if (Math.abs(d) < 0.0006 && Math.abs(b.v) < 0.004 && Math.abs(b.dx) + Math.abs(b.dy) < 0.4) Object.assign(b, { u: i / n, v: 0, dx: 0, dy: 0 });
          else busy = true;
        }
        const grow = size - b.k;
        if (Math.abs(grow) < 0.003) b.k = size;
        else {
          b.k += grow * (1 - Math.exp(-dt / 0.08));
          busy = true;
        }
        put(p.id, b);
      });
      return busy || !!hand.current?.on;
    },
    [bodies, now, put],
  );

  const run = useCallback(() => {
    if (reduced() && !hand.current?.on) {
      now.people.forEach((p, i) => {
        const b = bodies.get(p.id);
        if (b) put(p.id, Object.assign(b, { u: i / now.people.length, v: 0, dx: 0, dy: 0, k: sizeFor(now.people.length) }));
      });
      return;
    }
    if (m.raf) return;
    m.last = performance.now();
    const frame = (t: number) => {
      const dt = Math.min(0.032, Math.max(0, (t - m.last) / 1000));
      m.last = t;
      m.raf = step(dt) ? requestAnimationFrame(frame) : 0;
    };
    m.raf = requestAnimationFrame(frame);
  }, [bodies, m, now, put, step]);

  // someone new stands at their place at once (they come in with a hop); the others step aside
  useLayoutEffect(() => {
    const n = people.length;
    people.forEach((p, i) => {
      const w = names.get(p.id)?.offsetWidth ?? 0;
      const b = bodies.get(p.id);
      if (b) b.w = w;
      else bodies.set(p.id, { u: i / n, v: 0, dx: 0, dy: 0, k: sizeFor(n), x: 0, y: 0, w });
      put(p.id, bodies.get(p.id)!);
    });
    for (const id of bodies.keys()) if (!people.some((p) => p.id === id)) bodies.delete(id);
    run();
  }, [bodies, names, people, put, run]);

  // as big as the room it is given
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const size = () => {
      m.w = el.clientWidth;
      m.h = el.clientHeight;
      m.unit = Math.min(m.h / 272, m.w / 384);
      el.style.setProperty("--u", `${m.unit}px`);
      for (const [id, b] of bodies) put(id, b);
    };
    size();
    const ro = new ResizeObserver(size);
    ro.observe(el);
    return () => {
      ro.disconnect();
      cancelAnimationFrame(m.raf);
      m.raf = 0;
    };
  }, [bodies, m, put]);

  const cheer = (id: string) => {
    setGlad(id);
    window.setTimeout(() => setGlad((g) => (g === id ? undefined : g)), 750);
  };

  const onDown = (p: Person) => (e: PointerEvent<HTMLButtonElement>) => {
    if (!e.isPrimary || e.button) return;
    dragged.current = false;
    const b = bodies.get(p.id);
    if (!b) return;
    hand.current = { id: p.id, pointer: e.pointerId, sx: e.clientX, sy: e.clientY, ox: b.x - e.clientX, oy: b.y - e.clientY, x: b.x, y: b.y, on: false };
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // (a pointer already gone)
    }
  };
  const onDrag = (e: PointerEvent) => {
    const h = hand.current;
    if (!h || h.pointer !== e.pointerId) return;
    if (!h.on) {
      if (Math.hypot(e.clientX - h.sx, e.clientY - h.sy) < LIFT) return;
      h.on = true;
      dragged.current = true;
      setHeld(h.id);
      haptic(8);
      run();
    }
    h.x = e.clientX + h.ox;
    h.y = e.clientY + h.oy;
    const b = bodies.get(h.id);
    if (!b) return;
    // the place on the table's edge nearest to the finger: whoever stands there makes room
    b.u = placeOf((h.x - m.w / 2) / m.unit, (h.y - m.h / 2) / m.unit - LOW);
    b.v = 0;
    const n = now.people.length;
    const to = Math.round(b.u * n) % n;
    if (now.people[to]?.id !== h.id) {
      haptic(5);
      now.onMove(h.id, to);
    }
  };
  const onUp = (e: PointerEvent) => {
    const h = hand.current;
    if (!h || h.pointer !== e.pointerId) return;
    hand.current = null;
    if (!h.on) return;
    setHeld(undefined);
    cheer(h.id);
    const b = bodies.get(h.id);
    if (b) {
      // put down where the finger left them, they walk to their place from there
      const s = spot(b.u);
      b.dx = h.x - (m.w / 2 + s.x * m.unit);
      b.dy = h.y - (m.h / 2 + (s.y + LOW) * m.unit);
    }
    run();
  };
  const onTap = (p: Person) => () => {
    // (the click that ends a drag isn't a tap)
    if (dragged.current) return void (dragged.current = false);
    play(seats.get(p.id)?.querySelector(".guest-body"), SQUISH, { duration: 420 });
    cheer(p.id);
    haptic(6);
    onChoose(p.id);
  };
  const onKey = (p: Person, i: number) => (e: KeyboardEvent) => {
    const by = e.key === "ArrowLeft" ? 1 : e.key === "ArrowRight" ? -1 : 0;
    if (!by) return;
    e.preventDefault();
    onMove(p.id, part((i + by) / people.length) * people.length);
  };

  // whoever has just left stays a moment longer, to go with a hop, from where they stood
  const stood = useRef(new Map<string, Body>()).current;
  useEffect(() => {
    for (const [id, b] of bodies) stood.set(id, b);
  });
  const [leaving, setLeaving] = useState<{ p: Person; b: Body }[]>([]);
  const was = useRef(people);
  useLayoutEffect(() => {
    const gone = was.current.flatMap((p) => {
      const b = people.some((x) => x.id === p.id) ? undefined : stood.get(p.id);
      return b ? [{ p, b }] : [];
    });
    was.current = people;
    if (!gone.length || gone.length > 3) return;
    setLeaving(gone);
    const id = window.setTimeout(() => setLeaving([]), 340);
    return () => window.clearTimeout(id);
  }, [people, stood]);

  return (
    <div className="who" ref={box} style={{ ["--low" as string]: LOW, ["--name" as string]: nameRoom(people.length) }} onClick={(e) => e.target === e.currentTarget && onChoose(undefined)}>
      <img className="who-table" src="/art/v1/table/base.webp" alt="" width={648} height={492} draggable={false} />
      <div className="who-hub">{hub}</div>
      {people.map((p, i) => (
        <button
          key={p.id}
          type="button"
          ref={(el) => void (el ? seats.set(p.id, el) : seats.delete(p.id))}
          className={`who-seat${p.id === chosen ? " is-on" : ""}${p.id === held ? " is-held" : ""}`}
          style={{ ["--wait" as string]: i }}
          onPointerDown={onDown(p)}
          onPointerMove={onDrag}
          onPointerUp={onUp}
          onPointerCancel={onUp}
          onClick={onTap(p)}
          onKeyDown={onKey(p, i)}
          aria-pressed={p.id === chosen}
          aria-label={zh ? `${p.name}，第 ${i + 1} 个。点一下改名字，左右键换座位` : `${p.name}, number ${i + 1}. Press to rename, arrow keys to change places`}
        >
          <i className="who-shade" />
          <Guest c={p.c ?? i} hat={p.h} mood={p.id === held ? "wow" : p.id === glad ? "happy" : "idle"} />
        </button>
      ))}
      {people.map((p) => (
        <b key={p.id} ref={(el) => void (el ? names.set(p.id, el) : names.delete(p.id))} className={`who-name${seatNumber(p.name) ? " is-number" : ""}${p.id === chosen ? " is-on" : ""}`} aria-hidden="true">
          {p.name}
        </b>
      ))}
      {leaving.map(({ p, b }) => (
        <span key={`${p.id}-gone`} className="who-seat is-gone" style={{ transform: `translate(${b.x}px, ${b.y}px) scale(${b.k * spot(b.u).k * m.unit})`, zIndex: 90 }} aria-hidden="true">
          <Guest c={p.c ?? 0} hat={p.h} mood="happy" later />
        </span>
      ))}
    </div>
  );
}

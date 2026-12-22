import { forwardRef, useCallback, useEffect, useImperativeHandle, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import type { GameMeta } from "../games/registry";
import { ART, art } from "../lib/art";
import { audioRunning, haptic, homeSfx as sfx } from "../lib/homeAudio";
import { reduced } from "../lib/motion";
import { useStore } from "../store";

/*
 * The lazy Susan: the site's name, and the way to pick a game. It turns under the finger and coasts
 * on; the dish at the front is the game that starts.
 *
 * The pictures (docs/ART.md) were drawn looking down 35 degrees, so the table's top is a flat picture
 * laid back by the other 55 in CSS, and the dishes stand round it as upright pictures placed with the
 * same arithmetic. Seven dishes fit; more games than that come round through the back of the table,
 * behind 骰子团子, so turning goes through all of them and never ends.
 */
const SEATS = 7;
const STEP = (2 * Math.PI) / SEATS;
const TILT = (55 * Math.PI) / 180;
const SIN = Math.sin(TILT);
const COS = Math.cos(TILT);
/** the ring the dishes stand on, on a 390px phone; everything below is measured in it */
const RING = 150;
/** how far the eye is from the middle of the table, in rings */
const EYE = 2.8;
/** how much bigger a dish is at the front than level with the hub */
const FRONT = EYE / (EYE - SIN);
/** a dish's picture level with the hub, in rings (table.css has the pixels, and where in it the plate's middle is) */
const DISH = 0.98;
const mod = (n: number, m: number) => ((n % m) + m) % m;

type Mood = "idle" | "blink" | "left" | "right" | "wave" | "cheer" | "dizzy" | "wow";
const MOODS: Mood[] = ["idle", "blink", "left", "right", "wave", "cheer", "dizzy", "wow"];

/** Pictures that have arrived, held so the browser keeps them at hand: a dish keeps its lid on until its own has. */
const arrived = new Map<string, HTMLImageElement>();

export type TableHandle = {
  /** a long turn that stops on a game nobody chose */
  whirl: () => void;
  /** one dish along */
  step: (by: 1 | -1) => void;
};

/**
 * Where the table is: `pos` is the number of the dish at the front, counting on for ever in both
 * directions. At rest, under a finger, coasting to a dish (a critically damped spring, so it carries
 * on at exactly the finger's speed and can be caught again at any moment), or whirling.
 */
type Motion =
  | { kind: "rest" }
  | { kind: "drag" }
  | { kind: "coast"; at: number; from: number; to: number; v: number; w: number }
  | { kind: "whirl"; at: number; from: number; to: number };

const WINDUP = 0.24;
const WHIRL = 3;
const whirlAt = (t: number, from: number, to: number) => {
  // it pulls back a little first, then lets go
  const back = 0.34;
  if (t < WINDUP) return from - back * Math.sin((t / WINDUP) * (Math.PI / 2));
  const p = Math.min(1, (t - WINDUP) / WHIRL);
  return from - back + (to - from + back) * (1 - Math.pow(1 - p, 3.4));
};

export const Table = forwardRef<
  TableHandle,
  {
    /** every game on the table, in order */
    games: GameMeta[];
    /** how many of the first ones this table can start right now: a whirl stops at one of those */
    lucky?: number;
    /** the one at the front when the table is first laid */
    first?: number;
    /** a new dish is at the front; `still` once it has stopped there */
    onFront: (index: number, still: boolean) => void;
    /** the dish at the front was tapped */
    onOpen: (game: GameMeta) => void;
    /** the first turn of the visit: the table comes round by itself once */
    intro: boolean;
    onTouched?: () => void;
  }
>(function Table({ games, lucky = 0, first = 0, onFront, onOpen, intro, onTouched }, handle) {
  const { lang, ui } = useStore();
  const n = games.length;
  const stage = useRef<HTMLDivElement>(null);
  const top = useRef<HTMLDivElement>(null);
  const dishes = useRef<(HTMLButtonElement | null)[]>([]);
  const [front, setFront] = useState(first);
  const [mood, setMood] = useState<Mood>("idle");
  const [, redraw] = useState(0);
  // lids that came off a moment ago: only those dishes pop up, not each one that comes round again
  const fresh = useRef(new Set<string>()).current;
  const unit = useRef(0);
  const m = useRef({ pos: first, v: 0, motion: { kind: "rest" } as Motion, raf: 0, front: first, moodUntil: 0 }).current;
  const calls = useRef({ onFront, onOpen, onTouched, games, lucky });
  calls.current = { onFront, onOpen, onTouched, games, lucky };

  const feel = useCallback(
    (next: Mood, ms = 0) => {
      m.moodUntil = ms ? performance.now() + ms : 0;
      setMood(next);
    },
    [m],
  );

  /** Everything on the table at `pos`, written straight to the elements: a frame never waits for React. */
  const draw = useCallback(() => {
    const u = unit.current;
    if (!u) return;
    const R = RING * u;
    if (top.current) top.current.style.transform = `rotateX(55deg) rotateZ(${((m.pos * STEP * 180) / Math.PI).toFixed(3)}deg)`;
    // things on a turning table lean the other way
    const lean = Math.max(-9, Math.min(9, m.v * -0.9));
    for (let s = 0; s < SEATS; s++) {
      const el = dishes.current[s];
      if (!el) continue;
      const i = s + SEATS * Math.round((m.pos - s) / SEATS);
      const a = (i - m.pos) * STEP;
      const c = Math.cos(a);
      const k = EYE / (EYE - c * SIN);
      const x = R * Math.sin(a) * k;
      const y = R * c * COS * k;
      el.style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0) rotate(${(lean * (0.4 + 0.6 * Math.abs(c))).toFixed(2)}deg) scale(${(k / FRONT).toFixed(4)})`;
      el.style.zIndex = String(50 + Math.round(c * 40));
      // the far side of the table is in the dark; the one dish that changes hands behind the hub fades through
      const light = (0.56 + 0.44 * Math.pow((c + 1) / 2, 0.8)).toFixed(2);
      if (el.dataset.light !== light) {
        el.dataset.light = light;
        el.style.filter = light === "1.00" ? "" : `brightness(${light})`;
      }
      const edge = Math.abs(i - m.pos);
      el.style.opacity = edge > 3.2 ? String(Math.max(0, (3.5 - edge) / 0.3).toFixed(2)) : "1";
    }
  }, [m]);

  const settle = useCallback(() => {
    m.motion = { kind: "rest" };
    m.v = 0;
    draw();
    calls.current.onFront(mod(m.front, calls.current.games.length), true);
  }, [draw, m]);

  const frame = useCallback(
    (now: number) => {
      const mo = m.motion;
      if (mo.kind === "rest") return;
      const was = m.pos;
      let done = false;
      if (mo.kind === "coast") {
        const t = (now - mo.at) / 1000;
        const A = mo.from - mo.to;
        const B = mo.v + mo.w * A;
        const e = Math.exp(-mo.w * t);
        m.pos = mo.to + (A + B * t) * e;
        m.v = (B - mo.w * (A + B * t)) * e;
        if (Math.abs(m.pos - mo.to) < 0.002 && Math.abs(m.v) < 0.02) {
          m.pos = mo.to;
          done = true;
        }
      } else if (mo.kind === "whirl") {
        const t = (now - mo.at) / 1000;
        m.pos = whirlAt(t, mo.from, mo.to);
        m.v = (m.pos - whirlAt(Math.max(0, t - 1 / 60), mo.from, mo.to)) * 60;
        if (t >= WINDUP + WHIRL) {
          m.pos = mo.to;
          done = true;
        }
      } else m.v += (0 - m.v) * 0.12; // a finger holding still: the lean straightens up
      const front = Math.round(m.pos);
      if (front !== m.front) {
        m.front = front;
        setFront(front);
        calls.current.onFront(mod(front, calls.current.games.length), false);
        // (not before the first tap: starting the sound engine takes a slow phone a tenth of a second, for a tick nobody hears)
        if (audioRunning()) sfx.tick(1.15 - Math.min(0.6, Math.abs(m.v) * 0.03));
        haptic(4);
      }
      draw();
      if (Math.abs(m.pos - was) > 0.02 && !m.moodUntil) setMood(m.v > 0 ? "left" : "right");
      if (done) {
        const whirled = mo.kind === "whirl";
        settle();
        if (whirled) {
          sfx.settle();
          haptic([10, 40, 18]);
          feel("cheer", 1700);
          stage.current?.setAttribute("data-won", "");
          window.setTimeout(() => stage.current?.removeAttribute("data-won"), 1500);
        } else if (m.moodUntil < now) feel("idle");
        return;
      }
      m.raf = requestAnimationFrame(frame);
    },
    [draw, feel, m, settle],
  );

  const run = useCallback(
    (motion: Motion) => {
      m.motion = motion;
      cancelAnimationFrame(m.raf);
      if (motion.kind !== "rest") m.raf = requestAnimationFrame(frame);
    },
    [frame, m],
  );

  const coast = useCallback(
    (to: number, v = m.v, tau = 0.17) => {
      if (reduced()) {
        m.pos = to;
        m.front = to;
        setFront(to);
        return settle();
      }
      run({ kind: "coast", at: performance.now(), from: m.pos, to, v, w: 1 / tau });
    },
    [m, run, settle],
  );

  const whirl = useCallback(() => {
    if (m.motion.kind === "whirl") return;
    const from = Math.round(m.pos);
    const size = calls.current.games.length;
    // two rounds of the table and a bit, to any game but the one it left: one these people can start here
    // and now, if there are a few
    const now = mod(from, size);
    const pool = Array.from({ length: calls.current.lucky > 2 ? calls.current.lucky : size }, (_, i) => i).filter((i) => i !== now);
    const pick = pool[Math.floor(Math.random() * pool.length)] ?? now;
    const least = from + 2 * SEATS + 1;
    const to = least + mod(pick - least, size);
    loadAll(calls.current.games);
    if (reduced()) return coast(to);
    feel("wow", WINDUP * 1000 + 500);
    haptic(6);
    run({ kind: "whirl", at: performance.now(), from: m.pos, to });
  }, [coast, feel, m, run]);

  useImperativeHandle(handle, () => ({ whirl, step: (by) => coast(Math.round(m.motion.kind === "coast" ? m.motion.to : m.pos) + by) }), [coast, m, whirl]);

  // table.css says how big the table is on each kind of screen; the round part, 426 units across, tells the script
  useLayoutEffect(() => {
    const eye = top.current?.parentElement;
    if (!eye) return;
    const size = () => {
      unit.current = eye.getBoundingClientRect().width / 426;
      draw();
    };
    size();
    const ro = new ResizeObserver(size);
    ro.observe(eye);
    return () => {
      ro.disconnect();
      cancelAnimationFrame(m.raf);
    };
  }, [draw, m]);

  // new games on the table (a filter, more people): whatever is at the front stays there
  const laid = useRef(games);
  useLayoutEffect(() => {
    if (laid.current === games) return;
    const now = laid.current[mod(m.front, laid.current.length)];
    laid.current = games;
    const at = Math.max(0, games.findIndex((g) => g.id === now?.id));
    const pos = at + games.length * Math.round((m.front - at) / games.length);
    m.pos = m.front = pos;
    setFront(pos);
    run({ kind: "rest" });
    settle();
    draw();
  }, [draw, games, m, run, settle]);

  // the first visit: the table comes round once by itself, so nobody has to be told that it turns
  useEffect(() => {
    if (reduced()) return;
    if (!intro) {
      const id = window.setTimeout(() => feel("wave", 1500), 700);
      return () => window.clearTimeout(id);
    }
    m.pos = first - 5;
    m.front = first - 5;
    setFront(first - 5);
    draw();
    const id = window.setTimeout(() => {
      feel("wave", 2400);
      coast(first, 9, 0.42);
    }, 260);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 骰子团子 blinks, and goes back to itself after a mood
  useEffect(() => {
    if (reduced()) return;
    let id = 0;
    const live = () => {
      const now = performance.now();
      if (m.moodUntil && now > m.moodUntil) {
        m.moodUntil = 0;
        setMood("idle");
      } else if (!m.moodUntil && m.motion.kind === "rest" && !document.hidden) {
        setMood("blink");
        window.setTimeout(() => !m.moodUntil && m.motion.kind === "rest" && setMood("idle"), 130);
      }
      id = window.setTimeout(live, m.moodUntil ? Math.max(60, m.moodUntil - now) : 2600 + Math.random() * 2600);
    };
    id = window.setTimeout(live, 1500);
    return () => window.clearTimeout(id);
  }, [m, mood]);

  // the rest of the pictures once the page has settled (not on a connection that asks for less)
  useEffect(() => {
    const thrifty = (navigator as { connection?: { saveData?: boolean } }).connection?.saveData;
    const id = window.setTimeout(() => {
      for (const name of MOODS) new Image().src = art("mascot", name);
      if (!thrifty) loadAll(calls.current.games);
    }, 2200);
    return () => window.clearTimeout(id);
  }, []);

  /* ---------- the finger ---------- */
  const finger = useRef<{ id: number; x: number; y: number; from: number; moved: boolean; caught: boolean; trail: { t: number; x: number }[] } | null>(null);
  const perPx = () => 1 / (RING * unit.current * FRONT * STEP);

  const onDown = (e: PointerEvent) => {
    if (!e.isPrimary || e.button) return;
    calls.current.onTouched?.();
    // a touch stops the table wherever it is, and that touch isn't a tap on a dish
    const caught = m.motion.kind !== "rest" && Math.abs(m.v) > 0.6;
    finger.current = { id: e.pointerId, x: e.clientX, y: e.clientY, from: m.pos, moved: false, caught, trail: [{ t: e.timeStamp, x: e.clientX }] };
    if (caught) run({ kind: "drag" });
    loadAll(calls.current.games);
  };
  const onMove = (e: PointerEvent) => {
    const f = finger.current;
    if (!f || f.id !== e.pointerId) return;
    const dx = e.clientX - f.x;
    if (!f.moved) {
      if (Math.abs(dx) < 7 || Math.abs(dx) < Math.abs(e.clientY - f.y)) return;
      f.moved = true;
      // from here on, so the table doesn't jump by what the finger has already travelled
      f.x = e.clientX;
      f.from = m.pos;
      stage.current?.setPointerCapture(e.pointerId);
      stage.current?.setAttribute("data-held", "");
      run({ kind: "drag" });
      return;
    }
    f.trail.push({ t: e.timeStamp, x: e.clientX });
    while (f.trail.length > 2 && e.timeStamp - f.trail[0].t > 90) f.trail.shift();
    m.pos = f.from - dx * perPx();
    m.v = -speed(f.trail) * perPx();
  };
  const onUp = (e: PointerEvent) => {
    const f = finger.current;
    if (!f || f.id !== e.pointerId) return;
    finger.current = null;
    stage.current?.removeAttribute("data-held");
    if (!f.moved) {
      if (f.caught) return coast(Math.round(m.pos), 0);
      if (e.type !== "pointerup") return;
      return tap(e.clientX, e.clientY);
    }
    // where it would coast to at this speed; a quick flick always turns at least one dish along
    const v = e.timeStamp - (f.trail[f.trail.length - 1]?.t ?? 0) > 90 ? 0 : m.v;
    const tau = 0.16 + 0.32 * Math.min(1, Math.abs(v) / 9);
    let to = Math.round(m.pos + v * tau);
    if (to === Math.round(f.from) && Math.abs(v) > 1.4) to += Math.sign(v);
    if (Math.abs(v) > 14) feel("dizzy", 2600);
    coast(to, v, tau);
  };

  /** Which dish is under the finger: the picture's box is square and mostly air, so by the plate and what stands on it, front to back. */
  const tap = (cx: number, cy: number) => {
    const box = stage.current?.getBoundingClientRect();
    if (!box) return;
    const u = unit.current;
    const seats = Array.from({ length: SEATS }, (_, k) => Math.round(m.pos) + (k % 2 ? (k + 1) / 2 : -k / 2));
    const cxHub = box.left + box.width / 2;
    const cyHub = box.top + HUB_Y * u;
    for (const i of seats) {
      const a = (i - m.pos) * STEP;
      const k = EYE / (EYE - Math.cos(a) * SIN);
      const w = RING * u * DISH * k;
      const dx = (cx - cxHub - RING * u * Math.sin(a) * k) / w;
      const dy = (cy - cyHub - RING * u * Math.cos(a) * COS * k) / w;
      const onPlate = (dx / 0.44) ** 2 + (dy / 0.27) ** 2 < 1;
      const onToy = Math.abs(dx) < 0.32 && dy < 0 && dy > -0.52;
      // 骰子团子 stands between the front dishes and the back ones: poke it and it picks for you
      if (Math.cos(a) < 0 && Math.hypot(cx - cxHub, cy - cyHub + 34 * u) < 40 * u) {
        sfx.pop();
        return whirl();
      }
      if (onPlate || onToy) return choose(i);
    }
  };
  const choose = (i: number) => {
    if (i === Math.round(m.pos)) {
      sfx.tap();
      calls.current.onOpen(calls.current.games[mod(i, calls.current.games.length)]);
    } else coast(i, 0, 0.2);
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    calls.current.onTouched?.();
    coast(Math.round(m.motion.kind === "coast" ? m.motion.to : m.pos) + (e.key === "ArrowRight" ? 1 : -1));
  };

  return (
    <div
      className="lazy-susan"
      ref={stage}
      role="group"
      aria-label={lang === "zh" ? "转桌：左右滑，挑一个游戏" : "The table: swipe to pick a game"}
      onPointerDown={onDown}
      onPointerMove={onMove}
      onPointerUp={onUp}
      onPointerCancel={onUp}
      onKeyDown={onKey}
    >
      <TableTop ref={top} />
      {Array.from({ length: SEATS }, (_, s) => {
        const i = s + SEATS * Math.round((front - s) / SEATS);
        const g = games[mod(i, n)];
        const here = i === front;
        const ready = arrived.has(g.id);
        return (
          <button
            key={s}
            type="button"
            className="susan-dish"
            ref={(el) => {
              dishes.current[s] = el;
            }}
            data-front={here || undefined}
            data-ready={ready || undefined}
            data-fresh={fresh.has(g.id) || undefined}
            tabIndex={here ? 0 : -1}
            aria-hidden={!here}
            aria-label={ui("openPick", { name: g.name[lang] })}
            onClick={() => choose(i)}
          >
            {!ready && <img className="susan-lid" src={`${ART}/table/cloche.webp`} alt="" decoding="sync" draggable={false} />}
            <img
              key={g.id}
              className="susan-toy"
              src={art("dish", g.id)}
              alt=""
              draggable={false}
              // a dish comes round with its picture on it, never a frame later
              decoding="sync"
              onLoad={(e) => {
                if (arrived.has(g.id)) return;
                arrived.set(g.id, e.currentTarget);
                fresh.add(g.id);
                redraw((k) => k + 1);
                window.setTimeout(() => fresh.delete(g.id), 500);
              }}
            />
          </button>
        );
      })}
      <img className="susan-mascot" data-mood={mood} src={art("mascot", mood)} alt="" decoding="sync" draggable={false} />
    </div>
  );
});

/** The hub's height in the stage on a 390px phone (table.css has the same number). */
const HUB_Y = 104;

/** px a millisecond over the last few points, as px a second */
function speed(trail: { t: number; x: number }[]) {
  const a = trail[0];
  const b = trail[trail.length - 1];
  return b.t > a.t ? ((b.x - a.x) / (b.t - a.t)) * 1000 : 0;
}

let loading = false;
/** Fetch every dish: a turning table must not show lids for long. */
function loadAll(games: GameMeta[]) {
  if (loading) return;
  loading = true;
  for (const g of games)
    if (!arrived.has(g.id)) {
      const img = new Image();
      img.onload = () => arrived.set(g.id, img);
      img.src = art("dish", g.id);
    }
}

/** The table without its dishes: the lacquer disc and its gold lip stand still, the inlay and the bulbs turn. index.html draws the same thing before any script has run. */
const TableTop = forwardRef<HTMLDivElement>(function TableTop(_, ref) {
  return (
    <>
      <img className="susan-base" src={`${ART}/table/base.webp`} alt="" decoding="sync" draggable={false} />
      <div className="susan-eye">
        <div className="susan-top" ref={ref}>
          <img src={`${ART}/table/inlay.svg`} alt="" decoding="sync" draggable={false} />
          <img className="susan-bulbs" src={`${ART}/table/bulbs.svg`} alt="" decoding="sync" draggable={false} />
        </div>
      </div>
      <div className="susan-spot" />
    </>
  );
});

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type MouseEvent, type PointerEvent, type ReactNode } from "react";
import { ART } from "../lib/art";
import { reduced } from "../lib/motion";
import { haptic } from "../lib/sfx";
import { openSky, type Launch, type Sky } from "../online/fire/sky";
import { picOf } from "../online/fire/things";
import { boom, chord, lampGoes, sizzle, toot, whistle } from "../online/fire/sound";
import { Guest } from "../online/table/Guest";
import { SEAT_COLORS, type Hat } from "../shared/looks";
import { useStore } from "../store";
import { Tick } from "../lib/tick";
import { BLESSINGS, nye, SHOUTS } from "./nyeText";

/** where the water begins, as a share of the scene's height: nye.css lays the city's picture so that its own does */
export const WATER = 0.8;
/** a rocket's climb, ms (sky.ts) */
const CLIMB = 620;
/** and a little over: what opens within it after a tap is heard */
const HEARD = 900;
/** a finger down for longer than this is holding a rocket back, ms */
const HELD = 240;
/** what a sparkler has written goes off this long after the finger is up: time enough for the next stroke */
const WRITTEN = 1150;
/** what a finger can do up there */
const TOOLS = ["rocket", "sparkler", "lantern"] as const;
type Tool = (typeof TOOLS)[number];
const HOW = { rocket: nye.rocketHow, sparkler: nye.sparklerHow, lantern: nye.lanternHow } as const;

const GOLD = "#ffd36b";

export type Someone = { id: string; c: number; h?: Hat };
/** Nobody of tonight's to show (the big screen, a phone that hasn't played): some of them, dressed for it. */
export const ANYONE: Someone[] = (["party", "bow", "shades", "beanie", "cat", "party", "flower", "bunny", "halo"] as Hat[]).map((h, i) => ({ id: `n${i}`, c: i, h }));

/**
 * Vancouver on New Year's Eve: the city across the water, whoever is here on the shore, and a sky with a few
 * fireworks in it. A tap sends one up to where the finger is, from one of them, in their colour; held, it is a bigger one.
 * Or the finger is a sparkler, and what it writes hangs there till it goes off; or it lets paper lanterns go. And whoever on
 * the shore is tapped jumps, and says something (Steve, 2026-12-30: 「这个界面也要再深度优化更有趣一点」). `grand`: it is
 * the new year, and the whole sky goes. `soon`: its last second, in which the first of those are on their way up, so
 * that they open on the stroke of midnight.
 */
export function NyeSky({ crew, grand, soon = false, tv = false, still = false, children }: { crew: Someone[]; grand: boolean; soon?: boolean; tv?: boolean; /** the last seconds: nothing says what a tap does */ still?: boolean; children: ReactNode }) {
  const { sound, tr, lang } = useStore();
  const root = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const sky = useRef<Sky | null>(null);
  const calm = useMemo(reduced, []);
  const now = useRef({ grand, sound, until: 0, crew });
  now.current = { ...now.current, grand, sound, crew };
  const [tapped, setTapped] = useState(tv);
  const [tool, setTool] = useState<Tool>("rocket");
  const [glad, setGlad] = useState(false);
  const calmDown = useRef(0);
  /** the next one that goes up by itself, sooner than it was going to */
  const hurry = useRef(() => {});

  /** From one of the people on the shore, to a share of the scene. */
  const send = useCallback((x: number, y: number, size: number, more: Pick<Launch, "shape" | "text"> = {}) => {
    const box = canvas.current;
    if (!sky.current || !box) return;
    const [w, h] = [box.offsetWidth, box.offsetHeight];
    const people = now.current.crew;
    const i = Math.floor(Math.random() * people.length);
    const from = w / 2 + (i - (people.length - 1) / 2) * Math.min(tv ? 130 : 46, (w * 0.8) / people.length);
    sky.current.launch({ from: [from, h * 0.93], to: [x * w, y * h], color: more.shape === "text" ? GOLD : SEAT_COLORS[people[i].c], size, ...more });
  }, [tv]);

  // a few by themselves, for as long as anyone can see them; at midnight as many as there is sky for
  useEffect(() => {
    if (calm) return;
    let timer = 0;
    let seen = false;
    const start = () => {
      if (sky.current || !canvas.current) return;
      const weak = (navigator.hardwareConcurrency ?? 8) <= 4;
      sky.current = openSky(canvas.current, {
        water: WATER,
        light: weak,
        onOpen: (b) => {
          const { grand, sound, until } = now.current;
          if (sound && (grand || performance.now() < until)) boom(b.size);
        },
      });
      const next = (ms: number) => {
        timer = window.setTimeout(() => {
          const g = now.current.grand;
          // (the numbers are in the middle: most open beside them and over the roofs)
          const side = Math.random() < 0.5 ? 0.06 + Math.random() * 0.28 : 0.66 + Math.random() * 0.28;
          send(g ? 0.06 + Math.random() * 0.88 : side, g ? 0.08 + Math.random() * 0.46 : 0.2 + Math.random() * 0.34, (g ? 0.75 : 0.5) + Math.random() * 0.4);
          next(g ? 240 + Math.random() * 340 : 1700 + Math.random() * 2000);
        }, ms);
      };
      next(500);
      hurry.current = () => {
        window.clearTimeout(timer);
        next(900);
      };
    };
    const stop = () => {
      window.clearTimeout(timer);
      sky.current?.stop();
      sky.current = null;
    };
    const look = () => (seen && !document.hidden ? start() : stop());
    const eye = new IntersectionObserver(([e]) => {
      seen = e.isIntersecting;
      look();
    });
    eye.observe(root.current!);
    const size = new ResizeObserver(() => sky.current?.resize());
    size.observe(root.current!);
    document.addEventListener("visibilitychange", look);
    return () => {
      eye.disconnect();
      size.disconnect();
      document.removeEventListener("visibilitychange", look);
      stop();
    };
  }, [calm, send]);

  // midnight: a fan of five over the whole sky at once, three more between them, and from then on as many as there is sky for
  const fanned = useRef(false);
  useEffect(() => {
    if (!soon && !grand) fanned.current = false;
    if ((!soon && !grand) || fanned.current || calm) return;
    fanned.current = true;
    // (up from its last second on, they open at its end; opened later in the night, the page has them at once)
    const wait = soon ? 1000 - CLIMB : 0;
    window.setTimeout(() => {
      now.current.until = performance.now() + CLIMB + 600;
      if (now.current.sound) for (let i = 0; i < 3; i++) whistle(0.1 + i * 0.2);
    }, wait);
    [0.5, 0.3, 0.7, 0.12, 0.88, 0.4, 0.6, 0.5].forEach((x, i) =>
      window.setTimeout(() => send(x, i < 5 ? 0.12 + Math.abs(x - 0.5) * 0.44 : 0.4 - Math.abs(x - 0.5), i < 5 ? 1.1 : 0.85), wait + (i < 5 ? i * 45 : 420 + i * 90)),
    );
  }, [soon, grand, calm, send]);
  useEffect(() => {
    if (!grand) return;
    if (now.current.sound) chord();
    hurry.current();
  }, [grand]);
  const burnt = useRef(0);
  useEffect(
    () => () => {
      window.clearTimeout(calmDown.current);
      window.clearTimeout(burnt.current);
    },
    [],
  );

  const cheer = () => {
    setGlad(true);
    window.clearTimeout(calmDown.current);
    calmDown.current = window.setTimeout(() => setGlad(false), 1500);
  };
  const tap = (x: number, y: number) => {
    setTapped(true);
    haptic(8);
    now.current.until = performance.now() + HEARD;
    if (now.current.sound) whistle(0.2);
    send(x, y, 0.75 + Math.random() * 0.35);
    cheer();
  };

  // whoever on the shore is tapped: up they go, and what they have to say
  const [says, setSays] = useState<{ i: number; n: number } | null>(null);
  const said = useRef(0);
  const poke = (i: number) => {
    setTapped(true);
    haptic([10, 30, 10]);
    if (now.current.sound) toot(said.current);
    setSays({ i, n: said.current++ });
  };
  useEffect(() => {
    if (!says) return;
    const id = window.setTimeout(() => setSays(null), 1900);
    return () => window.clearTimeout(id);
  }, [says]);

  // the lanterns a tap has let go: up, and then small lights among the stars
  const [lamps, setLamps] = useState<{ n: number; x: number }[]>([]);
  const lit = useRef(0);
  const letGo = (x: number) => {
    setTapped(true);
    haptic(12);
    if (now.current.sound) lampGoes(lit.current);
    const n = lit.current++;
    setLamps((l) => [...l.slice(-11), { n, x }]);
    cheer();
  };

  /** the finger on the sky: where it came down, and when */
  const press = useRef<{ id: number; at: number; x: number; y: number } | null>(null);
  const skip = useRef(false);
  const inBox = (e: { clientX: number; clientY: number }): [number, number, number, number] => {
    const box = canvas.current!.getBoundingClientRect();
    return [e.clientX - box.left, e.clientY - box.top, box.width, box.height];
  };
  const down = (e: PointerEvent) => {
    skip.current = false;
    if (press.current || (e.target as Element).closest("button, a")) return;
    const [x, y, , h] = inBox(e);
    if (tool === "rocket" && y < h * WATER) {
      press.current = { id: e.pointerId, at: performance.now(), x, y };
      sky.current?.hold([x, y]);
    } else if (tool === "sparkler") {
      press.current = { id: e.pointerId, at: performance.now(), x, y };
      e.currentTarget.setPointerCapture(e.pointerId);
      window.clearTimeout(burnt.current);
      setTapped(true);
      haptic(6);
      sky.current?.trace(x, y, true);
      if (now.current.sound) sizzle();
    }
  };
  const move = (e: PointerEvent) => {
    if (press.current?.id !== e.pointerId) return;
    if (tool === "rocket") {
      const [x, y] = inBox(e);
      sky.current?.hold([x, y]);
      return;
    }
    // (every place the finger has been since the last picture, not only where it is now)
    const all = e.nativeEvent.getCoalescedEvents?.() ?? [];
    for (const p of all.length ? all : [e.nativeEvent]) {
      const [x, y] = inBox(p);
      sky.current?.trace(x, y, false);
    }
    if (now.current.sound) sizzle();
  };
  const up = (e: PointerEvent) => {
    const p = press.current;
    if (p?.id !== e.pointerId) return;
    press.current = null;
    if (tool === "sparkler") {
      skip.current = true;
      burnt.current = window.setTimeout(() => {
        now.current.until = performance.now() + HEARD;
        if (sky.current?.burn()) haptic([18, 40, 30]);
        cheer();
      }, WRITTEN);
      return;
    }
    const full = sky.current?.hold(null) ?? 0;
    if (performance.now() - p.at < HELD) return; // (a tap: the click that follows sends it)
    skip.current = true;
    const [x, y, w, h] = inBox(e);
    setTapped(true);
    haptic(full >= 1 ? [20, 40, 60] : 14);
    now.current.until = performance.now() + HEARD;
    if (now.current.sound) whistle(0.1);
    const to = [x / w, Math.min(WATER - 0.12, Math.max(0.1, y / h))] as const;
    if (full < 1) send(to[0], to[1], 0.85 + full);
    // (as much as there is in it: the year itself, a heart, or a star over half the sky)
    else if (made.current++ % 3 === 0) send(0.5, Math.min(0.42, to[1]), 0.9, { shape: "text", text: String(new Date(Date.now() + 20 * 864e5).getFullYear()) });
    else send(to[0], to[1], 2, { shape: made.current % 3 === 2 ? "heart" : "star" });
    cheer();
  };
  const made = useRef(0);
  const cancel = (e: PointerEvent) => {
    if (press.current?.id !== e.pointerId) return;
    press.current = null;
    sky.current?.hold(null);
    if (tool === "sparkler") burnt.current = window.setTimeout(() => sky.current?.burn(), 300);
  };
  const onClick = (e: MouseEvent) => {
    if (skip.current) return void (skip.current = false);
    if ((e.target as Element).closest("button, a")) return;
    const [x, y, w, h] = inBox(e);
    // (on somebody's head, rather than in the sky)
    const row = root.current!.querySelector(".nye-shore")!.getBoundingClientRect();
    if (e.clientY > row.top - 4) {
      const all = [...root.current!.querySelectorAll<HTMLElement>(".nye-shore > span")].map((s) => s.getBoundingClientRect());
      const near = all.map((r, i) => ({ i, far: Math.abs(e.clientX - (r.left + r.width / 2)) })).sort((a, b) => a.far - b.far)[0];
      if (near && near.far < all[near.i].width * 0.6) return poke(near.i);
    }
    if (tool === "lantern") return letGo(x / w);
    if (tool === "sparkler") return;
    tap(x / w, Math.min(WATER - 0.12, y / h));
  };

  return (
    <div
      ref={root}
      className="nye-sky"
      data-tv={tv || undefined}
      data-calm={calm || undefined}
      data-tool={tv || calm ? undefined : tool}
      {...(tv || calm ? {} : { onClick, onPointerDown: down, onPointerMove: move, onPointerUp: up, onPointerCancel: cancel })}
    >
      <img className="nye-city" src={`${ART}/tv/city.webp`} alt="" width={2160} height={640} draggable={false} fetchPriority="high" />
      <canvas ref={canvas} aria-hidden="true" />
      <div className="nye-shore" style={{ "--n": crew.length } as CSSProperties} aria-hidden="true">
        {crew.map((p, i) => (
          <span key={p.id} style={{ "--i": i } as CSSProperties}>
            <Guest c={p.c} hat={p.h} mood={says?.i === i ? "wow" : grand || glad ? "cheer" : "idle"} />
            {says?.i === i && <b key={says.n}>{SHOUTS[says.n % SHOUTS.length][lang]}</b>}
          </span>
        ))}
      </div>
      {lamps.map((l) => (
        <Drift key={l.n} {...l} word={BLESSINGS[l.n % BLESSINGS.length][lang]} />
      ))}
      {children}
      {!tapped && !calm && !still && (
        // (for a keyboard and a screen reader it is a button; a finger can tap anywhere)
        <button type="button" className="nye-tap" onClick={() => tap(0.3 + Math.random() * 0.4, 0.3 + Math.random() * 0.2)}>
          {tr(HOW[tool])}
        </button>
      )}
      {!tv && !calm && (
        <div className="nye-tools" role="radiogroup" aria-label={tr(nye.tools)}>
          {TOOLS.map((t) => (
            <button
              key={t}
              type="button"
              role="radio"
              aria-checked={tool === t}
              onClick={() => {
                haptic(8);
                setTool(t);
                // (what it does is said again for each)
                setTapped(false);
              }}
            >
              <i data-tool={t} aria-hidden="true">{t === "rocket" && <img src={picOf("rocket")} alt="" width={256} height={256} draggable={false} />}</i>
              {tr(nye[t])}
              <Tick />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/** One paper lantern: up from the seawall under the finger, slowly, and then a small light among the stars. */
function Drift({ n, x, word }: { n: number; x: number; word: string }) {
  const el = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const node = el.current;
    const box = node?.parentElement;
    if (!node || !box) return;
    const [w, h] = [box.offsetWidth, box.offsetHeight];
    const at = (px: number, py: number, k: number, r: number) => `translate(${px.toFixed(1)}px, ${py.toFixed(1)}px) translate(-50%, -50%) scale(${k}) rotate(${r}deg)`;
    const from = Math.min(0.92, Math.max(0.08, x)) * w;
    const side = n % 2 ? 1 : -1;
    const [ex, ey] = [(0.07 + ((n * 0.618) % 1) * 0.86) * w, (0.07 + ((n * 0.371) % 1) * 0.3) * h];
    node.animate(
      [
        { transform: at(from, h * 0.86, 0.3, 0), opacity: 0 },
        { transform: at(from, h * 0.78, 0.7, -3 * side), opacity: 1, offset: 0.07, easing: "ease-out" },
        { transform: at(from + side * w * 0.05, h * 0.5, 1, 3 * side), opacity: 1, offset: 0.42, easing: "ease-in-out" },
        { transform: at(ex, ey, 0.17, 0), opacity: 0.95 },
      ],
      { duration: 13_000, fill: "both" },
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <span className="nye-lamp" data-long={word.length > 3 || undefined} ref={el} aria-hidden="true">
      {word}
    </span>
  );
}

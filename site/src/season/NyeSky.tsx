import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type MouseEvent, type ReactNode } from "react";
import { ART } from "../lib/art";
import { reduced } from "../lib/motion";
import { haptic } from "../lib/sfx";
import { openSky, type Sky } from "../online/fire/sky";
import { boom, chord, whistle } from "../online/fire/sound";
import { Guest } from "../online/table/Guest";
import { SEAT_COLORS, type Hat } from "../shared/looks";
import { useStore } from "../store";
import { nye } from "./nyeText";

/** where the water begins, as a share of the scene's height: nye.css lays the city's picture so that its own does */
export const WATER = 0.8;
/** a rocket's climb, ms (sky.ts) */
const CLIMB = 620;
/** and a little over: what opens within it after a tap is heard */
const HEARD = 900;

export type Someone = { id: string; c: number; h?: Hat };
/** Nobody of tonight's to show (the big screen, a phone that hasn't played): some of them, dressed for it. */
export const ANYONE: Someone[] = (["party", "bow", "shades", "beanie", "cat", "party", "flower", "bunny", "halo"] as Hat[]).map((h, i) => ({ id: `n${i}`, c: i, h }));

/**
 * Vancouver on New Year's Eve: the city across the water, whoever is here on the shore, and a sky with a few
 * fireworks in it. A tap sends one up to where the finger is, from one of them, in their colour. `grand`: it is
 * the new year, and the whole sky goes. `soon`: its last second, in which the first of those are on their way up, so
 * that they open on the stroke of midnight.
 */
export function NyeSky({ crew, grand, soon = false, tv = false, still = false, children }: { crew: Someone[]; grand: boolean; soon?: boolean; tv?: boolean; /** the last seconds: nothing says what a tap does */ still?: boolean; children: ReactNode }) {
  const { sound, tr } = useStore();
  const root = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const sky = useRef<Sky | null>(null);
  const calm = useMemo(reduced, []);
  const now = useRef({ grand, sound, until: 0, crew });
  now.current = { ...now.current, grand, sound, crew };
  const [tapped, setTapped] = useState(tv);
  const [glad, setGlad] = useState(false);
  const calmDown = useRef(0);
  /** the next one that goes up by itself, sooner than it was going to */
  const hurry = useRef(() => {});

  /** From one of the people on the shore, to a share of the scene. */
  const send = useCallback((x: number, y: number, size: number) => {
    const box = canvas.current;
    if (!sky.current || !box) return;
    const [w, h] = [box.offsetWidth, box.offsetHeight];
    const people = now.current.crew;
    const i = Math.floor(Math.random() * people.length);
    const from = w / 2 + (i - (people.length - 1) / 2) * Math.min(tv ? 130 : 46, (w * 0.8) / people.length);
    sky.current.launch({ from: [from, h * 0.93], to: [x * w, y * h], color: SEAT_COLORS[people[i].c], size });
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
  useEffect(() => () => window.clearTimeout(calmDown.current), []);

  const tap = (x: number, y: number) => {
    setTapped(true);
    haptic(8);
    now.current.until = performance.now() + HEARD;
    if (now.current.sound) whistle(0.2);
    send(x, y, 0.75 + Math.random() * 0.35);
    setGlad(true);
    window.clearTimeout(calmDown.current);
    calmDown.current = window.setTimeout(() => setGlad(false), 1500);
  };
  const onClick = (e: MouseEvent) => {
    if ((e.target as Element).closest("button, a")) return;
    const box = canvas.current!.getBoundingClientRect();
    tap((e.clientX - box.left) / box.width, Math.min(WATER - 0.12, (e.clientY - box.top) / box.height));
  };

  return (
    <div ref={root} className="nye-sky" data-tv={tv || undefined} data-calm={calm || undefined} onClick={tv || calm ? undefined : onClick}>
      <img className="nye-city" src={`${ART}/tv/city.webp`} alt="" width={2160} height={640} draggable={false} fetchPriority="high" />
      <canvas ref={canvas} aria-hidden="true" />
      <div className="nye-shore" style={{ "--n": crew.length } as CSSProperties} aria-hidden="true">
        {crew.map((p, i) => (
          <span key={p.id} style={{ "--i": i } as CSSProperties}>
            <Guest c={p.c} hat={p.h} mood={grand || glad ? "cheer" : "idle"} />
          </span>
        ))}
      </div>
      {children}
      {!tapped && !calm && !still && (
        // (for a keyboard and a screen reader it is a button; a finger can tap anywhere)
        <button type="button" className="nye-tap" onClick={() => tap(0.3 + Math.random() * 0.4, 0.3 + Math.random() * 0.2)}>
          {tr(nye.tap)}
        </button>
      )}
    </div>
  );
}

import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";
import { reduced } from "../lib/motion";
import { skin } from "../lib/skin";
import { openSky, type Sky } from "../online/fire/sky";
import { nyeNow } from "../router";
import "./roomNewYear.css";

/** the city's water, as a share of the window's picture (scripts/art/tv.py) */
const WATER = 0.75;
/** where in the window they can be seen, and how low they open there: beside the clock, right of the sign, and under the buttons (the window is 1080 by 320 here, half its size) */
const OPEN: [from: number, to: number, low: number][] = [
  [226, 306, 120],
  [570, 705, 124],
  [705, 930, 152],
  [705, 930, 152],
];
/** gold and rose with some blue in it, or with red */
const COLORS = ["#ffd36b", "#ffe9c2", "#ff9bb2", skin() === "cny" ? "#ff6a4a" : "#8fb4ff", "#ffd36b"];
/** a wave of them is over, the last spark out, ms */
const WAVE = 6200;

/**
 * Fireworks over the water while it is dark out there: three or four, then the sky again for a while. Between two waves
 * nothing is drawn at all: a TV has the table to turn.
 */
export function RoomFireworks(): ReactNode {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (reduced()) return;
    const timers = new Set<number>();
    const later = (ms: number, then: () => void) => {
      const id = window.setTimeout(() => (timers.delete(id), then()), ms);
      timers.add(id);
    };
    let sky: Sky | null = null;
    const wave = () => {
      later(WAVE + 6000 + Math.random() * 7000, wave);
      if (document.hidden || !canvas.current) return;
      sky = openSky(canvas.current, { water: WATER, light: true });
      const n = 3 + Math.floor(Math.random() * 2);
      for (let i = 0; i < n; i++)
        later(i * (380 + Math.random() * 420), () => {
          const [a, z, low] = OPEN[Math.floor(Math.random() * OPEN.length)];
          const x = a + Math.random() * (z - a);
          sky?.launch({ from: [x + (Math.random() - 0.5) * 70, 244], to: [x, low + Math.random() * 30], color: COLORS[Math.floor(Math.random() * COLORS.length)], size: 0.5 + Math.random() * 0.3 });
        });
      later(WAVE, () => {
        sky?.stop();
        sky = null;
      });
    };
    later(1600, wave);
    return () => {
      timers.forEach((id) => window.clearTimeout(id));
      sky?.stop();
    };
  }, []);
  return <canvas ref={canvas} className="room-fire" />;
}

/** The year in foil balloons, by the window. */
export function RoomYear(): ReactNode {
  const now = nyeNow();
  const year = String(now.getFullYear() + (now.getMonth() === 11 ? 1 : 0));
  return (
    <div className="room-year">
      {[...year].map((d, i) => (
        <span key={i} style={{ "--i": i } as CSSProperties}>
          <img src={`/art/newyear/v1/digit/${d}.webp`} alt="" width={208} height={288} draggable={false} />
        </span>
      ))}
    </div>
  );
}

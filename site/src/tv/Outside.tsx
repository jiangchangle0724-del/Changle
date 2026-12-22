import { useEffect, useRef, useState, type CSSProperties } from "react";
import { reduced } from "../lib/motion";
import { HOURS } from "./daylight";
import type { Now } from "./weather";
import { roomArt } from "./roomArt";
import { startSky, wetGlass } from "./sky";

/**
 * One of the room's pictures, at the hour it is: the nearest of the three first, and in the hours between two of
 * them the later one over the earlier, as far as it has got.
 */
export function Hours({ name, className, hour, height, still, onHere }: { name: "city" | "room"; className: string; hour: number; height: number; still?: boolean; onHere?: () => void }) {
  const [got, setGot] = useState<readonly number[]>([]);
  const near = Math.round(hour);
  const under = Math.min(2, Math.floor(hour + 0.01));
  const over = hour - under;
  const both = over > 0.01 && got.includes(near);
  const how = (i: number) => (i === under ? 1 : !got.includes(i) ? 0 : got.includes(under) ? over : 1);
  return (both ? [under, under + 1] : [near]).map((i) => (
    <img
      key={i}
      src={roomArt(`${name}-${HOURS[i]}`)}
      className={className}
      style={{ opacity: both ? how(i) : 1 }}
      alt=""
      width={2160}
      height={height}
      decoding={still ? "sync" : "async"}
      draggable={false}
      onLoad={() => {
        setGot((g) => (g.includes(i) ? g : [...g, i]));
        if (i === near) onHere?.();
      }}
      // (without it the room is still a room)
      onError={i === near ? onHere : undefined}
    />
  ));
}

/** The sky's colours. New ones come in over the last ones: every minute a shade further, or a whole sky when the weather has come. */
function Air({ sky }: { sky: string }) {
  const [was, setWas] = useState(sky);
  useEffect(() => {
    if (sky === was) return;
    const id = window.setTimeout(() => setWas(sky), 2600);
    return () => window.clearTimeout(id);
  }, [sky, was]);
  return (
    <>
      <i className="room-air" style={{ ["--sky" as string]: was }} />
      {sky !== was && <i key={sky} className="room-air is-new" style={{ ["--sky" as string]: sky }} />}
    </>
  );
}

/** which of the three (across the picture), where it is as the page opens, how far up, its size, and how long it takes from one side to the other */
type Cloud = [shape: number, x: number, y: number, size: number, seconds: number];
const HIGH: Cloud[] = [
  [1, 1010, 116, 0.6, 620],
  [0, 470, 64, 0.62, 560],
  [2, 1430, 88, 0.72, 700],
  [1, 120, 132, 0.5, 640],
  [0, 1800, 96, 0.44, 590],
  [2, 760, 40, 0.5, 680],
];
/** in front of the mountains, behind the towers */
const LOW: Cloud[] = [
  [2, 90, 226, 0.86, 900],
  [2, 1180, 236, 0.8, 1010],
  [1, 560, 246, 0.8, 950],
  [0, 1610, 210, 0.46, 1080],
  [2, 1850, 260, 0.7, 970],
];
/** from out of sight on one side to out of sight on the other */
const FAR = 2160 + 620;

function Clouds({ all, up, hour }: { all: Cloud[]; up: number; hour: number }) {
  const under = Math.min(2, Math.floor(hour + 0.01));
  const over = hour - under;
  return all.map(([shape, x, y, size, seconds], i) => (
    <i key={i} className="room-cloud" data-shape={shape} data-up={i < up || undefined} style={{ top: y, ["--size" as string]: size, ["--x" as string]: `${x}px`, ["--drift" as string]: `${seconds}s`, ["--at" as string]: `${(-((x + 620) / FAR) * seconds).toFixed(1)}s` } as CSSProperties}>
      <b style={{ ["--art" as string]: `url(${roomArt(`clouds-${HOURS[under]}`)})` } as CSSProperties} />
      {over > 0.01 && <b style={{ ["--art" as string]: `url(${roomArt(`clouds-${HOURS[under + 1]}`)})`, ["--over" as string]: over.toFixed(2) } as CSSProperties} />}
    </i>
  ));
}

const HAZE = ["#33336a", "#8d72a4", "#adbacd"];
const between = (a: string, b: string, t: number) => `color-mix(in srgb, ${b} ${Math.round(t * 100)}%, ${a})`;
const ease = (a: number, b: number, v: number) => Math.max(0, Math.min(1, (v - a) / (b - a)));

/**
 * Everything outside the glass, from the back: the sky and its stars, clouds, the city; on a grey day clouds between
 * the mountains and the towers too, and the haze that takes what is far away; then what moves (sky.ts) and the drops on
 * the window. `here`: the pictures are; before that only the sky and the city.
 */
export function Outside({ now, here, still, onCity }: { now: Now; here: boolean; still?: boolean; onCity: () => void }) {
  const { hour, sky, out } = now;
  // (a screen that can't keep up lets go of the clouds between the mountains and the towers)
  const [few, setFew] = useState(false);
  const live = useRef(now);
  live.current = now;
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (!here || reduced() || !canvas.current) return;
    return startSky(canvas.current, () => live.current, () => setFew(true));
  }, [here]);
  const under = Math.min(1, Math.floor(hour));
  const grey = ease(0.6, 1, out.cloud);
  const haze = Math.min(0.96, 0.45 * grey + 0.2 * out.rain + 0.3 * out.snow + 0.9 * out.fog);
  const low = here && !few && out.cloud > 0.55;
  const mist = { ["--haze" as string]: between(HAZE[under], HAZE[under + 1], hour - under) } as CSSProperties;
  return (
    <>
      <Air sky={sky} />
      <i className="room-stars" style={{ opacity: Math.max(0, 1 - hour * 1.4) * (1 - 0.92 * ease(0.2, 0.9, out.cloud)) }} />
      {here && <Clouds all={HIGH} up={Math.round(out.cloud * HIGH.length)} hour={hour} />}
      {here && out.cloud > 0.75 && <i className="room-bank" style={{ ["--art" as string]: `url(${roomArt(`bank-${HOURS[Math.round(hour)]}`)})`, ["--over" as string]: ease(0.7, 0.95, out.cloud) } as CSSProperties} />}
      <Hours name="city" className="room-city" hour={hour} height={640} still={still} onHere={onCity} />
      {low && (
        <>
          <Clouds all={LOW} up={Math.round((out.cloud - 0.5) * 10)} hour={hour} />
          <div className="room-front">
            <Hours name="city" className="room-city" hour={hour} height={640} />
          </div>
        </>
      )}
      {here && haze > 0 && <i className="room-mist" style={{ ...mist, opacity: haze }} />}
      {/* (thick fog takes the near things too) */}
      {here && out.fog > 0.5 && <i className="room-mist" style={{ ...mist, opacity: out.fog * 0.8 }} />}
      {here && haze > 0 && <i className="room-dull" style={{ opacity: (0.2 * grey + 0.1 * out.rain) * (0.35 + 0.65 * ease(0, 2, hour)) }} />}
      {here && <Seaplane up={hour > 1.3 && !out.fog && out.rain < 0.8} />}
      <canvas className="room-sky" ref={canvas} />
      {here && out.rain > 0 && <Wet />}
    </>
  );
}

function Wet() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (ref.current) wetGlass(ref.current);
  }, []);
  return <canvas className="room-sky room-wet" ref={ref} />;
}

/** One of the harbour's seaplanes on its way in, every minute and a half. */
function Seaplane({ up }: { up: boolean }) {
  if (!up || reduced()) return null;
  return (
    <span className="room-plane">
      <img src={roomArt("plane")} alt="" width={300} height={160} draggable={false} />
    </span>
  );
}

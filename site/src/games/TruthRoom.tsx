import { useEffect, useRef, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import type { MotionValue } from "motion/react";
import type { Look } from "../data/truthDare";
import { onAudioReset } from "../lib/audio/core";
import { safely } from "../lib/safely";
import { haptic } from "../lib/sfx";
import { FeastAir, useFeast } from "./TruthFest";
import type { Bed } from "./truthMusic";
import "./TruthDare.css";

/**
 * The room around the table, behind everything on the screen: the game's light grows with the heat
 * (a glow at mild, a warm flush at spicy, red light and embers at 特辣; candlelight and hearts while only
 * 走心 is dealt), the edges go dark while the
 * bottle spins so the table is all you see, and the room flashes when it lands on someone. On a feast
 * something falls or rises in it instead of the embers' heat (TruthFest.tsx). Reduced
 * motion keeps the light and drops the movement. `inline`: draw it where it stands (the big screen's
 * stage) rather than behind the whole page.
 */
export type RoomMood = "still" | "fast" | "slow" | "picked" | "card" | "secret";

/** where the embers rise from, how big, how fast: fixed, so every screenshot is the same */
const EMBERS = Array.from({ length: 12 }, (_, i) => ({
  x: (i * 37 + 11) % 100,
  size: 1 + (i % 3),
  dur: 7 + ((i * 53) % 50) / 10,
  delay: -((i * 29) % 110) / 10,
  sway: ((i % 4) - 1.5) * 2,
}));

/** ...and the hearts: fewer, slower, each turned a little its own way */
const HEARTS = Array.from({ length: 9 }, (_, i) => ({
  x: (i * 41 + 7) % 100,
  size: 1 + ((i * 2) % 3),
  dur: 13 + ((i * 47) % 60) / 10,
  delay: -((i * 37) % 170) / 10,
  sway: ((i % 4) - 1.5) * 3,
  tilt: ((i * 53) % 44) - 22,
}));

export function TruthRoom({ heat, mood, flash, inline = false, className = "" }: { heat: Look; mood: RoomMood; flash: number; inline?: boolean; className?: string }) {
  const feast = useFeast();
  const room = (
    <div
      className={`truth-room ${className}`}
      data-heat={heat}
      data-mood={mood}
      aria-hidden="true"
      // outside the page the game's gel isn't inherited: the page's light is the same color (App, NetFrame)
      style={inline ? undefined : ({ "--gel": "var(--light)" } as CSSProperties)}
    >
      <div className="truth-room-light" />
      <div className="truth-room-pulse" />
      {feast && heat !== 3 && heat !== "heart" && <FeastAir season={feast} />}
      {heat === 3 && (
        <div className="truth-room-embers">
          {EMBERS.map((e, i) => (
            <i key={i} style={{ "--x": e.x, "--size": e.size, "--dur": e.dur, "--delay": e.delay, "--sway": e.sway } as CSSProperties} />
          ))}
        </div>
      )}
      {heat === "heart" && (
        <div className="truth-room-hearts">
          {HEARTS.map((e, i) => (
            <i key={i} style={{ "--x": e.x, "--size": e.size, "--dur": e.dur, "--delay": e.delay, "--sway": e.sway, "--tilt": `${e.tilt}deg` } as CSSProperties} />
          ))}
        </div>
      )}
      <div className="truth-room-shade" />
      {flash > 0 && <div key={flash} className="truth-room-flash" />}
    </div>
  );
  // On a phone the room sits beside the site's own room light, outside the page: inside it, every
  // frame of a spin redrew the room under the bottle, six times the work in WebKit at 3x (12-04).
  // The big screen lights its own stage (`inline`).
  return inline ? room : createPortal(room, document.body);
}

/**
 * How the bottle is moving, from its rotation: still, fast, or crawling toward its last seat. While it
 * crawls, `onBeat` keeps time like a heart, quicker as it slows (and the phone buzzes with it).
 */
export function useSpinMood(rotation: MotionValue<number>, onBeat?: () => void): "still" | "fast" | "slow" {
  const [mood, setMood] = useState<"still" | "fast" | "slow">("still");
  const beat = useRef(onBeat);
  beat.current = onBeat;
  useEffect(() => {
    let last = rotation.get();
    let lastT = performance.now();
    let now: "still" | "fast" | "slow" = "still";
    let beatAt = 0;
    let idle: number | null = null;
    const set = (m: typeof now) => {
      if (m === now) return;
      now = m;
      setMood(m);
    };
    const follow = (r: number) => {
      const t = performance.now();
      const dt = Math.max(1, t - lastT);
      // a jump (a phone catching up) isn't motion
      const speed = Math.abs(r - last) > 90 && dt < 40 ? 0 : (Math.abs(r - last) / dt) * 1000;
      last = r;
      lastT = t;
      if (speed > 260) set("fast");
      else if (speed > 3 && now !== "still") {
        if (now === "fast") beatAt = t;
        set("slow");
        if (t - beatAt > 380 + speed * 1.3) {
          beatAt = t;
          beat.current?.();
          haptic(10);
        }
      }
      if (idle !== null) window.clearTimeout(idle);
      idle = window.setTimeout(() => set("still"), 180);
    };
    const unsub = rotation.on("change", safely(follow));
    return () => {
      unsub();
      if (idle !== null) window.clearTimeout(idle);
    };
  }, [rotation]);
  return mood;
}

/**
 * The table's soundtrack on one phone while the site's music is on: it follows the heat and sits back
 * while the bottle spins. Downloaded only when it starts.
 */
export function useTruthBed(on: boolean, heat: Look, hushed: boolean) {
  const bed = useRef<Bed | null>(null);
  // (an iPhone's sound made anew, lib/audio/core.ts: the old one is closed, and its music with it)
  const [made, setMade] = useState(0);
  useEffect(() => onAudioReset(() => setMade((n) => n + 1)), []);
  const latest = useRef({ heat, hushed });
  latest.current = { heat, hushed };
  useEffect(() => {
    if (!on) return;
    let gone = false;
    void import("./truthMusic").then((m) => {
      if (gone) return;
      bed.current = m.startBed(latest.current.heat);
      bed.current?.hush(latest.current.hushed);
    });
    return () => {
      gone = true;
      bed.current?.stop();
      bed.current = null;
    };
  }, [on, made]);
  useEffect(() => bed.current?.heat(heat), [heat]);
  useEffect(() => bed.current?.hush(hushed), [hushed]);
}

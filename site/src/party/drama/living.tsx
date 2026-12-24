import { useEffect, useRef, useState, type RefObject } from "react";
import { reduced } from "../../lib/anim";
import { onHit, type Look } from "./scape";
import type { SetWeather } from "./sky";
import "./living.css";

/*
 * 活的布景 (Steve on Dec 22: "包括表演时电视的背景也是要和剧情的每一幕进行匹配……我要做惊艳的效果"). The picture of a
 * story's set is lit again for each of its four steps (living.css has what each light does), its own weather falls
 * on it, in front of the actors too, the camera finds another corner of it as the story moves on, and it takes the
 * story's sounds: lightning with the thunder, a wall that shakes as the door slams, the lights out.
 *
 * Which light and which weather is data/dramaStaging.ts; sky.ts draws the weather.
 */

/** The light of the step on now, over the one before as it goes. */
function Lights({ light }: { light: string }) {
  const [sheets, setSheets] = useState([{ n: 0, light }]);
  const last = sheets[sheets.length - 1];
  useEffect(() => {
    if (last.light !== light) setSheets((s) => [...s.slice(-1), { n: s[s.length - 1].n + 1, light }]);
  }, [light, last.light]);
  useEffect(() => {
    if (sheets.length < 2) return;
    const id = window.setTimeout(() => setSheets((s) => s.slice(-1)), 2000);
    return () => window.clearTimeout(id);
  }, [sheets.length, last.n]);
  return (
    <>
      {sheets.map((s) => (
        <i key={s.n} className={`dm-look ${s === last ? "is-on" : "is-off"}`} data-light={s.light} aria-hidden="true" />
      ))}
    </>
  );
}

/** Weather: a canvas behind the actors, and one in front for what passes close by. */
function useWeather(look: Look, far: RefObject<HTMLCanvasElement | null>, near: RefObject<HTMLCanvasElement | null>) {
  const sky = useRef<SetWeather | null>(null);
  const want = useRef(look.sky);
  want.current = look.sky;
  useEffect(() => {
    let gone = false;
    void import("./sky").then(({ SetWeather }) => {
      if (gone || !far.current || !near.current) return;
      sky.current = new SetWeather(far.current, near.current, reduced());
      sky.current.set(want.current);
    }, () => {
      /* a set without weather is still a set */
    });
    return () => {
      gone = true;
      sky.current?.stop();
      sky.current = null;
    };
  }, [far, near]);
  useEffect(() => {
    sky.current?.set(look.sky);
  }, [look.sky]);
  return sky;
}

/** What a sound does to the set: how hard it shakes it (hundredths of its height), how long, and what else. */
type Blow = { shake?: [much: number, ms: number]; flash?: [color: string, alpha: number, ms: number]; pops?: number; pulse?: number; zoom?: number; out?: number; flick?: boolean; bolt?: boolean; burst?: "confetti" | "coins" };
const WHITE = "var(--dm-flash)";
const BLOWS: Record<string, Blow> = {
  thunder: { bolt: true, flash: ["var(--dm-flash-cold)", 0.55, 900], shake: [0.7, 900] },
  thunderfar: { flash: ["var(--dm-flash-cold)", 0.2, 1100] },
  camera: { pops: 1 },
  cameras: { pops: 6 },
  electric: { flick: true, flash: ["var(--dm-flash-cold)", 0.4, 700] },
  gunshot: { flash: [WHITE, 0.5, 260], shake: [1.4, 380] },
  explosion: { flash: ["var(--dm-flash-fire)", 0.62, 900], shake: [2.4, 1300] },
  explosionfar: { flash: ["var(--dm-flash-fire)", 0.2, 900], shake: [0.6, 1100] },
  glassbreak: { flash: [WHITE, 0.24, 300], shake: [0.9, 420] },
  doorslam: { shake: [1.6, 520] },
  slam: { shake: [1.2, 420] },
  pound: { shake: [1, 700] },
  thud: { shake: [0.9, 380] },
  bodyfall: { shake: [1, 420] },
  kneel: { shake: [0.5, 300] },
  slap: { shake: [0.6, 240] },
  punch: { shake: [0.8, 300] },
  woodbreak: { shake: [1.2, 500] },
  gong: { shake: [0.4, 1200], flash: ["var(--dm-flash-gold)", 0.26, 1500] },
  carstart: { shake: [0.3, 1200] },
  engine: { shake: [0.4, 1600] },
  drumroll: { shake: [0.18, 1800] },
  heartbeat: { pulse: 3 },
  alarm: { pulse: 4 },
  error: { pulse: 1 },
  buzzer: { pulse: 1 },
  gasp: { zoom: 1.035 },
  gasps: { zoom: 1.05 },
  scream: { zoom: 1.06 },
  screamkid: { zoom: 1.06 },
  powerdown: { out: 1700 },
  powerup: { flick: true, flash: [WHITE, 0.3, 600] },
  switch: { out: 500 },
  magic: { flash: ["var(--dm-flash-gold)", 0.34, 1200] },
  shimmer: { flash: ["var(--dm-flash-gold)", 0.26, 1500] },
  fanfare: { burst: "confetti" },
  partyhorn: { burst: "confetti" },
  firecrackers: { pops: 6, burst: "confetti" },
  coins: { burst: "coins" },
  coinspill: { burst: "coins" },
};

function useBlows(root: RefObject<HTMLDivElement | null>, sky: RefObject<SetWeather | null>) {
  useEffect(() => {
    if (reduced()) return;
    const busy: Animation[] = [];
    return onHit((name) => {
      const x = BLOWS[name];
      const el = root.current;
      if (!x || !el || typeof el.animate !== "function") return;
      const set = el.parentElement;
      const wall = set?.querySelector<HTMLElement>(".dm-shake");
      const h = (set?.clientHeight ?? 300) / 100;
      const glow = el.querySelector<HTMLElement>(".dm-blow-flash");
      const red = el.querySelector<HTMLElement>(".dm-blow-pulse");
      const dark = el.querySelector<HTMLElement>(".dm-blow-out");
      const play = (n: HTMLElement | null | undefined, frames: Keyframe[], ms: number, more: KeyframeAnimationOptions = {}) => {
        if (n) busy.push(n.animate(frames, { duration: ms, ...more }));
        if (busy.length > 30) busy.splice(0, 15);
      };
      if (x.shake) {
        const [much, ms] = x.shake;
        const n = Math.max(5, Math.round(ms / 45));
        play(wall, Array.from({ length: n + 1 }, (_, i) => ({ transform: i === n ? "none" : `translate3d(${((Math.random() - 0.5) * 2 * much * h * (1 - i / n)).toFixed(2)}px, ${((i % 2 ? 1 : -1) * much * h * (1 - i / n) * (0.5 + Math.random() * 0.5)).toFixed(2)}px, 0)` })), ms);
      }
      if (x.zoom && !x.shake) play(wall, [{ transform: "scale(1)" }, { transform: `scale(${x.zoom})`, offset: 0.16, easing: "cubic-bezier(0.3, 0, 0.3, 1)" }, { transform: "scale(1)" }], 1500, { easing: "cubic-bezier(0.16, 1, 0.3, 1)" });
      if (x.flash && glow) {
        const [color, alpha, ms] = x.flash;
        glow.style.background = color;
        play(glow, x.bolt || x.flick ? [{ opacity: 0 }, { opacity: alpha, offset: 0.05 }, { opacity: alpha * 0.15, offset: 0.17 }, { opacity: alpha * 0.8, offset: 0.24 }, { opacity: 0 }] : [{ opacity: alpha }, { opacity: 0 }], ms, { easing: "ease-out" });
      }
      // (no more than three a second, and never the whole picture: some of us can't watch flashing)
      if (x.pops)
        for (let i = 0; i < x.pops; i++) {
          const p = el.querySelectorAll<HTMLElement>(".dm-blow-pop")[i % 3];
          if (!p) continue;
          p.style.left = `${8 + Math.random() * 84}%`;
          p.style.top = `${28 + Math.random() * 44}%`;
          play(p, [{ opacity: 0, transform: "translate(-50%, -50%) scale(.4)" }, { opacity: 1, transform: "translate(-50%, -50%) scale(1)", offset: 0.12 }, { opacity: 0, transform: "translate(-50%, -50%) scale(1.25)" }], 420, { delay: i * 340 });
        }
      if (x.pulse) play(red, [{ opacity: 0 }, { opacity: 0.85, offset: 0.18 }, { opacity: 0.1, offset: 0.4 }, { opacity: 0.6, offset: 0.52 }, { opacity: 0 }], 950, { iterations: x.pulse, easing: "ease-in-out" });
      if (x.out) play(dark, [{ opacity: 0 }, { opacity: 0.94, offset: 0.03 }, { opacity: 0.94, offset: 0.7 }, { opacity: 0.5, offset: 0.74 }, { opacity: 0.88, offset: 0.8 }, { opacity: 0 }], x.out);
      if (x.bolt) sky.current?.lightning();
      if (x.burst) sky.current?.burst(x.burst);
    });
  }, [root, sky]);
}

/** Behind the actors: the light, the weather, and what a sound does to them. `near`: the canvas in front of them (Backdrop's). */
export function Living({ look, near }: { look: Look; near: RefObject<HTMLCanvasElement | null> }) {
  const far = useRef<HTMLCanvasElement>(null);
  const blows = useRef<HTMLDivElement>(null);
  const sky = useWeather(look, far, near);
  useBlows(blows, sky);
  return (
    <>
      <Lights light={look.light} />
      <canvas ref={far} className="dm-sky" aria-hidden="true" />
      <div ref={blows} className="dm-blows" aria-hidden="true">
        <i className="dm-blow-flash" />
        <i className="dm-blow-pulse" />
        <i className="dm-blow-pop" />
        <i className="dm-blow-pop" />
        <i className="dm-blow-pop" />
        <i className="dm-blow-out" />
      </div>
    </>
  );
}

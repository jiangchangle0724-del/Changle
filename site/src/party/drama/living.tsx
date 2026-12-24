import { useEffect, useRef, useState, type RefObject } from "react";
import { reduced } from "../../lib/anim";
import { BLOWS } from "./blows";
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
function Lights({ light, cls }: { light: string; cls: string }) {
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
        <i key={s.n} className={`${cls} ${s === last ? "is-on" : "is-off"}`} data-light={s.light} aria-hidden="true" />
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

function useBlows(root: RefObject<HTMLDivElement | null>, sky: RefObject<SetWeather | null>) {
  useEffect(() => {
    if (reduced()) return;
    const busy: Animation[] = [];
    return onHit((name, soft) => {
      const x = BLOWS[name];
      const el = root.current;
      // (what the place does by itself doesn't shake it: only its lightning, and a camera now and then)
      if (soft && !x?.bolt && !x?.pops && !x?.flash) return;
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

/* ------------------------------------------------------------------ 吊景 */

/** Where there's room between the actors for something to hang, by how many of them there are (% across). */
const GAPS: Record<number, number[]> = { 1: [25, 75], 2: [50], 3: [38, 62], 4: [50, 31, 69], 5: [42.5, 57.5], 6: [50, 37, 63], 7: [44.5, 55.5], 8: [50] };
type Hung = { n: number; key: string; art: string; x: number; again: number; out: boolean };

/** A paper prop comes down on two strings as its sound is heard, hangs there a moment and goes up again (flyIns.ts has them). */
function FlyIns({ cast }: { cast: number }) {
  const [hung, setHung] = useState<Hung[]>([]);
  const at = useRef(0);
  const room = useRef(cast);
  room.current = cast;
  useEffect(() => {
    let lib: typeof import("./flyIns") | null = null;
    let off = false;
    void import("./flyIns").then((m) => (lib = m), () => {});
    const timers = new Map<number, number>();
    const down = (n: number) => {
      window.clearTimeout(timers.get(n));
      setHung((h) => h.map((x) => (x.n === n ? { ...x, out: true } : x)));
      timers.set(n, window.setTimeout(() => !off && setHung((h) => h.filter((x) => x.n !== n)), 700));
    };
    let last: { n: number; key: string } | null = null;
    const stop = onHit((name, soft) => {
      const key = lib?.FLIES[name];
      if (soft || !lib || !key) return;
      // (the telephone rings again: the same one, once more)
      if (last?.key === key) {
        const { n } = last;
        setHung((h) => h.map((x) => (x.n === n && !x.out ? { ...x, again: x.again + 1 } : x)));
        window.clearTimeout(timers.get(n));
        timers.set(n, window.setTimeout(() => (last?.n === n && (last = null), down(n)), 3400));
        return;
      }
      const n = ++at.current;
      const spots = GAPS[Math.max(1, Math.min(8, room.current))];
      if (last && spots.length < 2) down(last.n);
      last = { n, key };
      const { [key]: art } = lib.FLY;
      setHung((h) => [...h.slice(-1), { n, key, art, x: spots[n % spots.length], again: 0, out: false }]);
      timers.set(n, window.setTimeout(() => (last?.n === n && (last = null), down(n)), 3400));
    });
    return () => {
      off = true;
      stop();
      timers.forEach((id) => window.clearTimeout(id));
    };
  }, []);
  return (
    <>
      {hung.map((x) => (
        <div key={x.n} className={`dm-hung ${x.out ? "is-out" : ""}`} style={{ left: `${x.x}%`, ["--fly-w" as string]: cast < 4 ? "12.5%" : cast < 6 ? "10.5%" : "8.5%" }} data-prop={x.key} aria-hidden="true">
          <div key={x.again} className="dm-hung-swing">
            <div className="dm-hung-paper" dangerouslySetInnerHTML={{ __html: x.art }} />
          </div>
        </div>
      ))}
    </>
  );
}

/* ------------------------------------------------------------------ all of it */

/** Behind the actors: the light, the weather, and what a sound does to them. `near`: the canvas in front of them (Backdrop's). */
export function Living({ look, near }: { look: Look; near: RefObject<HTMLCanvasElement | null> }) {
  const far = useRef<HTMLCanvasElement>(null);
  const blows = useRef<HTMLDivElement>(null);
  const sky = useWeather(look, far, near);
  useBlows(blows, sky);
  return (
    <>
      <Lights light={look.light} cls="dm-look" />
      <canvas ref={far} className="dm-sky" aria-hidden="true" />
      <div ref={blows} className="dm-blows" aria-hidden="true">
        <i className="dm-blow-flash" />
        <i className="dm-blow-pulse" />
        <i className="dm-blow-pop" />
        <i className="dm-blow-pop" />
        <i className="dm-blow-pop" />
        <i className="dm-blow-out" />
      </div>
      <FlyIns cast={look.cast} />
    </>
  );
}

/** The stage's light, spilling out into the room round it (just before the stage itself). */
export function Spill({ look }: { look: Look | null }) {
  return look ? (
    <div className="dm-spill" aria-hidden="true">
      <Lights light={look.light} cls="dm-spill-light" />
    </div>
  ) : null;
}

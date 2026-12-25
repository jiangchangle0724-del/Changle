import { useEffect, useRef, useState } from "react";
import { gsap } from "../../lib/anim";
import { moveAt, type Mood } from "../../shared/dj/dance";
import { Choreo } from "../tune/moves";
import { Performer } from "../tune/performer";
import { Coach3D } from "./Coach3D";
import { Dancer3D } from "./Dancer3D";
import { DancerFilm } from "./DancerFilm";
import { FILMS } from "./film/films";
import { anyGl, glOf } from "./robot3d";
import type { Look } from "./dancer/dances";

/** Whether her films are to be played here (a page of the developer's own can ask for the figure drawn on the page: `__djFilms = false`). */
const filmsHere = () => FILMS.length > 0 && !(import.meta.env.DEV && (window as unknown as { __djFilms?: boolean }).__djFilms === false);

/** The performer's drawing box (party/tune/stage.tsx): the body fills it, arms and hair reach outside. */
const VIEWBOX = "44 10 112 286";

type Clock = { beat: () => number; energy: () => number; bpm: () => number };

/**
 * The dancer on the big screen, beside the floor all night (Steve on Nov 14: "她更像一个在酒吧跳舞的
 * 角色来烘托气氛的"; till then she was 跟着跳's coach, with the move's name and how to do it, all taken
 * out the same day: "把我打红色的x的框和文字都删了，仅保留人物"): only her, no card and no words,
 * dancing on the speaker's own beat. The dancer in 3D (Dancer3D: since Nov 18 the design Steve chose,
 * dancing real dancers' motion capture); the robot (coach/robot.ts) where she can't be shown; Name That
 * Tune's performer, drawn, where no 3D can. `over` the song's video when it fills the TV (Nov 14:
 * "要一直在那里不能消失"). `look`: what she wears and dances to the music now (dancer/dances.ts); `roam`:
 * she may walk the stage (no song's video in the middle, someone on the floor); `light`: an iPhone or
 * iPad as the speaker.
 */
export function Coach({ clock, mood, look, outfit = "club", roam = false, light = false, over }: { clock: Clock; mood: Mood; look: Look; outfit?: string; roam?: boolean; light?: boolean; over: boolean }) {
  const svg = useRef<SVGSVGElement>(null);
  // the dancer in 3D once she's loaded; the robot where she can't be (her files didn't come, her
  // frames too slow); the drawn one till then, and on a screen without WebGL
  // (local runs: a check of something else can leave her drawn: in software she's heavy)
  // (Dec 24: her film first, DancerFilm; the figure drawn on the page where it can't be played. A TV too slow for
  // the film is far too slow for that one: the drawn figure)
  const [three, setThree] = useState<"film" | "film-on" | "try" | "on" | "robot" | "robot-on" | "off">(() => (import.meta.env.DEV && (window as unknown as { __djDancerOff?: boolean }).__djDancerOff === true ? "off" : filmsHere() ? "film" : "try"));
  // (while she loads, where she can be shown: an empty spot of light, not the drawn one for a few seconds and then her;
  // the drawn one comes if she's still not here after a while)
  const [waiting, setWaiting] = useState(() => (three === "try" || three === "film") && (anyGl() || glOf() === "chip"));
  useEffect(() => {
    if (!waiting) return;
    const t = setTimeout(() => setWaiting(false), 12_000);
    return () => clearTimeout(t);
  }, [waiting]);
  const threeOn = useRef(false);
  threeOn.current = three === "film-on" || three === "on" || three === "robot-on";
  const moodNow = useRef(mood);
  moodNow.current = mood;
  const [getMood] = useState(() => () => moodNow.current);
  const lookNow = useRef(look);
  lookNow.current = look;
  const [getLook] = useState(() => () => lookNow.current);
  const outfitNow = useRef(outfit);
  outfitNow.current = outfit;
  const [getOutfit] = useState(() => () => outfitNow.current);
  const roamNow = useRef(roam && !over);
  roamNow.current = roam && !over;
  const [getRoam] = useState(() => () => roamNow.current);
  useEffect(() => {
    if (!svg.current) return;
    const c = new Choreo(new Performer(svg.current, "f", 1));
    let role = "";
    let lastT = performance.now();
    const tick = () => {
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0, (now - lastT) / 1000));
      lastT = now;
      const b = clock.beat();
      const bpm = clock.bpm() || 125;
      const period = 60 / bpm;
      const on = Number.isFinite(b) && b >= 0;
      const want = on ? "dance" : "idle";
      if (want !== role) {
        role = want;
        c.set(on ? "dance" : "idle", "hype", 7, bpm);
      }
      if (!on) {
        c.frame(dt, now, -1, -1, period, 0, 0);
        return;
      }
      c.pinMove = moveAt(Math.floor(b), moodNow.current).move.drawn;
      // (the drawn one rests while she, or the robot, dances)
      if (!threeOn.current) c.frame(dt, now, b * period, Math.floor(b), period, clock.energy(), 0);
    };
    gsap.ticker.add(tick);
    return () => {
      gsap.ticker.remove(tick);
      c.destroy();
      c.p.destroy();
    };
  }, [clock]);

  return (
    // (only a picture: nothing in it to read)
    <div className={`dj-coach ${over ? "is-over" : ""}`} aria-hidden="true">
      <div className="dj-coach-stage">
        <svg className={`dj-coach-svg ${threeOn.current || ((three === "try" || three === "film") && waiting) ? "is-off" : ""}`} viewBox={VIEWBOX} ref={svg} aria-hidden="true" />
        {(three === "film" || three === "film-on") && <DancerFilm clock={clock} look={getLook} outfit={getOutfit} light={light} onReady={() => setThree("film-on")} onFail={(why) => setThree(why === "slow" ? "off" : "try")} />}
        {(three === "try" || three === "on") && <Dancer3D clock={clock} mood={getMood} look={getLook} outfit={getOutfit} roam={getRoam} light={light} onReady={() => setThree("on")} onFail={() => setThree("robot")} />}
        {(three === "robot" || three === "robot-on") && <Coach3D clock={clock} mood={getMood} onReady={() => setThree("robot-on")} onFail={() => setThree("off")} />}
      </div>
    </div>
  );
}

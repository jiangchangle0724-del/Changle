import { useEffect, useRef, useState } from "react";
import { gsap } from "../../lib/anim";
import { moveAt, type Mood } from "../../shared/dj/dance";
import { Choreo } from "../tune/moves";
import { Performer } from "../tune/performer";
import { Coach3D } from "./Coach3D";
import { Dancer3D } from "./Dancer3D";
import { DancerFilm, type Act } from "./DancerFilm";
import { DancerLoop } from "./DancerLoop";
import { FILMS, KISS } from "./film/films";
import { anyGl, glOf } from "./robot3d";
import type { Look } from "./dancer/dances";

/** Whether her films are to be played here (a page of the developer's own can ask for the figure drawn on the page: `__djFilms = false`). */
const filmsHere = () => FILMS.length > 0 && !(import.meta.env.DEV && (window as unknown as { __djFilms?: boolean }).__djFilms === false);

/** The performer's drawing box (party/tune/stage.tsx): the body fills it, arms and hair reach outside. */
const VIEWBOX = "44 10 112 286";

/**
 * Her film tried again here after it stopped, each time a while later: soon when it was the line, or the picture program
 * (an iPad lets go of it while another app is in front), later when the TV was too slow for it, or had no program for it.
 * The first kind goes on being tried all night; the others twice.
 */
const AGAIN_MS = { failed: [1500, 5000, 15_000, 30_000], slow: [120_000, 600_000], none: [20_000, 300_000] } as const;
/** She's away this long, and her small picture stands in (DancerLoop); while the page has just opened, longer. */
const AWAY_MS = 2500;
const FIRST_MS = 9000;

type Clock = { beat: () => number; energy: () => number; bpm: () => number };

/**
 * The dancer on the big screen, beside the floor all night (Steve on Nov 14: "她更像一个在酒吧跳舞的
 * 角色来烘托气氛的"; till then she was 跟着跳's coach, with the move's name and how to do it, all taken
 * out the same day: "把我打红色的x的框和文字都删了，仅保留人物"): only her, no card and no words,
 * dancing on the speaker's own beat. Her film (Dec 24, DancerFilm); where it can't be played, or till it's back, a small
 * animated picture of it (Dec 25, DancerLoop), never an older figure: Steve on Dec 25, with a photo of an iPad that had
 * gone back to the drawn one for good: "为什么老的模特又出来了？" (The older ones, for the developer's checks: OldCoach.)
 * `over` the song's video when it fills the TV (Nov 14: "要一直在那里不能消失"). `look`: what she wears and dances to the music now (dancer/dances.ts); `roam`:
 * she may walk the stage (no song's video in the middle, someone on the floor); `light`: an iPhone or
 * iPad as the speaker.
 */
type Props = {
  clock: Clock;
  mood: Mood;
  look: Look;
  /** what she wears in her films (films.ts wearFor); `drawn`: the figure drawn on the page (dances.ts outfitFor) */
  outfit?: string;
  drawn?: string;
  /** which of her dances this song starts with (any number, the song's own) */
  first?: number;
  roam?: boolean;
  light?: boolean;
  over: boolean;
  /** her walk up to the glass: whether she may now, and when she's asked; told when she's on her way, and back */
  act?: () => Act;
  onNear?: (on: boolean) => void;
  /** whether she can at all on this screen */
  onWalks?: (can: boolean) => void;
};

export function Coach(p: Props) {
  const [films] = useState(filmsHere);
  return films ? <Her {...p} /> : <OldCoach {...p} outfit={p.drawn} />;
}

function Her({ clock, look, outfit = "club", first = 0, light = false, over, act, onNear, onWalks }: Props) {
  // which try of the film is on (0: none just now)
  const [film, setFilm] = useState(1);
  const [on, setOn] = useState(false);
  const [away, setAway] = useState(false);
  const tries = useRef({ n: 1, failed: 0, slow: 0, none: 0 });
  const wait = useRef(0);
  const lookNow = useRef(look);
  lookNow.current = look;
  const [getLook] = useState(() => () => lookNow.current);
  const outfitNow = useRef(outfit);
  outfitNow.current = outfit;
  const [getOutfit] = useState(() => () => outfitNow.current);
  const songFirst = useRef(first);
  songFirst.current = first;
  const [getFirst] = useState(() => () => songFirst.current);
  const stopped = (why: "slow" | "none" | "failed") => {
    setOn(false);
    if (why !== "failed") onWalks?.(false);
    setFilm(0);
    const t = tries.current;
    // (no picture program here at all: her small picture at once)
    if (why === "none") setAway(true);
    const waits = AGAIN_MS[why];
    const ms = why === "failed" ? waits[Math.min(t.failed, waits.length - 1)] : waits[t[why]];
    t[why] += 1;
    if (ms === undefined) return;
    const again = () => {
      // (not while another app or tab is in front: it'd be let go of again)
      if (document.visibilityState !== "visible") wait.current = window.setTimeout(again, 1000);
      else setFilm((t.n += 1));
    };
    window.clearTimeout(wait.current);
    wait.current = window.setTimeout(again, ms);
  };
  useEffect(() => () => window.clearTimeout(wait.current), []);
  // (a good while on the stage: what went wrong before doesn't count any more)
  useEffect(() => {
    if (!on) return;
    const t = window.setTimeout(() => (tries.current.failed = 0), 60_000);
    return () => window.clearTimeout(t);
  }, [on]);
  const between = !film;
  const [near, setNear] = useState(false);
  // (a print of her lips on the glass, a while: each kiss one of its own)
  const [kiss, setKiss] = useState(0);
  const told = useRef(onNear);
  told.current = onNear;
  const [say] = useState(() => (is: boolean) => {
    setNear(is);
    told.current?.(is);
  });
  useEffect(() => {
    if (on) return setAway(false);
    const t = window.setTimeout(() => setAway(true), between ? AWAY_MS : FIRST_MS);
    return () => window.clearTimeout(t);
  }, [on, between]);
  return (
    // (only a picture: nothing in it to read)
    <div className={`dj-coach ${over ? "is-over" : ""} ${near ? "is-near" : ""}`} aria-hidden="true">
      <div className="dj-coach-stage">
        {/* (a door of light where she stands, while she's out of it: what says that she's stepped out) */}
        {near && <span className="dj-coach-door" />}
        {away && !on && <DancerLoop look={look} />}
        {film > 0 && <DancerFilm key={film} clock={clock} look={getLook} outfit={getOutfit} first={getFirst} light={light} act={act} onNear={say} onKiss={() => setKiss((n) => n + 1)} onWalks={onWalks} onReady={() => setOn(true)} onFail={stopped} />}
        {kiss > 0 && near && <img key={`kiss${kiss}`} className="dj-kiss" src={KISS.file} alt="" onAnimationEnd={() => setKiss(0)} />}
      </div>
    </div>
  );
}

/** What was here before her films, in the order it came: the figure drawn on the page in 3D, the robot, the drawn one. (Only for the checks: `__djFilms = false`.) */
function OldCoach({ clock, mood, look, outfit = "club", roam = false, light = false, over }: Props) {
  const svg = useRef<SVGSVGElement>(null);
  // the dancer in 3D once she's loaded; the robot where she can't be (her files didn't come, her
  // frames too slow); the drawn one till then, and on a screen without WebGL
  // (local runs: a check of something else can leave her drawn: in software she's heavy)
  const [three, setThree] = useState<"try" | "on" | "robot" | "robot-on" | "off">(() => (import.meta.env.DEV && (window as unknown as { __djDancerOff?: boolean }).__djDancerOff === true ? "off" : "try"));
  // (while she loads, where she can be shown: an empty spot of light, not the drawn one for a few seconds and then her;
  // the drawn one comes if she's still not here after a while)
  const [waiting, setWaiting] = useState(() => three === "try" && (anyGl() || glOf() === "chip"));
  useEffect(() => {
    if (!waiting) return;
    const t = setTimeout(() => setWaiting(false), 12_000);
    return () => clearTimeout(t);
  }, [waiting]);
  const threeOn = useRef(false);
  threeOn.current = three === "on" || three === "robot-on";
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
        <svg className={`dj-coach-svg ${threeOn.current || (three === "try" && waiting) ? "is-off" : ""}`} viewBox={VIEWBOX} ref={svg} aria-hidden="true" />
        {(three === "try" || three === "on") && <Dancer3D clock={clock} mood={getMood} look={getLook} outfit={getOutfit} roam={getRoam} light={light} onReady={() => setThree("on")} onFail={() => setThree("robot")} />}
        {(three === "robot" || three === "robot-on") && <Coach3D clock={clock} mood={getMood} onReady={() => setThree("robot-on")} onFail={() => setThree("off")} />}
      </div>
    </div>
  );
}

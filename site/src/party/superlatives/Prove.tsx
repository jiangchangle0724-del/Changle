import { Play, RotateCcw } from "lucide-react";
import { useEffect, useImperativeHandle, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from "react";
import type { Prove } from "../../data/superlatives";
import { gsap, reduced } from "../../lib/anim";
import { durationOf } from "../../lib/duration";
import { haptic, sfx } from "../../lib/sfx";
import { Tick } from "../../lib/tick";
import { Doll } from "./night/Cast";
import { boxIn } from "./night/place";
import { useRoom } from "./night/room";
import type { WinnerHandle, WinnerStar } from "./night/Winner";
import { Called, Words } from "./night/Words";
import "./night/night.css";

/*
 * 来真的. Whoever wins a 特辣 title can prove it on the spot instead of drinking: done, and everybody else drinks;
 * not, and it is two sips for them. Nobody has to touch anybody who would rather not, and that is never the winner's loss.
 */

/** What the buttons under it say, asked and then judged. `you`: this phone is the winner's, or the one everybody is looking at. */
export function proveWords(zh: boolean, custom: boolean, you = true) {
  return {
    no: zh ? `${you ? "" : "TA "}不敢，${custom ? "认罚" : "喝两口"}` : custom ? "Chicken: penalty" : "Chicken: two sips",
    yes: zh ? (you ? "来真的" : "TA 来真的") : you ? "I'll prove it" : "They're doing it",
    failed: zh ? "没做到" : "Didn't count",
    done: zh ? "做到了！" : "Nailed it!",
  };
}

/** The dare in this language, breaking between words; "10 seconds" stays on one line. */
function Told({ dare, zh }: { dare: Prove; zh: boolean }) {
  return <Words>{zh ? dare.zh : dare.en.replace(/(\d+) (?=seconds?)/g, "$1\u00a0")}</Words>;
}

/** Under the ribbon, before they have said: what it would take. */
export function Offer({ dare, zh }: { dare: Prove; zh: boolean }) {
  return (
    <p className="aw-prove-offer">
      <b>{zh ? "来真的？" : "For real?"}</b> <Told dare={dare} zh={zh} />
    </p>
  );
}

/** The time a dare names, started when they are ready: the bar runs out, the last ten seconds knock. On this phone only. */
function Clock({ seconds, zh }: { seconds: number; zh: boolean }) {
  /** seconds to go; null before it is started */
  const [left, setLeft] = useState<number | null>(null);
  const ends = useRef(0);
  const running = left !== null && left > 0;
  useEffect(() => {
    if (left === null || left <= 0) return;
    const id = window.setTimeout(() => {
      const next = Math.max(0, Math.ceil((ends.current - performance.now()) / 1000));
      if (next !== left && next > 0 && next <= 10) sfx.countdown(next);
      if (next <= 0) {
        sfx.timeUp();
        haptic([40, 60, 40]);
      }
      setLeft(next);
      // (to the next whole second, and a hair past it)
    }, Math.max(20, ends.current - performance.now() - (left - 1) * 1000 + 10));
    return () => window.clearTimeout(id);
  }, [left]);
  const start = () => {
    ends.current = performance.now() + seconds * 1000;
    setLeft(seconds);
    sfx.tap();
    haptic(12);
  };
  return (
    <button type="button" className="aw-prove-clock" data-on={running || undefined} aria-disabled={running || undefined} onClick={() => !running && start()} style={{ "--secs": `${seconds}s` } as CSSProperties}>
      <i aria-hidden="true" />
      <span className="tabular">
        {running ? null : left === null ? <Play size={18} aria-hidden="true" /> : <RotateCcw size={18} aria-hidden="true" />}
        {running ? (zh ? `${left} 秒` : `${left}s`) : left === null ? (zh ? `开始 ${seconds} 秒` : `Start ${seconds} seconds`) : zh ? "时间到！" : "Time's up!"}
      </span>
      <Tick />
    </button>
  );
}

/** They are at it: the dare as large as the stage takes, a clock if it names a time (`still`: none, on the big screen), and the house still in front (`children`). */
export function ProveScene({ stars, names, dare, zh, handle, still, children }: { stars: WinnerStar[]; names: string; dare: Prove; zh: boolean; handle: RefObject<WinnerHandle | null>; still?: boolean; children?: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  const seconds = still ? null : durationOf(dare);
  useRoom(root, { least: 0.45, keep: [".aw-doll", 64], again: `${names} ${dare.zh} ${zh}` });
  useImperativeHandle(handle, () => {
    const dolls = () => root.current?.querySelectorAll<HTMLElement>(".aw-doll") ?? [];
    return {
      at: () => {
        const all = dolls();
        return all.length ? boxIn(all[Math.floor(Math.random() * all.length)]) : null;
      },
      hit: () => {
        const all = dolls();
        if (!all.length || reduced()) return;
        const el = all[Math.floor(Math.random() * all.length)];
        gsap.killTweensOf(el);
        gsap.timeline().to(el, { scaleX: 1.12, scaleY: 0.88, rotate: Math.random() < 0.5 ? -7 : 7, duration: 0.07, ease: "power1.out" }).to(el, { scaleX: 1, scaleY: 1, rotate: 0, duration: 0.7, ease: "elastic.out(1.1, 0.34)" });
      },
    };
  });
  return (
    <>
      <div className="aw-prove" ref={root}>
        <div className="aw-prove-who">
          {stars.slice(0, 3).map((s) => (
            <Doll key={s.id} star={s} mood="wow" />
          ))}
        </div>
        <p className="aw-prove-name">
          <Called>{names}</Called>
        </p>
        <div className="aw-prove-card">
          <span className="aw-prove-tag">{zh ? "来真的" : "For real"}</span>
          <p className="aw-prove-do">
            <Told dare={dare} zh={zh} />
          </p>
          {dare.other && <p className="aw-prove-no">{zh ? "TA 不想，就往左换一个人；都不想，也算你做到了。" : "If they'd rather not, ask the next person on the left. If nobody wants to, it still counts."}</p>}
          {seconds !== null && <Clock key={dare.zh} seconds={seconds} zh={zh} />}
        </div>
      </div>
      {children}
    </>
  );
}

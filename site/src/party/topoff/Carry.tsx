import { ChevronLeft, Flag } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { haptic } from "../../lib/sfx";
import { useSensorStatus, useWakeLock } from "../sensors";
import { COUNT_MS, GLASSES, type End, type Glass, type Side } from "../../shared/topoff/rules";
import { Cup } from "./cup";
import { handJudge } from "./judge";
import { sideName } from "./say";
import { countSound, drips, endSound, goSound, lateTick, settledSound, splashSound, warnSound } from "./sound";
import { Water } from "./Water";
import "./topoff.css";

type Stage = "place" | "count" | "run" | "pour" | "tell" | "over";
/** the glass empties; the tub fills on the next screen */
const POUR_MS = 800;
/** nobody tipped it: it pours itself */
const TIP_MS = 4500;
/** a phone that doesn't find itself flat and still by then (a forehead that slopes, a head on a pillow) asks a friend */
const UNSURE_MS = 8000;
/** a phone that can't feel, and nobody pressed: the table is asked how much is left (shares of a glass) */
const TELL = [1, 0.75, 0.5, 0.25, 0];
/** the other screens draw this glass too: how often they hear of it, and when there is nothing new */
const NEWS_MS = 120;
const SAME_MS = 900;
/** How it is held, what is left in it, and whether it is there: `at` is how far it leans to its right edge and its bottom one, and how near it is to running over. */
export type News = { at: [number, number, number]; left: number; home?: boolean };

/**
 * One trip, on the phone that is the glass: laid down and still, 3, 2, 1, up, there, and into the tub. The screen
 * is for the people around; whoever carries it goes by ear. `goAt` (this phone's clock, 0 for not yet) comes from
 * outside: the one phone sets it as soon as it lies still, a table once both do. `sound`: the game is heard from here;
 * `ear`: what only they need, which it says to them with a big screen at the table as well.
 */
export function Carry({ ear, zh, glass, side, team, name, limit, goAt, run, onSettle, onNews, onEnd, onAway, onQuit, sound }: { zh: boolean; glass: Glass; side: Side; /** there are two teams */ team: boolean; name?: string; limit: number; goAt: number; /** what to do once it stands, when it isn't this game's own walk to the table (真心话大冒险's dares, games/guest/TopoffBit.tsx) */ run?: string; onSettle: (on: boolean) => void; onNews?: (x: News) => void; onEnd: (t: { end: End; ml: number; ms: number }) => void; /** the page went away in the middle, or came back */ onAway: (on: boolean) => void; /** not this time */ onQuit: () => void; sound: boolean; ear: boolean }) {
  const cup = useRef<Cup>(null as unknown as Cup);
  cup.current ??= new Cup();
  const feels = useSensorStatus() === "on";
  const full = GLASSES[glass].ml;
  const [stage, setStage] = useState<Stage>("place");
  const [still, setStill] = useState(false);
  const [count, setCount] = useState(0);
  const [left, setLeft] = useState(limit);
  const [warned, setWarned] = useState(false);
  useWakeLock(true);
  const say = useRef({ onSettle, onNews, onEnd, onAway });
  say.current = { onSettle, onNews, onEnd, onAway };
  const at = useRef<Stage>("place");
  const move = (s: Stage) => {
    at.current = s;
    setStage(s);
  };
  const took = useRef(0);
  const poured = useRef(false);

  useEffect(() => {
    if (!feels) return;
    const c = cup.current;
    c.listen();
    c.watch((on) => {
      if (at.current !== "place" && at.current !== "count") return;
      setStill(on);
      if (ear) settledSound(on);
      haptic(on ? 15 : [30, 40, 30]);
      say.current.onSettle(on);
    });
    return () => c.close();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [feels]);

  const finish = (end: End, share: number) => {
    if (at.current === "over") return;
    move("over");
    say.current.onEnd({ end, ml: end === "home" ? Math.round(full * share) : 0, ms: took.current || Math.max(0, performance.now() - goAt) });
  };
  const lose = useRef((_: Exclude<End, "home">) => {});
  lose.current = (end) => {
    if (at.current !== "run") return;
    cup.current.home();
    cup.current.put(0);
    if (sound) endSound(end);
    haptic(end === "drop" ? [250, 60, 250] : [160, 60, 160]);
    took.current = performance.now() - goAt;
    finish(end, 0);
  };

  const [unsure, setUnsure] = useState(false);
  useEffect(() => {
    if (!feels || stage !== "place" || still) return setUnsure(false);
    const id = window.setTimeout(() => setUnsure(true), UNSURE_MS);
    return () => window.clearTimeout(id);
  }, [feels, stage, still]);

  // 3, 2, 1, 起！
  useEffect(() => {
    if (!goAt || at.current === "run") return;
    move("count");
    const ids: number[] = [];
    const wait = (ms: number, f: () => void) => ids.push(window.setTimeout(f, Math.max(0, ms - performance.now())));
    for (let n = Math.ceil(COUNT_MS / 1000); n > 0; n--)
      if (goAt - n * 1000 > performance.now() - 400)
        wait(goAt - n * 1000, () => {
          setCount(n);
          if (sound) countSound(n);
        });
    wait(goAt, () => {
      setCount(0);
      move("run");
      if (sound) goSound(zh);
      haptic(120);
      if (feels) cup.current.carry(glass, (f) => lose.current(f));
    });
    return () => {
      ids.forEach((i) => window.clearTimeout(i));
      if (at.current === "count") {
        setCount(0);
        move("place");
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [goAt]);

  // what the others see of it, from the moment it is laid down until it is poured out
  useEffect(() => {
    if (!feels || !say.current.onNews) return;
    let told = [9, 9, 9, 9, 9];
    let at0 = 0;
    const id = window.setInterval(() => {
      const c = cup.current;
      const lean = c.lean;
      if (!lean || poured.current || at.current === "over") return;
      const to = (v: number, n: number) => Math.round(v * n) / n;
      const x = [to(lean[0], 100), to(lean[1], 100), to(c.danger, 100), to(c.left, 1000), at.current === "pour" ? 1 : 0];
      const now = performance.now();
      if (now - at0 < SAME_MS && x.every((v, i) => Math.abs(v - told[i]) < (i === 3 ? 0.002 : 0.015))) return;
      told = x;
      at0 = now;
      say.current.onNews?.({ at: [x[0], x[1], x[2]], left: x[3], ...(x[4] && { home: true }) });
    }, NEWS_MS);
    return () => window.clearInterval(id);
  }, [feels]);

  // on the way: the clock, the drips, a finger that stays
  const hand = useRef(handJudge());
  useEffect(() => {
    if (stage !== "run") return;
    const c = cup.current;
    hand.current = handJudge();
    const quiet = ear ? drips(() => c.danger) : () => {};
    let ticked = limit;
    let splashed = c.splashedAt;
    const id = window.setInterval(() => {
      const now = performance.now();
      const s = Math.max(0, Math.ceil(limit - (now - goAt) / 1000));
      setLeft(s);
      if (s < ticked && s <= 10 && s > 0 && sound) lateTick(s);
      ticked = s;
      if (c.splashedAt !== splashed) {
        splashed = c.splashedAt;
        if (splashed > 0 && ear) splashSound();
      }
      if (hand.current.held(now)) lose.current("hand");
      else if (s <= 0) lose.current("late");
    }, 60);
    const see = () => say.current.onAway(document.visibilityState === "hidden");
    document.addEventListener("visibilitychange", see, true);
    return () => {
      window.clearInterval(id);
      quiet();
      document.removeEventListener("visibilitychange", see, true);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage]);

  const there = () => {
    if (at.current !== "run") return;
    took.current = performance.now() - goAt;
    haptic([20, 40, 60]);
    if (sound) endSound("home");
    if (!feels) return move("tell");
    cup.current.home();
    move("pour");
  };
  const pour = () => {
    if (poured.current) return;
    poured.current = true;
    const share = cup.current.left;
    if (ear) splashSound(0.8);
    haptic([40, 30, 40, 30, 40, 30, 40]);
    cup.current.tip();
    const from = performance.now();
    const id = window.setInterval(() => {
      const k = Math.min(1, (performance.now() - from) / POUR_MS);
      cup.current.put(share * (1 - k));
      if (k < 1) return;
      window.clearInterval(id);
      finish("home", share);
    }, 40);
  };
  // tipped over the tub
  useEffect(() => {
    if (stage !== "pour") return;
    const from = cup.current.tilt;
    const t0 = performance.now();
    const id = window.setInterval(() => {
      const c = cup.current;
      if (performance.now() - t0 > TIP_MS || (performance.now() - t0 > 500 && (c.tilt > 78 || c.tilt - from > 38))) {
        window.clearInterval(id);
        pour();
      }
    }, 50);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage]);

  const down = (e: React.PointerEvent) => {
    if (at.current !== "run" || (e.target as Element).closest("button")) return;
    const x = hand.current.down(e.clientX, e.clientY, window.innerWidth, window.innerHeight, performance.now());
    if (x === "hand") return lose.current("hand");
    if (x !== "warn") return;
    setWarned(true);
    if (ear) warnSound();
    haptic([60, 60, 60]);
  };
  const lift = () => hand.current.up();

  const head =
    stage === "place"
      ? still
        ? zh ? "放稳了，等一下另一个人" : "Steady. Waiting for the other one"
        : unsure
          ? zh ? "放好了？旁边的人点一下" : "Steady? A friend taps"
          : feels
            ? zh ? "平放在额头，手拿开" : "Flat on your forehead. Hands off"
            : zh ? "平放在额头，旁边的人来点" : "Flat on your forehead. A friend taps"
      : stage === "run"
        ? warned
          ? zh ? "别碰屏幕！再碰就算扶" : "Off the screen! Once more counts as holding"
          : (run ?? (zh ? "走到终点，手先碰桌子" : "Get there. Touch the table first"))
        : stage === "pour"
          ? zh ? "往桶里一斜" : "Tip it over the tub"
          : stage === "tell"
            ? zh ? "大家说，还剩多少？" : "Everybody: how much is left?"
            : zh ? "别动" : "Hold it";
  // (over the game's own frame: the whole screen is the glass, and a finger anywhere on it is felt)
  return createPortal(
    <div className="tio-carry" data-stage={stage} data-side={side} data-warned={(warned && stage === "run") || undefined} role="dialog" aria-label={zh ? "顶住了" : "Top It Off"} onPointerDown={down} onPointerUp={lift} onPointerCancel={lift} onPointerLeave={lift}>
      <Water cup={cup} side={side} glass={glass} label={zh ? "杯子里的水" : "What's in the glass"} />
      <header>
        {stage !== "pour" && stage !== "over" && (
          <button type="button" className="tio-quit" onClick={onQuit} aria-label={zh ? "先不走了" : "Not this time"}>
            <ChevronLeft size={24} aria-hidden="true" />
          </button>
        )}
        {(name || team) && (
          <p className="tio-who">
            {team && <i>{sideName(side, zh)}</i>}
            {name}
          </p>
        )}
        <p className="tio-head" role="status">{head}</p>
        {stage === "run" && (
          <b className="tio-clock tabular" data-late={left <= 10 || undefined} aria-label={zh ? `还有 ${left} 秒` : `${left} seconds left`}>
            {left}
          </b>
        )}
      </header>
      {count > 0 && (
        <b className="tio-count tabular" key={count}>
          {count}
        </b>
      )}
      <footer>
        {stage === "place" && (!feels || unsure) && !still && (
          <button
            type="button"
            className="tio-home"
            onClick={() => {
              cup.current.trust();
              setStill(true);
              if (ear) settledSound(true);
              onSettle(true);
            }}
          >
            {zh ? "放稳了" : "It's steady"}
          </button>
        )}
        {stage === "run" && (
          <button type="button" className="tio-home" onClick={there}>
            <Flag size={30} aria-hidden="true" />
            {zh ? "到了" : "Made it"}
          </button>
        )}
        {stage === "tell" && (
          <div className="tio-tell">
            {TELL.map((x) => (
              <button
                key={x}
                type="button"
                onClick={() => {
                  if (poured.current) return;
                  cup.current.put(x);
                  if (x) pour();
                  else {
                    poured.current = true;
                    finish("home", 0);
                  }
                }}
              >
                {x === 1 ? (zh ? "满的" : "Full") : x === 0 ? (zh ? "没了" : "None") : x === 0.5 ? (zh ? "一半" : "Half") : x === 0.75 ? (zh ? "大半" : "Most") : zh ? "一点" : "A bit"}
              </button>
            ))}
          </div>
        )}
      </footer>
    </div>,
    document.body,
  );
}

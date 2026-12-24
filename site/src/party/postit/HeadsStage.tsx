import { ArrowDown, ArrowUp, Check, Pause, Volume2, X } from "lucide-react";
import { useEffect, useImperativeHandle, useLayoutEffect, useRef, useState, type Ref } from "react";
import { reduced } from "../../lib/anim";
import { afterTap, feelOn, Tick, type Feel } from "../../lib/tick";
import { useBackCloses } from "../../router";
import { Button } from "../../ui/Button";
import { paperRgb, type PaperColor } from "./art";
import { BUZZ, buzz, paper as sound, tick } from "./feel";
import { Head, type Turn } from "./head";
import type { Face } from "./paper/faces";
import { markerReady } from "./paper/marker";
import { GIVES, Pad } from "./paper/pad";
import type { Way } from "./paper/peel";
import { PASSES } from "./ways";
import "./heads.css";

export type StageHandle = {
  /** the top sheet comes off the pad */
  tear: (way: Way, mark?: "ok") => void;
  /** stamp the sheet on top */
  stamp: (text: string) => void;
  /** how the words are turned: how the phone is held, on a page that isn't */
  turn: () => Turn;
};

export type StageStep = "raise" | "count" | "play" | "time";

/** Paper drawn by the graphics chip where there is one (and `?paper=flat` for the tests, and to compare). */
const plainPaper = () => typeof location !== "undefined" && /[?&]paper=flat\b/.test(location.href);

/** How far a sheet is pulled before it comes off when let go, and from one bit of its glue to the next, of the screen's height. */
const OFF = 0.2;
const GLUE = 0.05;
/** Whoever taps is reaching for somebody's forehead: how far a finger may slip and still have tapped, in points, and how fast it is a flick, in points a millisecond. */
const SLIP = 30;
const FLICK = 0.35;

/** Where the finger went, along the stage's own up and down, however the stage is turned on the page. */
const along = (dx: number, dy: number, turn: Turn) => (turn === 0 ? dy : turn === 180 ? -dy : turn === 90 ? -dx : dx);

/**
 * One phone, held to a forehead: the whole screen is a pad of paper the room reads. The band it is
 * bound with holds the clock and the count; the sheets under it say what to do, count down, and then
 * the words, turned to read upright however the phone is held.
 *
 * A nod tears the sheet off (got it), tipping back flips it over (pass); the paper leans with the
 * head before it goes. A tap or a pull does the same for a phone that can't feel itself move: the
 * lower half or down is got it, the upper half or up a pass, like the head.
 */
export function HeadsStage({
  ref,
  step,
  faces,
  paper,
  zh,
  who,
  you = false,
  left,
  score,
  run,
  endsAt,
  total,
  feels,
  paused,
  filming = false,
  passes,
  nope = 0,
  onRaised,
  onAnswer,
  onFoul,
  onPause,
  onResume,
  onEnd,
  onLeave,
}: {
  ref?: Ref<StageHandle>;
  step: StageStep;
  /** what the sheets say, the top one first */
  faces: Face[];
  paper: PaperColor;
  zh: boolean;
  who: string;
  /** nobody has said their names: `who` is just "you" */
  you?: boolean;
  left: number;
  score: number;
  /** right in a row */
  run: number;
  /** when the clock runs out (performance.now()), and how long a turn is, for the tape */
  endsAt: number;
  total: number;
  /** the phone feels itself move */
  feels: boolean;
  paused: boolean;
  /** the front camera is on: whoever is in its picture is told so */
  filming?: boolean;
  /** how many more they may pass, where that is counted */
  passes?: number;
  /** how often they have tried to pass with none left */
  nope?: number;
  onRaised: () => void;
  onAnswer: (ok: boolean) => void;
  /** their side may only act it out: somebody talked */
  onFoul?: () => void;
  onPause: () => void;
  onResume: () => void;
  onEnd: () => void;
  /** (before the turn has started) */
  onLeave: () => void;
}) {
  const root = useRef<HTMLDivElement>(null);
  const holder = useRef<HTMLDivElement>(null);
  const band = useRef<HTMLDivElement>(null);
  const tape = useRef<HTMLSpanElement>(null);
  const pad = useRef<Pad | null>(null);
  const head = useRef<Head | null>(null);
  const [box, setBox] = useState({ w: 0, h: 0 });
  const [turned, setTurned] = useState<Turn>(0);
  // the page is wide: the browser has turned it with the phone already
  const turn: Turn = box.w > box.h ? 0 : turned;
  const side = turn === 90 || turn === -90;
  const [w, h] = side ? [box.h, box.w] : [box.w, box.h];
  const now = useRef({ step, paused, onRaised, onAnswer, turn, h });
  now.current = { step, paused, onRaised, onAnswer, turn, h };

  useLayoutEffect(() => {
    const el = root.current;
    if (!el) return;
    const measure = () => setBox({ w: el.clientWidth, h: el.clientHeight });
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // the pad lives as long as the stage, on a canvas of its own (a canvas can't be used again once let go)
  useLayoutEffect(() => {
    const at = holder.current;
    if (!at) return;
    const canvas = document.createElement("canvas");
    at.append(canvas);
    const p = new Pad(canvas, paperRgb(paper), reduced(), plainPaper());
    pad.current = p;
    let live = true;
    void markerReady().then(() => live && p.rewrite());
    return () => {
      live = false;
      pad.current = null;
      p.end();
      canvas.remove();
    };
  }, [paper]);

  useImperativeHandle(ref, () => ({ tear: (way, mark) => pad.current?.tear(way, mark), stamp: (text) => pad.current?.stamp(text), turn: () => now.current.turn }), []);

  useLayoutEffect(() => {
    if (w && band.current) pad.current?.size(w, h, band.current.offsetHeight, zh);
  }, [w, h, zh, paper, step]);
  const says = JSON.stringify(faces);
  useLayoutEffect(() => {
    pad.current?.deal(JSON.parse(says) as Face[]);
  }, [says, paper]);

  const answer = (ok: boolean) => {
    if (now.current.step !== "play" || now.current.paused) return;
    head.current?.settle();
    now.current.onAnswer(ok);
  };
  const answerRef = useRef(answer);
  answerRef.current = answer;

  // the head: raised to start, then nod and tip; the paper leans with it on the way
  useEffect(() => {
    if (!feels) return;
    const hd = (head.current = new Head());
    let raised = false;
    const listen = (e: DeviceOrientationEvent) => {
      if (e.beta === null) return;
      const go = hd.read(e.beta, e.gamma ?? 0, performance.now());
      setTurned(hd.turn);
      const { step: s, paused: p } = now.current;
      if (s === "raise" && hd.raised && !raised) {
        raised = true;
        now.current.onRaised();
      }
      if (s !== "play" || p) return;
      const lean = hd.ready ? hd.lean : 0;
      const pull = Math.max(0, (Math.abs(lean) - 0.3) / 0.7) * GIVES;
      if (!finger.current) pad.current?.hold(lean < 0 ? "down" : "up", pull);
      if (hd.speed > 30) pad.current?.stir(hd.speed);
      if (go) answerRef.current(go === "nod");
    };
    window.addEventListener("deviceorientation", listen);
    return () => {
      window.removeEventListener("deviceorientation", listen);
      head.current = null;
    };
  }, [feels]);
  // nothing counts until the head is level at the start of the words
  useEffect(() => {
    if (step === "play") head.current?.settle();
    else pad.current?.hold("down", 0);
  }, [step]);

  // the tape along the band runs out with the clock
  useEffect(() => {
    const el = tape.current;
    if (!el || typeof el.animate !== "function") return;
    if (step !== "play") {
      el.style.scale = step === "time" ? "0 1" : "1 1";
      return;
    }
    const ms = Math.max(0, endsAt - performance.now());
    const from = Math.min(1, (paused ? left * 1000 : ms) / (total * 1000));
    el.style.scale = `${from} 1`;
    if (paused || ms <= 0) return;
    const a = el.animate([{ scale: `${from} 1` }, { scale: "0 1" }], { duration: ms, easing: "linear", fill: "forwards" });
    return () => a.cancel();
    // (the clock's own seconds don't restart it)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, endsAt, total, paused]);

  // an iPhone's finger feels it too (lib/tick): the taps go through a switch then, and are read from the
  // finger itself, because the buttons under it don't hear them
  const zones = useRef<(HTMLButtonElement | null)[]>([]);
  const feel = useRef<Feel[]>([]);
  useEffect(() => {
    if (step !== "play" || paused) return;
    const both = zones.current.flatMap((z) => (z && feelOn(z)) || []);
    both.forEach((f) => f.mode("drag"));
    feel.current = both;
    return () => {
      both.forEach((f) => f.stop());
      feel.current = [];
    };
  }, [step, paused]);

  // a finger: the paper follows it, its glue giving bit by bit, and goes when it is pulled far or flicked
  const finger = useRef<{ id: number; x: number; y: number; at: number; last: number; lastAt: number; v: number; moved: boolean; way: Way; gave: number } | null>(null);
  const swiped = useRef(false);
  const press = (e: React.PointerEvent, way: Way) => {
    if (step !== "play" || paused || finger.current || !e.isPrimary) return;
    finger.current = { id: e.pointerId, x: e.clientX, y: e.clientY, at: e.timeStamp, last: 0, lastAt: e.timeStamp, v: 0, moved: false, way, gave: 0 };
    swiped.current = false;
    pad.current?.hold(way, 0.07);
  };
  const pull = (e: React.PointerEvent) => {
    const f = finger.current;
    if (!f || f.id !== e.pointerId) return;
    const d = along(e.clientX - f.x, e.clientY - f.y, turn);
    if (!f.moved && Math.abs(d) < 9) return;
    if (!f.moved) {
      f.moved = true;
      // (a real finger only: a pointer the page made up can't be held)
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        /* it goes on without */
      }
    }
    const dt = e.timeStamp - f.lastAt;
    if (dt > 0) {
      f.v += ((d - f.last) / dt - f.v) * Math.min(1, dt / 40);
      f.last = d;
      f.lastAt = e.timeStamp;
    }
    pad.current?.hold(d > 0 ? "down" : "up", Math.min(0.9, Math.abs(d) / (h * 0.85)), true);
    const gives = Math.min(OFF / GLUE, Math.floor(Math.abs(d) / (h * GLUE)));
    if (gives > f.gave) {
      const off = gives * GLUE >= OFF;
      sound.give(gives / (OFF / GLUE));
      buzz(off ? BUZZ.pass : BUZZ.notch);
      feel.current.forEach((x) => x.tick(off ? 2 : 1));
    }
    f.gave = gives;
  };
  const letGo = (e: React.PointerEvent, dropped = false) => {
    const f = finger.current;
    if (!f || f.id !== e.pointerId) return;
    finger.current = null;
    if (!f.moved) {
      // (a tap: the button under it answers. One that went off sideways was none, as on any other phone)
      pad.current?.hold("down", 0);
      if (feel.current.length && !dropped && Math.hypot(e.clientX - f.x, e.clientY - f.y) < SLIP) answer(f.way === "down");
      return;
    }
    swiped.current = true;
    const d = along(e.clientX - f.x, e.clientY - f.y, turn);
    const v = e.timeStamp - f.lastAt > 90 ? 0 : f.v;
    const goes = !dropped && (Math.abs(d) > h * OFF || (Math.abs(v) > FLICK && Math.sign(v) === Math.sign(d)));
    if (goes) answer(d > 0);
    else pad.current?.hold(d > 0 ? "down" : "up", 0);
  };
  const tap = (ok: boolean) => {
    if (swiped.current) {
      swiped.current = false;
      return;
    }
    answer(ok);
  };

  // a laptop on the table: down is got it, up is a pass, like the head; space waits
  useEffect(() => {
    if (step !== "play") return;
    const key = (e: KeyboardEvent) => {
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
      const { paused: p } = now.current;
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        if (p) return;
        e.preventDefault();
        answerRef.current(e.key === "ArrowDown");
      } else if (e.key === " " && !(e.target as HTMLElement | null)?.closest?.("button")) {
        e.preventDefault();
        (p ? onResume : onPause)();
      }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [step, onPause, onResume]);

  // the phone's back: not yet, before it starts; then a pause, and once more goes on with the turn
  useBackCloses(step === "raise", onLeave);
  useBackCloses(step === "play" && !paused, onPause);
  useBackCloses(paused, onResume);

  const foul = () => {
    if (now.current.step !== "play" || now.current.paused) return;
    head.current?.settle();
    onFoul?.();
  };

  const last = step === "play" && left <= 10;
  const shown = faces[0];
  const reads = !shown ? "" : shown.k === "word" ? `${zh ? shown.t.zh : shown.t.en} ${zh ? shown.t.en : shown.t.zh}` : shown.k === "digit" ? String(shown.n) : shown.k === "raise" ? `${shown.big} ${shown.small}`.replaceAll("｜", "") : "";
  const zone = (ok: boolean) => ({
    onPointerDown: (e: React.PointerEvent) => press(e, ok ? "down" : "up"),
    onPointerMove: pull,
    onPointerUp: (e: React.PointerEvent) => letGo(e),
    onPointerCancel: (e: React.PointerEvent) => letGo(e, true),
    onClick: () => tap(ok),
  });

  return (
    <div className={`heads-stage is-${step}${last ? " is-last" : ""}${paused ? " is-paused" : ""}${h && h < 480 ? " is-low" : ""}${onFoul ? " has-foul" : ""}`} ref={root}>
      <div className={`heads-turn is-turn-${turn < 0 ? "left" : turn}`} style={{ width: w || undefined, height: h || undefined, rotate: `${turn}deg` }} data-turn={turn}>
        <div className="heads-band" ref={band}>
          {step === "play" || step === "time" ? (
            <>
              <span className="heads-left">
                <span className="heads-time tabular" aria-label={zh ? `还剩 ${left} 秒` : `${left} seconds left`}>
                  {left}
                </span>
                {filming && (
                  <span className="heads-rec">
                    <i aria-hidden="true" />
                    <span>{zh ? "录像中" : "Filming"}</span>
                  </span>
                )}
              </span>
              {step === "play" && (
                <button type="button" className="heads-icon" aria-label={zh ? "暂停" : "Pause"} onClick={() => (tick(), onPause())}>
                  <Pause aria-hidden="true" />
                  <Tick />
                </button>
              )}
              <span className="heads-right">
                {passes !== undefined && (
                  <span className="heads-passes" role="img" aria-label={zh ? `还能跳过 ${passes} 次` : `${passes} passes left`}>
                    {Array.from({ length: PASSES }, (_, n) => (
                      <ArrowUp key={n} size={18} strokeWidth={3} aria-hidden="true" className={n < passes ? "" : "is-used"} />
                    ))}
                  </span>
                )}
                {run >= 3 && passes === undefined && (
                  <span className="heads-run" key={run}>
                    {zh ? `连对 ${run}` : `${run} in a row`}
                  </span>
                )}
                <span className="heads-score tabular" aria-label={zh ? `猜对 ${score} 个` : `${score} right`}>
                  <Check size={26} strokeWidth={3.4} aria-hidden="true" />
                  <span key={score}>{score}</span>
                </span>
              </span>
            </>
          ) : (
            <>
              <strong className="heads-who">{zh ? (you ? "你来猜" : `${who} 来猜`) : you ? "Your turn" : `${who} guesses`}</strong>
              {step === "raise" && (
                <button type="button" className="heads-icon" aria-label={zh ? "先不开始" : "Not yet"} onClick={() => (tick(), afterTap(onLeave))}>
                  <X aria-hidden="true" />
                  <Tick />
                </button>
              )}
            </>
          )}
          <span className="heads-tape" aria-hidden="true">
            <i ref={tape} />
          </span>
        </div>
        <div className="heads-pad" ref={holder} role="img" aria-label={reads} />
        {step === "raise" && (
          <button type="button" className="heads-zone heads-start" aria-label={zh ? "开始" : "Start"} onClick={() => afterTap(onRaised)}>
            <Tick />
          </button>
        )}
        {step === "play" && (
          <>
            <button type="button" className="heads-zone heads-pass" ref={(el) => void (zones.current[0] = el)} aria-label={zh ? "跳过" : "Pass"} {...zone(false)} />
            <button type="button" className="heads-zone heads-ok" ref={(el) => void (zones.current[1] = el)} aria-label={zh ? "猜对" : "Got it"} {...zone(true)} />
            {onFoul && (
              <button type="button" className="heads-foul" onClick={foul}>
                <Volume2 size={18} strokeWidth={2.6} aria-hidden="true" />
                <span className="heads-foul-long">{zh ? "有人说话，作废" : "Someone talked: void"}</span>
                <span className="heads-foul-short" aria-hidden="true">
                  {zh ? "作废" : "Void"}
                </span>
                <Tick />
              </button>
            )}
            {nope > 0 && (
              <p className="heads-nope" role="status" key={nope}>
                {zh ? "跳过用完了，得猜出来" : "No passes left. Guess it"}
              </p>
            )}
            {!feels && (
              <>
                <span className="heads-hint is-pass" aria-hidden="true">
                  <ArrowUp size={16} strokeWidth={2.6} />
                  {zh ? "点上面：跳过" : "Tap up here: pass"}
                </span>
                <span className="heads-hint is-ok" aria-hidden="true">
                  <ArrowDown size={16} strokeWidth={2.6} />
                  {zh ? "点下面：猜对" : "Tap down here: got it"}
                </span>
              </>
            )}
          </>
        )}
        {paused && (
          <div className="heads-paused" role="dialog" aria-modal="true" aria-label={zh ? "暂停" : "Paused"}>
            <p>{zh ? "暂停了" : "Paused"}</p>
            <small>{zh ? `${you ? "" : `${who} `}还有 ${left} 秒` : `${left} seconds left`}</small>
            <div>
              <Button tone="quiet" size="lg" onClick={() => (tick(), afterTap(onEnd))}>
                {zh ? "这轮到这儿" : "End this turn"}
                <Tick />
              </Button>
              <Button tone="primary" size="lg" onClick={() => (tick(), afterTap(onResume))}>
                {zh ? "继续" : "Go on"}
                <Tick />
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

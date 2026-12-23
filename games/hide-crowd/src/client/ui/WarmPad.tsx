// The lobby's warm-up, on the phone, while a big screen is up with a crowd to walk in (playground.ts): your
// 团子 is the stick's knob. Drag it and you walk about on the big screen, tap the fist and you punch; its
// face shows how that went. It's the round's own stick, smaller: a stroll all through its middle, a run
// at its rim, so whoever has played with it here knows it once the round begins.
import { useEffect, useRef, useState } from "preact/hooks";
import { STUN_MS } from "../../engine";
import type { ClientMsg } from "../../room/protocol";
import type { DangoMood } from "../dango";
import { t } from "../i18n";
import { wallNow } from "../now";
import { SOON_MS, turned } from "../stick";
import { buzz, sfx } from "../sound";
import { clauses, Icon } from "./chrome";
import { push } from "./Controls";
import { Dango, seatStyle } from "./Dango";
import type { Listen } from "./Room";

/** the stick's reach under a thumb (px), and how far its knob goes with it */
const REACH = 46;
const TRAVEL = 21;
/** a held stick is said on this often as it moves, and at least this often while it's still (the big screen lets go of one it hasn't heard from in 250 ms) */
const SAY_EVERY_MS = 60;
const KEEPALIVE_MS = 150;
/** how long a knock-out stays on the line, and a punch on its face */
const SAID_MS = 3_200;
const FIERCE_MS = 420;

type Vec = { x: number; y: number };
const ZERO: Vec = { x: 0, y: 0 };
const ARROWS: Record<string, Vec> = { ArrowLeft: { x: -1, y: 0 }, ArrowRight: { x: 1, y: 0 }, ArrowUp: { x: 0, y: -1 }, ArrowDown: { x: 0, y: 1 } };

export function WarmPad(props: { seat: number; quiet: boolean; send: (message: ClientMsg) => boolean | void; listen: Listen }) {
  const { seat, send, listen } = props;
  const [thumb, setThumb] = useState<Vec>(ZERO);
  const [held, setHeld] = useState(false);
  const [used, setUsed] = useState(false);
  const [mood, setMood] = useState<DangoMood>("happy");
  const [said, setSaid] = useState<{ id: number; down: boolean; name: string; seat: number } | null>(null);
  const stick = useRef<HTMLDivElement>(null);
  const fist = useRef<HTMLButtonElement>(null);
  const pointer = useRef<number | null>(null);
  const now = useRef<Vec>(ZERO);
  const sent = useRef({ v: ZERO, at: 0 });
  const timers = useRef({ mood: 0, said: 0 });

  const rounded = (v: Vec): Vec => ({ x: Math.round(v.x * 20) / 20, y: Math.round(v.y * 20) / 20 });
  const say = (always: boolean) => {
    const v = rounded(now.current);
    const last = sent.current;
    const changed = v.x !== last.v.x || v.y !== last.v.y;
    if (!changed && !(always && (v.x || v.y) && wallNow() - last.at >= KEEPALIVE_MS)) return;
    if (send({ t: "warm", ...v }) !== false) sent.current = { v, at: wallNow() };
  };
  const move = (next: Vec) => {
    now.current = next;
    if (next.x || next.y) setUsed(true);
    // (a push, a turn and letting go are said at once; the rest of a thumb's wandering, by the clock below)
    const since = wallNow() - sent.current.at;
    if (since >= SAY_EVERY_MS || (!next.x && !next.y) || (since >= SOON_MS && turned(sent.current.v, rounded(next)))) say(false);
  };
  const drag = (event: PointerEvent) => {
    const box = stick.current!.getBoundingClientRect();
    const x = event.clientX - box.left - box.width / 2;
    const y = event.clientY - box.top - box.height / 2;
    const away = Math.hypot(x, y) || 1;
    const out = Math.min(1, away / REACH);
    setThumb({ x: (x / away) * out, y: (y / away) * out });
    const pace = push(out);
    move({ x: (x / away) * pace, y: (y / away) * pace });
  };
  const letGo = () => {
    pointer.current = null;
    setHeld(false);
    setThumb(ZERO);
    move(ZERO);
  };
  const face = (next: DangoMood, lasts: number) => {
    window.clearTimeout(timers.current.mood);
    setMood(next);
    timers.current.mood = window.setTimeout(() => setMood("happy"), lasts);
  };
  const punch = () => {
    send({ t: "warmPunch" });
    setUsed(true);
    buzz(24);
    face("fierce", FIERCE_MS);
  };

  useEffect(() => {
    if (!held) return;
    const timer = window.setInterval(() => say(true), SAY_EVERY_MS);
    return () => window.clearInterval(timer);
  }, [held]);
  useEffect(() => {
    const away = () => document.hidden && letGo();
    document.addEventListener("visibilitychange", away);
    return () => {
      document.removeEventListener("visibilitychange", away);
      if (now.current.x || now.current.y) letGo();
      window.clearTimeout(timers.current.mood);
      window.clearTimeout(timers.current.said);
    };
  }, []);
  // you got someone, or they got you: your 团子's face, a buzz, a line on it (and the bonk, if no big screen can be heard)
  const quiet = useRef(props.quiet);
  quiet.current = props.quiet;
  useEffect(
    () =>
      listen((message) => {
        if (message.t !== "bonk") return;
        face(message.down ? "dizzy" : "happy", message.down ? STUN_MS : SAID_MS);
        buzz(message.down ? [40, 50, 90] : [18, 40, 28]);
        if (quiet.current) sfx.bonk();
        setSaid({ id: wallNow(), down: message.down, name: message.name, seat: message.seat });
        window.clearTimeout(timers.current.said);
        timers.current.said = window.setTimeout(() => setSaid(null), SAID_MS);
      }),
    [listen]
  );
  // (a touch that starts here is never a scroll, a zoom or a long-press menu: Controls.tsx)
  useEffect(() => {
    const hold = (event: Event) => {
      if (event.cancelable) event.preventDefault();
    };
    const parts = [stick.current, fist.current];
    for (const part of parts) for (const name of ["touchstart", "touchend"] as const) part?.addEventListener(name, hold, { passive: false });
    return () => {
      for (const part of parts) for (const name of ["touchstart", "touchend"] as const) part?.removeEventListener(name, hold);
    };
  }, []);

  return (
    <>
      <div
        ref={stick}
        class={`warm-stick${held ? " is-held" : ""}${used ? "" : " is-new"}`}
        style={seatStyle(seat)}
        role="group"
        tabIndex={0}
        aria-label={t("warmStick")}
        onPointerDown={(event) => {
          if (pointer.current !== null) return;
          pointer.current = event.pointerId;
          try {
            event.currentTarget.setPointerCapture(event.pointerId);
          } catch {
            // (already let go of)
          }
          setHeld(true);
          drag(event);
        }}
        onPointerMove={(event) => pointer.current === event.pointerId && drag(event)}
        onPointerUp={(event) => pointer.current === event.pointerId && letGo()}
        onPointerCancel={(event) => pointer.current === event.pointerId && letGo()}
        onKeyDown={(event) => {
          const way = ARROWS[event.key];
          if (!way || event.repeat) return;
          event.preventDefault();
          setHeld(true);
          setThumb({ x: way.x * 0.6, y: way.y * 0.6 });
          move({ x: way.x * push(0.6), y: way.y * push(0.6) });
        }}
        onKeyUp={(event) => ARROWS[event.key] && letGo()}
        onBlur={() => held && pointer.current === null && letGo()}
      >
        <span class="warm-knob" style={{ transform: `translate(${thumb.x * TRAVEL}px, ${thumb.y * TRAVEL}px)` }}>
          <Dango seat={seat} mood={mood} />
        </span>
      </div>
      <p class="warm-say" role="status">
        {said ? (
          <span key={said.id} class="warm-said">
            <Dango seat={said.seat} mood={said.down ? "fierce" : "dizzy"} />
            {t(said.down ? "warmHit" : "warmGot", { who: said.name })}
          </span>
        ) : (
          clauses(t("warmHint"))
        )}
      </p>
      <button
        ref={fist}
        type="button"
        class="warm-fist"
        style={seatStyle(seat)}
        aria-label={t("punch")}
        onPointerDown={(event) => {
          event.preventDefault();
          punch();
        }}
        onClick={(event) => {
          if (event.detail === 0) punch();
        }}
      >
        <Icon name="fist" size={36} />
      </button>
    </>
  );
}

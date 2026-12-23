// The phone in your hand: a stick that comes up under the left thumb wherever it lands, and Punch, Blend
// in and Distract under the right. The stick has a walking pace built in: anywhere in its middle ring
// walks like the crowd, and only pushed right out does it run (its knob turns amber: running shows).
// Also the keyboard (arrows or WASD, Space, Shift, E) and a gamepad (left stick, A, X, Y). In the
// theatre's drill, a ring round Punch while the stage counts, and a pulse on the call.
// Thumbs tap fast: nothing here may zoom, scroll, select or pop a menu. A button waiting for its
// move to come back stays a live target (aria-disabled, not disabled), so a quick second tap still
// lands on it and is kept from the browser, instead of falling through as a double tap that zooms.
import { useEffect, useRef, useState } from "preact/hooks";
import { SIMULATION_STEP_MS } from "../../engine";
import type { ClientMsg, MeView } from "../../room/protocol";
import { t } from "../i18n";
import { EARLY_MS } from "../moves";
import { SOON_MS, turned } from "../stick";
import { Icon } from "./chrome";
import type { Drill } from "./roundFx";
import { wallNow } from "../now";
import { gamepadReady, forgetStick, holdStick, noteSent } from "../predict";

type Vec = { x: number; y: number };
const ZERO: Vec = { x: 0, y: 0 };
/** a held stick is resent this often even when it doesn't move (the room brakes a body after 250 ms of silence) */
const KEEPALIVE_MS = 150;
/** the stick's reach under a thumb (px): this far out is a run */
const REACH = 54;
/** how far past its reach the thumb may go before the stick comes along */
const TRAIL = 1.35;
/** the passers-by's pace against a player's top speed: the stick holds it all through its middle ring */
export const STROLL = 0.55;
/** the push (0 to 1) as the rules take it: slower near the middle, a stroll held from here to there, then up to a run */
const STROLL_FROM = 0.42;
const STROLL_TO = 0.8;
export function push(length: number): number {
  const dead = 0.1;
  if (length <= dead) return 0;
  if (length < STROLL_FROM) return ((length - dead) / (STROLL_FROM - dead)) * STROLL;
  if (length <= STROLL_TO) return STROLL;
  return Math.min(1, STROLL + ((length - STROLL_TO) / (1 - STROLL_TO)) * (1 - STROLL));
}
const quantize = (v: Vec): Vec => ({ x: Math.round(v.x * 20) / 20, y: Math.round(v.y * 20) / 20 });

export function Controls(props: {
  /** (with each move ready again as this phone's own presses have it: moves.ts) */
  me: MeView;
  /** the room's clock less this device's */
  offset: number;
  send: (message: ClientMsg) => boolean | void;
  drill?: Drill | null;
  /** a punch thrown now would reach someone */
  reach?: boolean;
  /** the stick was pushed (once a push) */
  onMove?: () => void;
  /** a stick and a punch, and nothing else (木头人) */
  plain?: boolean;
}) {
  const [vector, setVector] = useState<Vec>(ZERO);
  /** where the thumb is on the stick (-1 to 1 each way): the knob goes with it, whatever the pace works out to */
  const [thumb, setThumb] = useState<Vec>(ZERO);
  /** where the stick came up, in its zone (null: at rest) */
  const [held, setHeld] = useState<Vec | null>(null);
  const base = useRef<Vec>(ZERO);
  const root = useRef<HTMLDivElement>(null);
  const vectorRef = useRef(vector);
  const lastSent = useRef<{ v: Vec; at: number }>({ v: ZERO, at: 0 });
  const heldKeys = useRef(new Set<string>());
  const gamepadButtons = useRef({ punch: false, blend: false, distract: false, lights: false });
  const gamepadDriving = useRef(false);
  const padReady = useRef(false);
  const pointer = useRef<number | null>(null);
  const { send } = props;
  const onMove = useRef(props.onMove);
  onMove.current = props.onMove;
  /** how long until a move is ready, on this device's clock as it is now (not as the last picture was made) */
  const waits = useRef<Record<"punch" | "blend", () => number>>({ punch: () => 0, blend: () => 0 });
  waits.current = { punch: () => props.me.punchReadyAt - props.offset - wallNow(), blend: () => props.me.blendReadyAt - props.offset - wallNow() };
  const early = useRef(0);
  useEffect(() => () => window.clearTimeout(early.current), []);

  /** A punch; one pressed just before it's ready again goes the moment it is (a thumb is often that much too soon, and it used to be lost). */
  const punch = (again = false) => {
    window.clearTimeout(early.current);
    const wait = waits.current.punch();
    if (wait <= 0) {
      send({ t: "punch" });
      if (!again) navigator.vibrate?.(24);
    } else if (wait <= EARLY_MS) {
      if (!again) navigator.vibrate?.(24);
      early.current = window.setTimeout(() => punch(true), wait + 1);
    }
  };
  const blend = () => {
    if (waits.current.blend() <= 0) send({ t: "blend" });
  };

  /** the stick out to the room, if it changed (or now and then while it's held) */
  const flush = (keepalive: boolean) => {
    const current = quantize(vectorRef.current);
    const last = lastSent.current;
    // (any stick off its middle, the gentlest too: one step of it used to be sent once and never
    // again, so the room let the body stop while this phone drew it creeping on)
    const moving = current.x !== 0 || current.y !== 0;
    const changed = current.x !== last.v.x || current.y !== last.v.y;
    const now = wallNow();
    if (changed || (keepalive && moving && now - last.at >= KEEPALIVE_MS)) {
      if (send({ t: "move", x: current.x, y: current.y }) === false) return;
      lastSent.current = { v: current, at: now };
      // (this phone draws its own body on by what the room has been sent: predict.ts)
      noteSent(current, now);
    }
  };

  const apply = (next: Vec) => {
    if ((next.x || next.y) && !vectorRef.current.x && !vectorRef.current.y) onMove.current?.();
    vectorRef.current = next;
    setVector(next);
    // (and, for the step under way, by the stick as it is this moment)
    holdStick(quantize(next));
    // a stick that moves after a quiet moment goes out at once, and so does a push, a stop or a sharp turn;
    // while it wanders on, once a frame
    const since = wallNow() - lastSent.current.at;
    if (since >= SIMULATION_STEP_MS || (since >= SOON_MS && turned(lastSent.current.v, quantize(next)))) flush(false);
  };

  // movement goes out once a frame at most: when it changed, and now and then while held
  useEffect(() => {
    const timer = window.setInterval(() => flush(true), SIMULATION_STEP_MS);
    return () => window.clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [send]);

  // Play remounts these controls for a new round, role or connection.
  useEffect(() => {
    forgetStick();
    const hide = () => {
      if (!document.hidden) return;
      pointer.current = null;
      heldKeys.current.clear();
      gamepadButtons.current = { punch: false, blend: false, distract: false, lights: false };
      gamepadDriving.current = padReady.current = false;
      vectorRef.current = ZERO;
      setVector(ZERO);
      setThumb(ZERO);
      setHeld(null);
      flush(false); // send a release only if the room was told we were moving
      lastSent.current = { v: ZERO, at: 0 };
      forgetStick();
    };
    document.addEventListener("visibilitychange", hide);
    return () => {
      document.removeEventListener("visibilitychange", hide);
      forgetStick();
    };
  }, [send]);

  const grab = (event: PointerEvent) => {
    const zone = event.currentTarget as HTMLDivElement;
    const rect = zone.getBoundingClientRect();
    // (sideways the zone is the screen's whole left: the stick comes to the thumb; under the arena, or
    // for a mouse, the zone is the stick itself and it stays in its middle)
    base.current = rect.width > REACH * 3 ? { x: event.clientX, y: event.clientY } : { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    setHeld({ x: base.current.x - rect.left, y: base.current.y - rect.top });
    updatePointer(event);
  };

  const updatePointer = (event: PointerEvent) => {
    let x = event.clientX - base.current.x;
    let y = event.clientY - base.current.y;
    const length = Math.hypot(x, y);
    // (a thumb that wanders off takes the stick along, so turning back answers at once)
    if (length > REACH * TRAIL) {
      const zone = event.currentTarget as HTMLDivElement;
      const rect = zone.getBoundingClientRect();
      if (rect.width > REACH * 3) {
        const over = 1 - (REACH * TRAIL) / length;
        base.current = { x: base.current.x + x * over, y: base.current.y + y * over };
        x -= x * over;
        y -= y * over;
        setHeld({ x: base.current.x - rect.left, y: base.current.y - rect.top });
      }
    }
    const out = Math.min(1, Math.hypot(x, y) / REACH);
    const way = Math.hypot(x, y) || 1;
    setThumb({ x: (x / way) * out, y: (y / way) * out });
    const pace = push(out);
    apply({ x: (x / way) * pace, y: (y / way) * pace });
  };

  const release = (event: PointerEvent) => {
    const element = event.currentTarget as HTMLDivElement;
    if (pointer.current !== event.pointerId) return;
    pointer.current = null;
    if (element.hasPointerCapture(event.pointerId)) element.releasePointerCapture(event.pointerId);
    setHeld(null);
    setThumb(ZERO);
    apply(ZERO);
  };

  useEffect(() => {
    const keysVector = () => {
      const keys = heldKeys.current;
      const x = (keys.has("ArrowRight") || keys.has("d") ? 1 : 0) - (keys.has("ArrowLeft") || keys.has("a") ? 1 : 0);
      const y = (keys.has("ArrowDown") || keys.has("s") ? 1 : 0) - (keys.has("ArrowUp") || keys.has("w") ? 1 : 0);
      apply({ x, y });
    };
    const isTyping = (target: EventTarget | null) => target instanceof HTMLElement && (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName));
    const movementKeys = ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "w", "a", "s", "d"];
    const keyDown = (event: KeyboardEvent) => {
      if (document.hidden || event.repeat) return;
      if (isTyping(event.target) || event.metaKey || event.ctrlKey || event.altKey) return;
      if (document.querySelector("dialog[open], .sheet.is-open")) return;
      const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
      if (movementKeys.includes(key)) {
        event.preventDefault();
        heldKeys.current.add(key);
        keysVector();
      } else if (key === "f" && !(event.target instanceof HTMLButtonElement)) {
        // (the transit hall's light switch you stand by: the room says no if there's none)
        event.preventDefault();
        send({ t: "lights" });
      } else if ((key === "Shift" || key === " " || key === "e") && !(event.target instanceof HTMLButtonElement)) {
        event.preventDefault();
        if (key === " ") punch();
        else if (key === "Shift") blend();
        else send({ t: "distract" });
      }
    };
    const keyUp = (event: KeyboardEvent) => {
      const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
      heldKeys.current.delete(key);
      if (movementKeys.includes(key)) keysVector();
    };
    const blur = () => {
      heldKeys.current.clear();
      apply(ZERO);
    };
    window.addEventListener("keydown", keyDown, { passive: false });
    window.addEventListener("keyup", keyUp);
    window.addEventListener("blur", blur);
    return () => {
      window.removeEventListener("keydown", keyDown);
      window.removeEventListener("keyup", keyUp);
      window.removeEventListener("blur", blur);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [send]);

  // the browser's own gestures, off while thumbs are on the controls: a touch that starts on them is
  // never a scroll, a double-tap zoom, a text selection or a long-press menu (pointer events still come)
  useEffect(() => {
    const element = root.current;
    if (!element) return;
    const hold = (event: TouchEvent) => {
      if (event.cancelable) event.preventDefault();
    };
    element.addEventListener("touchstart", hold, { passive: false });
    element.addEventListener("touchend", hold, { passive: false });
    return () => {
      element.removeEventListener("touchstart", hold);
      element.removeEventListener("touchend", hold);
    };
  }, []);

  useEffect(() => {
    if (!navigator.getGamepads) return;
    const deadzone = 0.18;
    const axis = (value: number) => {
      const magnitude = Math.abs(value);
      if (magnitude < deadzone) return 0;
      return Math.sign(value) * Math.pow((magnitude - deadzone) / (1 - deadzone), 1.35);
    };
    const timer = window.setInterval(() => {
      if (document.hidden) return;
      const pad = Array.from(navigator.getGamepads()).find((candidate) => candidate?.connected);
      if (!pad) {
        padReady.current = false;
        gamepadButtons.current = { punch: false, blend: false, distract: false, lights: false };
        if (gamepadDriving.current) {
          gamepadDriving.current = false;
          apply(ZERO);
        }
        return;
      }
      const dpadX = (pad.buttons[15]?.pressed ? 1 : 0) - (pad.buttons[14]?.pressed ? 1 : 0);
      const dpadY = (pad.buttons[13]?.pressed ? 1 : 0) - (pad.buttons[12]?.pressed ? 1 : 0);
      const x = Math.max(-1, Math.min(1, axis(pad.axes[0] ?? 0) + dpadX));
      const y = Math.max(-1, Math.min(1, axis(pad.axes[1] ?? 0) + dpadY));
      const down = { punch: Boolean(pad.buttons[0]?.pressed), blend: Boolean(pad.buttons[2]?.pressed), distract: Boolean(pad.buttons[3]?.pressed), lights: Boolean(pad.buttons[1]?.pressed) };
      const active = Math.hypot(x, y) > 0 || down.punch || down.blend || down.distract || down.lights;
      padReady.current = gamepadReady(padReady.current, active);
      if (!padReady.current) return;
      if (active || gamepadDriving.current) {
        gamepadDriving.current = active;
        apply({ x, y });
      }
      if (down.punch && !gamepadButtons.current.punch) punch();
      if (down.blend && !gamepadButtons.current.blend) blend();
      if (down.distract && !gamepadButtons.current.distract) send({ t: "distract" });
      if (down.lights && !gamepadButtons.current.lights) send({ t: "lights" });
      gamepadButtons.current = down;
      // (a gamepad is asked, it doesn't say: as often as the screen draws, or a press waited up to 50 ms)
    }, 16);
    return () => window.clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [send]);

  const now = wallNow() + props.offset;
  const punchReady = now >= props.me.punchReadyAt;
  const blendReady = now >= props.me.blendReadyAt;
  const distracts = props.me.distracts ?? 0;
  // (the transit hall: standing by a light switch, with a pull left, the switches ready)
  const canPull = !!props.me.canPull;
  // (a trickster: their punch is a feint; no distractions, no light switches)
  const trickster = !!props.me.trickster;
  const drill = punchReady ? props.drill : null;
  const cue = drill ? (drill.cue ? " is-cue" : drill.beat < 3 ? " is-drill" : "") : "";
  const running = Math.hypot(vector.x, vector.y) > STROLL + 0.06;
  // (the keys' and a gamepad's push shows on the knob too)
  const knob = held ? thumb : vector;
  /** what's left of a move's wait, drawn as a slice that closes round its button */
  const cooling = (readyAt: number) => (now < readyAt ? <i class="move-cool" key={readyAt} style={{ animationDuration: `${Math.max(60, readyAt - now)}ms` }} aria-hidden="true" /> : null);
  return (
    <div class="controls" ref={root}>
      <div
        class={`stick${held ? " is-held" : ""}${running ? " is-running" : ""}`}
        role="group"
        aria-label={t("stick")}
        tabIndex={0}
        style={held ? { "--stick-x": `${held.x}px`, "--stick-y": `${held.y}px` } : undefined}
        onPointerDown={(event) => {
          if (pointer.current !== null) return;
          pointer.current = event.pointerId;
          try {
            event.currentTarget.setPointerCapture(event.pointerId);
          } catch {
            // (a pointer the browser has already let go of: the stick still answers while it's over its zone)
          }
          grab(event);
        }}
        onPointerMove={(event) => {
          if (pointer.current === event.pointerId) updatePointer(event);
        }}
        onPointerUp={release}
        onPointerCancel={release}
      >
        <span class="stick__ring" aria-hidden="true">
          <span class="stick__knob" style={{ transform: `translate(${knob.x * 34}px, ${knob.y * 34}px)` }} />
        </span>
      </div>
      <div class="moves">
        {!props.plain && <div class="moves-side">
          {canPull && !trickster && (
            <button
              type="button"
              class="move-btn move-lights"
              aria-label={t("lightsLeft", { n: props.me.switches })}
              onPointerDown={(event) => {
                event.preventDefault();
                send({ t: "lights" });
                navigator.vibrate?.(18);
              }}
              onClick={(event) => {
                if (event.detail === 0) send({ t: "lights" });
              }}
            >
              <Icon name="bulb" size={20} />
              <span>{t("lights")}</span>
              <b class="move-count tabular" aria-hidden="true">
                {props.me.switches}
              </b>
            </button>
          )}
          {!trickster && (
          <button
            type="button"
            class={`move-btn move-distract${distracts > 0 ? "" : " is-waiting"}`}
            aria-disabled={distracts <= 0}
            aria-label={t("distractLeft", { n: distracts })}
            onPointerDown={(event) => {
              event.preventDefault();
              if (distracts > 0) send({ t: "distract" });
            }}
            onClick={(event) => {
              if (event.detail === 0 && distracts > 0) send({ t: "distract" });
            }}
          >
            <Icon name="burst" size={20} />
            <span>{t("distract")}</span>
            <b class="move-count tabular" aria-hidden="true">
              {distracts}
            </b>
          </button>
          )}
          <button
            type="button"
            class={`move-btn move-blend${blendReady ? "" : " is-waiting"}`}
            aria-disabled={!blendReady}
            onPointerDown={(event) => {
              event.preventDefault();
              blend();
            }}
            onClick={(event) => {
              if (event.detail === 0) blend();
            }}
          >
            {cooling(props.me.blendReadyAt)}
            <Icon name="eye" size={22} />
            <span>{t("blend")}</span>
          </button>
        </div>}
        <button
          type="button"
          class={`move-btn move-punch${punchReady ? "" : " is-waiting"}${cue}${punchReady && props.reach && !cue ? " is-reach" : ""}`}
          aria-disabled={!punchReady}
          aria-label={t(trickster ? "feint" : "punch")}
          onPointerDown={(event) => {
            event.preventDefault();
            punch();
          }}
          onClick={(event) => {
            if (event.detail === 0) punch();
          }}
        >
          {cooling(props.me.punchReadyAt)}
          <Icon name="fist" size={34} />
          <span>{t(trickster ? "feint" : "punch")}</span>
        </button>
      </div>
    </div>
  );
}

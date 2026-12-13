// The phone in your hand: a stick under the left thumb, Punch, Blend in and Distract under the right.
// Also the keyboard (arrows or WASD, Space, Shift, E) and a gamepad (left stick, A, X, Y). In the
// theatre's drill, a ring round Punch while the stage counts, and a pulse on the call.
// Thumbs tap fast: nothing here may zoom, scroll, select or pop a menu. A button waiting for its
// move to come back stays a live target (aria-disabled, not disabled), so a quick second tap still
// lands on it and is kept from the browser, instead of falling through as a double tap that zooms.
import { useEffect, useRef, useState } from "preact/hooks";
import { SIMULATION_STEP_MS } from "../../engine";
import type { ClientMsg, MeView } from "../../room/protocol";
import { t } from "../i18n";
import { Icon } from "./chrome";
import type { Drill } from "./roundFx";
import { gamepadReady, forgetStick, holdStick, noteSent } from "../predict";

type Vec = { x: number; y: number };
const ZERO: Vec = { x: 0, y: 0 };
/** a held stick is resent this often even when it doesn't move (the room brakes a body after 250 ms of silence) */
const KEEPALIVE_MS = 150;
const quantize = (v: Vec): Vec => ({ x: Math.round(v.x * 20) / 20, y: Math.round(v.y * 20) / 20 });

export function Controls(props: { me: MeView; now: number; send: (message: ClientMsg) => boolean | void; drill?: Drill | null }) {
  const [vector, setVector] = useState<Vec>(ZERO);
  const root = useRef<HTMLDivElement>(null);
  const vectorRef = useRef(vector);
  const lastSent = useRef<{ v: Vec; at: number }>({ v: ZERO, at: 0 });
  const heldKeys = useRef(new Set<string>());
  const gamepadButtons = useRef({ punch: false, blend: false, distract: false, lights: false });
  const gamepadDriving = useRef(false);
  const padReady = useRef(false);
  const pointer = useRef<number | null>(null);
  const { send } = props;

  /** the stick out to the room, if it changed (or now and then while it's held) */
  const flush = (keepalive: boolean) => {
    const current = quantize(vectorRef.current);
    const last = lastSent.current;
    // (any stick off its middle, the gentlest too: one step of it used to be sent once and never
    // again, so the room let the body stop while this phone drew it creeping on)
    const moving = current.x !== 0 || current.y !== 0;
    const changed = current.x !== last.v.x || current.y !== last.v.y;
    const now = Date.now();
    if (changed || (keepalive && moving && now - last.at >= KEEPALIVE_MS)) {
      if (send({ t: "move", x: current.x, y: current.y }) === false) return;
      lastSent.current = { v: current, at: now };
      // (this phone draws its own body on by what the room has been sent: predict.ts)
      noteSent(current, now);
    }
  };

  const apply = (next: Vec) => {
    vectorRef.current = next;
    setVector(next);
    // (and, for the step under way, by the stick as it is this moment)
    holdStick(quantize(next));
    // a stick that moves after a quiet moment goes out at once; while it keeps moving, once a frame
    if (Date.now() - lastSent.current.at >= SIMULATION_STEP_MS) flush(false);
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

  const updatePointer = (event: PointerEvent) => {
    const element = event.currentTarget as HTMLDivElement;
    const rect = element.getBoundingClientRect();
    let x = (event.clientX - rect.left - rect.width / 2) / (rect.width / 2);
    let y = (event.clientY - rect.top - rect.height / 2) / (rect.height / 2);
    const length = Math.hypot(x, y);
    if (length <= 0.08) {
      x = 0;
      y = 0;
    } else {
      // a small dead zone, then a gentle curve: fine steps near the middle, a run at the edge
      const remapped = (Math.min(1, length) - 0.08) / 0.92;
      const response = remapped * 0.78 + remapped * remapped * 0.22;
      x = (x / length) * response;
      y = (y / length) * response;
    }
    apply({ x, y });
  };

  const release = (event: PointerEvent) => {
    const element = event.currentTarget as HTMLDivElement;
    if (pointer.current !== event.pointerId) return;
    pointer.current = null;
    if (element.hasPointerCapture(event.pointerId)) element.releasePointerCapture(event.pointerId);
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
        send({ t: key === "Shift" ? "blend" : key === "e" ? "distract" : "punch" });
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
      const punch = Boolean(pad.buttons[0]?.pressed);
      const blend = Boolean(pad.buttons[2]?.pressed);
      const distract = Boolean(pad.buttons[3]?.pressed);
      const lights = Boolean(pad.buttons[1]?.pressed);
      const active = Math.hypot(x, y) > 0 || punch || blend || distract || lights;
      padReady.current = gamepadReady(padReady.current, active);
      if (!padReady.current) return;
      if (active || gamepadDriving.current) {
        gamepadDriving.current = active;
        apply({ x, y });
      }
      if (punch && !gamepadButtons.current.punch) send({ t: "punch" });
      if (blend && !gamepadButtons.current.blend) send({ t: "blend" });
      if (distract && !gamepadButtons.current.distract) send({ t: "distract" });
      if (lights && !gamepadButtons.current.lights) send({ t: "lights" });
      gamepadButtons.current = { punch, blend, distract, lights };
    }, 50);
    return () => window.clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [send]);

  const punchReady = props.now >= props.me.punchReadyAt;
  const blendReady = props.now >= props.me.blendReadyAt;
  const distracts = props.me.distracts ?? 0;
  // (the transit hall: standing by a light switch, with a pull left, the switches ready)
  const canPull = !!props.me.canPull;
  // (a trickster: their punch is a feint; no distractions, no light switches)
  const trickster = !!props.me.trickster;
  const drill = punchReady ? props.drill : null;
  const cue = drill ? (drill.cue ? " is-cue" : drill.beat < 3 ? " is-drill" : "") : "";
  return (
    <div class="controls" ref={root}>
      <div
        class="stick"
        role="group"
        aria-label={t("stick")}
        tabIndex={0}
        onPointerDown={(event) => {
          pointer.current = event.pointerId;
          event.currentTarget.setPointerCapture(event.pointerId);
          updatePointer(event);
        }}
        onPointerMove={(event) => {
          if (pointer.current === event.pointerId && event.currentTarget.hasPointerCapture(event.pointerId)) updatePointer(event);
        }}
        onPointerUp={release}
        onPointerCancel={release}
      >
        <span class="stick__ring" aria-hidden="true" />
        <span class="stick__knob" aria-hidden="true" style={{ transform: `translate(${vector.x * 36}px, ${vector.y * 36}px)` }} />
      </div>
      <div class="moves">
        <div class="moves-side">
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
              if (blendReady) send({ t: "blend" });
            }}
            onClick={(event) => {
              if (event.detail === 0 && blendReady) send({ t: "blend" });
            }}
          >
            {t(blendReady ? "blend" : "wait")}
          </button>
        </div>
        <button
          type="button"
          class={`move-btn move-punch${punchReady ? "" : " is-waiting"}${cue}`}
          aria-disabled={!punchReady}
          aria-label={t(trickster ? "feint" : "punch")}
          onPointerDown={(event) => {
            event.preventDefault();
            if (!punchReady) return;
            send({ t: "punch" });
            navigator.vibrate?.(24);
          }}
          onClick={(event) => {
            if (event.detail === 0 && punchReady) send({ t: "punch" });
          }}
        >
          {t(punchReady ? (trickster ? "feint" : "punch") : "wait")}
        </button>
      </div>
    </div>
  );
}

import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import { haptic, sfx } from "../../lib/sfx";
import { reduced } from "../../lib/motion";
import type { StageEngine } from "./engine";
import { ucSfx } from "./sounds";

/** dark: only eyes; lit: the lamp is back and there they are; told: and what it means */
export type Act = "dark" | "lit" | "told";

/** How long the room stays dark. */
export const DARK_MS = 2300;

/**
 * The moment the game is about. The lamp goes out; two heartbeats, a drum roll, nothing to see but
 * eyes; silence; and the lamp is back on who they really were. Every new `key` plays it once
 * (null: there's nothing to tell); a tap brings the lamp back at once.
 */
export function useTruth(key: string | null, role: "uc" | "civ" | "blank" | null, engine: RefObject<StageEngine | null>, opts: { quiet?: boolean; played?: boolean } = {}): { act: Act; skip: () => void } {
  const { quiet = false, played = false } = opts;
  const [seen, setSeen] = useState<{ key: string | null; act: Act }>({ key: played ? key : null, act: "told" });
  const timers = useRef<number[]>([]);
  const roleRef = useRef(role);
  roleRef.current = role;
  const act: Act = key === null || seen.key === key ? seen.act : "dark";

  const light = useCallback(
    (k: string) => {
      timers.current.forEach((t) => window.clearTimeout(t));
      timers.current = [];
      setSeen({ key: k, act: "lit" });
      haptic([40, 30, 70]);
      engine.current?.jolt(1);
      if (!quiet) {
        ucSfx.lampOn();
        timers.current.push(window.setTimeout(() => (roleRef.current === "civ" ? ucSfx.oops() : ucSfx.sting()), 160));
      }
      timers.current.push(window.setTimeout(() => setSeen({ key: k, act: "told" }), 620));
    },
    [engine, quiet],
  );

  useEffect(() => {
    if (key === null || seen.key === key) return;
    setSeen({ key, act: "dark" });
    const at = (ms: number, f: () => void) => timers.current.push(window.setTimeout(f, ms));
    haptic(20);
    if (!quiet) {
      ucSfx.lampOff();
      at(420, () => sfx.heartbeat());
      at(1000, () => sfx.heartbeat(1.2));
      if (!reduced()) at(1160, () => sfx.drumroll(0.85, 0.7));
    }
    at(420, () => haptic(14));
    at(1000, () => haptic(18));
    at(reduced() ? 1300 : DARK_MS, () => light(key));
    // once for each key: what is seen changes while it plays
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  useEffect(
    () => () => {
      timers.current.forEach((t) => window.clearTimeout(t));
    },
    [],
  );
  const skip = useCallback(() => {
    if (key !== null && act === "dark") light(key);
  }, [act, key, light]);
  return { act, skip };
}

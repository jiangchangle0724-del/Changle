/**
 * What runs gesture.ts's arithmetic on the page, a frame at a time: a spring home, a glide out.
 * Each says where the thing is through `show`; what that moves (a sheet, a row, a photo) is the
 * caller's. With 减弱动态效果 on, nothing travels: it's simply there.
 */
import { reduced } from "../lib/motion";
import { tokenMs } from "./tokenTime";
import { exit, glide, home, spring } from "./gesture";

/** Something on its way. `stop()` ends it where it is and says where that is and how fast it was going: a finger caught it. */
export type Moving = { stop: () => { at: number; speed: number } };

/** The pace of the site's springs (gesture.ts, `spring`): settled to the eye in about a quarter of a second. */
export const pace = () => tokenMs("--dur-enter") * 1.5;

const still = (at: number): Moving => ({ stop: () => ({ at, speed: 0 }) });

/**
 * Brings something home (to 0) from `from`, let go at `speed`. `show(at)` each frame, `done()` once
 * it's there. `floor`: it never shows itself past home on the far side (a sheet has nowhere to go
 * above where it stands).
 */
export function settle(from: number, speed: number, show: (at: number) => void, done?: () => void, floor = false): Moving {
  if (reduced() || (Math.abs(from) < 0.5 && Math.abs(speed) < 0.02)) {
    show(0);
    done?.();
    return still(0);
  }
  const at = spring(from, speed, pace());
  const t0 = performance.now();
  let now = { at: from, speed };
  let frame = requestAnimationFrame(function step(t) {
    now = at(Math.max(0, t - t0));
    const past = floor && Math.sign(now.at) === -Math.sign(from || speed);
    if (home(now) || past) {
      show(0);
      done?.();
      return;
    }
    show(now.at);
    frame = requestAnimationFrame(step);
  });
  return {
    stop() {
      cancelAnimationFrame(frame);
      return now;
    },
  };
}

/**
 * Sends something from `from` to `to`, let go at `speed` (toward `to` above zero), in the time an
 * exit takes (--dur-exit) or less: it leaves at the speed the finger left it at. `show(at)` each
 * frame, `done()` at the end.
 */
export function leave(from: number, to: number, speed: number, show: (at: number) => void, done?: () => void): Moving {
  const span = Math.abs(to - from);
  const way = Math.sign(to - from);
  const { time, start } = exit(span, speed, tokenMs("--dur-exit"));
  if (reduced() || time <= 0) {
    show(to);
    done?.();
    return still(to);
  }
  const t0 = performance.now();
  let at = from;
  let frame = requestAnimationFrame(function step(t) {
    const part = Math.min(1, Math.max(0, t - t0) / time);
    at = from + way * span * glide(part, start);
    show(at);
    if (part >= 1) done?.();
    else frame = requestAnimationFrame(step);
  });
  return {
    stop() {
      cancelAnimationFrame(frame);
      return { at, speed: 0 };
    },
  };
}

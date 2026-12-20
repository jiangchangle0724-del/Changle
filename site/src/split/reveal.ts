/** Short changes within a page. CSS and the live controls are always in their final state. */
import { durationMs } from "../ui/tokenTime";

export function timings() {
  const css = getComputedStyle(document.documentElement);
  const token = (name: string) => css.getPropertyValue(name).trim();
  return {
    enter: durationMs(token("--dur-enter")),
    exit: durationMs(token("--dur-exit")),
    emphasis: durationMs(token("--dur-emphasis")),
    out: token("--ease-out"),
    pop: token("--ease-pop"),
  };
}

const moving = new Map<Element, Animation>();
const entrances = new Set<Animation>();
const finishEntrance = () => entrances.forEach((a) => a.finish());
const finishAll = () => moving.forEach((a) => a.finish());
let preference: MediaQueryList;

/** A tap cuts the introduction short, without taking the event away from its target. A change
 * of motion preference also ends any changes already in flight, including the last payment. */
function listen(on: boolean) {
  const method = on ? "addEventListener" : "removeEventListener";
  window[method]("pointerdown", finishEntrance, true);
  window[method]("keydown", finishEntrance, true);
  preference[method]("change", finishAll);
}

/** One animation per part. If it changes again, pick up its actual position, even in a delay.
 * The returned animation finishes only if it reached its destination (e.g. before the stamp). */
export function change(el: Element, frames: Keyframe[], duration: number, easing: string, delay = 0, entrance = false) {
  preference ??= window.matchMedia("(prefers-reduced-motion: reduce)");
  if (preference.matches || !el.animate || !duration) return;
  const previous = moving.get(el);
  if (previous) {
    const style = getComputedStyle(el);
    frames[0] = { ...frames[0] };
    for (const key of ["opacity", "transform", "strokeDashoffset"] as const) {
      if (key in frames[0]) frames[0][key] = style[key];
    }
    previous.cancel();
    delay = 0;
  }
  const animation = el.animate(frames, { duration, easing, delay, fill: "backwards" });
  if (!moving.size) listen(true);
  moving.set(el, animation);
  if (entrance) entrances.add(animation);
  const end = () => {
    entrances.delete(animation);
    if (moving.get(el) !== animation) return;
    moving.delete(el);
    if (!moving.size) listen(false);
  };
  animation.finished.then(end, end);
  return animation;
}

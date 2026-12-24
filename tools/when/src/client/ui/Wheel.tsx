// The turntable on the home page: a big amber table whose near edge comes up over the page, with a
// dish for each kind of gathering standing round it. Turn it with a finger and it goes on turning
// and comes to rest with a dish in front; tap a dish and it comes round. The table turns under the
// finger exactly (the angle at its middle is the angle turned), and can be caught while it turns.
import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import { ACTIVITIES, activityTitle } from "../../engine";
import type { Activity } from "../../engine";
import { t } from "../i18n";
import { seen } from "../carry";
import { letGo, traced, type Trace } from "../letgo";
import { still, useLang } from "./common";
import { Plate } from "./Plate";

const N = ACTIVITIES.length;
/** Where a dish stands on this table; one that isn't on it goes by the pencil. */
const placeOf = (dishes: readonly Activity[], activity: Activity): number => Math.max(0, dishes.includes(activity) ? dishes.indexOf(activity) : dishes.indexOf("own"));
const wrap = (k: number) => ((k % N) + N) % N;
/** Between two dishes on a table too large to see round, in dishes; on one that is all in view they share it out. */
const APART = 1.13;
/** A spring for coming to rest: how stiff, how damped (just under critical: the smallest settle at the end). */
const STIFF = 150;
const DAMP = 20;

/** `at`: the dish in front; `lift`: it's being picked up, to go to the gathering's own page. `onPick`: a dish came to the front under someone's hand; `tapped` when it was the one in front already and was tapped, or brought there by a tap. */
export function Wheel({ dishes: on = ACTIVITIES, at, onPick, lift = false }: { /** as many as ACTIVITIES has */ dishes?: readonly Activity[]; at: Activity; onPick: (activity: Activity, tapped: boolean) => void; lift?: boolean }) {
  const lang = useLang();
  const box = useRef<HTMLDivElement>(null);
  const dishes = useRef(new Map<number, HTMLElement>());
  /** where the table stands: the place in front, in dishes, as far round as it has ever gone */
  const pos = useRef(placeOf(on, at));
  const speed = useRef(0);
  const frame = useRef(0);
  const [front, setFront] = useState(pos.current);
  const said = useRef(front);
  const tell = useRef(onPick);
  tell.current = onPick;
  const drag = useRef<{ id: number; x0: number; from: number; angle: number; moved: boolean; at: Trace } | null>(null);

  /** How large the table is here, how far round it the dishes stand, and where its middle is. A phone sees its near edge, a wide screen all of it. */
  const measure = () => {
    const top = box.current!.querySelector<HTMLElement>(".wheel-top")!;
    const dish = box.current!.querySelector<HTMLElement>(".wheel-dish")!.offsetWidth;
    const whole = getComputedStyle(box.current!).getPropertyValue("--wheel-whole").trim() === "1";
    const r = top.offsetWidth / 2 - (whole ? 4 : 10);
    return { r, step: whole ? 360 / N : (2 * Math.asin((APART * dish) / 2 / r) * 180) / Math.PI, x: top.offsetLeft + top.offsetWidth / 2, y: top.offsetTop + top.offsetWidth / 2, whole, dish, h: box.current!.offsetHeight };
  };
  /** measured once: only the window's size changes it */
  const sized = useRef<ReturnType<typeof measure> | null>(null);
  const shape = () => (sized.current ??= measure());
  const place = () => {
    const { r, step, whole, y, dish, h } = shape();
    for (const [k, el] of dishes.current) {
      const off = k - pos.current;
      const near = Math.max(0, 1 - Math.abs(off));
      // far enough round to be cut off by the bottom of the wheel: gone before it is
      const foot = y - r * Math.cos((off * step * Math.PI) / 180) + dish / 2;
      el.style.opacity = whole || foot < h - 18 ? "" : String(Math.max(0, (h - 4 - foot) / 14));
      el.style.transform = `rotate(${off * step}deg) translateY(${-r}px) scale(${1 + (whole ? 0.2 : 0.32) * near})`;
      el.style.zIndex = String(10 - Math.round(Math.abs(off)));
      el.style.visibility = !whole && Math.abs(off) * step > 80 ? "hidden" : "";
    }
    const now = Math.round(pos.current);
    if (now !== said.current) {
      said.current = now;
      setFront(now);
    }
  };
  /** Which dish is in front, told only while someone's hand turned it. */
  const byHand = useRef(false);
  useEffect(() => {
    if (byHand.current) {
      navigator.vibrate?.(4);
      tell.current(on[wrap(front)], false);
    }
  }, [front]);

  /** where it is turning to, or stands */
  const going = useRef(pos.current);
  const spin = (to: number) => {
    going.current = to;
    cancelAnimationFrame(frame.current);
    if (still()) {
      pos.current = to;
      speed.current = 0;
      return place();
    }
    let last = performance.now();
    const run = (time: number) => {
      // a page that was away doesn't leap: the longest step is a thirtieth of a second
      const dt = Math.min(0.033, (time - last) / 1000);
      last = time;
      for (let i = 0; i < 2; i++) {
        speed.current += (-STIFF * (pos.current - to) - DAMP * speed.current) * (dt / 2);
        pos.current += speed.current * (dt / 2);
      }
      if (Math.abs(pos.current - to) < 0.002 && Math.abs(speed.current) < 0.02) {
        pos.current = to;
        speed.current = 0;
        frame.current = 0;
        return place();
      }
      place();
      frame.current = requestAnimationFrame(run);
    };
    frame.current = requestAnimationFrame(run);
  };

  // the title says another kind of gathering now: its dish comes round, the short way
  useEffect(() => {
    const want = placeOf(on, at);
    if (wrap(Math.round(pos.current)) === want && !frame.current) return;
    // while a hand is turning it, or has just let go, what the title says is this table's own words coming
    // back; on a slow phone they come back late, for a dish already gone by, and it doesn't turn back to that
    if (byHand.current && (drag.current || frame.current)) return;
    byHand.current = false;
    const now = Math.round(pos.current);
    const off = wrap(want - now + N / 2) - N / 2;
    if (off !== 0) spin(now + off);
  }, [at]);

  useLayoutEffect(place);
  // (before the page is first drawn: it isn't seen standing there and then thrown back)
  useLayoutEffect(() => {
    // it comes in turning, once; but for someone back from a gathering it has just grown out of that one's table
    let there = true;
    void seen.then((carried) => {
      // (nor is it thrown back under a hand that was quicker)
      if (carried || !there || byHand.current || drag.current || still()) return;
      pos.current -= 2.4;
      place();
      spin(placeOf(on, at));
    });
    const resized = () => {
      sized.current = null;
      place();
    };
    addEventListener("resize", resized);
    return () => ((there = false), removeEventListener("resize", resized), cancelAnimationFrame(frame.current));
  }, []);

  /** The angle of a point round the table's middle, 0 at its near edge's top. */
  const angleOf = (e: PointerEvent) => {
    const rect = box.current!.getBoundingClientRect();
    const { x, y } = shape();
    return (Math.atan2(e.clientX - (rect.left + x), rect.top + y - e.clientY) * 180) / Math.PI;
  };
  const down = (e: PointerEvent) => {
    if (drag.current || (e.pointerType === "mouse" && e.button !== 0)) return;
    cancelAnimationFrame(frame.current);
    frame.current = 0;
    drag.current = { id: e.pointerId, x0: e.clientX, from: pos.current, angle: angleOf(e), moved: false, at: [[e.timeStamp, pos.current]] };
  };
  const move = (e: PointerEvent) => {
    const now = drag.current;
    if (!now || e.pointerId !== now.id) return;
    if (!now.moved) {
      if (Math.abs(e.clientX - now.x0) < 5) return;
      now.moved = true;
      byHand.current = true;
      box.current!.setPointerCapture(e.pointerId);
    }
    let turn = angleOf(e) - now.angle;
    if (turn > 180) turn -= 360;
    if (turn < -180) turn += 360;
    pos.current = now.from - turn / shape().step;
    now.at = traced(now.at, e.timeStamp, pos.current);
    place();
  };
  const up = (e: PointerEvent) => {
    const now = drag.current;
    if (!now || e.pointerId !== now.id) return;
    drag.current = null;
    if (!now.moved) return spin(Math.round(pos.current));
    // on at the speed it was let go at, as far as that carries it, to the dish nearest there
    speed.current = e.type === "pointercancel" ? 0 : letGo(now.at, e.timeStamp) * 1000;
    spin(Math.round(pos.current + Math.max(-5, Math.min(5, speed.current * 0.22))));
  };
  const clicked = useRef(0);
  const tap = (k: number) => {
    // the click a drag ends with isn't a tap
    if (performance.now() - clicked.current < 60) return;
    // the dishes it passes on the way aren't picked
    byHand.current = false;
    if (k !== Math.round(pos.current)) spin(k);
    tell.current(on[wrap(k)], true);
  };

  return (
    <div
      class="wheel"
      data-lift={lift ? "" : undefined}
      ref={box}
      role="group"
      aria-label={t("wheelLabel")}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={(e) => (drag.current?.moved && (clicked.current = performance.now()), up(e))}
      onPointerCancel={up}
      onKeyDown={(e) => {
        const by = e.key === "ArrowLeft" ? -1 : e.key === "ArrowRight" ? 1 : 0;
        if (!by) return;
        e.preventDefault();
        byHand.current = true;
        // pressed again before it has got there: one further than where it's going
        const to = going.current + by;
        spin(to);
        requestAnimationFrame(() => dishes.current.get(to)?.focus({ preventScroll: true }));
      }}
    >
      <div class="wheel-top" aria-hidden="true" />
      {Array.from({ length: N }, (_, i) => front - N / 2 + 1 + i).map((k) => {
        const activity = on[wrap(k)];
        const shown = Math.abs(k - front) <= 2;
        return (
          <button
            key={k}
            type="button"
            class="wheel-dish"
            ref={(el) => void (el ? dishes.current.set(k, el) : dishes.current.delete(k))}
            aria-pressed={k === front}
            aria-hidden={shown ? undefined : "true"}
            tabIndex={k === front ? 0 : -1}
            aria-label={activityTitle(activity, lang) || t("wheelOwn")}
            onClick={() => tap(k)}
          >
            <Plate activity={activity} covered={false} />
          </button>
        );
      })}
    </div>
  );
}

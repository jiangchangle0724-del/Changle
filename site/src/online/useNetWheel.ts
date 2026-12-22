import { useReducedMotion } from "motion/react";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { widthOf } from "../data/wheel";
import { Wheel } from "../games/wheel/engine";
import { facesOf, slicesOf, soundOf } from "../games/wheel/looks";
import { wheelSfx } from "../games/wheel/sound";
import { haptic, sfx } from "../lib/sfx";
import type { WheelSliceView, WheelView } from "../shared/protocol";
import { ringOf, SHOW, turn } from "../shared/wheelSpin";
import { useRoom } from "./RoomContext";

/**
 * 命运转盘 at an online table, on any phone or the big screen: the wheel follows the table. A spin is
 * how hard and from where, and when it left (`v.spin`); every screen works out the same turn from that
 * and is on the same click at the same moment, one that arrives late too. The names' own spin
 * (`v.fate`) comes after the disc has turned over. The phone whose turn it is spins at once and tells
 * the table; it doesn't wait to hear it back.
 */
export function useNetWheel({ v, label, dry, hand, sound, vol }: { v: WheelView; label: (s: WheelSliceView) => string; /** the table plays for a penalty of its own */ dry: boolean; /** this phone's hand may spin it now */ hand: boolean; sound: boolean; vol: number }) {
  const { now, nameOf, g } = useRoom();
  const still = useReducedMotion() ?? false;
  const sizes = useMemo(() => v.slices.map(widthOf), [v.slices]);
  const [wheel] = useState(() => new Wheel(ringOf(sizes)));
  const [moving, setMoving] = useState(false);
  /** the slice, or the name, the last spin stopped on */
  const [landed, setLanded] = useState<number | null>(null);
  const [nudged, setNudged] = useState(0);

  // the names stay up until the next turn, also once the table has done with them
  const [names, setNames] = useState(v.fate);
  if (v.fate && v.fate.at !== names?.at) setNames(v.fate);
  else if (!v.fate && names && (v.phase === "spin" || v.phase === "spinning")) setNames(null);
  const what = slicesOf(v.slices, label, dry);
  const faces = names ? facesOf(names.list.map((id) => ({ name: nameOf(id) }))) : what;
  const side = names ? `who${names.at}` : JSON.stringify(v.slices);
  const last = useRef(0);
  if (v.result !== null) last.current = v.result;
  const front = names ? 0 : Math.min(last.current, v.slices.length - 1);

  /** the speed this phone's own hand has just sent: the table will say it back */
  const own = useRef<number | null>(null);
  useLayoutEffect(() => {
    wheel.cue = {
      click: (i, speed) => {
        if (!wheel.spinning && sound && hand) wheelSfx.click(i);
        if (hand || v.phase === "spinning") haptic(speed > 500 ? 3 : 6);
      },
      nudge: () => setNudged(Date.now()),
      spin: (t, mine, late) => {
        setMoving(true);
        setLanded(null);
        setNudged(0);
        if (mine) {
          own.current = t.speed;
          g("spin", { from: t.from, speed: t.speed });
        }
        if (!sound) return;
        if (still) sfx.whoosh(0.5, true);
        else wheelSfx.spin(t, performance.now() - late * 1000, vol);
      },
      land: (i) => {
        wheelSfx.hush();
        setMoving(false);
        setLanded(i);
        wheel.light(i, performance.now());
        const color = faces[i]?.color ?? "#ffffff";
        const s = names ? null : v.slices[i];
        wheel.feel(!s || s.kind !== "drink" ? "cheer" : "wow");
        wheel.burst(color, s?.kind === "safe" || s?.id === "all" ? 46 : 28, s?.id === "all" ? 1.3 : 1);
        haptic([14, 40, 22]);
        if (!sound) return;
        wheelSfx.land(s ? soundOf(s) : "who", vol);
        if (s) window.setTimeout(() => wheelSfx.pop(), 110);
      },
    };
  });
  useEffect(() => () => wheelSfx.hush(), []);
  useEffect(() => {
    if (!nudged) return;
    const id = window.setTimeout(() => setNudged(0), 1800);
    return () => window.clearTimeout(id);
  }, [nudged]);

  /* a spin: play it from where it is by now, or sit where it has already stopped */
  const spinAt = v.spin?.at ?? 0;
  useEffect(() => {
    if (!v.spin) {
      setLanded(null);
      wheel.unlight();
      wheel.away();
      return;
    }
    const { from, speed, at } = v.spin;
    if (own.current === speed) {
      own.current = null;
      return;
    }
    const late = Math.max(0, (now() - at) / 1000);
    const t = turn(ringOf(sizes), from, speed);
    if (late > t.time) {
      if (v.fate) return;
      wheel.rest(t.to);
      wheel.light(t.index, performance.now(), false);
      wheel.close();
      setLanded(t.index);
    } else wheel.play(from, speed, performance.now(), late);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [spinAt]);

  /* the names' spin: once the disc has turned over to them */
  const fateAt = v.fate?.at ?? 0;
  useEffect(() => {
    if (!v.fate) return;
    const { list, speed, at } = v.fate;
    const ring = ringOf(list.map(() => 1));
    if (sound) wheelSfx.over();
    let id = 0;
    let tries = 0;
    const go = () => {
      const wait = at - now();
      // (the disc still turning over, or its new face still on its way: a moment more)
      if (wait > 8 || wheel.flipping || (wheel.ring.wide.join() !== ring.wide.join() && tries++ < 60)) {
        id = window.setTimeout(go, Math.min(50, Math.max(12, wait)));
        return;
      }
      if (wheel.ring.wide.join() !== ring.wide.join()) wheel.setRing(ring, 0);
      const late = Math.max(0, -wait / 1000);
      const t = turn(ring, 0, speed);
      if (late > t.time) {
        wheel.rest(t.to);
        wheel.light(t.index, performance.now(), false);
        wheel.close();
        setLanded(t.index);
      } else wheel.play(0, speed, performance.now(), late);
    };
    go();
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fateAt]);

  // this hand's spin came too late (the host had just skipped the turn): the table never spun, so the wheel lets it go
  const alone = !moving && landed !== null && v.phase === "spin";
  useEffect(() => {
    if (!alone) return;
    const id = window.setTimeout(() => {
      setLanded(null);
      wheel.unlight();
      wheel.away();
    }, SHOW);
    return () => window.clearTimeout(id);
  }, [alone, wheel]);

  return { wheel, faces, sizes: names ? undefined : sizes, side, front, moving, landed, names, nudged: nudged > 0, still, close: moving || landed !== null || v.phase !== "spin" };
}

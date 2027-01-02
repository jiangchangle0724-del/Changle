import { useReducedMotion } from "motion/react";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { AV_COLORS, seatColor } from "../account/Avatar";
import { widthOf } from "../data/wheel";
import { hitsOf } from "../data/wheelNight";
import { awayWord, timesOver } from "../games/wheel/Crew";
import { Wheel } from "../games/wheel/engine";
import { facesOf, slicesOf, soundOf } from "../games/wheel/looks";
import { wheelSfx } from "../games/wheel/sound";
import { haptic, sfx } from "../lib/sfx";
import type { Lang } from "../i18n";
import type { WheelSliceView, WheelView } from "../shared/protocol";
import { ringOf, SHOW, turn, type Ring } from "../shared/wheelSpin";
import { useRoom } from "./RoomContext";

/** Once the disc shows this ring and has finished turning over (its face may still be on its way). Returns how to call it off. */
function whenUp(wheel: Wheel, ring: Ring, then: () => void) {
  let id = 0;
  let tries = 0;
  const other = () => wheel.ring.wide.join() !== ring.wide.join();
  const go = () => {
    if (wheel.flipping || (other() && tries++ < 60)) {
      id = window.setTimeout(go, 25);
      return;
    }
    if (other()) wheel.setRing(ring, 0);
    then();
  };
  go();
  return () => window.clearTimeout(id);
}

/**
 * 命运转盘 at an online table, on any phone or the big screen: the wheel follows the table. A spin is
 * how hard and from where, and when it left (`v.spin`); every screen works out the same turn from that
 * and is on the same click at the same moment, one that arrives late too. The names' own spin
 * (`v.fate`) comes after the disc has turned over. The phone whose turn it is spins at once and tells
 * the table; it doesn't wait to hear it back.
 */
export function useNetWheel({ v, label, lang, dry, hand, sound, vol }: { v: WheelView; label: (s: WheelSliceView) => string; lang: Lang; /** the table plays for a penalty of its own */ dry: boolean; /** this phone's hand may spin it now */ hand: boolean; sound: boolean; vol: number }) {
  const { now, nameOf, g, room, me } = useRoom();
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
  else if (!v.fate && names && (v.phase === "spin" || v.phase === "spinning" || v.phase === "write")) setNames(null);
  const what = slicesOf(v.slices, label, dry, v.news, lang);
  const colorOf = (id: string) => {
    const seat = room?.seats.find((s) => s.id === id);
    return seat && AV_COLORS[seatColor(seat)];
  };
  /** 大家来写: everyone's name is up while they write, and whoever is done is cheering */
  const writing = v.phase === "write" && v.write ? v.write : null;
  const people = writing ? Object.keys(writing.in) : [];
  const done = (id: string) => !!writing && writing.in[id] >= writing.each;
  /** whoever's phone has dropped has more of the names' side, and it says why */
  const dropped = (i: number) => (names?.wide?.[i] ?? 1) > 1;
  const faces = writing
    ? facesOf(people.map((id) => ({ name: nameOf(id), color: colorOf(id), mood: done(id) ? "cheer" : "idle" })))
    : names
      ? facesOf(names.list.map((id, i) => (dropped(i) ? { name: nameOf(id), color: colorOf(id), mood: "dizzy" as const, plate: awayWord(lang) } : { name: nameOf(id), color: colorOf(id), plate: hitsOf(v.had?.[id]) ? timesOver(hitsOf(v.had?.[id]), lang) : undefined })))
      : what;
  // (the table's own wheel, and a ready-made one, stay the same side when one of their slices is changed: only new words on it)
  const side = writing ? "write" : names ? `who${names.at}` : v.wrote ? `ours${v.wrote}` : v.ready ? `ready-${v.ready}` : JSON.stringify(v.slices);
  const last = useRef(0);
  if (v.result !== null) last.current = v.result;
  const front = writing ? Math.max(0, people.indexOf(me)) : names ? 0 : Math.min(last.current, v.slices.length - 1);

  /** the speed this phone's own hand has just sent: the table will say it back */
  const own = useRef<number | null>(null);
  useLayoutEffect(() => {
    wheel.cue = {
      click: (i, speed) => {
        if (!wheel.spinning && sound && hand) wheelSfx.click(i);
        if (hand || v.phase === "spinning") haptic(speed > 500 ? 3 : 6);
      },
      nudge: () => setNudged(Date.now()),
      // (the host put another wheel on just as this hand let go)
      cut: () => {
        wheelSfx.hush();
        setMoving(false);
      },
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
  const callOff = useRef(() => {});
  useEffect(() => {
    if (!v.spin) {
      setLanded(null);
      setMoving(false);
      wheel.unlight();
      wheel.away();
      return;
    }
    const { from, speed, at } = v.spin;
    const mine = own.current === speed;
    own.current = null;
    // this hand's own is already on its way, unless another wheel cut it short
    if (mine && wheel.spinning && !wheel.flipping) return;
    // (this phone has just come in and the names are up: that spin is over)
    if (v.fate) return;
    const ring = ringOf(sizes);
    callOff.current = whenUp(wheel, ring, () => {
      const late = Math.max(0, (now() - at) / 1000);
      const t = turn(ring, from, speed);
      if (late <= t.time) return wheel.play(from, speed, performance.now(), late);
      wheel.rest(t.to);
      wheel.light(t.index, performance.now(), false);
      wheel.close();
      setLanded(t.index);
    });
    return () => callOff.current();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [spinAt]);

  /* the names' spin: once the disc has turned over to them */
  const fateAt = v.fate?.at ?? 0;
  useEffect(() => {
    if (!v.fate) return;
    // (nothing may still be waiting to put the slices back up)
    callOff.current();
    const { list, speed, at, wide } = v.fate;
    const ring = ringOf(list.map((_, i) => wide?.[i] ?? 1));
    if (sound) wheelSfx.over();
    let off = () => {};
    const id = window.setTimeout(
      () => {
        off = whenUp(wheel, ring, () => {
          const late = Math.max(0, (now() - at) / 1000);
          const t = turn(ring, 0, speed);
          if (late <= t.time) return wheel.play(0, speed, performance.now(), late);
          wheel.rest(t.to);
          wheel.light(t.index, performance.now(), false);
          wheel.close();
          setLanded(t.index);
        });
      },
      Math.max(0, at - now()),
    );
    return () => {
      window.clearTimeout(id);
      off();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fateAt]);

  /* 转过的换新: a fresh one is on the wheel, and everybody sees it arrive */
  const news = v.phase === "spin" ? (v.news ?? null) : null;
  useEffect(() => {
    if (news === null) return;
    const id = window.setTimeout(() => {
      wheel.burst(faces[news]?.color ?? "#ffffff", 18, 0.8);
      if (sound) wheelSfx.pop();
    }, 480);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [news, v.turn]);

  /* 大家来写: another one is in */
  const ready = people.filter(done).join();
  const had = useRef(ready);
  useEffect(() => {
    const fresh = ready.split(",").filter((id) => id && !had.current.split(",").includes(id));
    had.current = ready;
    if (!fresh.length || !writing) return;
    for (const id of fresh) wheel.burst(colorOf(id) ?? "#ffffff", 22, 0.9);
    wheel.feel("cheer", 900);
    if (sound) wheelSfx.pop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready]);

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

  return { wheel, faces, sizes: names ? names.wide : writing ? undefined : sizes, side, front, moving, landed, names, nudged: nudged > 0, still, close: moving || landed !== null || (v.phase !== "spin" && v.phase !== "write") };
}

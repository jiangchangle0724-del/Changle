import { useReducedMotion } from "motion/react";
import { useEffect, useLayoutEffect, useMemo, useReducer, useRef, useState } from "react";
import { haptic } from "../../lib/sfx";
import { dropped, POT_MAX, ROLL_MS, spills } from "../../shared/engine/games/dice";
import type { DiceView } from "../../shared/protocol";
import { diceSfx } from "./sound";
import { Table, type Happening, type Shot } from "./table";
import { OPENING } from "./throw";
import { TONE } from "./words";

/** Somebody is drinking on this screen: what the glass held and will hold (or, with the table's own penalty, how many sweets they take). */
export type Sip = { id: string; from: number; to: number; take?: number; /** this phone's own person: they hold the button themselves */ mine: boolean };

/** Whether the page's clock has got to `at` yet; draws again when it does. */
export function useAt(at: number) {
  const [, again] = useReducer((n: number) => n + 1, 0);
  const now = performance.now();
  useEffect(() => {
    const left = at - performance.now();
    if (left <= 0) return;
    const id = window.setTimeout(again, left + 6);
    return () => window.clearTimeout(id);
  }, [at]);
  return now >= at;
}

/** How long the number is up before the eye goes to the glass. */
const LOOK_GLASS = 520;

/**
 * The table in front of the eye follows the game: whatever the game's view says has happened (on this
 * phone, or at the rooms server), the table plays out, with its sounds. The same for one phone, for
 * everyone's phones and for the big screen.
 */
export function useTable({
  v,
  at,
  custom,
  sound,
  vol = 1,
  feel = false,
  sip,
  onBrim,
  onSip,
}: {
  v: DiceView;
  /** a moment on the game's clock, on this page's */
  at: (t: number) => number;
  custom: boolean;
  sound: boolean;
  vol?: number;
  /** the dice are in this phone's own hand: it buzzes with them */
  feel?: boolean;
  sip: Sip | null;
  /** this phone pours, and it has run over: the bottle comes up by itself */
  onBrim?: () => void;
  /** this phone's own person drinks: how far they have got, for everyone else's screens */
  onSip?: (k: number, tip: number) => void;
}) {
  const brim = useRef(onBrim);
  brim.current = onBrim;
  const tell = useRef(onSip);
  tell.current = onSip;
  const [table] = useState(() => new Table());
  table.tells = !!onSip;
  const loud = useRef({ sound, vol, feel });
  loud.current = { sound, vol, feel };

  /* the throw */
  const start = useMemo(() => (v.roll ? at(v.rolledAt) : -1e9), [v.roll, v.rolledAt]); // eslint-disable-line react-hooks/exhaustive-deps
  // (with reduced motion nothing flies: they lie there at once)
  const still_ = useReducedMotion() ?? false;
  const landsAt = start + (still_ ? 220 : ROLL_MS);
  const landed = useAt(landsAt);
  const looked = useAt(landsAt + LOOK_GLASS);
  const lying = useRef(false);
  useLayoutEffect(() => {
    const now = performance.now();
    const fresh = v.roll > 0 && now - start < ROLL_MS;
    // (a room from before the throws were all worked out alike: any throw will do)
    const fling = v.roll ? (v.fling ?? { x: 0, z: -70, seed: v.roll * 7919 }) : OPENING;
    table.throw(v.dice, fling, fresh ? start : -1e9);
    const hits = still_ ? table.hits().slice(0, 3).map((h, i) => ({ ...h, at: 20 + i * 70 })) : table.hits();
    if (fresh && loud.current.sound) diceSfx.throw(hits, start, loud.current.vol);
    if (fresh && loud.current.feel && now - start < 300) diceSfx.feel(hits);
    if (!fresh) lying.current = true;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [table, v.roll, start]);

  /* what it says */
  const said = useRef(v.roll && !landed ? 0 : v.roll);
  useEffect(() => {
    if (!landed || !v.roll || said.current === v.roll || !v.outcome) return;
    said.current = v.roll;
    if (loud.current.sound) diceSfx.say(v.outcome, loud.current.vol);
    table.feel(TONE[v.outcome]);
    if (v.outcome === "nine" || v.outcome === "ones") table.knock(1, performance.now());
    else if (v.outcome === "eight") table.knock(0.5, performance.now());
    if (loud.current.feel) haptic(v.outcome === "safe" ? 8 : v.outcome === "nine" || v.outcome === "ones" ? [30, 40, 60] : 22);
  }, [table, landed, v.roll, v.outcome]);
  const quiet = v.phase === "roll";
  useEffect(() => {
    if (quiet) table.feel("calm");
  }, [table, quiet, v.turn]);

  /* the way round: only once the pair is lying there */
  const first = useRef(true);
  useEffect(() => {
    if (!landed) return;
    const turned = !first.current && table.facing !== (v.dir ?? 1);
    table.way(v.dir ?? 1, first.current);
    if (turned) table.round();
    first.current = false;
  }, [table, landed, v.dir]);

  /* the eye */
  const glassNow = v.outcome === "seven" && v.full !== false && landed && (looked || !!v.pour) && (v.phase === "pour" || v.phase === "result");
  const shot: Shot = sip ? (custom ? "taken" : "drink") : glassNow ? "glass" : v.phase === "roll" || !landed ? "table" : "bowl";
  useEffect(() => {
    // (on its way down to the bowl by itself while the dice are in the air: table.ts)
    if (shot === "table" && !landed) return;
    table.go(shot);
  }, [table, shot, landed]);

  /* what is in the glass: it keeps what it had until it has been drunk */
  const pot = v.pot ?? 1;
  const [own, setOwn] = useState<number | null>(custom ? pot : null);
  const firstFill = useRef(true);
  const still = quiet || (landed && v.phase === "result" && v.outcome !== "eight" && v.outcome !== "nine" && v.outcome !== "ones" && !v.over);
  const sipId = sip?.id ?? null;
  useEffect(() => {
    if (!sipId && table.sipping) table.endSip();
    if (!still && !firstFill.current) return;
    if (!table.pouring && !table.sipping) table.fill(v.level, firstFill.current);
    if (quiet) table.dry();
    setOwn(custom ? pot : null);
    firstFill.current = false;
  }, [table, still, quiet, v.level, pot, custom, sipId]);
  useEffect(() => {
    table.sweets(own, performance.now());
  }, [table, own]);

  /* pouring: from this phone's own button (pourOn / pourOff), or as the room says somebody else is */
  const mine = useRef(false);
  const running = useRef(false);
  const [pouring, setPouring] = useState(false);
  const tick = useRef(0);
  const run = (from: number, since: number) => {
    window.clearInterval(tick.current);
    if (!custom) {
      table.startPour(from, since);
      if (loud.current.sound) diceSfx.pour(from, loud.current.vol);
    }
    const base = own ?? pot;
    let last = 0;
    const step = () => {
      const now = performance.now();
      if (custom) {
        const n = dropped(now - since);
        if (n !== last) {
          last = n;
          setOwn(Math.min(POT_MAX + 1, base + n));
          if (mine.current) haptic(14);
          if (mine.current && base + n > POT_MAX) window.setTimeout(() => brim.current?.(), 380);
        }
      } else {
        diceSfx.pourLevel(table.poured(now));
        if (mine.current && (now - since) % 180 < 60) haptic(4);
      }
    };
    step();
    tick.current = window.setInterval(step, 60);
    running.current = true;
    setPouring(true);
  };
  const stop = () => {
    running.current = false;
    window.clearInterval(tick.current);
    diceSfx.pourStop();
    setPouring(false);
  };
  useEffect(
    () => () => {
      stop();
      diceSfx.run(false);
    },
    [], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const settle = (level: number, over: boolean) => {
    const now = performance.now();
    if (!custom) {
      table.endPour(level, over, now);
      if (loud.current.sound) {
        if (over) window.setTimeout(() => diceSfx.spill(loud.current.vol), 280);
        else diceSfx.fizz(loud.current.vol);
      }
    } else if (over) {
      table.tip(now);
      if (loud.current.sound) window.setTimeout(() => diceSfx.sweet(0, loud.current.vol), 700);
    }
    if (over) {
      window.setTimeout(() => {
        table.feel("fire");
        table.knock(0.8, performance.now());
      }, custom ? 60 : 340);
      if (mine.current) haptic([40, 50, 90]);
    } else if (!custom && loud.current.sound && level > 0.8) window.setTimeout(() => diceSfx.held(loud.current.vol), 760);
  };
  const theirs = v.pour?.at;
  useEffect(() => {
    if (theirs === undefined || mine.current) return;
    run(v.pour!.from, at(theirs));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [theirs]);
  const poured = v.phase === "result" && v.outcome === "seven" && v.full !== false;
  useEffect(() => {
    if (!poured || lying.current) return;
    if (mine.current) {
      // this phone has shown it already
      mine.current = false;
      return;
    }
    stop();
    if (custom) setOwn(v.over ? POT_MAX + 1 : pot);
    settle(v.over ? 1 : v.level, !!v.over);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [poured]);
  useEffect(() => {
    // (a new throw, or somebody left with the bottle in hand)
    if (v.phase === "roll") {
      mine.current = false;
      lying.current = false;
      if (table.pouring) {
        table.endPour(v.level, false, performance.now());
        stop();
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [v.phase, v.turn]);

  const pourOn = () => {
    if (running.current || mine.current) return false;
    mine.current = true;
    table.go("glass");
    run(v.level, performance.now());
    return true;
  };
  /** What went in; null when it wasn't running. */
  const pourOff = (): { level: number; add: number } | null => {
    if (!running.current || !mine.current) return null;
    const now = performance.now();
    const level = Math.max(v.level + 0.05, table.poured(now));
    const add = Math.max(1, (own ?? pot) - pot);
    stop();
    settle(custom ? 0 : level, custom ? pot + add > POT_MAX : spills(level));
    return { level, add };
  };

  /* somebody drinks */
  const [gone, setGone] = useState<string | null>(null);
  useEffect(() => {
    if (!sip) return;
    setGone(null);
    // (one too many, and every one of them goes: the one that rolled off as well)
    if (custom) return table.take(v.over ? POT_MAX + 1 : (sip.take ?? 1), performance.now());
    table.dry();
    table.startSip(sip.from, sip.to, sip.mine, performance.now());
    if (sip.mine) return;
    // somebody else's: it goes down as they drink it (`follow`); by itself, when their phone doesn't say
    const id = window.setTimeout(() => {
      if (!table.followed) table.gulp(true, true);
    }, 1100);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [table, sipId]);

  const hear = (h: Happening) => {
    const { sound: on, vol: k } = loud.current;
    if (h.kind === "rattle") {
      if (on) diceSfx.rattle(h.hard);
      haptic(Math.round(4 + 10 * h.hard));
    } else if (h.kind === "gulp") {
      if (on) diceSfx.gulp(h.last, k);
      if (sip?.mine) haptic(12);
    } else if (h.kind === "run") {
      if (on || !h.on) diceSfx.run(h.on, k);
    } else if (h.kind === "sweet") {
      if (on) diceSfx.sweet(h.n, k);
      if (sip?.mine) haptic(10);
    } else if (h.kind === "sip") tell.current?.(h.k, h.tip);
    else if (h.kind === "drunk") setGone(sipId);
    else if (mine.current) brim.current?.();
  };

  return { table, landed, looked, rolling: v.roll > 0 && !landed, pouring, sweets: own, pourOn, pourOff, hear, drunk: !!sipId && gone === sipId };
}

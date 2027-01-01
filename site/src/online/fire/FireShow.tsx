import { Camera, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent } from "react";
import { seatColor } from "../../account/Avatar";
import { art } from "../../lib/art";
import { reduced } from "../../lib/motion";
import { holdBackground } from "../../lib/music";
import { audioRunning, haptic } from "../../lib/sfx";
import { Tick } from "../../lib/tick";
import { midnightOf } from "../../shared/dj/midnight";
import { isNye } from "../../shared/eve";
import { SEAT_COLORS } from "../../shared/looks";
import { THROWS, type SeatView, type Throw } from "../../shared/protocol";
import { useStore } from "../../store";
import { useRoom, useRoomEvent } from "../RoomContext";
import { Sitter } from "../table/Sitter";
import { onTv } from "../onTv";
import { CITY, type Fire } from "./Fireworks";
import { playSong } from "./music";
import { crowdDoes, PLACES, placePic, SAYS, THINGS } from "./says";
import { openSky, type Shape, type Sky } from "./sky";
import { beat, boom, brim, chord, hear, lastTick, whistle, yearBells } from "./sound";
import { openThings, picOf, type Things } from "./things";
import "./fire.css";
import "./places.css";

/** where the water starts, as a share of the height: the picture of the city ends in it (fire.css puts it there) */
const WATER = 0.665;
/** it lasts this long at least; as long as anyone goes on tapping; and no longer than this */
const LEAST = 16_000;
const EVE_LEAST = 24_000;
const QUIET = 7_000;
const MOST = 180_000;
/** as one part of 零点节目 (../eve), with more to come after it: the new year's sky, short, because glasses are waiting (Steve, 2026-12-31: 「倒数完之后呢，就开始大家干杯」), and the toast (which is over once the screen is full of beer) */
const BIG_LEAST = 20_000;
const BIG_MOST = 27_000;
/** everybody's name in it: from when, and for how long all of them, s; one of a few at most this long */
const NAMES_FROM_S = 4.2;
const NAMES_S = 14.5;
const NAME_S = 1.7;
const OVER_MOST = 70_000;
const BRIM_MS = 6000;
/** a rocket is this long on its way: the year's own leaves before the year does, and opens with it */
const CLIMB_MS = 620;
/** 跨年's last minute: what to do meanwhile, from how many seconds before */
const LAST: readonly { from: number; zh: string; en: string }[] = [
  { from: 61, zh: "最后一分钟，都到这边来", en: "One minute to go. Everyone over here" },
  { from: 45, zh: "手里的杯子倒满", en: "Fill your glass" },
  { from: 30, zh: "第一句新年快乐，想好对谁说了吗", en: "Who gets your first Happy New Year?" },
  { from: 17, zh: "准备，一起倒数", en: "Get ready to count" },
];
/** a finger can send this many a second */
const APART = 115;
/** 干杯: how many mugs fill the screen, and how many more for each person who can throw one */
const BARREL = 15;
const EACH = 2.4;
const GONE_MS = 520;

/** (dev: what has gone off on this screen, for scripts/fire_check.py) */
const told = () => ((window as unknown as { __fire?: [string, string, number][] }).__fire ??= []);

/** Everyone in a row, the one it's for in the middle, the host if it's for everyone. A big table stands in two, as for a photo: sooner on a phone. */
function lineUp(seats: SeatView[], middle: string, wide: boolean) {
  const here = seats.filter((s) => s.on && !s.watch);
  const one = here.find((s) => s.id === middle) ?? seats.find((s) => s.id === middle);
  const rest = here.filter((s) => s.id !== one?.id);
  const split = (list: SeatView[]) => [list.filter((_, i) => i % 2).reverse(), list.filter((_, i) => i % 2 === 0)] as const;
  const front = rest.length <= (wide ? 14 : 6) ? rest : rest.slice(0, Math.ceil(rest.length / 2));
  const [left, right] = split(front);
  const back = split(rest.slice(front.length));
  return { row: [...left, ...(one ? [one] : []), ...right], back: { left: back[0], right: back[1] } };
}

/**
 * The place everyone at the table is in together (says.ts, PLACES): a birthday room, a bar, a stage, a red carpet, the snow,
 * or over Vancouver at night. Whoever it is for stands in the middle, the rest beside them. Three, two, one; everybody's
 * first goes off from where they stand; then every tap on any phone throws something on all of them (things.ts), or sends up
 * a rocket in that person's colour (sky.ts). It ends when nobody has tapped for a while.
 *
 * With a TV at the table it all happens there, and only there (Steve, 2026-12-25: 「有连接电视的情况下，这些音效弹幕都只会出现在电视大屏幕」):
 * a phone has the same place, quiet, and what its finger throws leaves by the top of it.
 */
export default function FireShow({ fire, screen, past = false, onDone }: { fire: Fire; screen: boolean; /** 零点节目 has gone on to what comes next */ past?: boolean; onDone: () => void }) {
  const { room, me, now, act } = useRoom();
  const { lang, sound } = useStore();
  const zh = lang === "zh";
  // the year turning: ten to one, and then its number over the words
  const [year] = useState(() => (fire.eve ? midnightOf(fire.eve) : null));
  const from = year ? 10 : 3;
  /** New Year's Eve, with more to come after it (../eve): its last minute, and a bigger sky */
  const big = !!fire.eve && isNye(fire.eve);
  const least = big ? BIG_LEAST : year ? EVE_LEAST : LEAST;
  const most = big ? BIG_MOST : fire.over ? OVER_MOST : MOST;
  const say = year?.hello ?? SAYS[fire.say].say;
  const toy = year?.kind ?? SAYS[fire.say].art;
  const where = fire.eve ? "newyear" : fire.say;
  const place = PLACES[where];
  /** the host's phone during 零点节目 has a row of its own up there (../eve/EvePhone.tsx): next, and stop */
  const runs = !screen && room?.host === me && !!room.eve?.show;
  /** the TV has it: this phone only throws */
  const [far] = useState(() => !screen && onTv(room));
  /** the big screen's own film counts down over this, with its own sound (../eve/EveTv.tsx) */
  const under = screen && room?.eve?.show?.step === "film";
  /** what the next tap throws */
  const [what, setWhat] = useState<Throw>(place.first[0]);
  /** 干杯: how full of beer the screen is, 0 to 1; over the top it goes and drains */
  const [level, setLevel] = useState(0);
  const [over, setOver] = useState(false);
  const mugs = useRef(0);
  // (as they were when it began: somebody dropping out for a second doesn't reshuffle the row)
  const [{ row, back }] = useState(() => lineUp(room?.seats ?? [], fire.pid ?? room?.host ?? "", screen));
  const all = useMemo(() => [...back.left, ...back.right, ...row], [row, back]);
  const one = fire.pid ? row.find((s) => s.id === fire.pid) : undefined;
  // (what it's for stands in front of whoever it's for; for everyone, of whoever is in the middle)
  const [middle] = useState(() => one ?? row.find((s) => s.id === room?.host) ?? row[row.length >> 1]);
  const [left, setLeft] = useState(() => Math.ceil((fire.at - now()) / 1000));
  const [step, setStep] = useState<"count" | "on" | "out">("count");
  /** somebody has found out what a tap does (on a TV: anybody at the table) */
  const [tapped, setTapped] = useState(false);
  /** the words have been read: they draw back and leave the sky to the fireworks */
  const [read, setRead] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const air = useRef<HTMLCanvasElement>(null);
  const light = useRef<HTMLDivElement>(null);
  const sky = useRef<Sky | null>(null);
  const things = useRef<Things | null>(null);
  const calm = useMemo(reduced, []);
  // a table with a TV hears it there; without one, from the phones
  const loud = sound && !far;
  const heard = useRef(loud);
  heard.current = loud;
  const last = useRef({ spark: 0, mine: 0, flash: 0 });
  /** the city is here */
  const [come, setCome] = useState(false);
  /** the fullest the sky has been: their picture, if they want one */
  const kept = useRef<{ full: number; pic: HTMLCanvasElement | null }>({ full: 0, pic: null });
  const [keeping, setKeeping] = useState<"" | "busy" | "failed">("");
  const busy = useRef(false);

  /** from whoever sent it, to where they pointed (shares of the screen) */
  const send = useCallback(
    (pid: string, x: number, y: number, { w: thing = "rocket", ...more }: { w?: Throw; shape?: Shape; size?: number } = {}) => {
      const box = root.current;
      if (!box || !sky.current || !things.current) return;
      const w = box.offsetWidth;
      const h = box.offsetHeight;
      const seat = all.find((s) => s.id === pid);
      const el = box.querySelector<HTMLElement>(`[data-fire="${pid}"]`);
      // (the TV's stage is drawn at its own size and scaled to the screen)
      const at = box.getBoundingClientRect();
      const k = at.width / w || 1;
      const r = el?.getBoundingClientRect();
      const from: [number, number] = r ? [(r.left + r.width / 2 - at.left) / k, (r.top + r.height * 0.45 - at.top) / k] : [w * x, h];
      const color = SEAT_COLORS[seat ? seatColor(seat) : 4];
      if (thing === "rocket") sky.current.launch({ from, to: [x * w, y * h], color, ...more });
      else things.current.toss({ what: thing, from, to: [x * w, y * h], color });
      el?.animate([{ transform: "none" }, { transform: "translateY(-16%) scale(0.95, 1.07)", easing: "ease-in" }, { transform: "scale(1.06, 0.93)", offset: 0.8 }, { transform: "none" }], { duration: 420, easing: "ease-out" });
      if (thing === "rocket" && heard.current && audioRunning()) whistle(1 - y);
      // (a mug poured into the screen, and over the brim it all runs out again)
      if (where === "toast" && thing === "beer" && mugs.current >= 0) {
        mugs.current++;
        const now = Math.min(1, mugs.current / (BARREL + EACH * all.length));
        window.setTimeout(() => setLevel((was) => Math.max(was, now)), 560);
        if (now >= 1) {
          mugs.current = -1;
          window.setTimeout(() => {
            setOver(true);
            if (heard.current && audioRunning()) brim();
          }, 900);
          window.setTimeout(() => setLevel(0), 2500);
          if (fire.over) window.setTimeout(() => setStep("out"), BRIM_MS);
          window.setTimeout(() => {
            setOver(false);
            mugs.current = 0;
          }, 4600);
        }
      }
    },
    [all, where, fire.over],
  );

  // the clock: everyone's is the table's
  useEffect(() => {
    let id = 0;
    const tick = () => {
      const ms = fire.at - now();
      if (ms <= 0) return setStep((s) => (s === "count" ? "on" : s));
      setLeft(Math.ceil(ms / 1000));
      id = window.setTimeout(tick, (ms % 1000) + 8);
    };
    tick();
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (step !== "count" || left > (big ? 60 : from) || left < 1) return;
    if (left <= from) haptic(left === 1 ? 24 : 14);
    if (under || !heard.current || !audioRunning()) return;
    if (big) lastTick(left);
    else beat(Math.min(left, 3));
  }, [left, step]);
  useEffect(() => {
    if (past) setStep("out");
  }, [past]);

  useEffect(() => {
    if (calm || !canvas.current || !air.current) return;
    const easy = (navigator.hardwareConcurrency ?? 8) <= 2;
    const float = openThings(air.current, {
      air: far ? null : place.air,
      light: easy,
      onHear: (thing, when) => {
        if (import.meta.env.DEV) told().push([thing, when, performance.now()]);
        if (heard.current && audioRunning()) hear(thing, when);
      },
    });
    things.current = float;
    const open = openSky(canvas.current, {
      // (only the city has water to open over)
      water: place.drawn ? 1.2 : WATER,
      light: easy,
      onOpen: ({ x, color, size }) => {
        const t = performance.now();
        // its light on the city and on everyone's faces: never more than three times a second (it could hurt somebody)
        if (light.current && t - last.current.flash > 340) {
          last.current.flash = t;
          light.current.style.background = `radial-gradient(80% 60% at ${((x / (root.current?.offsetWidth ?? 1)) * 100).toFixed(1)}% 34%, ${color}, transparent)`;
          light.current.animate([{ opacity: 0.34 }, { opacity: 0 }], { duration: 620, easing: "ease-out" });
        }
        if (import.meta.env.DEV) told().push(["rocket", "land", t]);
        if (heard.current && audioRunning()) boom(size);
      },
    });
    sky.current = open;
    // the moment there is most to see, for whoever wants a picture of it
    const look = window.setInterval(() => {
      if (screen || far) return;
      const full = open.full() * 26 + float.full();
      if (full < 40 || full <= kept.current.full * 1.08) return;
      const [a, b] = [canvas.current, air.current];
      if (!a?.width || !b?.width) return;
      const pic = document.createElement("canvas");
      pic.width = a.width;
      pic.height = a.height;
      const c = pic.getContext("2d")!;
      c.drawImage(a, 0, 0);
      c.drawImage(b, 0, 0, a.width, a.height);
      Object.assign(kept.current, { full, pic });
    }, 420);
    const resize = () => {
      open.resize();
      float.resize();
    };
    window.addEventListener("resize", resize);
    return () => {
      window.removeEventListener("resize", resize);
      window.clearInterval(look);
      open.stop();
      float.stop();
      sky.current = null;
      things.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [calm, screen]);
  // (the table's own music makes way)
  useEffect(() => (loud ? holdBackground() : undefined), [loud]);

  useEffect(() => {
    if (step !== "on") return;
    // (by the table's clock: a phone that comes in late is done when the others are)
    const late = Math.max(0, now() - fire.at);
    const began = performance.now() - late;
    haptic([40, 60, 90]);
    if (heard.current && audioRunning() && (screen || me === fire.pid || me === room?.host)) (big ? yearBells : chord)();
    const ids: number[] = [window.setTimeout(() => setRead(true), 3600)];
    if (far) {
      // (the TV says when it's over; here, a while after this finger has stopped)
      const end = window.setInterval(() => {
        const t = performance.now();
        if ((t - began > least && t - last.current.spark > QUIET + 1500) || t - began > most) setStep("out");
      }, 400);
      return () => {
        ids.forEach((id) => window.clearTimeout(id));
        window.clearInterval(end);
      };
    }
    // everyone's first goes up by itself, from the middle out; the big one over whoever it is for
    const wide = [...back.left, ...row, ...back.right];
    const mid = (wide.length - 1) / 2;
    const order = wide.map((s, i) => ({ s, i })).sort((a, b) => Math.abs(a.i - mid) - Math.abs(b.i - mid));
    order.forEach(({ s, i }, n) => {
      const x = wide.length < 2 ? 0.5 : 0.12 + (0.76 * i) / (wide.length - 1);
      // (everybody's own is what this place is for; the first of all a star in the sky, or a heart)
      if (big && !n) return; // (the year itself has the middle of the sky)
      ids.push(window.setTimeout(() => send(s.id, n ? x : 0.5, n ? 0.25 + ((i * 7) % 5) * 0.036 : 0.21, n && place.drawn ? { w: place.first[n % 3] } : n ? {} : { shape: fire.say === "thanks" ? "heart" : "star", size: 1.45 }), Math.max(0, n * 170 - late)));
    });
    if (place.drawn && order[0]) ids.push(window.setTimeout(() => send(order[0].s.id, 0.5, 0.3, { w: place.first[0] }), Math.max(0, 700 - late)));
    // and again, until the sky is full: a table of two has a birthday too, and a year begins once (the same ones on every screen)
    for (let n = order.length; order.length && n < (big ? 66 : year ? 30 : 9); n++) {
      const { s } = order[n % order.length];
      ids.push(window.setTimeout(() => send(s.id, 0.1 + ((n * 37) % 80) / 100, 0.15 + ((n * 23) % 27) / 100, place.drawn ? { w: place.first[n % 4] } : n % 6 === 5 ? { size: 1.3 } : {}), Math.max(n * 40, order.length * 170 + (n - order.length) * 230 - late)));
    }
    // the new year's own: a curtain of gold over the whole town, hearts, and all of it at once to end with
    if (big && order.length) {
      const shot = (ms: number, x: number, y: number, more: { shape?: Shape; size?: number }) => ids.push(window.setTimeout(() => send(order[Math.floor(x * order.length)].s.id, x, y, more), Math.max(0, ms - late)));
      for (let i = 0; i < 9; i++) shot(4600 + i * 130, 0.1 + i * 0.1, 0.16 + (i % 2) * 0.05, { shape: "willow", size: 1.25 });
      for (let i = 0; i < 5; i++) shot(8800 + i * 240, 0.18 + i * 0.16, 0.24 - (i % 2) * 0.06, { shape: "heart", size: 1.2 });
      for (let i = 0; i < 9; i++) shot(12_600 + i * 110, 0.9 - i * 0.1, 0.15 + (i % 3) * 0.04, { shape: "willow", size: 1.35 });
      for (let i = 0; i < 22; i++) shot(15_600 + i * 120, 0.08 + ((i * 37) % 85) / 100, 0.12 + ((i * 23) % 26) / 100, { size: 1.1 + (i % 4) * 0.12, ...(i % 5 === 4 ? { shape: "star" as const } : {}) });
    }
    // while nobody taps, one now and then
    const idle = window.setInterval(() => {
      const t = performance.now();
      if (t - began < 2600 || t - last.current.spark < 1500 || t - began > least - 1500) return;
      const s = all[Math.floor(Math.random() * all.length)];
      if (s) send(s.id, 0.14 + Math.random() * 0.72, 0.2 + Math.random() * 0.22, place.drawn ? { w: place.first[Math.floor(Math.random() * 4)] } : {});
    }, 850);
    const over = window.setInterval(() => {
      const t = performance.now();
      if (busy.current) return;
      if ((t - began > least && t - last.current.spark > QUIET) || t - began > most) setStep("out");
    }, 400);
    return () => {
      ids.forEach((id) => window.clearTimeout(id));
      window.clearInterval(idle);
      window.clearInterval(over);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step]);
  // the year is written in the sky the moment it begins
  useEffect(() => {
    if (!big || !year || far || calm) return;
    const ms = fire.at - now() - CLIMB_MS;
    if (ms < -1500) return;
    const id = window.setTimeout(() => {
      const box = root.current;
      if (!box) return;
      const [w, h] = [box.offsetWidth, box.offsetHeight];
      sky.current?.launch({ from: [w / 2, h * 0.7], to: [w / 2, h * (screen ? 0.3 : 0.27)], color: "#ffd36b", shape: "text", text: year.word.en, size: 1 });
    }, Math.max(0, ms));
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // 新年快乐, to each of them by name
  const [whom, setWhom] = useState(-1);
  useEffect(() => {
    if (!big || far || step !== "on" || !all.length) return;
    const look = () => setWhom(Math.floor(((now() - fire.at) / 1000 - NAMES_FROM_S) / Math.min(NAME_S, NAMES_S / all.length)));
    const id = window.setInterval(look, 200);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step]);
  const named = whom >= 0 && whom < all.length ? all[whom] : null;
  useEffect(() => {
    if (step !== "out") return;
    const id = window.setTimeout(onDone, GONE_MS);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step]);

  useRoomEvent((e) => {
    if (e.k !== "spark" || (e.pid === me && !screen)) return;
    last.current.spark = performance.now();
    if (step !== "on" || far) return;
    if (screen) setTapped(true);
    send(e.pid, e.x, e.y, { w: e.w });
  });
  // its music, from the moment it begins; Auld Lang Syne comes in as the first bells ring out (除夕 has the night's own)
  useEffect(() => {
    if (!loud || (fire.eve && !big) || step === "out") return;
    return playSong(fire.say, () => (now() - fire.at) / 1000 - (big ? 3.2 : 0));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loud, step === "out"]);

  /** mine: at the table for everyone, and here (or up off the top of this phone, to the TV) */
  const mineGoes = (thing: Throw, x: number, y: number, hand?: [number, number]) => {
    last.current.mine = last.current.spark = performance.now();
    setTapped(true);
    haptic(9);
    const box = root.current;
    if (far && box) things.current?.toss({ what: thing, from: hand ?? [x * box.offsetWidth, y * box.offsetHeight], to: [box.offsetWidth * (0.5 + (x - 0.5) * 0.4), -90], color: SEAT_COLORS[seatColor(all.find((s) => s.id === me) ?? { id: me } as SeatView)], past: true });
    else send(me, x, y, { w: thing });
    act({ a: "spark", x, y, ...(thing === "rocket" ? {} : { w: thing }) });
  };
  /** a thing in the tray: it is what a tap throws from now on, and one goes at once */
  const take = (thing: Throw, e: { currentTarget: HTMLElement }) => {
    setWhat(thing);
    if (step !== "on" || performance.now() - last.current.mine < APART) return;
    const box = root.current!.getBoundingClientRect();
    const r = e.currentTarget.getBoundingClientRect();
    mineGoes(thing, 0.14 + Math.random() * 0.72, 0.16 + Math.random() * 0.3, [r.left + r.width / 2 - box.left, r.top - box.top]);
  };

  const finger = useRef<Map<number, [number, number]>>(new Map());
  const down = (e: PointerEvent) => {
    if (step !== "on") return;
    const box = root.current!.getBoundingClientRect();
    const x = (e.clientX - box.left) / box.width;
    const y = (e.clientY - box.top) / box.height;
    finger.current.set(e.pointerId, [e.clientX, e.clientY]);
    if (performance.now() - last.current.mine < APART) return;
    mineGoes(what, x, y);
  };
  const move = (e: PointerEvent) => {
    const was = finger.current.get(e.pointerId);
    if (!was || Math.hypot(e.clientX - was[0], e.clientY - was[1]) < 5) return;
    finger.current.set(e.pointerId, [e.clientX, e.clientY]);
    last.current.spark = performance.now();
    if (what !== "rocket") return;
    const box = root.current!.getBoundingClientRect();
    sky.current?.glitter(e.clientX - box.left, e.clientY - box.top);
  };
  const up = (e: PointerEvent) => void finger.current.delete(e.pointerId);

  const words = say[lang];
  const keep = async () => {
    if (busy.current) return;
    busy.current = true;
    setKeeping("busy");
    try {
      const { shareFire } = await import("./firePoster");
      await shareFire({ kept: kept.current.pic && { pic: kept.current.pic, water: WATER }, place: place.drawn ? placePic(where, true) : undefined, row, back, one, middle, host: room?.host ?? "", top: year?.word[lang] ?? one?.name, year: !!year, words, toy, crowd: crowdDoes(fire.say), lang });
      setKeeping("");
    } catch {
      setKeeping("failed");
    }
    last.current.spark = performance.now();
    busy.current = false;
  };

  const mine = !!one && one.id === me && !screen;
  const gift = <img className="fire-toy" src={art("hero", toy)} alt="" width={640} height={640} draggable={false} />;
  const stand = (s: SeatView) => (
    <span key={s.id} className={s.id === one?.id ? "is-one" : s.id === middle?.id ? "is-mid" : undefined} data-fire={s.id}>
      <Sitter seat={s} crown={s.id === room?.host} mood={step === "count" ? "wow" : crowdDoes(fire.say)} />
      {s.id === middle?.id && gift}
    </span>
  );
  const here = (el: HTMLImageElement | null) => void (el?.complete && el.naturalWidth && setCome(true));
  const tray = [...place.first, ...THROWS.filter((t) => !place.first.includes(t))];
  return (
    <div className={`fire ${screen ? "is-screen" : ""}`} ref={root} data-step={step} data-read={read || undefined} data-place={where} data-big={big || undefined} data-runs={runs || undefined} data-far={far || undefined} style={{ ["--level" as string]: level } as CSSProperties}>
      <div className="fire-night" aria-hidden="true" />
      {place.drawn ? (
        <picture className="fire-place" data-late={!come || undefined}>
          {!screen && <source media="(orientation: portrait)" srcSet={placePic(where, true)} />}
          <img src={placePic(where, false)} alt="" width={1440} height={960} draggable={false} ref={here} onLoad={() => setCome(true)} />
        </picture>
      ) : (
        <img className="fire-city" src={CITY} alt="" width={2160} height={640} draggable={false} data-late={!come || undefined} ref={here} onLoad={() => setCome(true)} />
      )}
      {place.drawn && <Lights where={where} />}
      <canvas className="fire-sky" ref={canvas} aria-hidden="true" />
      <div className="fire-light" ref={light} aria-hidden="true" />
      <div className="fire-words" role="status" aria-label={step === "count" ? undefined : `${one ? `${one.name}, ` : year ? `${year.word[lang]}, ` : ""}${words}`}>
        {step === "count" ? (
          fire.over && left > 0 ? (
            <>
              <span className="fire-raise">{zh ? "杯子举起来" : "Raise your glass"}</span>
              {left <= from && (
                <b key={left} className="fire-count tabular">
                  {left}
                </b>
              )}
            </>
          ) : left <= from && left > 0 ? (
            <b key={left} className="fire-count tabular">
              {left}
            </b>
          ) : (
            big && left > from && left <= LAST[0].from && (
              <span className="fire-last" style={{ ["--go" as string]: Math.min(1, left / 60) } as CSSProperties}>
                <svg viewBox="0 0 120 120" aria-hidden="true">
                  <circle cx="60" cy="60" r="54" />
                  <circle cx="60" cy="60" r="54" pathLength={1} />
                </svg>
                <b className="tabular">{left}</b>
                <span>{LAST.filter((l) => left <= l.from).at(-1)![lang]}</span>
              </span>
            )
          )
        ) : (
          <>
            {(one || year) && <span className={year ? "fire-year" : "fire-name"}>{year ? year.word[lang] : one!.name}</span>}
            <strong style={{ ["--em" as string]: zh ? words.length : words.length * 0.78 } as CSSProperties}>{words}</strong>
            {mine && <small>{zh ? "全桌给你放的" : "All of this is for you"}</small>}
            {big && named ? (
              <em key={named.id} style={{ color: SEAT_COLORS[seatColor(named)] }}>{zh ? `新年快乐，${named.name}` : `Happy New Year, ${named.name}`}</em>
            ) : (
              screen && !calm && <small data-gone={tapped || undefined}>{big ? (zh ? "大家点手机，一起放" : "Tap your phones, everyone") : zh ? "大家点手机，一起扔" : "Tap your phones, everyone"}</small>
            )}
          </>
        )}
      </div>
      <div className={`fire-people ${one ? "has-one" : ""}`} aria-hidden="true">
        {back.right.length > 0 && (
          <div className="fire-row is-back" style={{ ["--n" as string]: back.left.length + back.right.length + (one ? 1 : 0) } as CSSProperties}>
            {back.left.map(stand)}
            {one && <span className="is-one" />}
            {back.right.map(stand)}
          </div>
        )}
        <div className="fire-row" style={{ ["--n" as string]: row.length } as CSSProperties}>
          {row.map(stand)}
        </div>
      </div>
      {where === "toast" && !far && (
        <div className="fire-beer" data-over={over || undefined} aria-hidden="true">
          <i />
          <b />
        </div>
      )}
      <canvas className="fire-air" ref={air} aria-hidden="true" />
      {over && <strong className="fire-brim">{zh ? "干了！" : "Bottoms up!"}</strong>}
      {!screen && (
        <>
          {!calm && (
            <button type="button" className="fire-tap" aria-label={zh ? `点一下，扔${THINGS[what].zh}` : `Tap to throw: ${THINGS[what].en}`} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onKeyDown={(e) => {
              if ((e.key !== "Enter" && e.key !== " ") || e.repeat || step !== "on") return;
              mineGoes(what, 0.2 + Math.random() * 0.6, 0.14 + Math.random() * 0.24);
            }}>
              <Tick />
            </button>
          )}
          {!calm && step === "on" && !tapped && <p className="fire-hint">{far ? (zh ? "点一下，扔到电视上" : "Tap: it lands on the TV") : zh ? "点上面，扔过去" : "Tap up here to throw"}</p>}
          {step !== "out" && (
            <div className="fire-tray" role="group" aria-label={zh ? "扔什么" : "What to throw"}>
              {tray.map((t) => (
                <button key={t} type="button" aria-pressed={what === t} onClick={(e) => take(t, e)}>
                  <img src={picOf(t)} alt="" width={256} height={256} draggable={false} />
                  <b>{THINGS[t][lang]}</b>
                  <Tick />
                </button>
              ))}
            </div>
          )}
          {step === "on" && read && (
            <button type="button" className="fire-keep" aria-busy={keeping === "busy" || undefined} aria-label={zh ? "存下这一刻" : "Keep this"} onClick={() => void keep()}>
              <Camera size={19} aria-hidden="true" />
              {!runs && (keeping === "failed" ? (zh ? "没做出来，再试" : "Try again") : keeping ? (zh ? "正在做图" : "One moment") : zh ? "存下这一刻" : "Keep this")}
            </button>
          )}
          {!runs && <button type="button" className="fire-out" aria-label={zh ? "不看了，回到桌上" : "Back to the table"} onClick={() => setStep("out")}>
            <X size={22} aria-hidden="true" />
          </button>}
        </>
      )}
    </div>
  );
}

/** What moves in a place besides what is thrown: lamps that sway, lenses that flash. The picture itself stands still. */
function Lights({ where }: { where: string }) {
  const n = where === "welcome" ? 7 : where === "congrats" || where === "birthday" || where === "toast" ? 4 : 0;
  return (
    <div className="fire-lights" aria-hidden="true">
      {Array.from({ length: n }, (_, i) => (
        <i key={i} style={{ ["--i" as string]: i }} />
      ))}
    </div>
  );
}

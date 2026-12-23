import { Camera, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent } from "react";
import { seatColor } from "../../account/Avatar";
import { art } from "../../lib/art";
import { reduced } from "../../lib/motion";
import { holdBackground } from "../../lib/music";
import { audioRunning, haptic } from "../../lib/sfx";
import { Tick } from "../../lib/tick";
import { midnightOf } from "../../shared/dj/midnight";
import { SEAT_COLORS } from "../../shared/looks";
import type { SeatView } from "../../shared/protocol";
import { useStore } from "../../store";
import { useRoom, useRoomEvent } from "../RoomContext";
import { Sitter } from "../table/Sitter";
import { CITY, type Fire } from "./Fireworks";
import { crowdDoes, SAYS } from "./says";
import { openSky, type Shape, type Sky } from "./sky";
import { beat, birthday, boom, chord, whistle } from "./sound";
import "./fire.css";

/** where the water starts, as a share of the height: the picture of the city ends in it (fire.css puts it there) */
const WATER = 0.665;
/** it lasts this long at least; as long as anyone goes on tapping; and no longer than this */
const LEAST = 13_000;
const EVE_LEAST = 24_000;
const QUIET = 5_000;
const MOST = 75_000;
/** a finger can send this many a second */
const APART = 115;
const GONE_MS = 520;

/** Everyone in a row, the one it's for in the middle, the host if it's for everyone. A big table on a phone stands in two, as for a photo. */
function lineUp(seats: SeatView[], middle: string, wide: boolean) {
  const here = seats.filter((s) => s.on && !s.watch).slice(0, 15);
  const one = here.find((s) => s.id === middle) ?? seats.find((s) => s.id === middle);
  const rest = here.filter((s) => s.id !== one?.id);
  const split = (list: SeatView[]) => [list.filter((_, i) => i % 2).reverse(), list.filter((_, i) => i % 2 === 0)] as const;
  const front = wide || rest.length <= 6 ? rest : rest.slice(0, Math.ceil(rest.length / 2));
  const [left, right] = split(front);
  const back = split(rest.slice(front.length));
  return { row: [...left, ...(one ? [one] : []), ...right], back: { left: back[0], right: back[1] } };
}

/**
 * The sky everyone at the table shares: over Vancouver at night, whoever it is for in the middle with a
 * cake, the rest beside them. Three, two, one; each person's first rocket goes up from where they stand,
 * in their own colour; then every tap on any phone is a rocket on all of them, and on the TV. A finger
 * held down draws with a sparkler. It ends when nobody has tapped for a while.
 */
export default function FireShow({ fire, screen, onDone }: { fire: Fire; screen: boolean; onDone: () => void }) {
  const { room, me, now, act } = useRoom();
  const { lang, sound } = useStore();
  const zh = lang === "zh";
  // the year turning: ten to one, and then its number over the words
  const [year] = useState(() => (fire.eve ? midnightOf(fire.eve) : null));
  const from = year ? 10 : 3;
  const least = year ? EVE_LEAST : LEAST;
  const say = year?.hello ?? SAYS[fire.say].say;
  const toy = year?.kind ?? SAYS[fire.say].art;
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
  const light = useRef<HTMLDivElement>(null);
  const sky = useRef<Sky | null>(null);
  const calm = useMemo(reduced, []);
  // a table with a TV hears it there; without one, from the phones
  const loud = sound && (screen || !room?.screens);
  const heard = useRef(loud);
  heard.current = loud;
  const last = useRef({ spark: 0, mine: 0, flash: 0 });
  /** the city is here */
  const [come, setCome] = useState(false);
  /** the fullest the sky has been: their picture, if they want one */
  const kept = useRef<{ full: number; opened: number[]; pic: HTMLCanvasElement | null }>({ full: 0, opened: [], pic: null });
  const [keeping, setKeeping] = useState<"" | "busy" | "failed">("");
  const busy = useRef(false);

  /** from whoever sent it, to where they pointed (shares of the screen) */
  const send = useCallback(
    (pid: string, x: number, y: number, more: { shape?: Shape; size?: number } = {}) => {
      const box = root.current;
      if (!box || !sky.current) return;
      const w = box.offsetWidth;
      const h = box.offsetHeight;
      const seat = all.find((s) => s.id === pid);
      const el = box.querySelector<HTMLElement>(`[data-fire="${pid}"]`);
      // (the TV's stage is drawn at its own size and scaled to the screen)
      const at = box.getBoundingClientRect();
      const k = at.width / w || 1;
      const r = el?.getBoundingClientRect();
      const from: [number, number] = r ? [(r.left + r.width / 2 - at.left) / k, (r.top + r.height * 0.45 - at.top) / k] : [w * x, h];
      sky.current.launch({ from, to: [x * w, y * h], color: SEAT_COLORS[seat ? seatColor(seat) : 4], ...more });
      el?.animate([{ transform: "none" }, { transform: "translateY(-16%) scale(0.95, 1.07)", easing: "ease-in" }, { transform: "scale(1.06, 0.93)", offset: 0.8 }, { transform: "none" }], { duration: 420, easing: "ease-out" });
      if (heard.current && audioRunning()) whistle(1 - y);
    },
    [all],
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
    if (step !== "count" || left > from || left < 1) return;
    haptic(left === 1 ? 24 : 14);
    if (heard.current && audioRunning()) beat(Math.min(left, 3));
  }, [left, step]);

  useEffect(() => {
    if (calm || !canvas.current) return;
    const open = openSky(canvas.current, {
      water: WATER,
      light: (navigator.hardwareConcurrency ?? 8) <= 2,
      onOpen: ({ x, color, size }) => {
        const t = performance.now();
        // its light on the city and on everyone's faces: never more than three times a second (it could hurt somebody)
        if (light.current && t - last.current.flash > 340) {
          last.current.flash = t;
          light.current.style.background = `radial-gradient(80% 60% at ${((x / (root.current?.offsetWidth ?? 1)) * 100).toFixed(1)}% 34%, ${color}, transparent)`;
          light.current.animate([{ opacity: 0.34 }, { opacity: 0 }], { duration: 620, easing: "ease-out" });
        }
        if (heard.current && audioRunning()) boom(size);
        const k = kept.current;
        k.opened = [...k.opened.filter((o) => t - o < 700), t];
        if (screen || k.opened.length <= k.full) return;
        k.full = k.opened.length;
        // (a moment later, when this one has spread)
        window.setTimeout(() => {
          const from = canvas.current;
          if (!from?.width || !sky.current) return;
          const pic = document.createElement("canvas");
          pic.width = from.width;
          pic.height = from.height;
          pic.getContext("2d")!.drawImage(from, 0, 0);
          k.pic = pic;
        }, 240);
      },
    });
    sky.current = open;
    if (import.meta.env.DEV) (window as unknown as { __kept: unknown }).__kept = kept.current;
    window.addEventListener("resize", open.resize);
    return () => {
      window.removeEventListener("resize", open.resize);
      open.stop();
      sky.current = null;
    };
  }, [calm, screen]);
  // (the table's own music makes way)
  useEffect(() => (loud ? holdBackground() : undefined), [loud]);

  useEffect(() => {
    if (step !== "on") return;
    // (by the table's clock: a phone that comes in late is done when the others are)
    const late = Math.max(0, now() - fire.at);
    const began = performance.now() - late;
    haptic([40, 60, 90]);
    // the tune comes from one place: the TV, or whoever it's for and the host (from every phone at once it would be mush)
    if (heard.current && audioRunning() && (screen || me === fire.pid || me === room?.host)) fire.say === "birthday" ? birthday() : chord();
    const ids: number[] = [window.setTimeout(() => setRead(true), 3600)];
    // everyone's first goes up by itself, from the middle out; the big one over whoever it is for
    const wide = [...back.left, ...row, ...back.right];
    const mid = (wide.length - 1) / 2;
    const order = wide.map((s, i) => ({ s, i })).sort((a, b) => Math.abs(a.i - mid) - Math.abs(b.i - mid));
    order.forEach(({ s, i }, n) => {
      const x = wide.length < 2 ? 0.5 : 0.12 + (0.76 * i) / (wide.length - 1);
      ids.push(window.setTimeout(() => send(s.id, n ? x : 0.5, n ? 0.25 + ((i * 7) % 5) * 0.036 : 0.21, n ? {} : { shape: fire.say === "thanks" ? "heart" : "star", size: 1.45 }), Math.max(0, n * 170 - late)));
    });
    // and again, until the sky is full: a table of two has a birthday too, and a year begins once (the same ones on every screen)
    for (let n = order.length; order.length && n < (year ? 30 : 9); n++) {
      const { s } = order[n % order.length];
      ids.push(window.setTimeout(() => send(s.id, 0.1 + ((n * 37) % 80) / 100, 0.15 + ((n * 23) % 27) / 100, n % 6 === 5 ? { size: 1.3 } : {}), Math.max(n * 40, order.length * 170 + (n - order.length) * 230 - late)));
    }
    // while nobody taps, one now and then
    const idle = window.setInterval(() => {
      const t = performance.now();
      if (t - began < 2600 || t - last.current.spark < 1500 || t - began > least - 1500) return;
      const s = all[Math.floor(Math.random() * all.length)];
      if (s) send(s.id, 0.14 + Math.random() * 0.72, 0.2 + Math.random() * 0.22);
    }, 850);
    const over = window.setInterval(() => {
      const t = performance.now();
      if (busy.current) return;
      if ((t - began > least && t - last.current.spark > QUIET) || t - began > MOST) setStep("out");
    }, 400);
    return () => {
      ids.forEach((id) => window.clearTimeout(id));
      window.clearInterval(idle);
      window.clearInterval(over);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step]);
  useEffect(() => {
    if (step !== "out") return;
    const id = window.setTimeout(onDone, GONE_MS);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step]);

  useRoomEvent((e) => {
    if (e.k !== "spark" || (e.pid === me && !screen)) return;
    last.current.spark = performance.now();
    if (step !== "on") return;
    if (screen) setTapped(true);
    send(e.pid, e.x, e.y);
  });

  const finger = useRef<Map<number, [number, number]>>(new Map());
  const down = (e: PointerEvent) => {
    if (step !== "on") return;
    const box = root.current!.getBoundingClientRect();
    const x = (e.clientX - box.left) / box.width;
    const y = (e.clientY - box.top) / box.height;
    finger.current.set(e.pointerId, [e.clientX, e.clientY]);
    const t = performance.now();
    if (t - last.current.mine < APART) return;
    last.current.mine = last.current.spark = t;
    setTapped(true);
    haptic(9);
    send(me, x, y);
    act({ a: "spark", x, y });
  };
  const move = (e: PointerEvent) => {
    const was = finger.current.get(e.pointerId);
    if (!was || Math.hypot(e.clientX - was[0], e.clientY - was[1]) < 5) return;
    finger.current.set(e.pointerId, [e.clientX, e.clientY]);
    last.current.spark = performance.now();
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
      await shareFire({ kept: kept.current.pic && { pic: kept.current.pic, water: WATER }, row, back, one, middle, host: room?.host ?? "", top: year?.word[lang] ?? one?.name, year: !!year, words, toy, crowd: crowdDoes(fire.say), lang });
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
  return (
    <div className={`fire ${screen ? "is-screen" : ""}`} ref={root} data-step={step} data-read={read || undefined}>
      <div className="fire-night" aria-hidden="true" />
      <img className="fire-city" src={CITY} alt="" width={2160} height={640} draggable={false} data-late={!come || undefined} ref={(el) => void (el?.complete && el.naturalWidth && setCome(true))} onLoad={() => setCome(true)} />
      <canvas className="fire-sky" ref={canvas} aria-hidden="true" />
      <div className="fire-light" ref={light} aria-hidden="true" />
      <div className="fire-words" role="status" aria-label={step === "count" ? undefined : `${one ? `${one.name}, ` : year ? `${year.word[lang]}, ` : ""}${words}`}>
        {step === "count" ? (
          left <= from && left > 0 && (
            <b key={left} className="fire-count tabular">
              {left}
            </b>
          )
        ) : (
          <>
            {(one || year) && <span className={year ? "fire-year" : "fire-name"}>{year ? year.word[lang] : one!.name}</span>}
            <strong style={{ ["--em" as string]: zh ? words.length : words.length * 0.78 } as CSSProperties}>{words}</strong>
            {mine && <small>{zh ? "全桌给你放的" : "All of this is for you"}</small>}
            {screen && !calm && <small data-gone={tapped || undefined}>{zh ? "大家点手机，一起放" : "Tap your phones, everyone"}</small>}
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
      {!screen && (
        <>
          {!calm && (
            <button type="button" className="fire-tap" aria-label={zh ? "点一下，放一个烟花" : "Tap to send up a firework"} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onKeyDown={(e) => {
              if ((e.key !== "Enter" && e.key !== " ") || e.repeat || step !== "on") return;
              const x = 0.2 + Math.random() * 0.6;
              const y = 0.14 + Math.random() * 0.24;
              last.current.spark = performance.now();
              send(me, x, y);
              act({ a: "spark", x, y });
            }}>
              <Tick />
            </button>
          )}
          {!calm && step === "on" && !tapped && <p className="fire-hint">{zh ? "点天空，放烟花" : "Tap the sky"}</p>}
          {step === "on" && read && (
            <button type="button" className="fire-keep" aria-busy={keeping === "busy" || undefined} onClick={() => void keep()}>
              <Camera size={19} aria-hidden="true" />
              {keeping === "failed" ? (zh ? "没做出来，再试" : "Try again") : keeping ? (zh ? "正在做图" : "One moment") : zh ? "存下这一刻" : "Keep this"}
            </button>
          )}
          <button type="button" className="fire-out" aria-label={zh ? "不看了，回到桌上" : "Back to the table"} onClick={() => setStep("out")}>
            <X size={22} aria-hidden="true" />
          </button>
        </>
      )}
    </div>
  );
}

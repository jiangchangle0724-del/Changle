import { useEffect, useLayoutEffect, useMemo, useRef, useState, type PointerEvent, type ReactNode, type RefObject } from "react";
import { audioRunning, haptic, sfx } from "../../lib/sfx";
import { reduced } from "../../lib/motion";
import { AV_COLORS } from "../../account/Avatar";
import { UC_ART, type Member } from "./cast";
import { StageEngine, type Shot } from "./engine";
import { isWide, onTable } from "./layout";
import { Puppet, type Look } from "./Puppet";
import { ucSfx } from "./sounds";
import { Yarn, type Thread } from "./Yarn";
import "./stage.css";

/** The light in the room: the lamp; the lamp turned down; nothing but eyes; and what comes on for each kind of truth. */
export type Light = "on" | "low" | "off" | "siren" | "cold" | "party";

const NO_LOOK: Look = {};
const BULBS = 36;
/** What the game shows later on, fetched while there's time: a hat must be there the moment the lamp comes on. */
const LATER = ["card-back", "card-front", "wear/fedora", "wear/mask", "wear/cage-back", "wear/cage-front", "wear/wig"];
/** The first moments: nothing but eyes for this long, then the lamp, and everybody caught in it for this long. */
const EYES_MS = 460;
const CAUGHT_MS = 620;

/**
 * 谁是卧底 · 团子分局, late at night: one lamp over a turning table, everyone at it a 骰子团子. The game
 * is played on this one stage from the first screen to the last; the words and buttons go over it.
 * It fills whatever it is put in; `free` says how much of that the words leave it.
 */
export function Stage({
  cast,
  looks,
  shot,
  light = "on",
  watch = null,
  spin = "off",
  onFront,
  onGrab,
  onTap,
  tapLabel,
  threads,
  bulbs = null,
  free,
  engineRef,
  onOpen,
  onWhirl,
  children,
  className = "",
  label,
}: {
  cast: Member[];
  looks: Record<string, Look | undefined>;
  shot: Shot;
  light?: Light;
  /** whom everybody looks at */
  watch?: string | null;
  spin?: "free" | "step" | "off";
  /** a finger turned the table: who is at the front now, and whether it has stopped there */
  onFront?: (id: string, still: boolean) => void;
  onGrab?: () => void;
  onTap?: (id: string) => void;
  tapLabel?: (id: string) => string | undefined;
  /** who points at whom: threads that fly over one after another */
  threads?: Thread[];
  /** the bulbs round the table's rim as a soft clock: how much of the time is left, 1 to 0 */
  bulbs?: { from: number; ms: number } | null;
  /** px of the stage under the top bar, the words and the buttons */
  free: { top: number; bottom: number; left?: number; right?: number };
  engineRef?: RefObject<StageEngine | null>;
  /** the pictures have come (until then it's dark) */
  onOpen?: () => void;
  onWhirl?: (id: string) => void;
  children?: ReactNode;
  className?: string;
  label?: string;
}) {
  const root = useRef<HTMLDivElement>(null);
  const world = useRef<HTMLDivElement>(null);
  const back = useRef<HTMLDivElement>(null);
  const inlay = useRef<HTMLDivElement>(null);
  const [engine] = useState(() => new StageEngine(reduced()));
  if (engineRef) engineRef.current = engine;
  const n = cast.length;

  engine.spin = spin;
  engine.on = {
    onFront: (id, still) => onFront?.(id, still),
    onPass: (speed) => {
      if (audioRunning()) sfx.tick(0.45 + Math.min(0.7, speed * 0.08));
      haptic(4);
    },
    onSettled: (id) => onWhirl?.(id),
    onGrab: () => onGrab?.(),
  };

  useLayoutEffect(() => {
    engine.attach({ vars: root.current!, world: world.current!, back: back.current!, inlay: inlay.current });
    return () => engine.destroy();
  }, [engine]);

  // the stage's own size, and what is free of it
  const size = useRef({ w: 0, h: 0 });
  /** which of the two pictures of the room goes behind: only that one is loaded */
  const [wide, setWide] = useState(() => isWide({ w: window.innerWidth, h: window.innerHeight }));
  const freeRef = useRef(free);
  freeRef.current = free;
  const { top, bottom, left = 0, right = 0 } = free;
  useLayoutEffect(() => {
    const el = root.current!;
    const read = () => {
      size.current = { w: el.clientWidth, h: el.clientHeight };
      const f = freeRef.current;
      if (!size.current.w || !size.current.h) return false;
      engine.size({ ...size.current, top: f.top, bottom: f.bottom, left: f.left ?? 0, right: f.right ?? 0 });
      return true;
    };
    read();
    const ro = new ResizeObserver(() => read() && setWide(isWide(size.current)));
    ro.observe(el);
    return () => ro.disconnect();
  }, [engine]);

  const ids = cast.map((m) => m.id).join("|");
  useLayoutEffect(() => {
    engine.seats(ids ? ids.split("|") : []);
  }, [engine, ids]);
  useLayoutEffect(() => {
    if (size.current.w) engine.size({ ...size.current, top, bottom, left, right });
  }, [engine, top, bottom, left, right]);
  const shotKey = JSON.stringify(shot);
  useLayoutEffect(() => {
    engine.aim(JSON.parse(shotKey) as Shot);
  }, [engine, shotKey]);
  useLayoutEffect(() => engine.lookAt(watch), [engine, watch]);

  /* ---- the pictures first, in the dark; then only eyes; then the lamp, and everyone jumps ---- */
  const [open, setOpen] = useState<"wait" | "eyes" | "caught" | "on">("wait");
  const opened = useRef(onOpen);
  opened.current = onOpen;
  const later = useRef<HTMLImageElement[]>([]);
  useEffect(() => {
    const ts: number[] = [];
    let gone = false;
    const go = () => {
      if (gone) return;
      gone = true;
      opened.current?.();
      const lamp = () => {
        engine.open();
        if (audioRunning()) ucSfx.open();
        setOpen("caught");
        ts.push(window.setTimeout(() => setOpen("on"), CAUGHT_MS));
      };
      if (reduced()) {
        engine.open();
        setOpen("on");
      } else {
        setOpen("eyes");
        ts.push(window.setTimeout(lamp, EYES_MS));
      }
      ts.push(
        window.setTimeout(() => {
          later.current = LATER.map((f) => Object.assign(new Image(), { src: `${UC_ART}/${f}.webp` }));
        }, 600),
      );
    };
    const now = [...root.current!.querySelectorAll("img")].filter((i) => i.offsetParent);
    void Promise.all(now.map((i) => i.decode().catch(() => {}))).then(go);
    // a slow network: what has come by then is enough to begin
    ts.push(window.setTimeout(go, 1800));
    return () => {
      gone = true;
      ts.forEach((t) => window.clearTimeout(t));
    };
  }, [engine]);
  // now and then one of them blinks: everybody about every five seconds. (Fifteen animations that never
  // end, for a tenth of a second each time, kept a phone's processor busy all night.)
  useEffect(() => {
    if (reduced() || !n) return;
    let t = 0;
    const next = () => {
      t = window.setTimeout(
        () => {
          const lids = root.current?.querySelectorAll(".uc-blink");
          if (lids?.length && !document.hidden) lids[Math.floor(Math.random() * lids.length)].animate([{ transform: "scaleY(1)" }, { transform: "scaleY(0.08)" }, { transform: "scaleY(1)" }], { duration: 190, easing: "ease-in-out" });
          next();
        },
        ((0.4 + 1.2 * Math.random()) * 5000) / n,
      );
    };
    next();
    return () => window.clearTimeout(t);
  }, [n]);
  const dark = open === "wait" || open === "eyes";
  const caught = open === "caught" && shot.kind === "ring" && !shot.centre;

  /* ---- the finger: a push turns the table, a tap is for whoever is under it ---- */
  const press = useRef<{ id: number; turned: boolean } | null>(null);
  const at = (e: PointerEvent) => {
    const r = root.current!.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  const down = (e: PointerEvent) => {
    if (press.current || (e.pointerType === "mouse" && e.button !== 0)) return;
    press.current = { id: e.pointerId, turned: false };
    const p = at(e);
    engine.down(p.x, p.y, e.timeStamp, (e.target as Element).closest?.<HTMLElement>(".uc-p")?.dataset.id);
  };
  const move = (e: PointerEvent) => {
    const d = press.current;
    if (!d || d.id !== e.pointerId) return;
    const p = at(e);
    if (engine.move(p.x, p.y, e.timeStamp) && !d.turned) {
      d.turned = true;
      root.current!.setPointerCapture(e.pointerId);
    }
  };
  const swallow = useRef(0);
  const up = (e: PointerEvent) => {
    const d = press.current;
    if (!d || d.id !== e.pointerId) return;
    press.current = null;
    if (engine.up(e.timeStamp)) swallow.current = performance.now();
  };
  const cancel = (e: PointerEvent) => {
    if (press.current?.id !== e.pointerId) return;
    press.current = null;
    engine.cancel();
  };

  // where the bulbs are on the rim: it doesn't turn
  const rim = useMemo(() => Array.from({ length: BULBS }, (_, i) => ({ i, ...onTable((i / BULBS) * 2 * Math.PI, 1.353) })), []);

  return (
    <div
      ref={root}
      className={`uc-stage ${className}`}
      data-light={dark ? "off" : light}
      data-wait={open === "wait" || undefined}
      data-shot={shot.kind}
      data-centre={shot.kind === "close" || (shot.kind === "ring" && !!shot.centre) || undefined}
      data-spin={spin}
      data-copy-off
      role={label ? "group" : undefined}
      aria-label={label}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={cancel}
      // (for browsers without overflow: clip, stage.css)
      onScroll={(e) => e.target === e.currentTarget && e.currentTarget.scrollTo(0, 0)}
      onClickCapture={(e) => {
        // the click that ends a turn of the table isn't a tap on whoever is under it
        if (performance.now() - swallow.current < 80) {
          e.stopPropagation();
          e.preventDefault();
        }
      }}
    >
      <div className="uc-back" ref={back}>
        <img key={wide ? "wide" : "tall"} className={wide ? "uc-room is-wide" : "uc-room"} src={`${UC_ART}/room-${wide ? "wide" : "tall"}.webp`} alt="" draggable={false} />
      </div>
      <div className="uc-wall" aria-hidden="true">
        {[190, 180, 170, 160, 150, 140, 130, 120].map((cm, i) => (
          <i key={cm} data-cm={cm} style={{ top: `${(top + 26 + i * 44).toFixed(0)}px` }} />
        ))}
      </div>
      <div className="uc-world" ref={world}>
        <div className="uc-set">
          <img className="uc-table is-off" src={`${UC_ART}/table-off.webp`} alt="" draggable={false} />
          <img className="uc-table is-lit" src={`${UC_ART}/table.webp`} alt="" draggable={false} />
          <div className="uc-inlay" ref={inlay}>
            <svg viewBox="-150 -150 300 300" aria-hidden="true">
              <circle r="126" className="uc-inlay-ring" />
              <circle r="76" className="uc-inlay-ring is-thin" />
              {cast.map((m, i) => {
                const a = (i / Math.max(1, n)) * 360;
                const half = 180 / Math.max(1, n);
                return (
                  <g key={m.id}>
                    <path d="M0 78 V124" className="uc-inlay-ring is-thin" transform={`rotate(${-(a + half)})`} />
                    <circle cy="100" r={Math.min(23, 250 / Math.max(6, n))} className="uc-inlay-seat" transform={`rotate(${-a})`} style={{ stroke: AV_COLORS[m.color] }} data-empty={(shot.kind === "ring" && shot.centre === m.id) || undefined} />
                  </g>
                );
              })}
            </svg>
          </div>
          <Bulbs rim={rim} clock={bulbs} />
        </div>
        <div className="uc-dusk" />
        <div className="uc-cast">
          {cast.map((m, i) => (
            <Puppet key={m.id} who={m} index={i} look={caught ? { ...looks[m.id], face: "shock" } : (looks[m.id] ?? NO_LOOK)} engine={engine} onTap={onTap} tapLabel={tapLabel?.(m.id)} />
          ))}
        </div>
        <div className="uc-lamp" aria-hidden="true">
          <i className="uc-cone" />
          <i className="uc-cord" />
          <img className="is-off" src={`${UC_ART}/lamp-off.webp`} alt="" draggable={false} />
          <img className="is-lit" src={`${UC_ART}/lamp.webp`} alt="" draggable={false} />
        </div>
      </div>
      {threads && threads.length > 0 && <Yarn engine={engine} threads={threads} cast={cast} />}
      <div className="uc-siren" aria-hidden="true">
        <i />
        <i />
      </div>
      {children}
    </div>
  );
}

/** The bulbs round the rim: all lit, or going out one by one as the time runs down. */
function Bulbs({ rim, clock }: { rim: { i: number; x: number; y: number; k: number }[]; clock: { from: number; ms: number } | null }) {
  const box = useRef<HTMLDivElement>(null);
  const from = clock?.from ?? 0;
  const ms = clock?.ms ?? 0;
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const show = () => {
      const left = ms ? Math.max(0, Math.min(1, 1 - (Date.now() - from) / ms)) : 1;
      const on = Math.ceil(left * BULBS);
      if (el.dataset.on !== String(on)) {
        el.dataset.on = String(on);
        [...el.children].forEach((b, i) => b.toggleAttribute("data-dark", i >= on));
      }
      el.toggleAttribute("data-late", ms > 0 && left * ms <= 10_000 && left > 0);
    };
    show();
    if (!ms) return;
    const t = window.setInterval(show, 250);
    return () => window.clearInterval(t);
  }, [from, ms]);
  return (
    <div className="uc-bulbs" ref={box} aria-hidden="true">
      {rim.map((b) => (
        <i key={b.i} style={{ transform: `translate(calc(var(--uc-r) * ${b.x.toFixed(4)}), calc(var(--uc-r) * ${b.y.toFixed(4)})) scale(${b.k.toFixed(3)})` }} />
      ))}
    </div>
  );
}

/**
 * The explaining, the pointing and the verdict: the lectern somebody stands behind with the seconds in its
 * ring, the judge's pile of questions, the one tag the judge drags onto a face, three two one and everyone
 * points, and the gavel coming down. Drawn from a `Who`, so one phone, a table's phones and the TV share it.
 */
import { RefreshCw } from "lucide-react";
import { animate, AnimatePresence, motion, useMotionValue, useTransform, type PanInfo } from "motion/react";
import { createPortal } from "react-dom";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { TimerArc } from "../../components/TimerArc";
import { GAME_BY_ID } from "../../games/registry";
import { ASKS } from "../../data/straightfaceAsks";
import { gsap, reduced } from "../../lib/anim";
import { haptic, sfx } from "../../lib/sfx";
import { Tick } from "../../lib/tick";
import { mulberry32 } from "../../shared/straightface/rng";
import { useStore } from "../../store";
import { prop } from "../../ui/props";
import { useSay } from "./say";
import { cue } from "./sounds";
import { S } from "./text";
import { THING } from "./things";
import { Worn, type Who } from "./who";
import { Words } from "./Words";
import "./stage.css";

const vars = (v: Record<string, string | number>) => v as CSSProperties;

/* ---------- the lectern ---------- */

/**
 * Whoever is explaining, behind the lectern under one lamp. The seconds run in its gold ring; at nought the
 * ring flashes and nobody is cut off. `nth`: which of how many.
 */
export function Lectern({ who, person, seconds, resetKey, endsAt, offset, tagged = false, line, name, quiet = false }: { who: Who; /** them in person, in place of a face (the big screen) */ person?: ReactNode; seconds: number; resetKey: string | number; endsAt?: number; offset?: number; tagged?: boolean; line?: ReactNode; /** what stands under it in place of their name */ name?: ReactNode; quiet?: boolean }) {
  const [over, setOver] = useState(false);
  const up = useRef<HTMLDivElement>(null);
  useEffect(() => setOver(false), [resetKey]);
  // each one steps up from below the edge
  useLayoutEffect(() => {
    if (reduced() || !up.current) return;
    const tw = gsap.fromTo(up.current, { yPercent: 70, rotate: -8 }, { yPercent: 0, rotate: 0, duration: 0.6, ease: "back.out(1.7)" });
    return () => {
      tw.progress(1);
      tw.kill();
    };
  }, [who.id]);
  return (
    <div className="lect side-picture" style={vars({ "--lc": who.color })}>
      <span className="lect-lamp" aria-hidden="true" />
      <div className="lect-set">
        <div className="lect-up" ref={up}>
          {person ? <span className={`lect-person ${who.drawn ? "is-drawn" : ""}`}>{person}</span> : <Worn who={who} size={112} tagged={tagged} />}
        </div>
        <img className="lect-art" src={THING.lectern} alt="" draggable={false} />
        <div className={`lect-ring ${over ? "is-over" : ""}`}>
          <TimerArc seconds={seconds} running={!over} resetKey={resetKey} size={92} endsAt={endsAt} offset={offset} ticking={!quiet} onEnd={() => setOver(true)} />
        </div>
      </div>
      <p className="lect-name" key={who.id}>
        <strong>{name ?? who.name}</strong>
        {line && <span>{line}</span>}
      </p>
    </div>
  );
}

/* ---------- the judge's questions ---------- */

/** One question at a time off the judge's pile: tap it, or throw it aside, for the next. */
export function AskCard({ seed }: { seed: number }) {
  const say = useSay();
  const { lang } = useStore();
  const pile = useMemo(() => mulberry32((seed * 2654435761) >>> 0).shuffle(ASKS), [seed]);
  const [at, setAt] = useState(0);
  const [way, setWay] = useState(1);
  const next = (dir = 1) => {
    setWay(dir);
    setAt((n) => n + 1);
    cue.ask();
    haptic(6);
  };
  const thrown = (_: unknown, i: PanInfo) => {
    if (Math.abs(i.offset.x) > 70 || Math.abs(i.velocity.x) > 420) next(i.offset.x < 0 ? -1 : 1);
  };
  const q = pile[at % pile.length];
  return (
    <div className="ask">
      <span className="ask-under" aria-hidden="true" />
      <AnimatePresence initial={false} mode="popLayout" custom={way}>
        <motion.button
          key={at}
          type="button"
          className="ask-card"
          onClick={() => next(1)}
          drag="x"
          dragConstraints={{ left: 0, right: 0 }}
          dragElastic={0.75}
          onDragEnd={thrown}
          whileDrag={{ rotate: 2 }}
          custom={way}
          variants={{
            in: { opacity: 0, scale: 0.94, y: 8 },
            on: { opacity: 1, scale: 1, y: 0, x: 0, rotate: 0 },
            out: (d: number) => ({ opacity: 0, x: d * 220, rotate: d * 9, transition: { duration: 0.2, ease: "easeIn" } }),
          }}
          initial="in"
          animate="on"
          exit="out"
          transition={{ type: "spring", stiffness: 420, damping: 32 }}
          aria-label={`${say(S.askLead)}${q[lang]} ${say(S.askAnother)}`}
        >
          <small>{say(S.askLead)}</small>
          <span>
            <Words>{q[lang]}</Words>
          </span>
          <RefreshCw className="ask-more" size={18} aria-hidden="true" />
          <Tick />
        </motion.button>
      </AnimatePresence>
    </div>
  );
}

/* ---------- the faces under the stage, and the one tag ---------- */

/**
 * Everyone who explains, in order, under the stage: who is up, who is done. For the judge the faces also
 * take the tag: drag the sticker onto one, or tap the sticker and then a face. For the audience a tap on a
 * face backs that one (`backing`; no `onPick` once it is done).
 */
export function Speakers({ people, at, tagged, onTag, backing }: { people: Who[]; at: number; tagged: string | null; onTag?: (id: string) => void; backing?: { picked: string | null; onPick?: (id: string) => void } }) {
  const say = useSay();
  const [picking, setPicking] = useState(false);
  const [over, setOver] = useState<string | null>(null);
  const row = useRef<HTMLOListElement>(null);
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const lean = useTransform(x, [-160, 0, 160], [18, -8, -30]);
  const dragged = useRef(false);
  const canTag = !!onTag && !tagged;
  useEffect(() => {
    if (!canTag) setPicking(false);
  }, [canTag]);

  const faceAt = (px: number, py: number) => {
    // the nearest face within reach of the finger: a thumb covers what it aims at
    let best: { id: string; d: number } | null = null;
    for (const el of row.current?.querySelectorAll<HTMLElement>("[data-who]") ?? []) {
      const r = el.getBoundingClientRect();
      const d = Math.hypot(px - (r.left + r.width / 2), py - (r.top + r.height / 2));
      if (d < 64 && (!best || d < best.d)) best = { id: el.dataset.who!, d };
    }
    return best?.id ?? null;
  };
  const home = () => {
    void animate(x, 0, { type: "spring", stiffness: 380, damping: 26 });
    void animate(y, 0, { type: "spring", stiffness: 380, damping: 26 });
  };
  const stick = (id: string) => {
    setPicking(false);
    setOver(null);
    cue.slap();
    haptic([14, 30, 10]);
    onTag?.(id);
  };

  return (
    <div style={vars({ "--n": people.length })} className={`speakers ${people.length > 4 ? "is-many" : ""} ${picking || backing?.onPick ? "is-picking" : ""} ${canTag ? "can-tag" : ""}`}>
      <ol ref={row}>
        {people.map((p, i) => {
          const state = i === at ? "is-now" : i < at ? "is-done" : "";
          const inner = (
            <>
              <Worn who={p} size={44} tagged={tagged === p.id} />
              <span className="speakers-name">{p.name}</span>
            </>
          );
          return (
            <li key={p.id} data-who={p.id} className={`${state} ${over === p.id ? "is-over" : ""} ${tagged === p.id ? "is-tagged" : ""} ${backing?.picked === p.id ? "is-backed" : ""}`}>
              {picking || backing?.onPick ? (
                <button type="button" onClick={() => (picking ? stick(p.id) : backing?.onPick?.(p.id))} aria-label={say(picking ? S.tagThis : S.backThis, { name: p.name })}>
                  {inner}
                </button>
              ) : (
                <span>{inner}</span>
              )}
            </li>
          );
        })}
      </ol>
      {canTag && (
        <motion.button
          type="button"
          className="tag-tool"
          aria-label={say(S.tag)}
          aria-pressed={picking}
          style={{ x, y, rotate: lean }}
          drag
          dragMomentum={false}
          whileDrag={{ scale: 1.18 }}
          whileTap={{ scale: 0.94 }}
          onDragStart={() => {
            dragged.current = true;
            setPicking(false);
            haptic(8);
            sfx.pop();
          }}
          // (by where the finger is on the screen: its place on the page is another matter in lib/ownScroll.ts)
          onDrag={(e) => {
            const id = faceAt((e as PointerEvent).clientX, (e as PointerEvent).clientY);
            setOver((was) => {
              if (id && id !== was) haptic(6);
              return id;
            });
          }}
          onDragEnd={(e) => {
            const id = faceAt((e as PointerEvent).clientX, (e as PointerEvent).clientY);
            setOver(null);
            window.setTimeout(() => (dragged.current = false), 60);
            if (id) stick(id);
            else home();
          }}
          onClick={() => {
            // (the click that ends a drag isn't a tap)
            if (dragged.current) return;
            sfx.tap();
            setPicking((v) => !v);
          }}
        >
          <img src={THING.suspect} alt="" draggable={false} />
        </motion.button>
      )}
      {onTag && <p className="speakers-hint">{tagged ? say(S.tagged, { name: people.find((p) => p.id === tagged)?.name ?? "" }) : picking ? say(S.tagPick) : say(S.tagHow)}</p>}
    </div>
  );
}

/** Over the whole screen, its buttons too (a phone's count-in and gavel; the big screen has its own frame). */
export function OverAll({ children }: { children: ReactNode }) {
  return createPortal(<div style={vars({ display: "contents", "--gel": GAME_BY_ID.straightface.gel })}>{children}</div>, document.body);
}

/* ---------- three, two, one: point ---------- */

/** Everyone points at once: gloves count it in, then come in from every side. `onDone` when the judge may decide. */
export function CountIn({ onDone }: { onDone: () => void }) {
  const say = useSay();
  const [n, setN] = useState(3);
  const done = useRef(onDone);
  done.current = onDone;
  useEffect(() => {
    cue.countIn(n);
    haptic(n ? 14 : [30, 40, 30]);
    const id = window.setTimeout(() => (n > 0 ? setN(n - 1) : done.current()), n > 0 ? 760 : 2600);
    return () => window.clearTimeout(id);
  }, [n]);
  return (
    <button type="button" className={`countin ${n ? "" : "is-go"}`} onClick={() => (n ? setN(0) : done.current())}>
      <span className="countin-lead">{say(S.pointLead)}</span>
      <span className="countin-stage" aria-live="assertive">
        {n > 0 ? (
          <img key={n} className="countin-hand" src={prop(`hand-${n}`)} alt={String(n)} draggable={false} />
        ) : (
          <>
            {/* (nobody straight from the side: a phone is narrow, and the word is wide) */}
            {[0, 46, 134, 180, 226, 314].map((a, i) => (
              <img key={a} className="countin-point" style={vars({ "--a": `${a}deg`, "--x": -Math.sin((a * Math.PI) / 180).toFixed(3), "--y": Math.cos((a * Math.PI) / 180).toFixed(3), "--i": i })} src={prop("hand-1")} alt="" draggable={false} />
            ))}
            <strong className="countin-go">{say(S.pointGo)}</strong>
          </>
        )}
      </span>
      <span className="countin-foot">{n ? "" : say(S.pointLook)}</span>
    </button>
  );
}

/* ---------- the gavel ---------- */

/** It comes down once, over the whole screen; `onHit` as it lands, `onDone` when it has been heard. */
export function GavelDown({ onHit, onDone, quiet = false }: { onHit?: () => void; onDone: () => void; quiet?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const fns = useRef({ onHit, onDone });
  fns.current = { onHit, onDone };
  useLayoutEffect(() => {
    const el = ref.current;
    const hit = () => {
      if (!quiet) cue.gavel();
      haptic([40, 30, 20]);
      fns.current.onHit?.();
    };
    if (!el || reduced()) {
      hit();
      const id = window.setTimeout(() => fns.current.onDone(), 500);
      return () => window.clearTimeout(id);
    }
    const q = gsap.utils.selector(el);
    const tl = gsap.timeline({ onComplete: () => fns.current.onDone() });
    tl.fromTo(el, { opacity: 0 }, { opacity: 1, duration: 0.14 }, 0)
      .fromTo(q(".gavel-block"), { y: 60, opacity: 0 }, { y: 0, opacity: 1, duration: 0.3, ease: "back.out(1.6)" }, 0.02)
      .fromTo(q(".gavel-art"), { rotate: 8, y: -20, opacity: 0 }, { rotate: 52, y: 0, opacity: 1, duration: 0.36, ease: "power2.out" }, 0.05)
      .to(q(".gavel-art"), { rotate: 0, duration: 0.13, ease: "power3.in" }, 0.5)
      .call(hit, [], 0.62)
      .fromTo(q(".gavel-flash"), { opacity: 0.9, scale: 0.3 }, { opacity: 0, scale: 2.4, duration: 0.55, ease: "power2.out", immediateRender: false }, 0.62)
      .fromTo(q(".gavel-set"), { y: 0 }, { keyframes: { y: [10, -6, 4, -2, 0] }, duration: 0.34, ease: "none" }, 0.62)
      .to(q(".gavel-art"), { rotate: 7, duration: 0.12, ease: "power1.out" }, 0.66)
      .to(q(".gavel-art"), { rotate: 0, duration: 0.14, ease: "power2.in" }, 0.78)
      .to(el, { opacity: 0, duration: 0.18 }, 1.12);
    return () => {
      tl.kill();
    };
  }, []);
  return (
    <div className="gavel" ref={ref} aria-hidden="true">
      <div className="gavel-set">
        <span className="gavel-flash" />
        <img className="gavel-block" src={THING.block} alt="" />
        <img className="gavel-art" src={THING.gavel} alt="" />
      </div>
    </div>
  );
}

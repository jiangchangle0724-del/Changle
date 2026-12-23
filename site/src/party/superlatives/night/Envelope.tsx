import { ChevronUp } from "lucide-react";
import { forwardRef, useCallback, useEffect, useImperativeHandle, useLayoutEffect, useRef, type PointerEvent as Touch, type ReactNode } from "react";
import { gsap, reduced } from "../../../lib/anim";
import { haptic } from "../../../lib/sfx";
import { feelOn, type Feel } from "../../../lib/tick";
import { piece } from "../art";
import { play, roll } from "../sounds";
import "./night.css";

/** the finger moves this far before the seal gives */
const CRACK = 8;
/** this much of the card out and it comes the rest of the way by itself */
const ENOUGH = 0.66;
/** or a flick this fast (px a second) */
const FLICK = 900;
/** the card held up to be read: this much larger than in its envelope, where there is room */
const CLOSE = 1.24;
/** for whoever only looks on, it stops this far out: its back would cover the title over it */
const FAR = 0.74;
/** a tick under the finger every so many px */
const TICK = 22;

export type EnvelopeHandle = {
  /** open it without a finger: the card comes up in three pulls, and out */
  open: () => void;
  /** where another phone's finger has the card (0 to 1), for a phone or a TV that only looks on */
  follow: (p: number) => void;
};

/**
 * The gold envelope, with a card in it to pull out by its edge: the wax gives, the flap goes up, and the
 * card is under the finger, up and down, for as long as they like to tease the table; the room darkens and
 * the drums come up with it. Far enough, or flicked, it comes out: the drums stop, the card stands there
 * `hold` ms, large, for whoever has it to read out loud, then it flies up out of the light and `onOut`
 * hears (the winner drops from where it went). Without an `onOut` it stays, to be read.
 *
 * `card` is what is printed on it: whoever may see it has the real thing, everyone else its back.
 */
export const Envelope = forwardRef<EnvelopeHandle, { card: ReactNode; hint?: string; label: string; held?: boolean; quiet?: boolean; hold?: number; onPull?: (p: number) => void; /** the seal gave; then, the card is all the way out */ onStep?: (step: "seal" | "card") => void; onOut?: () => void }>(function Envelope({ card, hint, label, held, quiet, hold = 1200, onPull, onStep, onOut }, handle) {
  const root = useRef<HTMLDivElement>(null);
  const slip = useRef<HTMLDivElement>(null);
  const flap = useRef<HTMLDivElement>(null);
  const dark = useRef<HTMLElement | null>(null);
  /** an iPhone's ticks under the finger (null: it isn't one) */
  const feel = useRef<Feel | null>(null);
  const at = useRef({ y: 0, p: 0, open: false, over: false, tick: 0 });
  const drag = useRef<{ id: number; from: number; y0: number; last: { t: number; y: number }[]; /** the card is under the finger (at once, when the seal is broken already) */ moved: boolean; /** the finger hasn't gone anywhere: a tap, so far */ still: boolean } | null>(null);
  const drums = useRef<ReturnType<typeof roll> | null>(null);
  const idle = useRef<gsap.core.Tween | gsap.core.Timeline | null>(null);
  const wait = useRef(0);
  const says = useRef({ onPull, onStep, onOut, hold });
  says.current = { onPull, onStep, onOut, hold };

  /** how far the card has to come, in px: its own height, less what stays in the pocket's mouth */
  const reach = () => (slip.current?.offsetHeight ?? 300) * 0.94;

  const put = useCallback(
    (y: number, tell = true) => {
      const s = at.current;
      const most = reach();
      s.y = Math.max(0, Math.min(most, y));
      s.p = s.y / most;
      if (slip.current) {
        slip.current.style.transform = `translate3d(0, ${-s.y}px, 0)`;
        slip.current.style.setProperty("--out", s.p.toFixed(3));
      }
      // (the room's own dark deepens with it; said to that one layer, so nothing else is worked out again)
      dark.current ??= root.current?.closest(".aw")?.querySelector<HTMLElement>(".aw-hush") ?? null;
      dark.current?.style.setProperty("--aw-hush", s.p.toFixed(3));
      drums.current?.set(s.p);
      const n = Math.floor(s.y / TICK);
      if (n !== s.tick) {
        s.tick = n;
        if (tell) {
          haptic(5);
          feel.current?.tick();
        }
        if (!quiet) play("paper");
      }
      if (tell) says.current.onPull?.(s.p);
    },
    [quiet],
  );

  /** the wax gives and the flap goes over; the drums start, silent */
  const crack = useCallback(() => {
    const s = at.current;
    if (s.open) return;
    s.open = true;
    idle.current?.kill();
    root.current?.classList.add("is-open");
    says.current.onStep?.("seal");
    if (!quiet) {
      play("seal");
      drums.current = roll();
    }
    haptic([12, 20, 18]);
    feel.current?.tick(2);
    const el = flap.current;
    if (!el) return;
    if (reduced()) {
      el.classList.add("is-back");
      gsap.set(el, { rotateX: 180 });
      return;
    }
    gsap.killTweensOf(el);
    gsap.to(el, {
      rotateX: 180,
      duration: 0.42,
      ease: "power2.inOut",
      onUpdate() {
        // past upright it is behind the card
        el.classList.toggle("is-back", Number(gsap.getProperty(el, "rotateX")) > 90);
      },
    });
  }, [quiet]);

  /** all of it out: a silence, the card up close to be read, and away */
  const show = useCallback(() => {
    drums.current?.stop();
    drums.current = null;
    says.current.onStep?.("card");
    if (!quiet) play("card");
    haptic([14, 30, 26]);
    if (!says.current.onOut) return;
    const done = () => says.current.onOut?.();
    const { hold: ms } = says.current;
    const el = slip.current;
    if (reduced() || !el) {
      wait.current = window.setTimeout(done, ms);
      return;
    }
    // it comes forward into the middle of the stage, as large as fits between the sign and the footlights
    const y = -at.current.y;
    const r = el.getBoundingClientRect();
    const sign = root.current?.closest(".aw")?.querySelector(".aw-sign")?.getBoundingClientRect();
    const top = (sign && sign.right > r.left && sign.left < r.right ? sign.bottom : 62) + 6;
    const foot = root.current?.querySelector(".aw-env-body")?.getBoundingClientRect().bottom ?? window.innerHeight;
    const scale = Math.max(0.9, Math.min(CLOSE, (foot - top) / r.height));
    const mid = y + (top + foot) / 2 - (r.top + r.height / 2);
    const tl = gsap.timeline({ onComplete: done });
    root.current?.classList.add("is-read");
    gsap.set(el, { y });
    tl.to(el, { y: mid, scale, duration: 0.46, ease: "back.out(1.6)" }, 0)
      // (the envelope has done its work)
      .to(root.current?.querySelectorAll(".aw-env-back, .aw-env-front, .aw-env-flap") ?? [], { y: 90, opacity: 0, duration: 0.26, ease: "power2.in" }, 0)
      .addLabel("away", ms / 1000)
      .to(el, { y: mid - window.innerHeight, rotate: 9, duration: 0.3, ease: "power2.in" }, "away");
    idle.current = tl;
  }, [quiet]);

  const out = useCallback(() => {
    const s = at.current;
    if (s.over) return;
    s.over = true;
    crack();
    drag.current = null;
    root.current?.classList.add("is-out");
    if (reduced()) {
      put(reach());
      show();
      return;
    }
    const v = { y: s.y };
    idle.current = gsap.to(v, { y: reach(), duration: Math.max(0.14, 0.3 * (1 - s.p)), ease: "power2.in", onUpdate: () => put(v.y), onComplete: show });
  }, [crack, put, show]);

  /** back into the envelope, as a spring takes it */
  const back = useCallback(
    (tell = true) => {
      const v = { y: at.current.y };
      const tween = gsap.to(v, { y: 0, duration: 0.5, ease: "back.out(1.3)", onUpdate: () => put(v.y, tell) });
      idle.current = tween;
    },
    [put],
  );

  const open = useCallback(() => {
    const s = at.current;
    if (s.over || drag.current) return;
    idle.current?.kill();
    crack();
    if (reduced()) {
      out();
      return;
    }
    const v = { y: s.y };
    const most = reach();
    const step = () => put(v.y);
    const tl = gsap.timeline({ onComplete: out });
    tl.to(v, { y: most * 0.24, duration: 0.42, ease: "power2.out", onUpdate: step }, 0.3)
      .to(v, { y: most * 0.17, duration: 0.24, ease: "sine.inOut", onUpdate: step })
      .to(v, { y: most * 0.5, duration: 0.5, ease: "power2.out", onUpdate: step }, "+=0.16")
      .to(v, { y: most * 0.42, duration: 0.22, ease: "sine.inOut", onUpdate: step })
      .to(v, { y: most * 0.62, duration: 0.24, ease: "power1.in", onUpdate: step }, "+=0.2");
    idle.current = tl;
  }, [crack, out, put]);

  useEffect(() => {
    const body = root.current?.querySelector<HTMLElement>(".aw-env-body");
    if (held || !body) return;
    const mine = (feel.current = feelOn(body));
    mine?.mode("drag");
    return () => {
      mine?.stop();
      feel.current = null;
    };
  }, [held]);

  // another phone's finger: glide to where it says, a dozen times a second
  const follow = useCallback(
    (p: number) => {
      if (at.current.over) return;
      if (p > 0.004) crack();
      idle.current?.kill();
      const v = { y: at.current.y };
      idle.current = gsap.to(v, { y: p * FAR * reach(), duration: reduced() ? 0 : 0.16, ease: "none", onUpdate: () => put(v.y, false) });
    },
    [crack, put],
  );
  useImperativeHandle(handle, () => ({ open, follow }), [open, follow]);

  // it drops in, turning, and settles; then, left alone, the card nudges up now and then
  useLayoutEffect(() => {
    const el = root.current;
    if (!el || reduced()) return;
    const tl = gsap.timeline().fromTo(el.querySelector(".aw-env-body"), { yPercent: -120, rotate: -16, scale: 0.7, opacity: 0 }, { yPercent: 0, rotate: 0, scale: 1, opacity: 1, duration: 0.7, ease: "back.out(1.3)", clearProps: "transform,opacity" });
    return () => {
      tl.progress(1, true);
      tl.kill();
    };
  }, []);
  useEffect(() => {
    if (held || reduced()) return;
    const id = window.setInterval(() => {
      const s = at.current;
      if (s.open || drag.current) return;
      const seal = root.current?.querySelector(".aw-env-body");
      if (seal) gsap.fromTo(seal, { rotate: 0 }, { keyframes: { rotate: [0, -1.6, 1.6, -1, 0], y: [0, -7, 0, -3, 0] }, duration: 0.62, ease: "none", overwrite: "auto" });
    }, 3600);
    return () => window.clearInterval(id);
  }, [held]);
  useEffect(
    () => () => {
      window.clearTimeout(wait.current);
      idle.current?.kill();
      drums.current?.stop();
      dark.current?.style.removeProperty("--aw-hush");
    },
    [],
  );

  const down = (e: Touch<HTMLDivElement>) => {
    if (held || drag.current) return;
    if (at.current.over) {
      // it has been read: a tap sends it on its way
      if (idle.current instanceof gsap.core.Timeline && idle.current.time() > 0.4) idle.current.play("away");
      return;
    }
    idle.current?.kill();
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { id: e.pointerId, from: e.clientY, y0: at.current.y, last: [{ t: e.timeStamp, y: e.clientY }], moved: at.current.open, still: true };
  };
  const move = (e: Touch<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    d.last.push({ t: e.timeStamp, y: e.clientY });
    if (d.last.length > 6) d.last.shift();
    let up = d.from - e.clientY;
    if (Math.abs(up) >= CRACK) d.still = false;
    if (!d.moved) {
      if (up < CRACK) return;
      d.moved = true;
      d.from = e.clientY;
      up = 0;
      crack();
    }
    put(d.y0 + up);
  };
  const up = (e: Touch<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    drag.current = null;
    if (d.still || !d.moved) {
      // a tap: it opens by itself (its seal broken or not: whoever teased the table and let go may tap, too)
      if (e.type !== "pointercancel") open();
      else if (d.moved) back();
      return;
    }
    const a = d.last[0];
    const speed = e.timeStamp - a.t > 0 && e.timeStamp - d.last[d.last.length - 1].t < 80 ? ((a.y - e.clientY) / (e.timeStamp - a.t)) * 1000 : 0;
    if (at.current.p >= ENOUGH || (speed > FLICK && at.current.p > 0.12)) out();
    else back();
  };

  return (
    <div className={`aw-env ${held ? "is-held" : ""}`} ref={root}>
      <div className="aw-env-body" role={held ? "img" : undefined} aria-label={label} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
        <img className="aw-env-back" src={piece("env-back")} alt="" draggable={false} />
        <div className="aw-env-flap" ref={flap} aria-hidden="true">
          <img className="is-out" src={piece("flap-out")} alt="" draggable={false} />
          <img className="is-in" src={piece("flap-in")} alt="" draggable={false} />
          <img className="aw-env-seal" src={piece("seal")} alt="" draggable={false} />
        </div>
        <div className="aw-env-mouth">
          <div className="aw-slip" ref={slip}>
            {card}
          </div>
        </div>
        <img className="aw-env-front" src={piece("env-front")} alt="" draggable={false} />
      </div>
      {hint && (
        <p className="aw-env-hint" aria-hidden="true">
          <ChevronUp size={20} strokeWidth={3} />
          {hint}
        </p>
      )}
    </div>
  );
});

/** The card as everyone but whoever holds it sees it: its back. */
export function SlipBack() {
  return (
    <div className="aw-slip-back" aria-hidden="true">
      <img src={piece("seal")} alt="" draggable={false} />
    </div>
  );
}

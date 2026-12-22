/**
 * 甩表情 (Dec 21): a face on a pad, flicked up off the top of the phone, onto the TV, from where it left
 * and as hard as it was thrown (a tap throws one too). The ring round the pad is the whole table's
 * meter; full, 全场沸腾. While someone sings, what's thrown is their applause. The finger moves the face
 * itself, one to one; let go, it flies on at the finger's speed. With reduced motion it only fades.
 */
import { ChevronsUp, Mic } from "lucide-react";
import { useEffect, useRef, useState, type PointerEvent } from "react";
import { haptic } from "../../../lib/sfx";
import { art } from "../../../lib/art";
import { TOSS, TOSS_FACES } from "../../../shared/dj/boil";
import type { DjView } from "../../../shared/protocol";
import type { MeterNow } from "../meter";
import { BigToy, Toy } from "../toys";
import type { G } from "./ask";

const RING = 2 * Math.PI * 82;
/** throws this close together count up together */
const RUN_MS = 1000;

export function TossPad({ v, g, zh, nameOf, me, meter, others }: { v: DjView; g: G; zh: boolean; nameOf: (pid: string) => string; me: string; meter: MeterNow; others: { id: number; name: string; k: number; n: number }[] }) {
  const [k, setK] = useState(0);
  const [run, setRun] = useState(0);
  const face = useRef<HTMLSpanElement>(null);
  const pad = useRef<HTMLDivElement>(null);
  const sky = useRef<HTMLDivElement>(null);
  const ring = useRef<SVGCircleElement>(null);
  const pct = useRef<HTMLSpanElement>(null);
  const drag = useRef<{ id: number; x: number; y: number; dx: number; dy: number; trail: { x: number; y: number; t: number }[] } | null>(null);
  const calm = useRef(false);
  useEffect(() => {
    calm.current = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }, []);

  // the meter's ring, moved by itself
  useEffect(() => {
    let raf = 0;
    let shown = 0;
    let said = "";
    const step = () => {
      const rest = meter.rest();
      const to = meter.boiling() ? 1 : rest ? 0 : meter.level();
      shown += (to - shown) * 0.18;
      if (ring.current) ring.current.style.strokeDashoffset = String(RING * (1 - shown));
      const text = meter.boiling() ? (zh ? "全场沸腾！" : "On fire!") : rest ? (zh ? "歇一下，马上再来" : "Catch your breath") : shown < 0.02 ? (zh ? "一起甩，甩满就沸腾" : "Throw together to fill it") : zh ? `全场热度 ${Math.round(shown * 100)}%` : `Room heat ${Math.round(shown * 100)}%`;
      if (text !== said && pct.current) pct.current.textContent = said = text;
      pad.current?.classList.toggle("is-hot", shown > 0.6);
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [meter, zh]);

  // throws gathered, said a few times a second
  const waiting = useRef<{ k: number; n: number; px: number; v: number } | null>(null);
  const timer = useRef(0);
  const flush = () => {
    const w = waiting.current;
    waiting.current = null;
    if (!w) {
      timer.current = 0;
      return;
    }
    g("toss", w);
    timer.current = window.setTimeout(flush, TOSS.gapMs);
  };
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const send = (px: number, power: number) => {
    const w = waiting.current;
    if (w && w.k === k) waiting.current = { k, n: Math.min(TOSS.most, w.n + 1), px, v: Math.max(w.v, power) };
    else waiting.current = { k, n: 1, px, v: power };
    if (!timer.current) flush();
  };
  const runTimer = useRef(0);
  const count = () => {
    setRun((n) => n + 1);
    window.clearTimeout(runTimer.current);
    runTimer.current = window.setTimeout(() => setRun(0), RUN_MS);
  };

  /** One face leaves the pad from (dx, dy), at (vx, vy) px a ms, and flies off the top. */
  const launch = (dx: number, dy: number, vx: number, vy: number) => {
    const box = sky.current;
    const from = face.current;
    if (!box || !from) return;
    const area = box.getBoundingClientRect();
    const at = from.parentElement!.getBoundingClientRect();
    const x0 = at.left + at.width / 2 - area.left + dx;
    const y0 = at.top + at.height / 2 - area.top + dy;
    const up = Math.min(-0.9, Math.max(-3.4, vy));
    const ms = Math.min(620, Math.max(240, (y0 + 140) / -up));
    const c = document.createElement("img");
    c.className = "djr-toss-fly";
    c.src = art("thumb", TOSS_FACES[k].toy);
    c.alt = "";
    c.style.left = `${x0}px`;
    c.style.top = `${y0}px`;
    box.append(c);
    while (box.childElementCount > 14) box.firstElementChild?.remove();
    const far = calm.current ? 0 : -(y0 + 140);
    const side = calm.current ? 0 : vx * ms * 0.8;
    const turn = vx * 60 + (Math.random() - 0.5) * 50;
    c.animate(
      [
        { transform: "translate(-50%,-50%) scale(1)", opacity: 1 },
        { transform: `translate(calc(-50% + ${side}px), calc(-50% + ${far}px)) scale(${calm.current ? 1 : 0.72}) rotate(${turn}deg)`, opacity: calm.current ? 0 : 0.9 },
      ],
      { duration: ms, easing: "cubic-bezier(0.25,0.6,0.55,1)" },
    ).onfinish = () => c.remove();
    // the next one, up on the pad at once
    from.style.transition = "none";
    from.style.transform = "";
    if (!calm.current) from.animate([{ transform: "translateY(26px) scale(0.3)", opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 170, easing: "cubic-bezier(0.34,1.56,0.64,1)" });
    haptic(10);
    count();
    const width = Math.max(1, area.width);
    send(Math.min(1, Math.max(0, (x0 + side * 0.6) / width)), Math.min(1, Math.max(0.15, (-vy - 0.3) / 2.4)));
  };

  const down = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button || drag.current) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0, trail: [{ x: e.clientX, y: e.clientY, t: e.timeStamp }] };
    if (face.current) {
      face.current.style.transition = "none";
      face.current.style.transform = "scale(0.92)";
    }
  };
  const move = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || e.pointerId !== d.id) return;
    d.dx = e.clientX - d.x;
    d.dy = e.clientY - d.y;
    d.trail = [...d.trail.filter((p) => e.timeStamp - p.t < 80), { x: e.clientX, y: e.clientY, t: e.timeStamp }];
    // (down and past the pad's sides it gives less and less)
    const y = d.dy > 0 ? d.dy * 0.35 : d.dy;
    if (face.current) face.current.style.transform = `translate(${d.dx}px, ${y}px) scale(1.06)`;
  };
  const up = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || e.pointerId !== d.id) return;
    drag.current = null;
    const a = d.trail[0];
    const dt = Math.max(1, e.timeStamp - a.t);
    const vx = (e.clientX - a.x) / dt;
    const vy = (e.clientY - a.y) / dt;
    const still = Math.hypot(d.dx, d.dy) < 10;
    if (e.type !== "pointercancel" && (still || vy < -0.35 || d.dy < -80)) {
      if (still) launch(0, 0, (Math.random() - 0.5) * 0.5, -1.5);
      else launch(d.dx, d.dy, Math.max(-1.6, Math.min(1.6, vx)), Math.min(vy, -0.6));
      return;
    }
    if (face.current) {
      face.current.style.transition = "transform 320ms cubic-bezier(0.34,1.56,0.64,1)";
      face.current.style.transform = "";
    }
  };

  const singer = v.deck.song?.sing && !v.deck.paused ? v.deck.song : null;
  const singing = singer?.by === me;
  return (
    <section className="djr-toss" aria-label={zh ? "甩表情上电视" : "Throw faces onto the TV"}>
      <div ref={sky} className="djr-toss-sky" aria-hidden="true" />
      <p className="djr-toss-head">
        {singer ? (
          <>
            <Mic size={18} aria-hidden="true" />
            {singing ? (zh ? "你在唱！歌词在电视上" : "You're on! The lyrics are on the TV") : zh ? `${nameOf(singer.by)} 在唱，甩给 TA` : `${nameOf(singer.by)} is singing: cheer them on`}
            {(singer.cheers ?? 0) > 0 && (
              <b className="tabular">
                <Toy name="clap" /> {singer.cheers}
              </b>
            )}
          </>
        ) : (
          <>
            <ChevronsUp size={20} aria-hidden="true" />
            {zh ? "往上甩，飞到电视上" : "Flick it up, onto the TV"}
          </>
        )}
      </p>
      <div ref={pad} className="djr-pad" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
        <svg viewBox="0 0 180 180" className="djr-pad-ring" aria-hidden="true">
          <circle cx="90" cy="90" r="82" />
          <circle ref={ring} cx="90" cy="90" r="82" strokeDasharray={RING} strokeDashoffset={RING} />
        </svg>
        <button type="button" className="djr-pad-face" aria-label={zh ? `甩一个${TOSS_FACES[k].zh}` : `Throw ${TOSS_FACES[k].en}`} onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), launch(0, 0, 0, -1.5))}>
          <span ref={face} key={k}>
            <BigToy name={TOSS_FACES[k].toy} />
          </span>
        </button>
        {run > 2 && (
          <span key={run} className="djr-pad-run tabular" aria-hidden="true">
            ×{run}
          </span>
        )}
      </div>
      <span ref={pct} className="djr-toss-heat tabular" />
      <div className="djr-faces" role="group" aria-label={zh ? "选一个表情" : "Pick a face"}>
        {TOSS_FACES.map((f, i) => (
          <button key={f.toy} type="button" aria-pressed={k === i} aria-label={zh ? f.zh : f.en} onClick={() => { haptic(6); setK(i); }}>
            <Toy name={f.toy} />
          </button>
        ))}
      </div>
      <p className="djr-toss-others" aria-live="off">
        {others.map((o) => (
          <span key={o.id}>
            {o.name} {TOSS_FACES[o.k] && <Toy name={TOSS_FACES[o.k].toy} />}
            {o.n > 1 ? `×${o.n}` : ""}
          </span>
        ))}
      </p>
    </section>
  );
}

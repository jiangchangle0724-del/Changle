/**
 * 甩表情 and 全场沸腾 on the big screen (Dec 21): the faces the phones flick are thrown up by their
 * owner's own 团子 (which jumps), to the side they were flicked and as high as they were thrown hard,
 * turn over at the top and fall away, all on one canvas. With the video over the whole TV they come up
 * from the bottom edge, from where across the phone they left, their owner's name with the first of a
 * handful. The strip of light along the stage fills with everyone's throws; full, the whole stage goes
 * off. With reduced motion nothing flies: the faces come up faded, the strip still fills.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { art } from "../../../lib/art";
import { confetti } from "../../../lib/confetti";
import { BOIL, TOSS_FACES } from "../../../shared/dj/boil";
import type { DjView } from "../../../shared/protocol";
import { useMeter } from "../meter";

/** The canvas's size in the stage's own pixels (tv/Frame scales it to the screen): the whole screen's, past the stage's edges where it goes on (an iPad). */
const sizeOf = (c: HTMLCanvasElement | null) => ({ W: c?.offsetWidth || 1600, H: c?.offsetHeight || 900 });
/** faces in the air at most: the oldest go first */
const MOST = 90;
/** a face's picture as it's kept, in pixels */
const FACE = 224;
const G = 1500;

/** Where the top of someone's 团子 is on the canvas (null: not on the floor). */
function headAt(stage: HTMLCanvasElement | null, pid: string): { x: number; y: number } | null {
  const root = stage?.parentElement;
  if (!stage || !root) return null;
  const who = CSS.escape(pid);
  const el = root.querySelector<HTMLElement>(`[data-tag="${who}"] .tvx-over`) ?? root.querySelector<HTMLElement>(`.dj-floor [data-dancer="${who}"]`);
  if (!el) return null;
  const s = stage.getBoundingClientRect();
  const b = el.getBoundingClientRect();
  const k = s.width / sizeOf(stage).W || 1;
  return { x: (b.left + b.width / 2 - s.left) / k, y: (b.top - s.top) / k };
}

type Bit = { k: number; x: number; y: number; vx: number; vy: number; size: number; turn: number; spin: number; at: number; life: number; name?: string };

export function TossLayer({ v, zh, nameOf, fires, light, covered, onBoil }: { v: DjView; zh: boolean; nameOf: (pid: string) => string; fires: React.RefObject<Map<string, number>>; light: boolean; covered: boolean; onBoil: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const bits = useRef<Bit[]>([]);
  const raf = useRef(0);
  const sprites = useRef<HTMLCanvasElement[]>([]);
  const calm = useRef(false);
  const said = useRef(new Map<string, number>());
  const strip = useRef<HTMLSpanElement>(null);
  const word = useRef<HTMLSpanElement>(null);
  const heat = useRef<HTMLDivElement>(null);
  const wide = useRef(covered);
  wide.current = covered;

  useEffect(() => {
    calm.current = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // each face kept at the size it's shown: a picture scaled anew ninety times a frame is slow
    sprites.current = TOSS_FACES.map((f) => {
      const c = document.createElement("canvas");
      c.width = c.height = FACE;
      const im = new Image();
      im.onload = () => {
        const x = c.getContext("2d")!;
        x.imageSmoothingQuality = "high";
        x.drawImage(im, 0, 0, FACE, FACE);
      };
      im.src = art("thumb", f.toy);
      return c;
    });
    return () => cancelAnimationFrame(raf.current);
  }, []);

  const draw = useCallback(() => {
    const c = canvas.current;
    const x = c?.getContext("2d");
    if (!c || !x) return;
    const { W, H } = sizeOf(c);
    const k = light ? 0.5 : 1;
    if (c.width !== Math.round(W * k) || c.height !== Math.round(H * k)) Object.assign(c, { width: Math.round(W * k), height: Math.round(H * k) });
    let last = performance.now();
    const frame = (t: number) => {
      const dt = Math.min(0.05, (t - last) / 1000);
      last = t;
      x.setTransform(1, 0, 0, 1, 0, 0);
      x.clearRect(0, 0, c.width, c.height);
      const next: Bit[] = [];
      for (const b of bits.current) {
        const age = (t - b.at) / 1000;
        if (age < 0) {
          next.push(b);
          continue;
        }
        if (age > b.life || b.y > H + 120) continue;
        if (!calm.current) {
          b.vy += G * dt;
          b.x += b.vx * dt;
          b.y += b.vy * dt;
          b.turn += b.spin * dt;
        }
        const fade = Math.min(1, (b.life - age) / 0.45, calm.current ? age / 0.25 : 1);
        const s = (b.size / FACE) * Math.min(1, 0.55 + age * 2.4);
        x.globalAlpha = Math.max(0, fade);
        x.setTransform(k * s * Math.cos(b.turn), k * s * Math.sin(b.turn), -k * s * Math.sin(b.turn), k * s * Math.cos(b.turn), k * b.x, k * b.y);
        x.drawImage(sprites.current[b.k], -FACE / 2, -FACE / 2);
        if (b.name) {
          x.setTransform(k, 0, 0, k, k * b.x, k * (b.y + b.size * 0.56));
          x.font = '800 22px "Figtree Variable","PingFang SC","Noto Sans SC",sans-serif';
          x.textAlign = "center";
          x.lineWidth = 5;
          x.strokeStyle = "rgba(7,4,12,.75)";
          x.strokeText(b.name, 0, 0);
          x.fillStyle = "#f5f4fd";
          x.fillText(b.name, 0, 0);
        }
        next.push(b);
      }
      x.globalAlpha = 1;
      bits.current = next;
      if (next.length) raf.current = requestAnimationFrame(frame);
      else raf.current = 0;
    };
    raf.current = requestAnimationFrame(frame);
  }, [light]);

  const [boil, setBoil] = useState(0);
  const paper = useRef<HTMLCanvasElement>(null);
  const up = useRef(onBoil);
  up.current = onBoil;
  const meter = useMeter(
    v,
    useCallback(
      (e: { pid: string; k: number; n: number; px: number; v: number }) => {
        const t = performance.now();
        fires.current?.set(e.pid, t);
        const lately = t - (said.current.get(e.pid) ?? -1e9) < 2500;
        said.current.set(e.pid, t);
        const from = wide.current ? null : headAt(canvas.current, e.pid);
        const { W, H } = sizeOf(canvas.current);
        for (let i = 0; i < e.n; i++) {
          const hard = e.v * (0.85 + Math.random() * 0.3);
          // (its owner's head, up to between a third and most of the way to the top; or the bottom edge)
          const rise = from ? 200 + 420 * hard : 330 + 460 * hard;
          const x = from ? from.x + (Math.random() - 0.5) * 40 : 90 + e.px * (W - 180) + (Math.random() - 0.5) * 130;
          const y = from ? from.y : H + 60;
          bits.current.push({
            k: e.k,
            x,
            y: calm.current ? y - 90 - Math.random() * 160 : y,
            vx: from ? (e.px - 0.5) * 760 + (Math.random() - 0.5) * 240 : (Math.random() - 0.5) * 260 + (W / 2 - x) * 0.12,
            vy: -Math.sqrt(2 * G * rise),
            // (a toy stands in the middle of its picture, with room round it)
            size: 130 + Math.random() * 56,
            turn: (Math.random() - 0.5) * 0.5,
            spin: (Math.random() - 0.5) * 5,
            at: t + 110 + i * 80,
            life: calm.current ? 1.4 : 2.2,
            ...(i === 0 && !lately && !from ? { name: nameOf(e.pid) } : {}),
          });
        }
        if (bits.current.length > MOST) bits.current = bits.current.slice(-MOST);
        if (!raf.current) draw();
      },
      [draw, fires, nameOf],
    ),
    useCallback(() => {
      setBoil((n) => n + 1);
      up.current();
    }, []),
  );

  // the strip along the stage, from the middle out, and how full it is, in words
  useEffect(() => {
    let f = 0;
    let shown = 0;
    let text = "";
    const step = () => {
      const to = meter.boiling() ? 1 : meter.level();
      shown += (to - shown) * 0.12;
      if (strip.current) strip.current.style.transform = `scaleX(${shown.toFixed(3)})`;
      const pct = `${Math.round(shown * 100)}%`;
      if (pct !== text && word.current) word.current.textContent = text = pct;
      heat.current?.classList.toggle("is-on", shown > 0.06 && !meter.boiling());
      heat.current?.classList.toggle("is-hot", shown > 0.6);
      f = requestAnimationFrame(step);
    };
    f = requestAnimationFrame(step);
    return () => cancelAnimationFrame(f);
  }, [meter]);

  useEffect(() => {
    if (!boil) return;
    const end = window.setTimeout(() => setBoil(0), BOIL.showMs);
    const shots: number[] = [];
    if (!calm.current)
      for (let i = 0; i < 5; i++)
        shots.push(
          window.setTimeout(() => {
            const n = light ? 60 : 130;
            confetti(paper.current, { x: 0.06, y: 0.95, count: n, angle: -64, spread: 34, power: 26 });
            confetti(paper.current, { x: 0.94, y: 0.95, count: n, angle: -116, spread: 34, power: 26 });
          }, i * 950),
        );
    return () => {
      window.clearTimeout(end);
      shots.forEach((s) => window.clearTimeout(s));
    };
  }, [boil, light]);

  return (
    <>
      <div className="tvx-edge" aria-hidden="true">
        <span ref={strip} />
      </div>
      <div ref={heat} className="tvx-heat" aria-hidden="true">
        <small>{zh ? "全场热度" : "Room heat"}</small>
        <span ref={word} className="tabular" />
      </div>
      <canvas ref={canvas} className="tvx-toss" aria-hidden="true" />
      <canvas ref={paper} className="tvx-paper" aria-hidden="true" />
      {boil > 0 && (
        <div key={boil} className={`tvx-boil${zh ? "" : " is-en"}`} role="status" aria-label={zh ? "全场沸腾！" : "The room's on fire!"}>
          {Array.from(zh ? "全场沸腾！" : "ROOM ON FIRE!").map((c, i) => (
            <span key={i} style={{ ["--i" as string]: i }} aria-hidden="true">
              {c === " " ? " " : c}
            </span>
          ))}
        </div>
      )}
    </>
  );
}

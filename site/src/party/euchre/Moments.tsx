import { useLayoutEffect, useRef, type CSSProperties } from "react";
import { reduced } from "../../lib/motion";
import type { ESuit } from "../../shared/protocol";
import { suitPic } from "./art";
import { seen, type Layout } from "./space";

/** Words centred by eye: the blank that a Chinese "！" keeps after itself doesn't count. */
export const Trim = ({ text }: { text: string }) =>
  text.endsWith("！") ? (
    <span className="eu-trim">
      {text.slice(0, -1)}
      <i className="eu-bang">！</i>
    </span>
  ) : (
    <>{text}</>
  );

/** Trump is named: the suit drops onto the middle of the table, the table's lamps run round, and it goes to its coin. */
export function Named({ L, suit, title, who, alone }: { L: Layout; suit: ESuit; title: string; who: string; alone: string | null }) {
  return (
    <div className={`eu-named ${suit === "H" || suit === "D" ? "is-red" : "is-ink"} ${alone ? "is-alone" : ""}`} style={{ left: L.cx, top: L.cy - L.R * 0.06, ["--r" as string]: `${L.R}px` } as CSSProperties} aria-hidden="true">
      <img src={suitPic(suit)} alt="" draggable={false} />
      <strong>{title}</strong>
      <span>{who}</span>
      {alone && (
        <em>
          <Trim text={alone} />
        </em>
      )}
    </div>
  );
}

/** The big words, on one line: as large as `size`, or as much smaller as it takes to keep within `room` (English runs longer). */
export function Big({ text, size, room }: { text: string; size: number; room: number }) {
  const el = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const e = el.current!;
    e.style.fontSize = `${size}px`;
    if (e.offsetWidth > room) e.style.fontSize = `${(size * room) / e.offsetWidth}px`;
  }, [text, size, room]);
  return (
    <strong ref={el}>
      <Trim text={text} />
    </strong>
  );
}

export type End = { title: string; why: string; points: string; tone: "good" | "bad" | "plain"; big: boolean };

/** A hand is over: whose it was and why, on the cloth the cards have just left. */
export function HandEnd({ L, end }: { L: Layout; end: End }) {
  return (
    <div className={`eu-end is-${end.tone}`} style={{ left: L.cx, top: L.cy - L.R * 0.05, ["--r" as string]: `${L.R}px` } as CSSProperties}>
      <Big text={end.title} size={L.R * (end.big ? 0.32 : 0.3)} room={L.R * 1.62} />
      <span className="eu-end-points tabular">{end.points}</span>
      <p>{end.why}</p>
    </div>
  );
}

/** Points leave the middle of the table as lights and land on the scoreboard's lamps, one after another. */
export function flyPoints(layer: HTMLElement, from: { x: number; y: number }, lamps: (Element | null)[], side: "us" | "them", land: (k: number) => void): () => void {
  if (reduced()) {
    lamps.forEach((_, k) => land(k));
    return () => {};
  }
  const box = layer.getBoundingClientRect();
  // (a big screen's stage is drawn at 1600 wide and scaled to the TV)
  const k = box.width / (layer.offsetWidth || box.width) || 1;
  const orbs: HTMLElement[] = [];
  const timers: number[] = [];
  lamps.forEach((lamp, i) => {
    const wait = i * 230;
    const ms = 620;
    timers.push(window.setTimeout(() => land(i), wait + ms));
    if (!lamp) return;
    const r = lamp.getBoundingClientRect();
    const to = { x: (r.left + r.width / 2 - box.left) / k, y: (r.top + r.height / 2 - box.top) / k };
    // across and down are two moves at two paces, so it goes over in an arc
    const orb = document.createElement("i");
    orb.className = `eu-orb is-${side}`;
    const inner = document.createElement("i");
    orb.appendChild(inner);
    layer.appendChild(orb);
    orbs.push(orb);
    const o = { duration: ms, delay: wait, fill: "both" as const };
    orb.animate([{ transform: `translateX(${from.x}px)` }, { transform: `translateX(${to.x}px)` }], { ...o, easing: "cubic-bezier(0.5, 0, 0.8, 0.6)" });
    inner.animate(
      [
        { transform: `translateY(${from.y}px) scale(0.3)`, opacity: 0 },
        { transform: `translateY(${from.y - 26}px) scale(1.25)`, opacity: 1, offset: 0.25 },
        { transform: `translateY(${to.y}px) scale(0.7)`, opacity: 1 },
      ],
      { ...o, easing: "cubic-bezier(0.3, 0, 0.3, 1)" },
    );
    timers.push(window.setTimeout(() => orb.remove(), wait + ms + 30));
  });
  return () => {
    timers.forEach((t) => window.clearTimeout(t));
    orbs.forEach((o) => o.remove());
  };
}

/** A card thrown down hard: a ring runs out over the cloth, lint jumps, and the whole table gets a knock. */
export function slam(layer: HTMLElement, shaken: (HTMLElement | null)[], L: Layout, at: { u: number; v: number }, hit: number) {
  if (reduced()) return;
  const p = seen(at.u, at.v, 0, L.R);
  const x = L.cx + p.x;
  const y = L.cy + p.y;
  const ring = document.createElement("i");
  ring.className = "eu-ring";
  ring.style.left = `${x}px`;
  ring.style.top = `${y}px`;
  layer.appendChild(ring);
  const size = L.R * (0.9 + hit * 1.1);
  ring.style.width = ring.style.height = `${size}px`;
  ring.animate(
    [
      { transform: "translate(-50%, -50%) scale(0.3, 0.23)", opacity: 1 },
      { transform: "translate(-50%, -50%) scale(0.8, 0.613)", opacity: 0.6, offset: 0.4 },
      { transform: "translate(-50%, -50%) scale(1, 0.766)", opacity: 0 },
    ],
    { duration: 520, easing: "cubic-bezier(0.16, 1, 0.3, 1)", fill: "both" },
  ).onfinish = () => ring.remove();
  const bits = Math.round(5 + hit * 9);
  for (let i = 0; i < bits; i++) {
    const a = (i / bits) * Math.PI * 2 + Math.random() * 0.5;
    const far = L.R * (0.28 + Math.random() * 0.4 * (0.5 + hit));
    const bit = document.createElement("i");
    bit.className = "eu-lint";
    bit.style.left = `${x}px`;
    bit.style.top = `${y}px`;
    layer.appendChild(bit);
    const up = L.R * (0.1 + Math.random() * 0.22 * (0.4 + hit));
    bit.animate(
      [
        { transform: "translate(-50%, -50%) scale(1)", opacity: 0.95 },
        { transform: `translate(calc(-50% + ${Math.cos(a) * far * 0.6}px), calc(-50% + ${Math.sin(a) * far * 0.46 - up}px)) scale(1)`, opacity: 0.9, offset: 0.45 },
        { transform: `translate(calc(-50% + ${Math.cos(a) * far}px), calc(-50% + ${Math.sin(a) * far * 0.766}px)) scale(0.3)`, opacity: 0 },
      ],
      { duration: 380 + Math.random() * 220, easing: "cubic-bezier(0.2, 0.7, 0.4, 1)", fill: "both" },
    ).onfinish = () => bit.remove();
  }
  const d = 2 + hit * 7;
  for (const el of shaken)
    el?.animate(
      [
        { transform: "translate(0, 0)" },
        { transform: `translate(${d * 0.3}px, ${d}px)`, offset: 0.12 },
        { transform: `translate(${-d * 0.45}px, ${-d * 0.5}px)`, offset: 0.34 },
        { transform: `translate(${d * 0.25}px, ${d * 0.25}px)`, offset: 0.6 },
        { transform: "translate(0, 0)" },
      ],
      { duration: 300, easing: "linear" },
    );
}

/**
 * 禁词接歌's sign, on the TV and on every phone: the round's word in a ring of bulbs, which go out one after another as
 * the line's time does. Before anyone sings they chase each other round; a round lost, the sign turns to the word that
 * was sung, struck through. `--sign` is how wide it is.
 */
import { useEffect, useRef, type CSSProperties } from "react";
import type { RelayView } from "../../../shared/dj/relay";
import { setWord } from "./words";

const N = 36;
const BULBS = Array.from({ length: N }, (_, i) => {
  const a = ((i + 0.5) / N) * 2 * Math.PI - Math.PI / 2;
  return [Math.round((200 + 184 * Math.cos(a)) * 10) / 10, Math.round((200 + 184 * Math.sin(a)) * 10) / 10] as const;
});
/** the last seconds: red, and counted */
const LOW_MS = 6000;

export function Sign({ r, now, className = "", low }: { r: RelayView; now: () => number; className?: string; /** told each of the last seconds, once */ low?: (s: number) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const secs = useRef<HTMLSpanElement>(null);
  const said = useRef(low);
  said.current = low;
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const bulbs = [...el.querySelectorAll<SVGElement>(".rl-bulb")];
    let lit = -1;
    let last = -1;
    const step = () => {
      const left = Math.max(0, r.till - now());
      const n = r.at === "sing" ? Math.ceil((left / Math.max(1, r.till - r.from)) * N) : N;
      // (out clockwise, from the top)
      if (n !== lit) bulbs.forEach((b, i) => b.classList.toggle("is-on", i >= N - n));
      lit = n;
      const s = Math.ceil(left / 1000);
      if (s === last) return;
      last = s;
      const counting = r.at === "sing" || r.at === "ready";
      if (secs.current) secs.current.textContent = counting ? String(s) : "";
      const hot = r.at === "sing" && left <= LOW_MS;
      el.classList.toggle("is-low", hot);
      if (hot && s > 0) said.current?.(s);
    };
    step();
    const id = window.setInterval(step, 100);
    return () => window.clearInterval(id);
  }, [r.at, r.from, r.till, now]);
  const sung = r.at === "out" && r.out?.why === "ban" ? r.bans[r.out.side] : undefined;
  const word = sung ?? r.say;
  const { lines, k } = setWord(word);
  return (
    <div ref={box} className={`rl-sign is-${r.at} ${sung ? "is-ban" : ""} ${r.at === "out" && !sung ? "is-dark" : ""} ${className}`} style={{ "--k": k } as CSSProperties}>
      <svg viewBox="0 0 400 400" aria-hidden="true">
        {BULBS.map(([x, y], i) => (
          <g key={i} className="rl-bulb is-on" style={{ "--i": i } as CSSProperties}>
            <circle cx={x} cy={y} r="13" />
            <circle cx={x} cy={y} r="6.4" />
          </g>
        ))}
      </svg>
      <div key={`${r.id}-${r.round}-${word}`} className="rl-face">
        <strong className={lines.length > 1 ? "is-two" : undefined}>
          {lines.map((l) => (
            <span key={l}>{l}</span>
          ))}
        </strong>
        {sung && <i aria-hidden="true" />}
      </div>
      <span ref={secs} className="rl-secs tabular" aria-hidden="true" />
    </div>
  );
}

// The radar (Steve, 2026-12-02: 最惊艳的): where round 2's places lie around the starting point,
// north up, each from its card's rough distance and direction (never exact: see CardView.bearing).
// While searching it only sweeps. No map tiles: nothing to load, nothing to pay for, night colors.
import { useLayoutEffect, useRef } from "preact/hooks";
import { TOP_COUNT } from "../../engine";
import type { CardView } from "../../room/protocol";
import { t } from "../i18n";
import { play, reduced } from "../motion";
import { distance } from "./PlaceCard";
import { EDGE, radarLayout } from "../radar";

export interface RadarProps {
  cards: CardView[];
  /** The range's distance: the edge ring. Places past it sit just outside, dimmer. */
  edgeMeters: number;
  /** Searching: the beam keeps going round (a few turns, never at rest). */
  sweep?: boolean;
  selected?: string | null;
  onPick?: (id: string) => void;
  /** The picked place's label was tapped: show its card. */
  onShow?: (id: string) => void;
  /** Round 2, as on the cards. */
  heat?: (id: string) => number;
  matched?: string[];
  mine?: string[];
  veto?: string | null;
}

export function Radar(p: RadarProps) {
  const beam = useRef<HTMLDivElement>(null);
  const svg = useRef<SVGSVGElement>(null);
  const here = useRef<SVGGElement>(null);
  // One turn of the beam when the radar opens; turns while searching (CSS, a few at most).
  useLayoutEffect(() => {
    if (reduced()) return;
    if (beam.current && !p.sweep) play(beam.current, "sweep-once");
    if (here.current) play(here.current as unknown as HTMLElement, "ping");
  }, []);
  const layout = radarLayout(p.cards, p.edgeMeters, TOP_COUNT);
  const pickedCard = p.sweep ? undefined : p.cards.find((c) => c.place.id === p.selected);
  const chosen = pickedCard && { c: pickedCard };
  // A tap picks the dot nearest to it (numbered ones a little ahead), as a map does: dots close
  // together never steal each other's taps the way overlapping tap areas would.
  const tapAt = (e: MouseEvent) => {
    const m = svg.current?.getScreenCTM();
    if (!m || !p.onPick) return;
    const q = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
    let best: string | null = null;
    let near = 26;
    for (const c of p.cards) {
      const at = layout.get(c.place.id)!;
      const d = Math.hypot(at.x - q.x, at.y - q.y) - (c.rank <= TOP_COUNT ? 6 : 0);
      if (d < near) [best, near] = [c.place.id, d];
    }
    if (best) p.onPick(best);
  };
  const order = [...p.cards].sort((a, b) => (a.rank <= TOP_COUNT ? 1 : 0) - (b.rank <= TOP_COUNT ? 1 : 0) || b.rank - a.rank);
  const label = p.sweep
    ? t("radarSearching")
    : t("radarLabel", { n: p.cards.length, edge: distance(p.edgeMeters) });
  return (
    <div class={`radar${p.sweep ? " sweeping" : ""}`}>
      {chosen && (
        // The picked dot's place, above the radar so it hides no other dot: a tap shows its card.
        <button type="button" class="btn quiet press radar-picked" aria-live="polite" onClick={() => p.onShow?.(chosen.c.place.id)}>
          <span class="rank num">{chosen.c.rank}</span>
          <span class="callout-name">{chosen.c.place.name}</span>
          <span class="num muted">{distance(chosen.c.meters)}</span>
          <span class="muted" aria-hidden="true">›</span>
        </button>
      )}
      <div class="radar-scope">
      <svg ref={svg} viewBox="-160 -160 320 320" role="img" aria-label={label} onClick={tapAt}>
        <circle class="radar-disc" r={EDGE + 14} />
        <circle class="radar-ring" r={EDGE / 3} />
        <circle class="radar-ring" r={(EDGE * 2) / 3} />
        <circle class="radar-ring edge" r={EDGE} />
        <line class="radar-axis" x1="0" y1={-EDGE} x2="0" y2={EDGE} />
        <line class="radar-axis" x1={-EDGE} y1="0" x2={EDGE} y2="0" />
        <text class="radar-north" x="0" y={-EDGE - 4}>{t("radarNorth")}</text>
        <text class="radar-edge-label" x={EDGE * 0.72} y={-EDGE * 0.72 - 4}>{distance(p.edgeMeters)}</text>
        {order.map((c) => {
          const id = c.place.id;
          const { x, y, out } = layout.get(id)!;
          const top = c.rank <= TOP_COUNT;
          const heat = p.heat?.(id) ?? 0;
          const cls = [
            "blip",
            top ? "top" : "small",
            out ? "out" : "",
            p.matched?.includes(id) ? "matched" : "",
            p.mine?.includes(id) ? "mine" : "",
            p.veto === id ? "vetoed" : "",
            p.selected === id ? "selected" : "",
            heat >= 2 ? "hot" : "",
          ].filter(Boolean).join(" ");
          const pick = () => p.onPick?.(id);
          return (
            <g
              key={id}
              class={cls}
              transform={`translate(${x} ${y})`}
              role="button"
              tabindex={0}
              aria-label={`${c.rank} · ${c.place.name} · ${distance(c.meters)}`}
              aria-pressed={p.selected === id}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  pick();
                }
              }}
            >
              {heat >= 2 && <circle class="blip-halo" r={top ? 20 : 10} />}
              {p.selected === id && <circle class="blip-ring" r={top ? 17 : 10} />}
              <circle class="blip-dot" r={top ? 12 : 5} />
              {top && <text class="blip-num" y="0.5">{c.rank}</text>}
              {p.mine?.includes(id) && (
                <g class="blip-mine" transform={top ? "translate(10 -10)" : "translate(5 -5)"}>
                  <circle r="5.5" />
                  <path d="M-2.6 0.2 L-0.7 2.1 L2.7 -1.6" />
                </g>
              )}
            </g>
          );
        })}
        <g class="radar-here" ref={here}>
          <circle class="radar-here-ring" r="9" />
          <circle class="radar-here-dot" r="4.5" />
        </g>
      </svg>
      <div class="radar-beam" ref={beam} aria-hidden="true" />
      </div>
    </div>
  );
}

/** The home page's mark: a small radar that finds a few places once, as a table's search will. Decoration only. */
export function HeroRadar() {
  const beam = useRef<HTMLDivElement>(null);
  const dots = useRef<SVGGElement>(null);
  useLayoutEffect(() => {
    if (reduced()) return;
    if (beam.current) play(beam.current, "sweep-once");
    if (dots.current) play(dots.current as unknown as HTMLElement, "blips");
  }, []);
  const blips: [string, number, number][] = [["🍜", 58, -66], ["🍣", -82, -26], ["🌶️", 34, 84], ["🍔", -46, 72]];
  return (
    <div class="hero-radar" aria-hidden="true">
      <div class="radar-scope">
        <svg viewBox="-160 -160 320 320">
          <circle class="radar-disc" r={EDGE + 14} />
          <circle class="radar-ring" r={EDGE / 3} />
          <circle class="radar-ring" r={(EDGE * 2) / 3} />
          <circle class="radar-ring edge" r={EDGE} />
          <line class="radar-axis" x1="0" y1={-EDGE} x2="0" y2={EDGE} />
          <line class="radar-axis" x1={-EDGE} y1="0" x2={EDGE} y2="0" />
          <g class="hero-blips" ref={dots}>
            {blips.map(([emoji, x, y], i) => (
              <text key={emoji} class="hero-blip" x={x} y={y} style={{ "--i": String(i) }}>{emoji}</text>
            ))}
          </g>
          <circle class="radar-here-dot" r="7" />
        </svg>
        <div class="radar-beam" ref={beam} />
      </div>
    </div>
  );
}

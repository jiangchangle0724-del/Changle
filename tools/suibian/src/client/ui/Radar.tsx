// The radar (Steve, 2026-12-02: 最惊艳的): where round 2's places lie around the starting point, north
// up, each from its card's rough distance and direction (never exact: see CardView.bearing). A tap
// says which place it is, and its line opens the card. No map tiles: nothing to load or to pay for.
import { Check, ChevronRight } from "lucide-preact";
import { useLayoutEffect, useRef, useState } from "preact/hooks";
import { TOP_COUNT } from "../../engine";
import type { CardView } from "../../room/protocol";
import { hoodShort, t } from "../i18n";
import { buzz, play, reduced } from "../motion";
import { distance, whereIs } from "./PlaceCard";
import { EDGE, radarLayout } from "../radar";

export function Radar(p: {
  cards: CardView[];
  /** The area the table eats in: then the middle is only the area's, and no distance is said. */
  area?: string | null;
  /** The range's distance: the edge ring. Places past it sit just outside, dimmer. */
  edgeMeters: number;
  /** The picked place's line was tapped: show its card. */
  onShow: (id: string) => void;
  /** Round 2, as on the cards. */
  heat: (id: string) => number;
  matched: string[];
  mine: string[];
  veto: string | null;
}) {
  const beam = useRef<HTMLDivElement>(null);
  const svg = useRef<SVGSVGElement>(null);
  // The best match is picked to begin with, so what a tap does is there to see.
  const [picked, setPicked] = useState<string | undefined>(p.cards[0]?.place.id);
  // One turn of the beam when the radar opens.
  useLayoutEffect(() => {
    if (!reduced() && beam.current) play(beam.current, "sweep-once");
  }, []);
  const layout = radarLayout(p.cards, p.edgeMeters, TOP_COUNT);
  const chosen = p.cards.find((c) => c.place.id === picked);
  // A tap picks the dot nearest to it (numbered ones a little ahead), as a map does: dots close
  // together never steal each other's taps the way overlapping tap areas would.
  const tapAt = (e: MouseEvent) => {
    const m = svg.current?.getScreenCTM();
    if (!m) return;
    const q = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
    let best: string | null = null;
    let near = 26;
    for (const c of p.cards) {
      const at = layout.get(c.place.id)!;
      const d = Math.hypot(at.x - q.x, at.y - q.y) - (c.rank <= TOP_COUNT ? 6 : 0);
      if (d < near) [best, near] = [c.place.id, d];
    }
    if (!best) return;
    buzz(5);
    setPicked(best);
  };
  const order = [...p.cards].sort((a, b) => (a.rank <= TOP_COUNT ? 1 : 0) - (b.rank <= TOP_COUNT ? 1 : 0) || b.rank - a.rank);
  return (
    <section class="radar">
      <div class="radar-scope">
        <svg ref={svg} viewBox="-160 -160 320 320" role="group" aria-label={p.area ? t("radarArea", { n: p.cards.length, area: hoodShort(p.area) }) : `${t("radarLabel", { n: p.cards.length, edge: distance(p.edgeMeters) })} ${t("radarHere")}`} onClick={tapAt}>
          <circle class="radar-disc" r={EDGE + 14} />
          <circle class="radar-ring" r={EDGE / 3} />
          <circle class="radar-ring" r={(EDGE * 2) / 3} />
          <circle class="radar-ring edge" r={EDGE} />
          <line class="radar-axis" x1="0" y1={-EDGE} x2="0" y2={EDGE} />
          <line class="radar-axis" x1={-EDGE} y1="0" x2={EDGE} y2="0" />
          <text class="radar-north" x="0" y={-EDGE - 4}>{t("radarNorth")}</text>
          {!p.area && <text class="radar-edge-label" x={EDGE * 0.72} y={-EDGE * 0.72 - 4}>{distance(p.edgeMeters)}</text>}
          {order.map((c) => {
            const id = c.place.id;
            const { x, y, out } = layout.get(id)!;
            const top = c.rank <= TOP_COUNT;
            const hot = p.heat(id) >= 2;
            const cls = [
              "blip",
              top ? "top" : "small",
              out ? "out" : "",
              p.matched.includes(id) ? "matched" : "",
              p.mine.includes(id) ? "mine" : "",
              p.veto === id ? "vetoed" : "",
              c.door === "closed" ? "shut" : "",
              picked === id ? "selected" : "",
            ].filter(Boolean).join(" ");
            return (
              <g
                key={id}
                class={cls}
                transform={`translate(${x} ${y})`}
                role="button"
                tabindex={0}
                aria-label={`${c.rank} · ${c.place.name} · ${whereIs(c)}`}
                aria-pressed={picked === id}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    setPicked(id);
                  }
                }}
              >
                {hot && <circle class="blip-halo" r={top ? 20 : 10} />}
                {picked === id && <circle class="blip-ring" r={top ? 17 : 10} />}
                <circle class="blip-dot" r={top ? 12 : 5} />
                {top && <text class="blip-num" y="0.5">{c.rank}</text>}
                {p.mine.includes(id) && (
                  <g class="blip-mine" transform={top ? "translate(10 -10)" : "translate(5 -5)"}>
                    <circle r="5.5" />
                    <path d="M-2.6 0.2 L-0.7 2.1 L2.7 -1.6" />
                  </g>
                )}
              </g>
            );
          })}
          {!p.area && <circle class="radar-here-ring" r="9" />}
          {!p.area && <circle class="radar-here-dot" r="4.5" />}
        </svg>
        <div class="radar-beam" ref={beam} aria-hidden="true" />
      </div>
      {chosen && (
        <button type="button" class="radar-picked press" onClick={() => p.onShow(chosen.place.id)}>
          <span class="rank num">{chosen.rank}</span>
          <span class="radar-name" aria-live="polite">{chosen.place.name}</span>
          <span class="num muted small radar-where">{chosen.door === "closed" ? t(chosen.at === undefined ? "shutNow" : "shutThen") : whereIs(chosen)}</span>
          {p.mine.includes(chosen.place.id) && <Check class="radar-mine" aria-hidden="true" />}
          <ChevronRight aria-hidden="true" />
        </button>
      )}
    </section>
  );
}

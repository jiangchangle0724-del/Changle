// The radar's geometry (ui/Radar.tsx), apart from the drawing so it can be tested.
import type { CardView } from "../room/protocol";

/** The edge ring's radius in the drawing's own units (the drawing is 320 across, centred on 0). */
export const EDGE = 132;

/** How close two numbered dots may sit before they're nudged apart, in the drawing's units. */
const APART = 25;

/**
 * How far the drawing reaches: just past the farthest place (so a short walk doesn't crowd the
 * middle), never past the range, rounded up to a figure a person would say.
 */
export function radarEdge(cards: Pick<CardView, "meters">[], rangeMeters: number): number {
  const far = Math.max(0, ...cards.map((c) => c.meters)) * 1.15;
  const nice = (m: number) => (m < 5000 ? Math.ceil(m / 100) * 100 : Math.ceil(m / 500) * 500);
  return Math.max(200, far ? Math.min(rangeMeters, nice(far)) : rangeMeters);
}

/** Where a card sits: its distance scaled to the edge ring, its direction clockwise from north (up). */
export function radarPoint(c: Pick<CardView, "meters" | "bearing">, edgeMeters: number) {
  const r = Math.min(c.meters / Math.max(edgeMeters, 1), 1.12) * EDGE;
  const a = (c.bearing * Math.PI) / 180;
  return { x: Math.sin(a) * r, y: -Math.cos(a) * r, out: c.meters > edgeMeters };
}

/**
 * Every card's spot, the numbered ones (rank up to `top`) nudged apart where two would sit on top
 * of each other, so each can still be tapped. Rounded to a tenth.
 */
export function radarLayout(cards: Pick<CardView, "meters" | "bearing" | "rank" | "place">[], edgeMeters: number, top: number) {
  const at = new Map(cards.map((c) => [c.place.id, radarPoint(c, edgeMeters)]));
  const big = cards.filter((c) => c.rank <= top).map((c) => at.get(c.place.id)!);
  for (let round = 0; round < 6; round++) {
    for (let i = 0; i < big.length; i++) {
      for (let j = i + 1; j < big.length; j++) {
        const a = big[i];
        const b = big[j];
        let dx = b.x - a.x;
        let dy = b.y - a.y;
        let d = Math.hypot(dx, dy);
        if (d >= APART) continue;
        if (d < 0.01) [dx, dy, d] = [1, 0, 1]; // the same spot: side by side
        const push = (APART - d) / 2;
        a.x -= (dx / d) * push;
        a.y -= (dy / d) * push;
        b.x += (dx / d) * push;
        b.y += (dy / d) * push;
      }
    }
  }
  for (const p of at.values()) {
    p.x = Math.round(p.x * 10) / 10;
    p.y = Math.round(p.y * 10) / 10;
  }
  return at;
}

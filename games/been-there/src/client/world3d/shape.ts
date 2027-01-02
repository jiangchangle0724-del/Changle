// What the toy things made here (the baggage claim, carousel.ts; what a drop rains down, rain.ts) are put together
// with: a shape of one colour, and many of them made one, so that a whole thing is drawn in one go.
import { BufferAttribute, BufferGeometry, Color } from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

/** One flat colour for the whole of a shape (white: it takes its instance's). */
export function tint(g: BufferGeometry, color: string): BufferGeometry {
  const c = new Color(color);
  const n = g.getAttribute("position").count;
  const a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
  g.setAttribute("color", new BufferAttribute(a, 3));
  return g;
}
/** Shapes made one: the same attributes on all of them (a rounded box has no index, a box has). */
export function one(parts: BufferGeometry[]): BufferGeometry {
  const flat = parts.map((p) => {
    const g = p.index ? p.toNonIndexed() : p;
    g.deleteAttribute("uv");
    return g;
  });
  const g = mergeGeometries(flat)!;
  for (const p of [...parts, ...flat]) p.dispose();
  return g;
}
export const box = (w: number, h: number, d: number, r: number, smooth = 1) => new RoundedBoxGeometry(w, h, d, smooth, r);

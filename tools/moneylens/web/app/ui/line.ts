// What the charts that open with the page share: a smooth line, and an element's own size. The charts that open later
// (pace.tsx) use them too.
import { useEffect, useState } from "preact/hooks";

/**
 * A smooth line through the points that never overshoots them (monotone cubic interpolation, as Fritsch and Carlson
 * gave it): a month's running total rises in steps, and the line must not dip below a day or rise above it.
 */
export function smoothPath(points: readonly (readonly [number, number])[]): string {
  const n = points.length;
  if (n === 0) return "";
  const at = (i: number): string => `${round(points[i]![0])},${round(points[i]![1])}`;
  if (n === 1) return `M${at(0)}`;
  const slope: number[] = [];
  for (let i = 0; i < n - 1; i++) {
    const dx = points[i + 1]![0] - points[i]![0];
    slope.push(dx === 0 ? 0 : (points[i + 1]![1] - points[i]![1]) / dx);
  }
  const tangent: number[] = [slope[0]!];
  for (let i = 1; i < n - 1; i++) tangent.push(slope[i - 1]! * slope[i]! <= 0 ? 0 : (slope[i - 1]! + slope[i]!) / 2);
  tangent.push(slope[n - 2]!);
  for (let i = 0; i < n - 1; i++) {
    if (slope[i] === 0) {
      tangent[i] = 0;
      tangent[i + 1] = 0;
      continue;
    }
    const a = tangent[i]! / slope[i]!, b = tangent[i + 1]! / slope[i]!;
    const s = a * a + b * b;
    if (s > 9) {
      const k = 3 / Math.sqrt(s);
      tangent[i] = k * a * slope[i]!;
      tangent[i + 1] = k * b * slope[i]!;
    }
  }
  let d = `M${at(0)}`;
  for (let i = 0; i < n - 1; i++) {
    const [x0, y0] = points[i]!, [x1, y1] = points[i + 1]!;
    const h = (x1 - x0) / 3;
    d += `C${round(x0 + h)},${round(y0 + tangent[i]! * h)} ${round(x1 - h)},${round(y1 - tangent[i + 1]! * h)} ${round(x1)},${round(y1)}`;
  }
  return d;
}
export const round = (n: number): number => Math.round(n * 10) / 10;

/** The size an element is drawn at, kept up to date: a chart is drawn at its own size, so that its dots stay round. */
export function useSize(ref: { current: Element | null }, fallback: [number, number]): [number, number] {
  const [size, setSize] = useState<[number, number]>(fallback);
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const measure = (): void => {
      const box = element.getBoundingClientRect();
      if (box.width > 0 && box.height > 0) setSize((was) => (was[0] === Math.round(box.width) && was[1] === Math.round(box.height) ? was : [Math.round(box.width), Math.round(box.height)]));
    };
    measure();
    if (typeof ResizeObserver !== "function") return;
    const watch = new ResizeObserver(measure);
    watch.observe(element);
    return () => watch.disconnect();
  }, []);
  return size;
}

/** Which of `count` equal columns a point `x` across `width` is in, the first or the last beyond either end. */
export const columnAt = (x: number, width: number, count: number): number => Math.max(0, Math.min(count - 1, Math.floor(x / Math.max(1, width) * count)));

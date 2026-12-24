import type { Ink } from "../Replay";

/* 3, 2, 1 as lines on the board, to be written in light before the clock starts (你画我猜), and the question mark over a friend's drawing (画给朋友猜). */

const arc = (cx: number, cy: number, rx: number, ry: number, from: number, to: number, n = 22) => {
  const p: number[] = [];
  for (let i = 0; i <= n; i++) {
    const a = ((from + ((to - from) * i) / n) * Math.PI) / 180;
    p.push(cx + Math.cos(a) * rx, cy + Math.sin(a) * ry);
  }
  return p;
};

const W = 0.05;

export function digit(n: 1 | 2 | 3, color: string): Ink[] {
  if (n === 3) return [{ c: color, w: W, p: [...arc(0.5, 0.36, 0.135, 0.12, -150, 82), ...arc(0.49, 0.615, 0.165, 0.145, -82, 150)] }];
  if (n === 2) return [{ c: color, w: W, p: [...arc(0.5, 0.37, 0.145, 0.135, -165, 30), 0.55, 0.53, 0.44, 0.65, 0.345, 0.75, 0.345, 0.75, 0.5, 0.752, 0.665, 0.75] }];
  return [{ c: color, w: W, p: [0.42, 0.335, 0.47, 0.29, 0.52, 0.245, 0.52, 0.245, 0.52, 0.4, 0.52, 0.6, 0.52, 0.76] }];
}

export const asking = (color: string): Ink[] => [
  { c: color, w: W, p: [...arc(0.5, 0.35, 0.15, 0.14, -172, 52), 0.548, 0.495, 0.512, 0.53, 0.5, 0.575, 0.5, 0.62, 0.5, 0.64] },
  { c: color, w: W * 1.35, p: [0.5, 0.77] },
];

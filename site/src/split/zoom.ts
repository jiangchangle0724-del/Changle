/** Photo coordinates are pixels from the frame's centre; scale 1 fits the whole photo. */
import { banded } from "./gesture";

export type View = { scale: number; x: number; y: number };
export const FIT: View = { scale: 1, x: 0, y: 0 };
export const MAX = 4;
export const DOUBLE = 2.5;
export type Box = { fw: number; fh: number; pw: number; ph: number };
export type Grip = { x: number; y: number; d: number };

export function fitted(naturalW: number, naturalH: number, fw: number, fh: number): { pw: number; ph: number } {
  if (naturalW <= 0 || naturalH <= 0 || fw <= 0 || fh <= 0) return { pw: 0, ph: 0 };
  const scale = Math.min(fw / naturalW, fh / naturalH);
  return { pw: naturalW * scale, ph: naturalH * scale };
}

/** Change scale about a frame point without moving the photo point under it. */
export function zoomAt(v: View, scale: number, at = { x: 0, y: 0 }): View {
  const ratio = scale / v.scale;
  return { scale, x: at.x - (at.x - v.x) * ratio, y: at.y - (at.y - v.y) * ratio };
}

export function pinch(v: View, from: Grip, to: Grip): View {
  const next = zoomAt(v, v.scale * (from.d > 0 ? to.d / from.d : 1), from);
  return { scale: next.scale, x: next.x + to.x - from.x, y: next.y + to.y - from.y };
}

export function bounds(scale: number, box: Box): { x: number; y: number } {
  return { x: Math.max(0, (box.pw * scale - box.fw) / 2), y: Math.max(0, (box.ph * scale - box.fh) / 2) };
}

export function shown(v: View, box: Box): View {
  const scale = banded(v.scale, 1, MAX, 1);
  const b = bounds(scale, box);
  return { scale, x: banded(v.x, -b.x, b.x, box.fw / 2), y: banded(v.y, -b.y, b.y, box.fh / 2) };
}

export function settled(v: View, box: Box, about = { x: 0, y: 0 }): View {
  const scale = Math.min(MAX, Math.max(1, v.scale));
  if (scale === 1) return { ...FIT };
  const next = zoomAt(v, scale, about);
  const b = bounds(scale, box);
  return { scale, x: Math.max(-b.x, Math.min(b.x, next.x)), y: Math.max(-b.y, Math.min(b.y, next.y)) };
}

export function doubleTap(v: View, at: { x: number; y: number }, box: Box): View {
  return v.scale === 1 ? settled(zoomAt(v, DOUBLE, at), box) : { ...FIT };
}

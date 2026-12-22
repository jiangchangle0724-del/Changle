/**
 * 推大石头（11-26）：年夜饭桌是一个大狮子头，温哥华是长了青苔的花岗岩，后厨是大汤圆，雪山是大雪球，老宅是石绣球，太空站是小行星。
 * 身上的花纹跟着滚（看得出在滚），光一直从左上来、不跟着转。
 */
import { FillGradient, type Graphics } from 'pixi.js';
import { INK, mix, type WorldId } from './art';

interface Stone {
  fill: string;
  shade: string;
  light: string;
  spot: string;
}
const STONES: Record<WorldId, Stone> = {
  table: { fill: '#a85f33', shade: '#5e2f18', light: '#e0a06a', spot: '#7c3f1e' },
  van: { fill: '#8d959d', shade: '#4a5159', light: '#c6ced6', spot: '#6f8f4e' },
  kitchen: { fill: '#f8f1e6', shade: '#c4b8a6', light: '#ffffff', spot: '#f28ca6' },
  snow: { fill: '#f1f6fd', shade: '#a9c3e2', light: '#ffffff', spot: '#cddff3' },
  house: { fill: '#aba094', shade: '#625950', light: '#d8cfc4', spot: '#7a6f64' },
  space: { fill: '#6b6179', shade: '#2f2939', light: '#a397b8', spot: '#443b52' },
};
/** 大大小小的坑和疙瘩：角度、离圆心几成、多大。 */
const BUMPS: [number, number, number][] = [
  [0.3, 0.52, 0.2],
  [1.5, 0.72, 0.12],
  [2.3, 0.44, 0.15],
  [3.1, 0.76, 0.14],
  [4.1, 0.5, 0.21],
  [5.0, 0.78, 0.1],
  [5.6, 0.36, 0.11],
];

let LIT: FillGradient | null = null;
let DARK: FillGradient | null = null;
function light(): { lit: FillGradient; dark: FillGradient } {
  LIT ??= new FillGradient({ type: 'radial', center: { x: 0.32, y: 0.26 }, innerRadius: 0, outerCenter: { x: 0.36, y: 0.3 }, outerRadius: 0.55, colorStops: [{ offset: 0, color: 'rgba(255,255,255,0.5)' }, { offset: 0.5, color: 'rgba(255,255,255,0.14)' }, { offset: 1, color: 'rgba(255,255,255,0)' }] });
  // 最后一个颜色必须透明（Pixi 先拿它铺满整张）
  DARK ??= new FillGradient({ type: 'radial', center: { x: 0.38, y: 0.34 }, innerRadius: 0, outerCenter: { x: 0.38, y: 0.34 }, outerRadius: 0.72, colorStops: [{ offset: 0, color: 'rgba(24,12,40,0)' }, { offset: 0.5, color: 'rgba(24,12,40,0)' }, { offset: 0.95, color: 'rgba(24,12,40,0.5)' }, { offset: 1, color: 'rgba(24,12,40,0)' }] });
  return { lit: LIT, dark: DARK };
}

export function drawBoulder(g: Graphics, world: WorldId, x: number, y: number, angle: number, r: number): void {
  const c = STONES[world];
  const at = (a: number, d: number): [number, number] => [x + Math.cos(angle + a) * r * d, y + Math.sin(angle + a) * r * d];
  g.circle(x, y, r).fill(c.fill);
  if (world === 'house') {
    // 石绣球：中间一朵花，四面缠着绸带
    for (let k = 0; k < 4; k++) {
      const a = (k * Math.PI) / 2;
      const [px, py] = at(a, 0.98);
      const [qx, qy] = at(a + 0.8, 0.52);
      const [sx, sy] = at(a + 1.57, 0.98);
      g.moveTo(px, py).quadraticCurveTo(qx, qy, sx, sy).stroke({ width: r * 0.15, color: c.spot, cap: 'round' });
      g.moveTo(px, py).quadraticCurveTo(qx, qy, sx, sy).stroke({ width: r * 0.05, color: c.light, alpha: 0.7, cap: 'round' });
    }
    for (let k = 0; k < 6; k++) {
      const [px, py] = at((k * Math.PI) / 3, 0.21);
      g.circle(px, py, r * 0.13).fill(c.light).stroke({ width: 2.5, color: c.spot });
    }
    g.circle(x, y, r * 0.11).fill(c.spot);
  } else if (world === 'snow') {
    // 滚出来的一圈一圈
    for (const [a, d, s] of BUMPS) {
      const [px, py] = at(a, d);
      const f = angle + a;
      const q = r * s * 1.4;
      g.moveTo(px + Math.cos(f + 0.4) * q, py + Math.sin(f + 0.4) * q).arc(px, py, q, f + 0.4, f + 2.6).stroke({ width: r * 0.05, color: c.spot, cap: 'round' });
    }
  } else if (world === 'kitchen') {
    // 红点点的大汤圆
    for (const [a, d, s] of BUMPS) if (s > 0.11) g.circle(...at(a, d), r * s * 0.8).fill({ color: c.spot, alpha: 0.8 });
  } else {
    // 狮子头的肉疙瘩、花岗岩的青苔和裂口、小行星的坑：一边亮一边暗
    for (const [a, d, s] of BUMPS) {
      const [px, py] = at(a, d);
      const pit = world === 'space';
      const o = r * 0.03 * (pit ? 1 : -1);
      g.circle(px - o, py - o, r * s).fill({ color: pit ? c.shade : c.light, alpha: 0.75 });
      g.circle(px + o, py + o, r * s).fill({ color: pit ? c.light : c.shade, alpha: 0.55 });
      g.circle(px, py, r * s * 0.94).fill(c.spot);
    }
    if (world === 'van') {
      const p = [at(0.9, 0.2), at(1.4, 0.45), at(1.1, 0.68), at(1.35, 0.92)];
      g.moveTo(...p[0]!).lineTo(...p[1]!).lineTo(...p[2]!).lineTo(...p[3]!).stroke({ width: 4, color: c.shade, alpha: 0.8, cap: 'round', join: 'round' });
    }
  }
  const { lit, dark } = light();
  g.circle(x, y, r).fill(dark);
  g.circle(x, y, r).fill(lit);
  g.ellipse(x - r * 0.42, y - r * 0.5, r * 0.2, r * 0.12).fill({ color: 0xffffff, alpha: world === 'space' || world === 'house' ? 0.18 : 0.5 });
  g.circle(x, y, r).stroke({ width: 4, color: mix(c.shade, INK, 0.6) });
}

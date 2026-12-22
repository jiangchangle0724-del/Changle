/** 一关的小样：「我的关」「新的一关」的卡片上用。只求认得出是哪一关，2D 画布画一次就完。 */
import type { Level } from '../physics/level';
import { MATERIALS, PALETTES, worldOf } from '../render/art';

const INK = '#2a1f3a';

export function mini(l: Level, w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  const k = Math.min(3, Math.max(2, devicePixelRatio || 1));
  c.width = Math.round(w * k);
  c.height = Math.round(h * k);
  c.className = 'mini';
  c.setAttribute('aria-hidden', 'true');
  const g = c.getContext('2d');
  if (!g) return c;
  const pal = PALETTES[worldOf(l.world)];
  const sky = g.createLinearGradient(0, 0, 0, c.height);
  sky.addColorStop(0, pal.skyTop);
  sky.addColorStop(1, pal.skyBottom);
  g.fillStyle = sky;
  g.fillRect(0, 0, c.width, c.height);
  // 整关放得下，四边留一点
  const z = Math.min((w - 8) / l.w, (h - 8) / l.h) * k;
  g.translate((c.width - l.w * z) / 2, (c.height - l.h * z) / 2);
  g.scale(z, z);
  const px = 1.6 * (k / z);
  const box = (x: number, y: number, bw: number, bh: number, fill: string, edge: string, r = 8): void => {
    g.beginPath();
    g.roundRect(x, y, bw, bh, Math.min(r, bh / 2, bw / 2));
    g.fillStyle = fill;
    g.fill();
    g.strokeStyle = edge;
    g.lineWidth = px;
    g.stroke();
  };
  const mat = (m?: string): { base: string; dark: string; light: string } => MATERIALS[m ?? 'wood'] ?? (MATERIALS.wood as { base: string; dark: string; light: string });
  for (const r of l.rects) {
    const m = mat(r.material);
    if (r.kind === 'peg') {
      box(r.x - 6, r.y - 6, r.w + 12, r.h + 12, m.light, INK, 20);
      continue;
    }
    box(r.x, r.y, r.w, r.h, m.base, INK);
    g.fillStyle = m.light;
    g.fillRect(r.x + 4, r.y + 3, r.w - 8, Math.max(6, Math.min(16, r.h / 4)));
  }
  for (const f of l.fading ?? []) box(f.x, f.y - 4, f.w, f.h + 8, '#e0a25a', INK, 16);
  for (const s of l.springs ?? []) box(s.x, s.y, s.w, s.h, '#ff6f61', INK, 14);
  for (const d of l.hazards ?? []) {
    const n = Math.max(1, Math.round(d.w / 46));
    g.beginPath();
    for (let i = 0; i < n; i++) {
      g.moveTo(d.x + (i * d.w) / n, d.y + d.h);
      g.lineTo(d.x + ((i + 0.5) * d.w) / n, d.y - 14);
      g.lineTo(d.x + ((i + 1) * d.w) / n, d.y + d.h);
    }
    g.fillStyle = d.kind === 'hot' ? '#ff6a3d' : d.kind === 'zap' ? '#ffd23f' : '#d3dbe6';
    g.fill();
  }
  for (const q of l.crates ?? []) box(q.x, q.y, q.w, q.h, '#c98a4b', INK, 6);
  g.lineCap = 'round';
  for (const r of l.ropes ?? []) {
    g.beginPath();
    g.moveTo(r.anchor.x, r.anchor.y);
    g.lineTo(r.anchor.x, r.anchor.y + r.segments * r.segLen);
    g.strokeStyle = '#e9c98a';
    g.lineWidth = Math.max(9, px);
    g.stroke();
  }
  const dot = (x: number, y: number, r: number, fill: string): void => {
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fillStyle = fill;
    g.fill();
    g.strokeStyle = INK;
    g.lineWidth = px;
    g.stroke();
  };
  for (const b of l.boulders ?? []) dot(b.x, b.y, b.r ?? 56, '#a99f93');
  // 终点一面大红旗，出生点一个糯米团
  const gx = l.goal.x + l.goal.w / 2;
  const foot = l.goal.y + l.goal.h;
  g.beginPath();
  g.moveTo(gx, foot);
  g.lineTo(gx, foot - 150);
  g.strokeStyle = '#fff6e6';
  g.lineWidth = Math.max(9, px);
  g.stroke();
  box(gx, foot - 154, 92, 62, '#e23b3b', INK, 6);
  dot(l.spawn.x, l.spawn.y, 32, '#f58fae');
  return c;
}

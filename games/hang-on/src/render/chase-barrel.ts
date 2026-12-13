import type { Graphics } from 'pixi.js';
import { OUTLINE } from './art';

const CEDAR = {
  shadow: 0x140e1f,
  body: 0x795036,
  stave: 0xab7348,
  grain: 0x583821,
  lid: 0xc28b59,
  hoop: 0x434752,
  ironLight: 0xa3a9ae,
  rim: 0xd8b180,
};

/** House-220's scroll pursuer: the foremost rim stays on the existing trailing edge. */
export function drawChaseBarrel(g: Graphics, edgeX: number, levelH: number, spawnY: number, reduced: boolean): void {
  const radius = Math.min(260, levelH * 0.24);
  const cy = Math.max(radius + 28, Math.min(levelH - radius - 28, spawnY));
  const rx = radius * 0.28;
  const front = edgeX - rx - 4;
  const depth = radius * 0.64;
  const rear = front - depth;
  // Translation still identifies the danger edge with reduced motion; only decorative roll stops.
  const angle = reduced ? 0 : edgeX / radius;
  const c = Math.cos(angle), s = Math.sin(angle);
  const lidPoint = (u: number, v: number): [number, number] => [
    front + (rx - 10) * (u * c - v * s),
    cy + (radius - 12) * (u * s + v * c),
  ];

  g.rect(edgeX - 900, 0, 900, levelH).fill({ color: CEDAR.shadow, alpha: 0.82 });
  g.ellipse(front - depth * 0.45, cy + radius + 12, depth * 0.8, radius * 0.09)
    .fill({ color: OUTLINE, alpha: 0.3 });
  g.ellipse(rear, cy, rx * 0.72, radius * 0.88).fill(CEDAR.hoop)
    .stroke({ color: OUTLINE, width: 8 });
  g.moveTo(rear, cy - radius * 0.88)
    .bezierCurveTo(rear + depth * 0.3, cy - radius * 1.08, front - depth * 0.3, cy - radius * 1.08, front, cy - radius)
    .lineTo(front, cy + radius)
    .bezierCurveTo(front - depth * 0.3, cy + radius * 1.08, rear + depth * 0.3, cy + radius * 1.08, rear, cy + radius * 0.88)
    .closePath().fill(CEDAR.body).stroke({ color: OUTLINE, width: 7 });

  // Staves roll around the curved side rather than pulsing or using a separate animation clock.
  for (let i = 0; i < 12; i++) {
    const a = angle + (i * Math.PI * 2) / 12;
    if (Math.cos(a) < 0) continue;
    const y = Math.sin(a);
    g.moveTo(rear, cy + y * radius * 0.88)
      .quadraticCurveTo(front - depth * 0.5, cy + y * radius * 1.08, front, cy + y * radius)
      .stroke({ color: CEDAR.stave, width: 4, alpha: 0.8 });
  }
  for (const part of [0.2, 0.78]) {
    g.ellipse(front - depth * part, cy, rx * 0.6, radius * (1.02 - part * 0.1))
      .stroke({ color: CEDAR.hoop, width: 14 });
    g.ellipse(front - depth * part + 2, cy - 2, rx * 0.6, radius * (1.02 - part * 0.1))
      .stroke({ color: CEDAR.ironLight, width: 3, alpha: 0.65 });
  }

  g.ellipse(front, cy, rx, radius).fill(CEDAR.hoop).stroke({ color: OUTLINE, width: 8 });
  g.ellipse(front, cy, rx - 9, radius - 12).fill(CEDAR.lid)
    .stroke({ color: CEDAR.rim, width: 4 });
  for (const u of [-0.72, -0.36, 0, 0.36, 0.72]) {
    const half = Math.sqrt(1 - u * u) * 0.96;
    const a = lidPoint(u, -half), b = lidPoint(u, half);
    g.moveTo(...a).lineTo(...b).stroke({ color: CEDAR.grain, width: 3, alpha: 0.85 });
    const d = lidPoint(u + 0.07, -half * 0.7), e = lidPoint(u + 0.07, half * 0.7);
    g.moveTo(...d).lineTo(...e).stroke({ color: CEDAR.stave, width: 2, alpha: 0.75 });
  }
  const bung = lidPoint(0.18, -0.16);
  g.ellipse(...bung, rx * 0.12, radius * 0.045).fill(CEDAR.grain)
    .stroke({ color: CEDAR.stave, width: 2 });
  for (let i = 0; i < 8; i++) {
    const a = angle + (i * Math.PI) / 4;
    const x = front + (rx - 4) * Math.cos(a), y = cy + (radius - 5) * Math.sin(a);
    g.circle(x, y, 4).fill(CEDAR.ironLight).stroke({ color: OUTLINE, width: 1.5 });
  }
}

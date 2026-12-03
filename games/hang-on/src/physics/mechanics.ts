/** C22 shared dimensions and fixed-step clocks. No wall clock or random state. */
import type { BouncerDef, DartDef, Pt } from './level';

export const MECHANICS = {
  ingotW: 38, ingotH: 22, ingotMass: 0.45,
  bouncerH: 14, bouncerCooldown: 0.2,
  dartWarn: 0.5, dartRadius: 3, dartKick: 350, dartCooldown: 0.3,
  tetherLength: 260,
} as const;

export function bouncerFrame(b: BouncerDef): { angle: number; normal: Pt; power: number } {
  const angle = Math.max(-45, Math.min(45, b.angle)) * Math.PI / 180;
  return { angle, normal: { x: Math.sin(angle), y: -Math.cos(angle) }, power: Math.max(900, Math.min(1400, b.power)) };
}

/** First shot is at least 0.5 s after start, including when phase wraps past a shot. */
export function dartClock(d: DartDef, t: number): { shot: number; warn: boolean; next: number } {
  const period = Math.max(MECHANICS.dartWarn, d.period);
  const phase = ((d.phase % period) + period) % period;
  let first = period - phase;
  if (first < MECHANICS.dartWarn) first += period;
  const shot = Math.floor((t - first + 1e-9) / period);
  const next = first + (Math.max(-1, shot) + 1) * period;
  return { shot, next, warn: next - t <= MECHANICS.dartWarn + 1e-9 };
}

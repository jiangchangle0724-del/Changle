/*
 * What the story's sounds do to the set (living.tsx): the wall shakes as the door slams, lightning comes with the
 * thunder, the lights go out with the power. Names are data/dramaFoley.ts's.
 */
/** What a sound does to the set: how hard it shakes it (hundredths of its height), how long, and what else. */
export type Blow = { shake?: [much: number, ms: number]; flash?: [color: string, alpha: number, ms: number]; pops?: number; pulse?: number; zoom?: number; out?: number; flick?: boolean; bolt?: boolean; burst?: "confetti" | "coins" };
const WHITE = "var(--dm-flash)";
export const BLOWS: Record<string, Blow> = {
  thunder: { bolt: true, flash: ["var(--dm-flash-cold)", 0.55, 900], shake: [0.7, 900] },
  thunderfar: { flash: ["var(--dm-flash-cold)", 0.2, 1100] },
  camera: { pops: 1 },
  cameras: { pops: 6 },
  electric: { flick: true, flash: ["var(--dm-flash-cold)", 0.4, 700] },
  gunshot: { flash: [WHITE, 0.5, 260], shake: [1.4, 380] },
  explosion: { flash: ["var(--dm-flash-fire)", 0.62, 900], shake: [2.4, 1300] },
  explosionfar: { flash: ["var(--dm-flash-fire)", 0.2, 900], shake: [0.6, 1100] },
  glassbreak: { flash: [WHITE, 0.24, 300], shake: [0.9, 420] },
  doorslam: { shake: [1.6, 520] },
  slam: { shake: [1.2, 420] },
  pound: { shake: [1, 700] },
  thud: { shake: [0.9, 380] },
  bodyfall: { shake: [1, 420] },
  kneel: { shake: [0.5, 300] },
  slap: { shake: [0.6, 240] },
  punch: { shake: [0.8, 300] },
  woodbreak: { shake: [1.2, 500] },
  gong: { shake: [0.4, 1200], flash: ["var(--dm-flash-gold)", 0.26, 1500] },
  carstart: { shake: [0.3, 1200] },
  engine: { shake: [0.4, 1600] },
  drumroll: { shake: [0.18, 1800] },
  heartbeat: { pulse: 3 },
  alarm: { pulse: 4 },
  error: { pulse: 1 },
  buzzer: { pulse: 1 },
  gasp: { zoom: 1.035 },
  gasps: { zoom: 1.05 },
  scream: { zoom: 1.06 },
  screamkid: { zoom: 1.06 },
  powerdown: { out: 1700 },
  powerup: { flick: true, flash: [WHITE, 0.3, 600] },
  switch: { out: 500 },
  magic: { flash: ["var(--dm-flash-gold)", 0.34, 1200] },
  shimmer: { flash: ["var(--dm-flash-gold)", 0.26, 1500] },
  fanfare: { burst: "confetti" },
  partyhorn: { burst: "confetti" },
  firecrackers: { pops: 6, burst: "confetti" },
  coins: { burst: "coins" },
  coinspill: { burst: "coins" },
};

/**
 * What the toy can do. A move writes where it wants every joint to be at a moment (rig.ts chases it with
 * springs), what its face does, and what floats out of it. Everything loops.
 */
import type { Mood } from "./face";
import { P, REST, type Pose } from "./rig";

export type FxKind = "heart" | "star" | "note" | "drop" | "zed" | "spark";
export type PropId = "mug" | "tea" | "phone" | "mic" | "sword" | "deck";
export type Out = {
  mood: Mood;
  /** the mouth, 0 to 1 */
  open: number;
  lookX: number;
  lookY: number;
  /** how far what it holds tips towards its mouth, in degrees */
  tip: number;
  /** a camera flash, 0 to 1 */
  flash: number;
  /** a blade's path through the air, 0 to 1 */
  slash: number;
};
type Fx = { kind: FxKind; /** seconds between two */ every: number; from: "head" | "mouth" | "eyes" | "handR" | "handL" | "hands" | "top"; colors?: readonly string[]; /** only in this part of the loop */ when?: [number, number] };
export type Move = {
  id: string;
  zh: string;
  en: string;
  /** seconds in a loop */
  loop: number;
  /** the springs: how quick, how bouncy (rig.ts) */
  hz?: number;
  z?: number;
  prop?: { id: PropId; /** which hand, or standing in front */ at: "R" | "front"; /** kept upright, turned to its face, or as the hand has it */ hold: "up" | "face" | "mouth" | "hand" };
  fx?: Fx;
  run: (t: number, p: Pose, o: Out) => void;
};

const { sin, cos, abs, PI, floor, min, max, exp } = Math;
const wave = (t: number, hz: number, ph = 0) => sin((t * hz + ph) * 2 * PI);
const ease = (a: number, b: number, t: number) => {
  const u = min(1, max(0, (t - a) / (b - a)));
  return u * u * (3 - 2 * u);
};
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
/** between two moments, fading in and out over `f` */
const during = (t: number, a: number, b: number, f = 0.12) => ease(a - f, a, t) * (1 - ease(b, b + f, t));
const arm = (p: Pose, s: "L" | "R" | "both", up: number, fwd: number, up2: number, fwd2: number) => {
  if (s !== "R") ((p[P.Lu] = up), (p[P.Lf] = fwd), (p[P.Lu2] = up2), (p[P.Lf2] = fwd2));
  if (s !== "L") ((p[P.Ru] = up), (p[P.Rf] = fwd), (p[P.Ru2] = up2), (p[P.Rf2] = fwd2));
};
/** a hop in `u` (0 to 1 of its time): a crouch, the air, a landing that gives */
const hop = (p: Pose, u: number, h: number, deep = 0.13) => {
  const [a, b] = [0.2, 0.7];
  if (u < a) p[P.sq] -= deep * sin((u / a) * PI * 0.5) ** 2;
  else if (u < b) {
    const k = (u - a) / (b - a);
    p[P.y] += h * 4 * k * (1 - k);
    p[P.sq] += mix(-deep, 0.11, ease(0, 0.22, k)) * (1 - ease(0.7, 1, k)) + -0.02 * ease(0.8, 1, k);
  } else {
    const k = (u - b) / (1 - b);
    p[P.sq] -= deep * 1.15 * exp(-3.4 * k) * cos(k * 7.5) * (1 - k * k) + 0.02 * (1 - k) - 0;
  }
};
/** down on every beat */
const bounce = (p: Pose, b: number, d = 0.045) => {
  p[P.sq] -= d * (0.5 + 0.5 * cos(2 * PI * b));
};
const GOLD = ["#ffc93c", "#ffe27a", "#ff8c42"] as const;
const PARTY = ["#ff5fa2", "#ffb82e", "#4be38f", "#31b9ff", "#b072ff"] as const;
const RED = ["#ff3d6e", "#ff5fa2", "#ff8fb8"] as const;

export const MOVES = [
  {
    id: "idle", zh: "站着", en: "Stand", loop: 60, hz: 2.4, z: 0.7,
    run(t, p) {
      const br = wave(t, 0.3);
      p[P.sq] += 0.011 * br;
      p[P.chP] = 1.3 * br;
      p[P.hdP] = 1.2 * wave(t, 0.3, -0.12);
      p[P.hdR] = 2.6 * wave(t, 0.085);
      p[P.hdY] = 5 * wave(t, 0.06, 0.2);
      p[P.hipR] = 1.6 * wave(t, 0.085, 0.1);
      p[P.Lu] += 2.2 * br;
      p[P.Ru] += 2.2 * br;
      p[P.Lu2] += 4 * wave(t, 0.3, -0.1);
      p[P.Ru2] += 4 * wave(t, 0.3, -0.1);
    },
  },
  {
    id: "wave", zh: "挥手", en: "Wave", loop: 4,
    run(t, p, o) {
      if (t < 0.6) hop(p, t / 0.6, 0.12);
      arm(p, "R", 128, 14, 150 + 27 * wave(t, 1.9), 16);
      p[P.chR] = 4;
      p[P.hdR] = -8 + 2 * wave(t, 0.95);
      p[P.hipR] = -3;
      o.mood = { mouth: "grin", eye: during(t, 1.6, 2.7) > 0.5 ? "smile" : undefined };
    },
  },
  {
    id: "cheer", zh: "欢呼", en: "Hooray", loop: 1.5, hz: 4.2, fx: { kind: "spark", every: 0.2, from: "hands", colors: PARTY },
    run(t, p, o) {
      hop(p, (t % 0.75) / 0.75, 0.24, 0.15);
      const s = wave(t, 2.67) * 9;
      arm(p, "L", 134 + s, 14, 158, 10);
      arm(p, "R", 134 - s, 14, 158, 10);
      p[P.legLo] = p[P.legRo] = 9 * abs(sin(((t % 0.75) / 0.75) * PI));
      p[P.hdP] = -6;
      o.mood = { eye: "smile", mouth: "grin" };
    },
  },
  {
    id: "dance", zh: "摇摆", en: "Sway", loop: 8.136, hz: 3.6, fx: { kind: "note", every: 1.017, from: "top", colors: PARTY },
    run(t, p, o) {
      const b = (t * 118) / 60;
      const s = sin(PI * b);
      bounce(p, b);
      p[P.x] = 0.05 * s;
      p[P.hipR] = 11 * s;
      p[P.chR] = -9 * s;
      p[P.hdR] = 8 * sin(PI * b - 0.5);
      p[P.hipY] = 8 * sin(PI * b * 0.5);
      arm(p, "L", 80 + 36 * s, 34, 116 + 34 * s, 58);
      arm(p, "R", 80 - 36 * s, 34, 116 - 34 * s, 58);
      p[P.legLs] = 9 * max(0, -s);
      p[P.legRs] = 9 * max(0, s);
      p[P.legLo] = p[P.legRo] = 5;
      o.mood = { mouth: "grin", eye: floor(b / 4) % 2 ? "smile" : undefined };
    },
  },
  {
    id: "twist", zh: "扭一扭", en: "Twist", loop: 7.273, hz: 4,
    run(t, p, o) {
      const b = (t * 132) / 60;
      const s = sin(PI * b);
      p[P.sq] -= 0.03 + 0.085 * (0.5 - 0.5 * cos((PI * b) / 4));
      p[P.hipY] = 34 * s;
      p[P.chY] = -40 * s;
      p[P.hdY] = 10 * s;
      p[P.chP] = 5;
      p[P.legLo] = p[P.legRo] = 8;
      arm(p, "L", 66 + 8 * s, 52 - 26 * s, 98, 78 - 20 * s);
      arm(p, "R", 66 - 8 * s, 52 + 26 * s, 98, 78 + 20 * s);
      o.mood = { mouth: "tongue", eye: floor(b / 8) % 2 ? "smile" : undefined };
    },
  },
  {
    id: "disco", zh: "迪斯科", en: "Disco", loop: 4.286, hz: 4.6, z: 0.5, fx: { kind: "star", every: 0.536, from: "handR", colors: GOLD },
    run(t, p, o) {
      const b = (t * 112) / 60;
      const up = floor(b) % 2 === 0;
      bounce(p, b, 0.05);
      if (up) arm(p, "R", 138, 6, 146, 4);
      else arm(p, "R", 50, 104, 48, 146);
      arm(p, "L", 60, -14, 48, 130);
      p[P.hipR] = up ? 12 : -9;
      p[P.chR] = up ? -10 : 5;
      p[P.hdY] = up ? -20 : 16;
      p[P.hdR] = up ? 6 : -4;
      p[P.legLo] = 10;
      p[P.legRo] = 6;
      o.mood = { eye: up ? undefined : "smile", mouth: "grin" };
      o.lookX = up ? -0.8 : 0.4;
      o.lookY = up ? 0.7 : 0;
    },
  },
  {
    id: "robot", zh: "机械舞", en: "Robot", loop: 5, hz: 7, z: 0.45,
    run(t, p, o) {
      const k = floor((t * 96) / 60) % 8;
      const A: [number, number, number, number, number, number, number, number, number, number][] = [
        // L up, fwd, up2, fwd2; R the same; body yaw; head yaw
        [90, 0, 0, 0, 90, 0, 0, 0, 0, 0],
        [90, 0, 172, 0, 90, 0, 0, 0, 0, 24],
        [90, 0, 0, 0, 90, 0, 172, 0, 0, -24],
        [90, 60, 90, 88, 36, 0, 24, 0, 22, 0],
        [36, 0, 24, 0, 90, 60, 90, 88, -22, 0],
        [90, 60, 172, 60, 90, 60, 172, 60, 0, 0],
        [90, 0, 172, 0, 90, 0, 172, 0, 16, 16],
        [36, 0, 24, 0, 36, 0, 24, 0, -16, -16],
      ];
      const a = A[k];
      arm(p, "L", a[0], a[1], a[2], a[3]);
      arm(p, "R", a[4], a[5], a[6], a[7]);
      p[P.chY] = a[8];
      p[P.hdY] = a[9];
      p[P.hdP] = k % 2 ? 6 : -2;
      p[P.hipR] = k % 2 ? 4 : -4;
      o.mood = { eye: "dash", mouth: "flat", brow: "none" };
    },
  },
  {
    id: "spin", zh: "转圈圈", en: "Spin", loop: 3.4, hz: 3.4, fx: { kind: "spark", every: 0.12, from: "hands", colors: GOLD, when: [0.5, 1.7] },
    run(t, p, o) {
      const go = ease(0.4, 1.85, t);
      p[P.yaw] = -28 * during(t, 0.1, 0.36, 0.18) + 1080 * go;
      p[P.sq] += -0.09 * during(t, 0.12, 0.34, 0.14) + 0.07 * during(t, 0.6, 1.5, 0.2);
      p[P.y] += 0.05 * during(t, 0.6, 1.5, 0.25);
      const out = during(t, 0.5, 1.6, 0.16);
      arm(p, "both", mix(46, 96, out), mix(20, 4, out), mix(40, 100, out), mix(30, 0, out));
      const woozy = during(t, 1.95, 3.0, 0.2);
      p[P.roll] = 7 * woozy * sin((t - 1.9) * 7);
      p[P.hdR] = 12 * woozy * sin((t - 1.9) * 7 - 1);
      o.mood = woozy > 0.4 ? { eye: "spiral", mouth: "wavy" } : { eye: out > 0.5 ? "closed" : undefined, mouth: "grin" };
      o.lookX = t * 2;
    },
  },
  {
    id: "flip", zh: "后空翻", en: "Backflip", loop: 2.7, hz: 5, z: 0.6, fx: { kind: "star", every: 0.09, from: "head", colors: GOLD, when: [1.02, 1.3] },
    run(t, p, o) {
      const crouch = during(t, 0.16, 0.36, 0.16);
      const k = min(1, max(0, (t - 0.44) / 0.62));
      p[P.sq] += -0.2 * crouch * (1 - ease(0.38, 0.46, t)) + (k > 0 && k < 1 ? 0.08 * (1 - k) : 0);
      if (k > 0 && k < 1) p[P.y] += 1.05 * 4 * k * (1 - k);
      p[P.pitch] = -360 * (k <= 0 ? 0 : k >= 1 ? 0 : k * k * (3 - 2 * k) * 0.35 + k * 0.65);
      if (t > 1.06) p[P.sq] -= 0.2 * exp(-6.5 * (t - 1.06)) * cos((t - 1.06) * 15);
      if (t < 0.4) arm(p, "both", 44, -52, 40, -40);
      else if (k < 0.3) arm(p, "both", 140, 24, 158, 20);
      else if (k < 0.94) (arm(p, "both", 62, 62, 80, 118), (p[P.legLs] = p[P.legRs] = 62), (p[P.hdP] = 12));
      else if (t < 1.32) arm(p, "both", 78, 26, 82, 40);
      else (arm(p, "both", 130, 10, 154, 6), (p[P.hdP] = -7));
      o.mood = t < 0.44 ? { brow: "angry", mouth: "flat" } : t < 1.1 ? { eye: "wide", mouth: "o" } : { eye: "smile", mouth: "grin" };
    },
  },
  {
    id: "heart", zh: "比心", en: "Finger heart", loop: 4, fx: { kind: "heart", every: 0.5, from: "handR", colors: RED },
    run(t, p, o) {
      const s = wave(t, 0.75);
      arm(p, "R", 92, 58, 150, 62);
      arm(p, "L", 58, -10, 46, 128);
      p[P.chR] = -4 + 2 * s;
      p[P.chY] = 8;
      p[P.hipR] = 4 * s;
      p[P.hdR] = 10 + 4 * s;
      bounce(p, t * 1.5, 0.025);
      o.mood = { eye: t % 4 < 2 ? "wink" : "smile", mouth: t % 4 < 2 ? "smile" : "grin", blush: 0.7 };
    },
  },
  {
    id: "laugh", zh: "大笑", en: "Laugh", loop: 3, hz: 5,
    run(t, p, o) {
      const q = wave(t, 5);
      const big = during(t, 0.2, 2.2, 0.3);
      p[P.chP] = -8 * big + 2.5 * q;
      p[P.hdP] = -10 * big + 3 * q;
      p[P.hdR] = 5 * wave(t, 0.67);
      p[P.sq] += 0.018 * q;
      arm(p, "L", 46 + 3 * q, 66, 66, 146);
      arm(p, "R", 46 - 3 * q, 66, 66, 146);
      o.open = 0.62 + 0.38 * q;
      o.mood = { eye: big > 0.6 ? "squeeze" : "smile", mouth: "open" };
    },
  },
  {
    id: "cry", zh: "大哭", en: "Bawl", loop: 3, hz: 5, fx: { kind: "drop", every: 0.11, from: "eyes", colors: ["#7fd0ff", "#a9e2ff"] },
    run(t, p, o) {
      const q = wave(t, 3);
      p[P.hdP] = -9 + 3 * q;
      p[P.hdR] = 6 * wave(t, 0.67);
      p[P.chP] = -3;
      p[P.sq] += 0.012 * q;
      arm(p, "L", 30 + 5 * q, 12, 14, 0);
      arm(p, "R", 30 - 5 * q, 12, 14, 0);
      o.open = 0.55 + 0.45 * abs(q);
      o.mood = { eye: "closed", brow: "worried", mouth: "wail", tears: true };
    },
  },
  {
    id: "angry", zh: "生气", en: "Stomp", loop: 1.2, hz: 6, z: 0.6, fx: { kind: "spark", every: 0.15, from: "top", colors: ["#ffffff", "#ffd9d0"] },
    run(t, p, o) {
      const left = t < 0.6;
      const u = (t % 0.6) / 0.6;
      const lift = u < 0.45 ? sin((u / 0.45) * PI) : 0;
      p[left ? P.legLs : P.legRs] = 40 * lift;
      p[left ? P.ftL : P.ftR] = 14 * lift;
      p[P.roll] = (left ? 3.5 : -3.5) * lift;
      if (u > 0.45) p[P.sq] -= 0.075 * exp(-9 * (u - 0.45)) * cos((u - 0.45) * 26);
      arm(p, "both", 34, -14, 20 + 5 * wave(t, 8), 0);
      p[P.chP] = 7;
      p[P.hdP] = 4;
      o.mood = { brow: "angry", mouth: "grit", blush: 0.75 };
    },
  },
  {
    id: "shy", zh: "害羞", en: "Shy", loop: 5, hz: 2.6,
    run(t, p, o) {
      const s = wave(t, 0.4);
      p[P.chY] = 15 * s;
      p[P.hipR] = 4 * s;
      p[P.hdR] = 9 * wave(t, 0.4, -0.1);
      p[P.hdP] = 9;
      arm(p, "L", 36, 66, 74 + 5 * wave(t, 1.6), 150);
      arm(p, "R", 36, 66, 74 - 5 * wave(t, 1.6), 150);
      p[P.legLo] = p[P.legRo] = -4;
      o.mood = { brow: "worried", mouth: "tiny", blush: 1 };
      o.lookX = s > 0 ? 1 : -1;
      o.lookY = -0.9;
    },
  },
  {
    id: "bless", zh: "拜年", en: "New Year's bow", loop: 3.4, hz: 4, fx: { kind: "star", every: 0.22, from: "top", colors: ["#ffc93c", "#ff5a4d", "#ffe27a"] },
    run(t, p, o) {
      const shake = during(t, 0.15, 1.5, 0.15) * wave(t, 2.6);
      const down = during(t, 1.85, 2.6, 0.22);
      arm(p, "both", 60 + 7 * shake, 64, 92 + 12 * shake, 151);
      p[P.chP] = 26 * down + 2 * shake;
      p[P.hipP] = 8 * down;
      p[P.hdP] = 12 * down + 2 * shake;
      o.mood = { eye: "smile", mouth: "grin", blush: 0.4 };
    },
  },
  {
    id: "cheers", zh: "干杯", en: "Cheers", loop: 3.8, prop: { id: "mug", at: "R", hold: "up" },
    run(t, p, o) {
      const out = during(t, 0.3, 1.1, 0.24);
      const clink = during(t, 0.62, 0.8, 0.09);
      const drink = during(t, 1.6, 2.7, 0.26);
      arm(p, "R", mix(mix(58, 100, out), 62, drink), mix(mix(46, 40 + 18 * clink, out), 74, drink), mix(mix(86, 116, out), 132, drink), mix(mix(70, 52 + 14 * clink, out), 126, drink));
      arm(p, "L", 60, -12, 46, 130);
      p[P.chP] = -5 * drink + 3 * clink;
      p[P.hdP] = -13 * drink;
      p[P.hdR] = 5 * out;
      p[P.hipR] = -4 * out;
      if (t > 0.62 && t < 1.1) p[P.sq] -= 0.03 * exp(-9 * (t - 0.62)) * cos((t - 0.62) * 24);
      o.tip = 62 * drink;
      o.mood = drink > 0.5 ? { eye: "closed", mouth: "o" } : t > 2.9 ? { eye: "smile", mouth: "grin", blush: 0.8 } : { mouth: "grin", blush: 0.3 };
    },
  },
  {
    id: "tea", zh: "喝奶茶", en: "Bubble tea", loop: 5, prop: { id: "tea", at: "R", hold: "up" }, fx: { kind: "heart", every: 0.5, from: "head", colors: RED, when: [3.1, 4.4] },
    run(t, p, o) {
      const sip = during(t, 0.5, 2.7, 0.3);
      const s = wave(t, 0.6);
      arm(p, "R", mix(54, 66, sip), mix(66, 82, sip), mix(100, 122, sip), mix(110, 132, sip));
      arm(p, "L", 46, 66, 82, 148);
      p[P.hdP] = 6 * sip;
      p[P.hdR] = 5 * s;
      p[P.hipR] = 5 * s;
      p[P.chR] = -4 * s;
      p[P.hdY] = -8 * sip;
      o.tip = 12 * sip;
      o.mood = sip > 0.5 ? { eye: t % 1.4 < 0.9 ? undefined : "closed", mouth: "pout", blush: 0.4 } : t > 3 ? { eye: "smile", mouth: "grin", blush: 0.9 } : { mouth: "smile" };
    },
  },
  {
    id: "photo", zh: "自拍", en: "Selfie", loop: 3.6, prop: { id: "phone", at: "R", hold: "face" }, fx: { kind: "spark", every: 0.07, from: "handR", colors: ["#ffffff", "#ffe27a"], when: [1.5, 1.72] },
    run(t, p, o) {
      const second = t > 2.1;
      arm(p, "R", 104, 44, 112, 42);
      arm(p, "L", 112, second ? 30 : 48, 158, second ? 20 : 74);
      p[P.chY] = -12;
      p[P.hdY] = -18;
      p[P.hdR] = second ? -12 : 11;
      p[P.hipR] = second ? 5 : -5;
      o.flash = t > 1.5 ? exp(-9 * (t - 1.5)) : 0;
      o.mood = second ? { eye: "smile", mouth: "tongue" } : { eye: "wink", mouth: "grin" };
      o.lookX = -0.8;
    },
  },
  {
    id: "sing", zh: "唱歌", en: "Sing", loop: 6, prop: { id: "mic", at: "R", hold: "mouth" }, fx: { kind: "note", every: 0.42, from: "mouth", colors: PARTY },
    run(t, p, o) {
      const s = wave(t, 0.5);
      arm(p, "R", 60, 76, 128, 120);
      arm(p, "L", 88 + 30 * wave(t, 0.33), 26, 112 + 26 * wave(t, 0.33, -0.05), 24);
      p[P.chR] = 7 * s;
      p[P.hipR] = -6 * s;
      p[P.hdR] = 10 * wave(t, 0.5, -0.08);
      p[P.hdP] = -8 * during(t, 3.4, 5.2, 0.3);
      bounce(p, t * 2, 0.02);
      const v = abs(wave(t, 1.5)) * (0.55 + 0.45 * abs(wave(t, 0.41)));
      o.open = t > 3.4 && t < 5.2 ? 0.95 : 0.12 + 0.75 * v;
      o.mood = { eye: during(t, 3.3, 5.3) > 0.4 ? "closed" : floor(t) % 2 ? "smile" : undefined, mouth: "open" };
    },
  },
  {
    id: "dj", zh: "打碟", en: "DJ", loop: 7.68, hz: 5, prop: { id: "deck", at: "front", hold: "up" }, fx: { kind: "note", every: 0.48, from: "top", colors: PARTY },
    run(t, p, o) {
      const b = (t * 125) / 60;
      bounce(p, b, 0.045);
      p[P.z] = -0.24;
      const scratch = floor(b / 4) % 2 ? wave(b, 2) : wave(b, 0.5);
      p[P.hdP] = 5 + 7 * (0.5 + 0.5 * cos(2 * PI * b));
      p[P.chP] = 7;
      p[P.hipR] = 5 * sin(PI * b);
      if (floor(b / 8) % 2) arm(p, "L", 112, 20, 158, 40 + 10 * wave(b, 0.5));
      else arm(p, "L", 60, 62, 70, 84 + 9 * wave(b, 0.5, 0.3));
      arm(p, "R", 60, 62, 70, 84 + 16 * scratch);
      o.mood = { eye: floor(b / 8) % 2 ? "smile" : undefined, mouth: floor(b / 4) % 2 ? "grin" : "smirk" };
      o.lookY = -0.6;
    },
  },
  {
    id: "sword", zh: "耍剑", en: "Swordplay", loop: 3.2, hz: 6.5, z: 0.62, prop: { id: "sword", at: "R", hold: "hand" }, fx: { kind: "spark", every: 0.05, from: "handR", colors: ["#ffffff", "#ffe27a"], when: [2.0, 2.24] },
    run(t, p, o) {
      p[P.legLo] = p[P.legRo] = 14;
      p[P.sq] -= 0.04;
      if (t < 0.55) (arm(p, "R", 142, -24, 150, -40), arm(p, "L", 74, 60, 84, 84), (p[P.chY] = -30), (p[P.hipY] = -10));
      else if (t < 1.05) (arm(p, "R", 58, 104, 52, 150), arm(p, "L", 70, -30, 60, -20), (p[P.chY] = 34), (p[P.hipY] = 12), (p[P.chP] = 8));
      else if (t < 1.45) (arm(p, "R", 52, 116, 44, 160), arm(p, "L", 66, -34, 60, -20), (p[P.chY] = 38), (p[P.hipY] = 14));
      else if (t < 1.95) (arm(p, "R", 118, 0, 126, -14), arm(p, "L", 80, 50, 90, 70), (p[P.chY] = -26), (p[P.hipY] = -8));
      else (arm(p, "R", 122, 30, 172, 40), arm(p, "L", 78, 70, 88, 92), (p[P.chY] = 6));
      o.slash = t > 0.55 && t < 0.86 ? (t - 0.55) / 0.31 : t > 1.45 && t < 1.76 ? 1 + (t - 1.45) / 0.31 : 0;
      o.mood = { brow: "angry", mouth: t > 1.95 ? "smirk" : t > 0.5 && t < 0.9 ? "open" : "flat" };
      o.open = t > 0.5 && t < 0.9 ? 0.6 : 0;
    },
  },
  {
    id: "kungfu", zh: "功夫", en: "Kung fu", loop: 2.4, hz: 7, z: 0.58, fx: { kind: "star", every: 0.04, from: "hands", colors: GOLD, when: [0.5, 0.58] },
    run(t, p, o) {
      const right = t % 1.2 < 0.6 === t < 1.2;
      const u = t % 0.6;
      const hit = u > 0.12;
      p[P.legLo] = p[P.legRo] = 19;
      p[P.legLs] = 10;
      p[P.legRs] = -10;
      p[P.sq] -= 0.07 - (hit ? 0.02 * exp(-10 * (u - 0.12)) : 0);
      const punch: [number, number, number, number] = [88, 78, 90, 86];
      const back: [number, number, number, number] = [52, -34, 94, 66];
      arm(p, "R", ...(right && hit ? punch : back));
      arm(p, "L", ...(!right && hit ? punch : back));
      p[P.chY] = (right ? 1 : -1) * (hit ? 24 : -8);
      p[P.hdP] = 4;
      o.open = hit && u < 0.34 ? 0.8 : 0;
      o.mood = { brow: "angry", mouth: hit && u < 0.34 ? "open" : "flat" };
    },
  },
  {
    id: "think", zh: "想一想", en: "Hmm", loop: 6, hz: 3, fx: { kind: "spark", every: 0.06, from: "top", colors: GOLD, when: [4.2, 4.5] },
    run(t, p, o) {
      const eureka = ease(4.1, 4.3, t) * (1 - ease(5.7, 5.95, t));
      arm(p, "R", mix(46, 96, eureka), mix(78, 40, eureka), mix(144, 170, eureka), mix(132, 50, eureka));
      arm(p, "L", 40, 66, 82, 148);
      p[P.hdR] = mix(9, -4, eureka);
      p[P.hdY] = mix(12, 0, eureka);
      p[P.hdP] = mix(-3, -6, eureka) + 1.5 * wave(t, 0.5);
      p[P.chY] = 5;
      if (t > 4.15 && t < 4.75) hop(p, (t - 4.15) / 0.6, 0.12);
      o.mood = eureka > 0.5 ? { eye: "wide", mouth: "grin" } : { brow: "worried", mouth: "flat" };
      o.lookX = mix(0.9, 0, eureka);
      o.lookY = mix(0.9, 0, eureka);
    },
  },
  {
    id: "zombie", zh: "僵尸跳", en: "Hopping zombie", loop: 1.24, hz: 6,
    run(t, p, o) {
      hop(p, (t % 0.62) / 0.62, 0.2, 0.1);
      arm(p, "both", 88, 82, 90, 86);
      p[P.hdR] = t < 0.62 ? 6 : -6;
      o.mood = { eye: "dash", brow: "none", mouth: "tongue" };
    },
  },
  {
    id: "sleep", zh: "打瞌睡", en: "Doze off", loop: 5.2, hz: 2.6, z: 0.55, fx: { kind: "zed", every: 1.05, from: "head", colors: ["#a9b8ff", "#d6c8ff", "#ffffff"] },
    run(t, p, o) {
      p[P.y] -= 0.225;
      p[P.legLs] = p[P.legRs] = 80;
      p[P.legLo] = p[P.legRo] = 15;
      p[P.ftL] = p[P.ftR] = -6;
      arm(p, "both", 27, 30, 40, 66);
      const nod = t < 4.1 ? ease(0, 4.1, t) : 1 - ease(4.1, 4.26, t) * 1.35 + ease(4.4, 5.1, t) * 0.35;
      p[P.hdP] = 3 + 24 * nod;
      p[P.hdR] = 7 * wave(t, 0.19);
      p[P.chP] = 3 + 8 * nod;
      p[P.sq] += 0.014 * wave(t, 0.385);
      o.open = 0;
      o.mood = t > 4.16 && t < 4.7 ? { eye: "wide", mouth: "tiny" } : { eye: "closed", brow: "none", mouth: "o" };
    },
  },
] as const satisfies readonly Move[];

export type MoveId = (typeof MOVES)[number]["id"];
export const MOVE: Record<MoveId, Move> = Object.fromEntries(MOVES.map((m) => [m.id, m])) as Record<MoveId, Move>;

export const newOut = (): Out => ({ mood: {}, open: 0, lookX: 0, lookY: 0, tip: 0, flash: 0, slash: 0 });

/** where a move wants everything, `t` seconds in */
export function runMove(id: MoveId, t: number, p: Pose): Out {
  const m = MOVE[id];
  const o = newOut();
  p.set(REST);
  m.run(t % m.loop, p, o);
  return o;
}

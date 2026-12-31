/**
 * 趁热打铁, the sounds. What the forge sounds like is made here from sums of ringing tones and noise: bronze for the round
 * puck, a stone chime for the square one, a bell for every lantern, a big gong when one falls in the fire. Two things are
 * recorded: the old smith who calls the match, and the people round the table (voice.ts). It all goes through the site's own
 * sound (lib/audio): one way to turn it on, one way to turn it off.
 */
import type { Lang } from "../../i18n";
import { bus, impulse, onAudioReset, type Bus } from "../../lib/audio/engine";
import { CLIPS } from "./voice";

const SR = 32000;
const noise = (n: number, seed: number) => {
  let s = seed;
  const o = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    s = (s * 16807) % 2147483647;
    o[i] = (s / 2147483647) * 2 - 1;
  }
  return o;
};
/** Something struck: each tone [pitch, strength, seconds to die, seconds to come up, bend], and the hiss of the blow [strength, seconds, how bright, how thin]. */
function ring(sec: number, tones: number[][], hiss?: number[]) {
  const n = Math.floor(sec * SR);
  const o = new Float32Array(n);
  for (const [f, a, d, rise = 0, bend = 0] of tones) {
    let ph = 0;
    const k = Math.exp(-1 / (d * SR * 0.22));
    let e = a;
    for (let i = 0; i < n; i++) {
      ph += (f * (1 + bend * Math.exp(-i / (SR * 0.09))) * 6.28318) / SR;
      o[i] += Math.sin(ph) * e * (rise ? 1 - Math.exp(-i / (rise * SR)) : 1);
      e *= k;
      if (e < 1e-5) break;
    }
  }
  if (hiss) {
    const w = noise(n, 91);
    const [a, d, lp, hp = 0] = hiss;
    let l = 0;
    let h = 0;
    for (let i = 0; i < n; i++) {
      l += (w[i] - l) * lp;
      h += (l - h) * hp;
      o[i] += (l - h) * a * Math.exp(-i / (d * SR));
    }
  }
  let top = 0;
  for (let i = 0; i < n; i++) top = Math.max(top, Math.abs(o[i]));
  for (let i = 0; i < n; i++) o[i] = (o[i] / top) * 0.9 * Math.min(1, (n - i) / 400);
  return o;
}
const MAKE = {
  round: () =>
    ring(
      1.5,
      [
        [523, 1, 1.5],
        [797, 0.6, 1.1],
        [1088, 0.5, 0.9],
        [1490, 0.34, 0.6],
        [2130, 0.2, 0.36],
        [3010, 0.12, 0.2],
      ],
      [0.5, 0.004, 0.7],
    ),
  square: () =>
    ring(
      1.1,
      [
        [880, 1, 0.95],
        [1602, 0.5, 0.6],
        [2230, 0.36, 0.42],
        [3420, 0.2, 0.22],
        [4980, 0.1, 0.1],
      ],
      [0.6, 0.003, 0.9],
    ),
  clang: () =>
    ring(
      1.8,
      [
        [311, 1, 1.6],
        [466, 0.7, 1.3],
        [712, 0.6, 1],
        [1013, 0.4, 0.7],
        [1555, 0.3, 0.4],
        [2390, 0.2, 0.2],
      ],
      [0.8, 0.008, 0.6],
    ),
  wall: () =>
    ring(
      0.12,
      [
        [1720, 0.5, 0.05],
        [2650, 0.4, 0.035],
      ],
      [1, 0.009, 0.55],
    ),
  bead: () =>
    ring(
      0.09,
      [
        [4100, 0.7, 0.06],
        [6230, 0.4, 0.04],
      ],
      [0.5, 0.003, 0.9],
    ),
  shot: () =>
    ring(
      0.2,
      [
        [196, 0.9, 0.09, 0, 1.6],
        [1330, 0.14, 0.09],
      ],
      [1, 0.022, 0.32, 0.02],
    ),
  dry: () => ring(0.07, [[620, 0.5, 0.03]], [0.7, 0.006, 0.5]),
  scoop: () => ring(0.42, [[300, 0.05, 0.2]], [1, 0.12, 0.5, 0.12]),
  thud: () =>
    ring(
      0.4,
      [
        [92, 1, 0.3, 0, 0.7],
        [171, 0.4, 0.14],
      ],
      [0.5, 0.012, 0.18],
    ),
  drum: () =>
    ring(
      0.75,
      [
        [74, 1, 0.62, 0, 0.75],
        [139, 0.42, 0.3, 0, 0.3],
        [226, 0.2, 0.14],
      ],
      [0.5, 0.013, 0.2],
    ),
  rim: () =>
    ring(
      0.09,
      [
        [1010, 0.7, 0.035],
        [1630, 0.4, 0.024],
      ],
      [0.7, 0.004, 0.6],
    ),
  gong: () =>
    ring(
      4.6,
      [
        [88, 1, 4.4, 0, 0.05],
        [131, 0.8, 3.8, 0.02, 0.05],
        [176, 0.7, 3.4, 0.03, 0.04],
        [233, 0.6, 3, 0.05, 0.04],
        [309, 0.55, 2.6, 0.08, 0.03],
        [402, 0.5, 2.2, 0.11, 0.03],
        [523, 0.42, 1.9, 0.14, 0.02],
        [691, 0.36, 1.5, 0.17, 0.02],
        [912, 0.28, 1.2, 0.2],
        [1240, 0.2, 0.9, 0.22],
        [1735, 0.13, 0.7, 0.24],
      ],
      [0.35, 0.02, 0.35],
    ),
  burst: () => {
    const n = SR * 2;
    const o = new Float32Array(n);
    const w = noise(n, 5);
    let l = 0;
    let h = 0;
    for (let i = 0; i < n; i++) {
      const t = i / SR;
      l += (w[i] - l) * (0.05 + 0.4 * Math.exp(-t * 3));
      h += (l - h) * 0.02;
      o[i] = (l - h) * Math.min(1, t * 30) * Math.exp(-t * 2.1);
    }
    for (let k = 0; k < 170; k++) {
      const at = Math.floor((0.06 + Math.pow((k * 0.6180339) % 1, 1.4) * 1.7) * SR);
      const a = 0.5 * ((k * 0.7548) % 1);
      for (let i = 0; i < 70 && at + i < n; i++) o[at + i] += w[(k * 811 + i) % n] * a * Math.exp(-i / 14);
    }
    return o;
  },
  crowd: () => {
    const sec = 3;
    const n = Math.floor(SR * sec);
    const o = new Float32Array(n);
    const w = noise(n, 1234);
    const bands = [
      [430, 0.035],
      [760, 0.05],
      [1180, 0.06],
      [2100, 0.09],
    ];
    for (const [f, q] of bands) {
      const c = 2 * Math.cos((6.28318 * f) / SR);
      const r = 1 - q;
      let a = 0;
      let b = 0;
      for (let i = 0; i < n; i++) {
        const y = w[(i * 7 + f) % n] * q + c * r * a - r * r * b;
        b = a;
        a = y;
        const t = i / SR;
        o[i] += y * Math.min(1, t * 6) * Math.exp(-Math.max(0, t - 0.7) * 1.35) * (0.8 + 0.2 * Math.sin(t * 9 + f));
      }
    }
    for (let k = 0; k < 260; k++) {
      const at = Math.floor((0.12 + ((k * 0.6180339) % 1) * 2.4) * SR);
      const a = 0.55 * ((k * 0.7548) % 1) * Math.exp(-(at / SR) * 0.7);
      for (let i = 0; i < 260 && at + i < n; i++) o[at + i] += w[(k * 577 + i * 3) % n] * a * Math.exp(-i / 60);
    }
    return o;
  },
  // a lantern is a small bell; the smaller gong of an opera band, whose note climbs; the cymbals; a wood block for the last seconds
  chime: () =>
    ring(
      1.5,
      [
        [1046.5, 1, 1.3],
        [2093, 0.42, 0.8],
        [2824, 0.3, 0.5],
        [4186, 0.16, 0.3],
        [5631, 0.08, 0.16],
      ],
      [0.25, 0.002, 0.95],
    ),
  small: () =>
    ring(
      1.2,
      [
        [402, 1, 0.95, 0, -0.1],
        [611, 0.8, 0.8, 0, -0.11],
        [838, 0.6, 0.62, 0, -0.09],
        [1207, 0.42, 0.42, 0, -0.08],
        [1688, 0.3, 0.3],
        [2411, 0.2, 0.2],
      ],
      [0.5, 0.01, 0.6],
    ),
  wood: () =>
    ring(
      0.16,
      [
        [905, 1, 0.075],
        [1420, 0.55, 0.05],
        [2290, 0.3, 0.03],
      ],
      [0.5, 0.003, 0.8],
    ),
  cymbal: () => {
    const n = Math.floor(SR * 0.9);
    const o = new Float32Array(n);
    const w = noise(n, 33);
    let h = 0;
    for (let i = 0; i < n; i++) {
      h += (w[i] - h) * 0.5;
      const t = i / SR;
      o[i] = (w[i] - h) * 0.6 * Math.exp(-t * 6.5);
      for (const f of [3170, 4210, 5230, 6870, 8110]) o[i] += 0.09 * Math.sin(6.28318 * f * t + Math.sin(t * 900) * 0.7) * Math.exp(-t * 7);
    }
    return o;
  },
  // the millstone on its bed: a loop of grit; ice breaking; a cold wind; a stone sinking into its ring
  grind: () => {
    const n = SR * 3;
    const o = new Float32Array(n);
    const w = noise(n, 211);
    let a = 0;
    let b = 0;
    for (let i = 0; i < n; i++) {
      a += (w[i] - a) * 0.07;
      b += (a - b) * 0.012;
      const t = i / SR;
      o[i] = (a - b) * (0.75 + 0.25 * Math.sin(6.28318 * t * 3) * Math.sin(6.28318 * t * 5 + 1));
    }
    for (let k = 0; k < 90; k++) {
      const at = Math.floor(((k * 0.6180339) % 1) * (n - 400));
      for (let i = 0; i < 160; i++) o[at + i] += w[(k * 97 + i) % n] * 0.28 * ((k * 0.7548) % 1) * Math.exp(-i / 30);
    }
    for (let i = 0; i < 1600; i++) {
      const m = i / 1600;
      o[i] = o[i] * m + o[n - 1600 + i] * (1 - m);
    }
    return o.subarray(0, n - 1600);
  },
  shatter: () => {
    const n = Math.floor(SR * 0.9);
    const o = new Float32Array(n);
    const w = noise(n, 71);
    for (let i = 0; i < n; i++) o[i] = (w[i] - (w[i - 1] || 0)) * 0.5 * Math.exp((-i / SR) * 26);
    for (let k = 0; k < 46; k++) {
      const at = Math.floor(Math.pow((k * 0.6180339) % 1, 1.8) * 0.42 * SR);
      const f = 2100 + 5200 * ((k * 0.7548) % 1);
      const a = 0.34 * (1 - k / 60);
      for (let i = 0; i < 3200 && at + i < n; i++) o[at + i] += Math.sin((6.28318 * f * i) / SR) * a * Math.exp(-i / (260 + 500 * ((k * 0.31) % 1)));
    }
    return o;
  },
  chill: () => {
    const n = Math.floor(SR * 1.7);
    const o = new Float32Array(n);
    const w = noise(n, 19);
    let a = 0;
    let b = 0;
    for (let i = 0; i < n; i++) {
      const t = i / SR;
      const f = 700 + 900 * Math.sin(t * 2.2);
      const c = 2 * Math.cos((6.28318 * f) / SR);
      const y = w[i] * 0.05 + c * 0.965 * a - 0.931 * b;
      b = a;
      a = y;
      o[i] = y * Math.min(1, t * 5) * Math.exp(-Math.max(0, t - 0.5) * 2.6);
    }
    return o;
  },
  lock: () =>
    ring(
      2.2,
      [
        [261.6, 1, 1.9],
        [392, 0.8, 1.6],
        [523.3, 0.6, 1.3],
        [784, 0.4, 0.9],
        [1046.5, 0.25, 0.6],
        [77, 1.1, 0.25, 0, 0.8],
      ],
      [0.7, 0.012, 0.25],
    ),
  // the Nian: a throat, not an animal anyone has recorded; and a yelp when it has had enough
  growl: () => {
    const n = Math.floor(SR * 1.5);
    const o = new Float32Array(n);
    const w = noise(n, 401);
    const slow = (i: number, every: number) => {
      const a = Math.floor(i / every);
      const f = i / every - a;
      return w[a % n] * (1 - f) + w[(a + 1) % n] * f;
    };
    let ph = 0;
    for (let i = 0; i < n; i++) {
      const t = i / SR;
      const f = 78 * (1 + 0.35 * Math.exp(-Math.pow((t - 0.35) / 0.25, 2))) * (1 + 0.03 * slow(i, 240));
      ph += f / SR;
      let y = 0;
      for (let k = 1; k < 26; k++) {
        const h = k * f;
        const form =
          Math.exp(-Math.pow((h - 340) / 170, 2)) + 0.7 * Math.exp(-Math.pow((h - 860) / 240, 2)) + 0.28 * Math.exp(-Math.pow((h - 1900) / 500, 2)) + 0.05;
        y += Math.sin(6.28318 * k * ph) * form;
      }
      o[i] =
        y * (0.62 + 0.38 * Math.sin(6.28318 * 27 * t + 2 * slow(i, 1400))) * Math.min(1, t * 12) * Math.exp(-Math.max(0, t - 0.75) * 4.5) +
        w[i] * 0.1 * Math.exp(-Math.pow((t - 0.4) / 0.35, 2));
    }
    return o;
  },
  yelp: () => {
    const n = Math.floor(SR * 0.42);
    const o = new Float32Array(n);
    let ph = 0;
    for (let i = 0; i < n; i++) {
      const t = i / SR;
      ph += (980 - 900 * t + 260 * Math.sin(t * 34) * Math.exp(-t * 5)) / SR;
      o[i] = (Math.sin(6.28318 * ph) + 0.4 * Math.sin(12.5664 * ph) + 0.2 * Math.sin(18.85 * ph)) * Math.min(1, t * 60) * Math.exp(-t * 7);
    }
    return o;
  },
  chomp: () =>
    ring(
      0.5,
      [
        [61, 1, 0.34, 0, 0.9],
        [143, 0.6, 0.16],
        [310, 0.2, 0.05],
      ],
      [1, 0.03, 0.45],
    ),
  out: () =>
    ring(
      0.9,
      [
        [150, 1, 0.7, 0, 2.2],
        [75, 0.8, 0.8, 0, 2.2],
      ],
      [0.7, 0.02, 0.3],
    ),
  fire: () => {
    const n = SR * 5;
    const o = new Float32Array(n);
    const w = noise(n + 9, 77);
    let l = 0;
    for (let i = 0; i < n; i++) {
      l += (w[i] - l) * 0.02;
      o[i] = l * 1.5 * (0.8 + 0.2 * Math.sin((i / n) * 6.28318 * 3));
    }
    for (let k = 0; k < 64; k++) {
      const at = Math.floor(((k * 0.6180339) % 1) * (n - 900));
      const a = 0.1 + 0.5 * Math.pow((k * 0.7548) % 1, 5);
      for (let i = 0; i < 240; i++) o[at + i] += w[(k * 313 + i) % n] * a * Math.exp(-i / (18 + 40 * ((k * 0.31) % 1)));
    }
    for (let i = 0; i < 1600; i++) {
      const m = i / 1600;
      o[i] = o[i] * m + o[n - 1600 + i] * (1 - m);
    }
    return o.subarray(0, n - 1600);
  },
};

export type Note = keyof typeof MAKE;
/** In the order they are wanted. */
const ORDER: Note[] = [
  "shot",
  "round",
  "square",
  "wall",
  "bead",
  "dry",
  "scoop",
  "drum",
  "rim",
  "thud",
  "clang",
  "gong",
  "burst",
  "crowd",
  "fire",
  "wood",
  "chime",
  "small",
  "cymbal",
  "lock",
  "shatter",
  "growl",
  "chomp",
  "yelp",
  "chill",
  "out",
  "grind",
];
const made: Partial<Record<Note, Float32Array<ArrayBuffer>>> = {};
let making = false;
/** Works them all out, one at a time between two pictures (a phone needs a second or two in all): once a visit. */
export function forgeSounds() {
  if (making) return;
  making = true;
  let i = 0;
  const next = () => {
    const k = ORDER[i++];
    if (!k) return;
    const o = MAKE[k]();
    let top = 0;
    for (const x of o) top = Math.max(top, Math.abs(x));
    if (top > 0.95) for (let q = 0; q < o.length; q++) o[q] *= 0.95 / top;
    made[k] = o as Float32Array<ArrayBuffer>;
    window.setTimeout(next, 8);
  };
  window.setTimeout(next, 60);
}
const buffers = new Map<Note, AudioBuffer>();
function bufferOf(c: AudioContext, k: Note): AudioBuffer | null {
  const old = buffers.get(k);
  if (old) return old;
  const o = made[k];
  if (!o) return null;
  const b = c.createBuffer(1, o.length, SR);
  b.copyToChannel(o, 0);
  buffers.set(k, b);
  return b;
}

/* the recordings: one file a language, fetched once, each line decoded when it is first wanted */
type Tongue = Lang | "crowd";
const files: Partial<Record<Tongue, Promise<ArrayBuffer | null>>> = {};
const said = new Map<string, Promise<AudioBuffer | null>>();
const FILE: Record<Tongue, string> = { zh: "/sounds/strike/voice-zh.mp3", en: "/sounds/strike/voice-en.mp3", crowd: "/sounds/strike/crowd.mp3" };
/** Fetch a recording before it is wanted. */
export function fetchVoice(which: Tongue): Promise<ArrayBuffer | null> {
  return (files[which] ??= fetch(FILE[which])
    .then((r) => (r.ok ? r.arrayBuffer() : null))
    .catch(() => null)
    .then((f) => {
      if (!f) delete files[which]; // (no signal just now: asked for again the next time)
      return f;
    }));
}
function clip(c: AudioContext, which: Tongue, id: string): Promise<AudioBuffer | null> {
  const key = `${which}/${id}`;
  const old = said.get(key);
  if (old) return old;
  const p = fetchVoice(which).then((f) => {
    const at = CLIPS[which][id];
    if (!f || !at) {
      said.delete(key);
      return null;
    }
    return c.decodeAudioData(f.slice(at[0], at[0] + at[1])).catch(() => null);
  });
  said.set(key, p);
  return p;
}

type Chain = { b: Bus; bus: GainNode; room: ConvolverNode; mouth: GainNode; fire: GainNode | null; grit: GainNode | null; loops: AudioBufferSourceNode[] };
export type Hit = { vol?: number; pan?: number; rate?: number; at?: number; wet?: number };
/* the drums: they lean forward as a puck nears a fire, and double at the end */
const BEAT = ["X...x...X.x.x...", "X..xx..xX..xx.xx", "X.xxX.xxX.xxXxxx"];
export type Forge = ReturnType<typeof forge>;

/** This table's sounds. `stop` when it is left. */
export function forge() {
  let chain: Chain | null = null;
  let near: number[] = [];
  let beatAt = 0;
  let step = 0;
  let speaking: [AudioBufferSourceNode, GainNode] | null = null;
  let over = false;
  const off = onAudioReset(() => {
    chain = null; // (the site has a new sound card: everything is laid anew on it)
    speaking = null;
    buffers.clear();
    said.clear();
  });

  /** The way out, or null: the sound is off, or no tap has let the page make any yet. */
  function out(): Chain | null {
    const b = over ? null : bus();
    if (!b || b.c.state !== "running") return null;
    if (chain?.b.c === b.c) return chain;
    const { c } = b;
    const squeeze = c.createDynamicsCompressor();
    squeeze.threshold.value = -14;
    squeeze.ratio.value = 5;
    squeeze.attack.value = 0.003;
    squeeze.release.value = 0.16;
    const all = c.createGain();
    all.gain.value = 0.85;
    all.connect(squeeze).connect(b.out);
    const mouth = c.createGain();
    mouth.gain.value = 0.84;
    mouth.connect(b.out);
    const room = c.createConvolver();
    room.buffer = impulse(c, 1.7, 3.2);
    const back = c.createGain();
    back.gain.value = 0.5;
    room.connect(back).connect(all);
    return (chain = { b, bus: all, room, mouth, fire: null, grit: null, loops: [] });
  }
  /** A sound that goes on and on, at this loudness. */
  function loop(q: Chain, which: "fire" | "grit", vol: number, slow: number) {
    if (!q[which]) {
      const b = bufferOf(q.b.c, which === "fire" ? "fire" : "grind");
      if (!b) return;
      const s = q.b.c.createBufferSource();
      const g = q.b.c.createGain();
      s.buffer = b;
      s.loop = true;
      g.gain.value = 0;
      s.connect(g).connect(q.bus);
      s.start();
      q[which] = g;
      q.loops.push(s);
    }
    q[which]!.gain.setTargetAtTime(vol, q.b.c.currentTime, slow);
  }

  function hit(name: Note, { vol = 1, pan = 0, rate = 1, at = 0, wet = 0.18 }: Hit = {}) {
    const q = vol > 0 ? out() : null;
    const b = q && bufferOf(q.b.c, name);
    if (!q || !b) return;
    const { c } = q.b;
    const now = c.currentTime;
    near = near.filter((t) => t > now - 0.07);
    if (near.length > 9 && vol < 0.5) return; // (a hail of small ones: enough is enough)
    near.push(now);
    const s = c.createBufferSource();
    const g = c.createGain();
    s.buffer = b;
    s.playbackRate.value = rate;
    g.gain.value = vol;
    s.connect(g);
    let o: AudioNode = g;
    if (pan && typeof c.createStereoPanner === "function") {
      const p = c.createStereoPanner();
      p.pan.value = Math.max(-0.85, Math.min(0.85, pan));
      o = g.connect(p);
    }
    o.connect(q.bus);
    if (wet) {
      const w = c.createGain();
      w.gain.value = wet;
      o.connect(w).connect(q.room);
    }
    s.start(now + at);
  }

  /** The drums, a little ahead of the clock. `push`: how near something is to a fire, 0 to 1. */
  function drums(push: number, late: boolean) {
    const q = out();
    if (!q || !made.rim) return;
    const now = q.b.c.currentTime;
    const gap = 60 / (late ? 168 : 116 + 22 * push) / 4;
    if (beatAt < now - 0.3) {
      beatAt = now + 0.05;
      step = 0;
    }
    while (beatAt < now + 0.12) {
      const c = BEAT[late ? 2 : push > 0.55 ? 1 : 0][step % 16];
      const at = beatAt - now;
      if (c === "X") hit("drum", { vol: 0.62 + 0.25 * push, at, wet: 0.22 });
      else if (c === "x")
        hit(step % 4 ? "rim" : "drum", { vol: step % 4 ? 0.2 + 0.12 * push : 0.36, rate: step % 4 ? 1 : 1.25, at, wet: 0.14, pan: step % 8 > 3 ? 0.3 : -0.3 });
      step++;
      beatAt += gap;
    }
  }

  function quiet([s, g]: [AudioBufferSourceNode, GainNode], c: AudioContext) {
    g.gain.setTargetAtTime(0, c.currentTime, 0.02);
    try {
      s.stop(c.currentTime + 0.12);
    } catch {
      /* it has ended by itself */
    }
  }
  /** The old smith says a line; everything else ducks under him. Gives back how long he takes, or 0 if he can't. */
  function voice(lang: Lang, id: string): number {
    const at = CLIPS[lang][id];
    const q = at ? out() : null;
    if (!q) return 0;
    const { c } = q.b;
    const asked = c.currentTime;
    void clip(c, lang, id).then((b) => {
      if (!b || over || chain !== q || c.state !== "running" || c.currentTime - asked > 0.7) return;
      if (speaking) quiet(speaking, c);
      const s = c.createBufferSource();
      const g = c.createGain();
      const w = c.createGain();
      s.buffer = b;
      w.gain.value = 0.1;
      s.connect(g);
      g.connect(q.mouth);
      g.connect(w).connect(q.room);
      s.start();
      speaking = [s, g];
      const now = c.currentTime;
      q.bus.gain.cancelScheduledValues(now);
      q.bus.gain.setTargetAtTime(0.42, now, 0.03);
      q.bus.gain.setTargetAtTime(0.85, now + b.duration - 0.05, 0.18);
      s.onended = () => {
        if (speaking?.[0] === s) speaking = null;
      };
    });
    return at[2];
  }
  function hush() {
    if (speaking && chain) quiet(speaking, chain.b.c);
    speaking = null;
  }
  /** The people round the table: hao (well done), wa (a gasp), aiya (a groan), jiayou (come on). */
  function crowd(lang: Lang, id: "hao" | "wa" | "aiya" | "jiayou", vol = 0.5, at = 0) {
    const q = vol > 0 ? out() : null;
    if (!q) return;
    const { c } = q.b;
    const asked = c.currentTime;
    void clip(c, "crowd", `${id}-${lang}`).then((b) => {
      if (!b || over || chain !== q || c.currentTime - asked > 0.5) return;
      const s = c.createBufferSource();
      const g = c.createGain();
      const w = c.createGain();
      s.buffer = b;
      g.gain.value = vol;
      w.gain.value = 0.3;
      s.playbackRate.value = 0.96 + Math.random() * 0.08;
      s.connect(g).connect(q.bus);
      g.connect(w).connect(q.room);
      s.start(c.currentTime + at);
    });
  }
  /** Gongs, drum and cymbals, the way an opera band ends a scene. */
  function flourish() {
    const T = 0.105;
    const bar: [Note, number][] = [
      ["drum", 0],
      ["wood", 1],
      ["small", 2],
      ["drum", 3],
      ["small", 4],
      ["drum", 5],
      ["small", 6],
      ["drum", 6.5],
      ["small", 7],
      ["drum", 7.5],
      ["small", 8],
      ["cymbal", 8.5],
      ["small", 9],
      ["cymbal", 9.5],
      ["gong", 10],
      ["cymbal", 10],
      ["drum", 10],
    ];
    for (const [k, t] of bar) hit(k, { vol: k === "gong" ? 0.8 : k === "cymbal" ? 0.22 : k === "small" ? 0.4 : 0.6, at: t * T, wet: 0.25 });
  }
  return {
    hit,
    drums,
    voice,
    hush,
    crowd,
    flourish,
    /** the fires, louder when one goes up; the millstone on its bed */
    roar(v: number) {
      const q = out();
      if (q) loop(q, "fire", 0.14 + v * 0.2, 0.2);
    },
    grind(v: number) {
      const q = v > 0 || chain?.grit ? out() : null;
      if (q) loop(q, "grit", v * 0.5, 0.06);
    },
    /** the fires go quiet (a menu, a sheet over the table) */
    calm() {
      if (chain?.fire) chain.fire.gain.setTargetAtTime(0, chain.b.c.currentTime, 0.2);
      if (chain?.grit) chain.grit.gain.setTargetAtTime(0, chain.b.c.currentTime, 0.1);
    },
    stop() {
      over = true;
      off();
      hush();
      if (!chain) return;
      const { bus: all, mouth, loops, b } = chain;
      all.gain.setTargetAtTime(0, b.c.currentTime, 0.08);
      for (const s of loops) s.stop(b.c.currentTime + 0.5);
      window.setTimeout(() => (all.disconnect(), mouth.disconnect()), 700);
      chain = null;
    },
  };
}

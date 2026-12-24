// The game's own sounds, and a small band that keeps a straight face, played into a file (README.md). Dev server only.
type Ev = [number, string, string, unknown[]];
/** where things are in the film, in seconds */
type Plan = { seconds: number; talk: number; count: number; point: number; gavel: number; truth: number; major: number };
const BEAT = 0.38;

(window as any).__render = async (events: Ev[], plan: Plan, only?: string) => {
  const rate = 48000;
  const off = new OfflineAudioContext(2, Math.ceil(plan.seconds * rate), rate);
  const suspend = off.suspend.bind(off);
  const resume = off.resume.bind(off);
  Object.defineProperty(off, "state", { get: () => "running" });
  (off as any).resume = async () => {};
  (off as any).suspend = async () => {};
  (window as any).AudioContext = function () {
    return off;
  };
  const core = (await import("/src/lib/audio/engine")) as any;
  const { sfx } = await import("/src/lib/sfx");
  const { cue } = await import("/src/party/straightface/sounds");
  const b = core.bus()!;
  const { burst, note, midiHz, tone } = core;
  const on = (w: string) => !only || only === w;
  const m = b.music;

  // plucked strings, down where a double bass is and up where the violas are; a marimba on tiptoe; something
  // like a clarinet; a wood block
  const bass = (t: number, n: number, v = 1) => {
    if (!on("bass")) return;
    const f = midiHz(n);
    const o = { at: t, abs: true, dest: m };
    tone(b, { ...o, f: f * 1.03, f2: f, glide: 0.03, type: "triangle", peak: 0.24 * v, attack: 0.004, decay: 0.3, wet: 0.12 });
    tone(b, { ...o, f: f * 2, type: "triangle", peak: 0.09 * v, attack: 0.003, decay: 0.17, wet: 0.15 });
    tone(b, { ...o, f: f * 3, type: "sine", peak: 0.05 * v, attack: 0.002, decay: 0.09, wet: 0.1 });
    burst(b, { ...o, f: 1100, q: 1, dur: 0.003, decay: 0.012, peak: 0.1 * v, wet: 0.1 });
  };
  const pizz = (t: number, ns: number[], v = 1) => on("pizz") && ns.forEach((n, i) => note(b, "pluck", { f: midiHz(n), at: t + i * 0.006, abs: true, dur: 0.05, peak: 0.13 * v, dest: m, wet: 0.35 }));
  const mar = (t: number, n: number, v = 1) => on("mar") && note(b, "marimba", { f: midiHz(n), at: t, abs: true, peak: 0.13 * v, dest: m, wet: 0.4 });
  const reed = (t: number, n: number, d: number, v = 1) => on("reed") && note(b, "lead", { f: midiHz(n), at: t, abs: true, dur: d, peak: 0.045 * v, dest: m, wet: 0.35 });
  const wood = (t: number, v = 1, up = false) => on("wood") && core.clave(b, { at: t, abs: true, dest: m, peak: 0.06 * v, pitch: up ? 0.62 : 0.5 });
  const brush = (t: number, v = 1) => on("brush") && burst(b, { at: t, abs: true, dest: m, type: "highpass", dur: 0.02, attack: 0.008, decay: 0.045, f: 6400, q: 0.7, peak: 0.09 * v, wet: 0.1 });
  const boom = (t: number, v = 1) => on("kick") && core.kick(b, { at: t, abs: true, dest: m, peak: 0.24 * v });

  // (the off-beats come a hair late: it creeps)
  const sw = (x: number) => Math.floor(x) + (x % 1 ? 0.56 : 0);
  type Bar = { low: [number, number][]; chord: number[]; tune: [number, number, number][] };
  // C minor, on tiptoe
  const CREEP: Bar[] = [
    { low: [[0, 36], [2, 43]], chord: [55, 60, 63], tune: [[0, 72, 0.4], [1, 75, 0.2], [1.5, 74, 0.2], [2, 72, 0.4], [3, 67, 0.6]] },
    { low: [[0, 36], [2, 42]], chord: [54, 60, 63], tune: [[0.5, 68, 0.2], [1, 67, 0.4], [2, 66, 0.2], [2.5, 67, 0.8]] },
    { low: [[0, 44], [2, 39]], chord: [56, 60, 63], tune: [[0, 72, 0.4], [1, 75, 0.2], [1.5, 77, 0.2], [2, 75, 0.4], [3, 72, 0.6]] },
    { low: [[0, 43], [2, 43], [3, 47]], chord: [55, 59, 65], tune: [[0, 74, 0.4], [1, 71, 0.4], [2, 67, 0.7]] },
    { low: [[0, 43], [1, 44], [2, 45], [3, 47]], chord: [55, 59, 65], tune: [[0, 67, 0.2], [1, 68, 0.2], [2, 69, 0.2], [3, 71, 0.3], [3.5, 74, 0.2]] },
  ];
  // the same in C major, once the honest one is out
  const PROUD: Bar[] = [
    { low: [[0, 36], [2, 43]], chord: [55, 60, 64], tune: [[0, 72, 0.4], [1, 76, 0.2], [1.5, 74, 0.2], [2, 72, 0.4], [3, 67, 0.6]] },
    { low: [[0, 45], [2, 40]], chord: [57, 60, 64], tune: [[0.5, 69, 0.2], [1, 67, 0.4], [2, 66, 0.2], [2.5, 67, 0.8]] },
    { low: [[0, 41], [2, 38]], chord: [57, 60, 65], tune: [[0, 72, 0.4], [1, 76, 0.2], [1.5, 77, 0.2], [2, 79, 0.4], [3, 77, 0.6]] },
    { low: [[0, 43], [2, 43], [3, 47]], chord: [55, 59, 65], tune: [[0, 76, 0.4], [1, 74, 0.4], [2, 71, 0.4], [3, 67, 0.4]] },
    { low: [[0, 36], [2, 43]], chord: [55, 60, 64], tune: [[0, 72, 0.4], [1, 76, 0.2], [1.5, 74, 0.2], [2, 72, 0.4], [3, 67, 0.6]] },
    { low: [[0, 41], [2, 42]], chord: [57, 60, 63], tune: [[0.5, 69, 0.2], [1, 71, 0.4], [2, 72, 0.2], [2.5, 74, 0.8]] },
    { low: [[0, 43], [2, 43]], chord: [55, 60, 64], tune: [[0, 76, 0.4], [1, 79, 0.2], [1.5, 77, 0.2], [2, 76, 0.4], [3, 72, 0.6]] },
    { low: [[0, 43], [1, 45], [2, 47], [3, 43]], chord: [55, 59, 65], tune: [[0, 74, 0.4], [1, 74, 0.2], [1.5, 76, 0.2], [2, 74, 0.4], [3, 71, 0.4]] },
  ];
  const bar = (T: number, x: Bar, o: { tune?: boolean; reed?: boolean; full?: boolean; from?: number; v?: number } = {}) => {
    const at = (k: number) => T + sw(k) * BEAT;
    const v = o.v ?? 1;
    const go = (k: number) => k >= (o.from ?? 0);
    for (const [k, n] of x.low) if (go(k)) bass(at(k), n, v);
    for (const k of [1, 3]) if (go(k)) {
      pizz(at(k), x.chord, 0.8 * v);
      wood(at(k), 0.9 * v);
    }
    for (const k of [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5]) if (go(k)) brush(at(k), (k % 1 ? 0.5 : 1) * v * (o.full ? 1.2 : 0.8));
    if (o.tune) for (const [k, n, d] of x.tune) if (go(k)) {
      mar(at(k), n, v);
      if (o.reed) reed(at(k), n, d * BEAT * 1.6, v);
      else pizz(at(k), [n], 0.8 * v);
    }
    if (o.full) {
      boom(at(0));
      boom(at(2), 0.8);
    }
  };

  // the word is up: six beats, the last two run into the talk
  bar(0, CREEP[0], { tune: true });
  pizz(0.004, [48, 55, 60, 63, 67], 0.9);
  boom(0.004, 1.1);
  [43, 47].forEach((n, i) => bass(4 * BEAT + i * BEAT, n));
  [67, 71, 74].forEach((n, i) => mar(4 * BEAT + sw(i / 2 + 0.5) * BEAT, n, 0.9));
  // three of them talk: five bars, the last of them climbing
  for (let i = 0; i < 5; i++) bar(plan.talk + i * 4 * BEAT, CREEP[i], { tune: true, v: 0.85 });
  // (three, two, one: the game's own drums.) After "point!", a bass that can't stand still until the gavel lands
  for (let i = 0, t = plan.point + 2 * BEAT; t < plan.gavel - 0.3; i++, t += BEAT) {
    bass(t, i % 2 ? 37 : 36, 0.8);
    brush(t + 0.56 * BEAT, 0.6);
  }
  // the books: something low, held, until the golden one
  if (on("pad")) {
    note(b, "pad", { f: midiHz(36), at: plan.gavel + 0.9, abs: true, dur: plan.truth - plan.gavel - 1.2, peak: 0.03, dest: m, wet: 0.5 });
    note(b, "pad", { f: midiHz(42), at: plan.truth - 1.1, abs: true, dur: 0.9, peak: 0.022, dest: m, wet: 0.5 });
  }
  // and out into the open
  [67, 69, 71].forEach((n, i) => {
    mar(plan.major - 2 * BEAT + sw(i / 2) * BEAT, n);
    pizz(plan.major - 2 * BEAT + sw(i / 2) * BEAT, [n - 12]);
  });
  for (let i = 0; i < 8; i++) bar(plan.major + i * 4 * BEAT, PROUD[i], { tune: true, reed: true, full: true });
  const T = plan.major + 32 * BEAT;
  bass(T, 36, 1.2);
  boom(T, 1.2);
  pizz(T, [48, 55, 60, 64, 67, 72], 0.8);
  [60, 64, 67, 72].forEach((n) => reed(T, n, 0.34, 0.8));
  mar(T, 84, 1);

  // the game's own, each at its moment; those in the same few thousandths of a second go together
  const q = 128 / rate;
  const at = new Map<number, Ev[]>();
  if (on("game")) for (const e of events) {
    const k = Math.max(1, Math.round(e[0] / q));
    at.set(k, [...(at.get(k) ?? []), e]);
  }
  const said: string[] = [];
  for (const [k, list] of at) {
    if (k * q >= plan.seconds) continue;
    void suspend(k * q).then(() => {
      for (const [, w, name, args] of list) {
        try {
          ((w === "cue" ? cue : sfx) as any)[name](...args);
        } catch (err) {
          said.push(name + ": " + err);
        }
      }
      void resume();
    });
  }
  const buf = await off.startRendering();
  const L = buf.getChannelData(0);
  const R = buf.getChannelData(1);
  const out = new Int16Array(L.length * 2);
  let top = 0;
  for (let i = 0; i < L.length; i++) {
    top = Math.max(top, Math.abs(L[i]), Math.abs(R[i]));
    out[i * 2] = Math.max(-1, Math.min(1, L[i])) * 32767;
    out[i * 2 + 1] = Math.max(-1, Math.min(1, R[i])) * 32767;
  }
  const u = new Uint8Array(out.buffer);
  let s = "";
  for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768));
  return { pcm: btoa(s), top, said };
};

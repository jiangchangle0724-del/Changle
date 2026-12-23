// The game's sounds and a little band, played into a file (README.md). Dev server only.
type Ev = [number, string, string, unknown[]];
const BEAT = 60 / 132;
(window as any).__render = async (seconds: number, events: Ev[], sections: { at: number; bars: number; kind: string; from: number }[], marks: { at: number; kind: string }[], only?: string) => {
  const rate = 48000;
  const off = new OfflineAudioContext(2, Math.ceil(seconds * rate), rate);
  const suspend = off.suspend.bind(off), resume = off.resume.bind(off);
  Object.defineProperty(off, "state", { get: () => "running" });
  (off as any).resume = async () => {};
  (off as any).suspend = async () => {};
  (window as any).AudioContext = function () { return off; };
  const core = await import("/src/lib/audio/engine");
  const { sfx } = await import("/src/lib/sfx");
  const { ucSfx } = await import("/src/party/undercover/sounds");
  const b = core.bus()!;
  const { burst, note, midiHz, kick: kick0, tone } = core as any;
  const on = (w: string) => !only || only === w;
  const kick = (bb: any, o: any) => on("kick") && kick0(bb, { ...o, peak: o.peak * 0.5 });
  const m = b.music;
  const sw = (x: number) => { const i = Math.floor(x), f = x - i; return i + (Math.abs(f - 0.5) < 1e-6 ? 0.64 : f); };
  const snap = (t: number, v = 1) => { if (!on("snap")) return; burst(b, { at: t, abs: true, dest: m, dur: 0.007, decay: 0.06, f: 2050, q: 1.4, peak: 0.9 * v, wet: 0.5 }); burst(b, { at: t + 0.012, abs: true, dest: m, dur: 0.004, decay: 0.035, f: 3300, q: 1.8, peak: 0.42 * v, wet: 0.4 }); };
  const hat = (t: number, v = 1) => on("hat") && burst(b, { at: t, abs: true, dest: m, type: "highpass", dur: 0.004, decay: 0.055, f: 7200, q: 0.7, peak: 0.16 * v, wet: 0.08 });
  const bass = (t: number, n: number, d = 0.36, v = 1) => {
    if (!on("bass")) return;
    // an upright one, plucked: it speaks, then it dies away
    const f = midiHz(n), o = { at: t, abs: true, dest: m };
    tone(b, { ...o, f: f * 1.035, f2: f, glide: 0.035, type: "triangle", peak: 0.2 * v, attack: 0.004, decay: d * 1.7, wet: 0.05 });
    tone(b, { ...o, f: f * 2, type: "triangle", peak: 0.075 * v, attack: 0.003, decay: d * 0.9, wet: 0.08 });
    tone(b, { ...o, f: f * 3, type: "sine", peak: 0.04 * v, attack: 0.002, decay: 0.16, wet: 0.05 });
    burst(b, { ...o, f: 950, q: 1, dur: 0.003, decay: 0.014, peak: 0.1 * v, wet: 0.05 });
  };
  const mar = (t: number, n: number, v = 1) => on("mar") && note(b, "marimba", { f: midiHz(n), at: t, abs: true, peak: 0.12 * v, dest: m, wet: 0.45 });
  const vib = (t: number, ns: number[], d = 0.9, v = 1) => on("vib") && ns.forEach((n, i) => note(b, "ep", { f: midiHz(n), at: t + i * 0.008, abs: true, dur: d, peak: 0.045 * v, dest: m, wet: 0.45 }));
  const horn = (t: number, ns: number[], d = 0.16, v = 1) => on("horn") && ns.forEach((n, i) => note(b, "brass", { f: midiHz(n), at: t + i * 0.006, abs: true, dur: d, peak: 0.04 * v, dest: m, wet: 0.4 }));
  const WALK = [[41, 44, 48, 50], [51, 50, 48, 44], [49, 48, 46, 44], [43, 46, 48, 40]];
  const SNEAK: [number, number][][] = [[[0.5, 72], [1, 71], [1.5, 72], [2.5, 68]], [[0, 65], [2.5, 64], [3, 65]], [[0.5, 73], [1, 72], [1.5, 73], [2.5, 68]], [[0, 67], [1.5, 70], [2.5, 67], [3.5, 64]]];
  const CH = [[56, 60, 63, 67], [56, 60, 62, 67], [53, 56, 59, 63], [52, 58, 62, 67]];
  for (const s of sections) for (let k = 0; k < s.bars; k++) {
    const n = s.from + k;
    const T = s.at + k * 4 * BEAT, at = (x: number) => T + sw(x) * BEAT, w = WALK[n % 4], big = s.kind === "full";
    w.forEach((x, i) => bass(at(i), x, i === 3 ? 0.3 : 0.38, big ? 1.05 : 0.95));
    if (n % 2) bass(at(3.5), w[3] + (n % 4 === 3 ? 1 : -1), 0.14, 0.6);
    snap(at(1)); snap(at(3));
    [0, 1, 1.5, 2, 3, 3.5].forEach((x) => hat(at(x), x % 1 ? 0.55 : x % 2 ? 1 : 0.7));
    if (s.kind === "tune" || big) for (const [x, q] of SNEAK[n % 4]) mar(at(x), q, big ? 1.1 : 1);
    if (s.kind === "talk") vib(at(0), CH[n % 4], 1.1);
    if (big) { kick(b, { at: at(0), abs: true, dest: m, peak: 0.55 }); kick(b, { at: at(2), abs: true, dest: m, peak: 0.5 }); vib(at(1.5), CH[n % 4], 0.35, 0.9); }
    if (s.kind === "quick") { kick(b, { at: at(0), abs: true, dest: m, peak: 0.6 }); kick(b, { at: at(2), abs: true, dest: m, peak: 0.6 }); horn(at(0), CH[n % 4], 0.14); horn(at(2), CH[n % 4].map((x, i) => (i < 2 ? x + 12 : x)), 0.14); mar(at(3.5), 72); }
  }
  for (const x of marks) {
    if (x.kind === "last") { horn(x.at, [53, 56, 60, 62, 67], 0.3, 1.2); kick(b, { at: x.at, abs: true, dest: m, peak: 0.7 }); bass(x.at, 41, 0.5); }
    if (x.kind === "fill") [0, 0.5, 1].forEach((k, i) => mar(x.at + sw(k) * BEAT, 72 - i * 2, 0.9));
  }
  // the game's own, each at its moment; those in the same few thousandths of a second go together
  const q = 128 / rate, at = new Map<number, Ev[]>();
  if (on("game")) for (const e of events) { const k = Math.max(1, Math.round(e[0] / q)); at.set(k, [...(at.get(k) ?? []), e]); }
  const said: string[] = [];
  for (const [k, list] of at) if (k * q < seconds) void suspend(k * q).then(() => { for (const [, w, name, args] of list) { try { ((w === "uc" ? ucSfx : sfx) as any)[name](...args); } catch (err) { said.push(name + ": " + err); } } void resume(); });
  const buf = await off.startRendering();
  const L = buf.getChannelData(0), R = buf.getChannelData(1), out = new Int16Array(L.length * 2);
  let top = 0;
  for (let i = 0; i < L.length; i++) { top = Math.max(top, Math.abs(L[i]), Math.abs(R[i])); out[i * 2] = Math.max(-1, Math.min(1, L[i])) * 32767; out[i * 2 + 1] = Math.max(-1, Math.min(1, R[i])) * 32767; }
  const u = new Uint8Array(out.buffer); let s = ""; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768));
  return { pcm: btoa(s), top, said };
};

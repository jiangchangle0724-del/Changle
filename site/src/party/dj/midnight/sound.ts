/**
 * The countdown's own sound on the speaker (Dec 21): a deep hit each second, the last three higher
 * and harder, and at midnight a long boom with a bright chord over it. Made here, no file to fetch:
 * the one second a year it has to be on time.
 */
function hit(ctx: AudioContext, to: AudioNode, at: number, from: number, down: number, long: number, loud: number) {
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.frequency.setValueAtTime(from, at);
  o.frequency.exponentialRampToValueAtTime(down, at + long * 0.45);
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(loud, at + 0.006);
  g.gain.exponentialRampToValueAtTime(0.0001, at + long);
  o.connect(g).connect(to);
  o.start(at);
  o.stop(at + long + 0.05);
}
function bell(ctx: AudioContext, to: AudioNode, at: number, hz: number, long: number, loud: number) {
  for (const [k, part] of [[1, 1], [2.01, 0.42], [3.02, 0.18]]) {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = "sine";
    o.frequency.value = hz * k;
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(loud * part, at + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, at + long / k);
    o.connect(g).connect(to);
    o.start(at);
    o.stop(at + long + 0.05);
  }
}
function crash(ctx: AudioContext, to: AudioNode, at: number, long: number, loud: number) {
  const buf = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * long), ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const s = ctx.createBufferSource();
  s.buffer = buf;
  const f = ctx.createBiquadFilter();
  f.type = "lowpass";
  f.frequency.setValueAtTime(9000, at);
  f.frequency.exponentialRampToValueAtTime(240, at + long);
  const g = ctx.createGain();
  g.gain.setValueAtTime(loud, at);
  g.gain.exponentialRampToValueAtTime(0.0001, at + long);
  s.connect(f).connect(g).connect(to);
  s.start(at);
}

/** Second `left` (10 to 1) of the countdown, or 0: midnight. */
export function countSound(ctx: AudioContext, left: number) {
  const out = ctx.createGain();
  out.gain.value = 0.9;
  out.connect(ctx.destination);
  window.setTimeout(() => out.disconnect(), 6000);
  const at = ctx.currentTime + 0.01;
  if (left > 0) {
    const last = left <= 3;
    hit(ctx, out, at, last ? 190 : 150, 44, 0.42, last ? 0.95 : 0.75);
    bell(ctx, out, at, last ? [0, 1174.7, 987.8, 880][left] : 659.3, last ? 0.9 : 0.35, last ? 0.3 : 0.14);
    return;
  }
  hit(ctx, out, at, 210, 28, 2.4, 1);
  crash(ctx, out, at, 2.8, 0.42);
  // (a C major chord, up two octaves, one note after another)
  [523.3, 659.3, 784, 1046.5, 1318.5, 1568, 2093].forEach((hz, i) => bell(ctx, out, at + 0.05 + i * 0.075, hz, 3.2, 0.17));
}

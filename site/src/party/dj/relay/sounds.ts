/** 禁词接歌 on the TV: the clock's last seconds and the turn passed on, made here (the big moments are the sound board's). */

/** One soft knock: `hz` falling to a third of it over `s` seconds. */
function knock(ctx: AudioContext, hz: number, s: number, loud: number, at = 0) {
  const t = ctx.currentTime + at;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = "triangle";
  o.frequency.setValueAtTime(hz, t);
  o.frequency.exponentialRampToValueAtTime(hz / 3, t + s);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(loud, t + 0.004);
  g.gain.exponentialRampToValueAtTime(0.0001, t + s);
  o.connect(g).connect(ctx.destination);
  o.start(t);
  o.stop(t + s + 0.02);
}
/** A bell: `hz` and two of its overtones, ringing out. */
function bell(ctx: AudioContext, hz: number, loud: number, at = 0) {
  const t = ctx.currentTime + at;
  for (const [k, v] of [[1, 1], [2.01, 0.45], [3.02, 0.2]] as const) {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.frequency.value = hz * k;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(loud * v, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.9 / k);
    o.connect(g).connect(ctx.destination);
    o.start(t);
    o.stop(t + 1);
  }
}
/** a second of the last ones: two knocks for the very last three */
export function tick(ctx: AudioContext, s: number) {
  knock(ctx, s <= 3 ? 1500 : 1100, 0.07, 0.3);
  if (s <= 3) knock(ctx, 1500, 0.07, 0.24, 0.16);
}
/** the line's sung, the next one's on */
export function passed(ctx: AudioContext) {
  bell(ctx, 880, 0.16);
  bell(ctx, 1318.5, 0.14, 0.09);
}
/** 不算 */
export function nope(ctx: AudioContext) {
  knock(ctx, 240, 0.22, 0.4);
  knock(ctx, 190, 0.3, 0.4, 0.18);
}

import { burst, bus, clap, crash, ctxTimeAt, duck, kick, midiHz, note, snare, strike, tone, type Bus } from "../../../lib/audio/engine";
import type { Plan } from "./plan";

/**
 * 命运转盘 · what the end of the night sounds like. All of it is known from the plan, so it goes onto the audio
 * clock a second ahead and is on time however busy the picture is; a screen that comes late hears only what is
 * still to come. Only sounds, no tune of its own: the season's music, where there is any, goes on underneath.
 */

/** up the scale, two octaves and a half */
const SCALE = [60, 62, 64, 67, 69, 72, 74, 76, 79, 81, 84, 86, 88, 91];

export function playFinale(plan: Plan, startedAt: number, vol: number): () => void {
  const real = bus();
  if (!real || vol <= 0) return () => {};
  const { c } = real;
  const t0 = ctxTimeAt(real, startedAt);
  // its own way out, so that it can stop all at once
  const dry = c.createGain();
  const verb = c.createGain();
  dry.gain.value = verb.gain.value = vol;
  dry.connect(real.dry);
  verb.connect(real.verb);
  const b: Bus = { ...real, dry, verb };
  const list: [number, (at: number) => void][] = [];
  const on = (t: number, play: (at: number) => void) => list.push([t, play]);
  const chord = (t: number, inst: "brass" | "bell" | "steel" | "marimba" | "ep", notes: number[], gap: number, dur: number, peak: number) => notes.forEach((m, i) => on(t + i * gap, (at) => note(b, inst, { f: midiHz(m), at, abs: true, dur, peak })));

  /* the lights go out, one after another */
  on(0.02, (at) => tone(b, { f: 460, f2: 70, glide: 0.6, at, abs: true, peak: 0.16, attack: 0.01, decay: 0.7, wet: 0.3 }));
  for (let i = 0; i < 14; i++) on(0.03 + i * 0.042, (at) => burst(b, { at, abs: true, dur: 0.002, decay: 0.014, f: 3400 - i * 130, q: 2.4, peak: 0.1, wet: 0.2 }));
  /* the last spin: pegs past the flapper quicker and quicker, a wind that rises, a roll of the drum */
  for (let i = 0; i < 30; i++) {
    const k = i / 30;
    on(0.5 + 0.95 * Math.sqrt(k), (at) => burst(b, { at, abs: true, dur: 0.002, decay: 0.018, f: 1900 + 900 * k, q: 3, peak: 0.16 * (1 - 0.6 * k), wet: 0.12 }));
  }
  on(0.5, (at) => burst(b, { at, abs: true, dur: plan.boom - 0.5, attack: plan.boom - 0.62, type: "bandpass", f: 260, f2: 3600, q: 0.8, peak: 0.13, wet: 0.35 }));
  on(0.9, (at) => tone(b, { f: 98, f2: 392, glide: plan.boom - 0.95, at, abs: true, type: "triangle", peak: 0.07, attack: plan.boom - 1.1, decay: 0.12, wet: 0.3 }));
  const roll = (from: number, to: number, loud: number) => {
    const n = Math.round((to - from) / 0.045);
    for (let i = 0; i < n; i++) on(from + i * 0.045, (at) => snare(b, { at, abs: true, peak: (0.02 + (i / n) ** 1.6 * loud) * (i % 2 ? 0.8 : 1) }));
  };
  roll(1.3, plan.boom - 0.05, 0.17);
  /* down it comes */
  on(plan.boom, (at) => {
    kick(b, { at, abs: true, peak: 0.95, tone: 0.7 });
    tone(b, { f: 72, f2: 34, glide: 0.5, at, abs: true, peak: 0.36, attack: 0.004, decay: 0.8, wet: 0.2 });
    crash(b, { at, abs: true, peak: 0.24, decay: 1.7 });
  });
  chord(plan.boom, "brass", [48, 60, 64, 67, 72], 0, 0.5, 0.045);
  /* everybody jumps out, up the scale */
  plan.pop.forEach((t, i) =>
    on(t, (at) => {
      note(b, "marimba", { f: midiHz(SCALE[Math.min(SCALE.length - 1, i)]), at, abs: true, peak: 0.17 });
      tone(b, { f: 300 + i * 22, f2: 820 + i * 30, glide: 0.09, at, abs: true, peak: 0.08, attack: 0.002, decay: 0.12, wet: 0.25 });
    }),
  );
  /* the counters: a knock each, higher and higher; a heartbeat under the last ones */
  const last = plan.most;
  plan.rise.forEach((t, i) => {
    const many = plan.stack.filter((h) => h > i).length;
    const lone = i > 0 && many <= plan.stack.filter((h) => h === last).length;
    on(t + 0.03, (at) => {
      for (let k = 0; k < Math.min(3, many); k++) burst(b, { at: at + k * 0.012, abs: true, dur: 0.002, decay: 0.03, f: 1250 + i * 45 + k * 210, q: 5, peak: 0.24, wet: 0.16 });
      note(b, "marimba", { f: midiHz(SCALE[Math.min(SCALE.length - 1, Math.round((i / Math.max(6, last)) * 13))]), at, abs: true, peak: 0.13 });
      if (lone) kick(b, { at, abs: true, peak: 0.42, tone: 0.6 });
    });
  });
  /* who was it? */
  plan.stops
    .filter((s) => s.key === "chosen")
    .forEach(({ at: crown }, k, all) => {
      // (two who come out equal: a crown each, the second a step up)
      if (!k) roll(plan.top + 0.05, crown - 0.06, 0.24);
      on(crown, (at) => {
        kick(b, { at, abs: true, peak: 0.9, tone: 0.9 });
        crash(b, { at, abs: true, peak: 0.26, decay: 2 });
        strike(b, 1568, [1, 2.76, 5.4], [1, 0.4, 0.18], [0.9, 0.5, 0.3], { at, abs: true, peak: 0.1, wet: 0.45 });
      });
      const up = Math.min(2, k) * 2;
      chord(crown, "brass", [60, 64, 67].map((m) => m + up), 0.085, 0.12, 0.075);
      if (k < all.length - 1) return;
      chord(crown + 0.27, "brass", [55, 60, 64, 67, 72, 76].map((m) => m + up), 0, 1, 0.055);
      // the house claps
      for (let i = 0; i < 74; i++) {
        const u = Math.random();
        on(crown + 0.35 + u * 2.1, (at) => burst(b, { at, abs: true, dur: 0.002, decay: 0.012 + Math.random() * 0.02, f: 900 + Math.random() * 1900, q: 1.4, peak: (0.03 + Math.random() * 0.05) * (0.25 + 0.75 * Math.sin(Math.PI * u)), wet: 0.35 }));
      }
      for (const x of [0.55, 0.75, 0.95]) on(crown + x, (at) => clap(b, { at, abs: true, peak: 0.13 }));
    });
  if (plan.luck !== null) {
    on(plan.luck - 1, (at) => burst(b, { at, abs: true, dur: 0.7, attack: 0.3, type: "bandpass", f: 500, f2: 2200, q: 0.9, peak: 0.07, wet: 0.35 }));
    chord(plan.luck, "bell", [79, 84, 88, 91, 96], 0.07, 1, 0.075);
    chord(plan.luck + 0.36, "steel", [72, 76, 79], 0, 0.7, 0.05);
  }
  on(plan.end, (at) => burst(b, { at, abs: true, dur: 0.4, attack: 0.16, type: "bandpass", f: 420, f2: 1900, q: 0.9, peak: 0.08, wet: 0.35 }));
  chord(plan.end + 0.1, "ep", [60, 67, 72, 76], 0.05, 1.1, 0.05);

  list.sort((x, y) => x[0] - y[0]);
  let next = 0;
  // (what is past is past, for a phone that has only just come in)
  while (next < list.length && t0 + list[next][0] < c.currentTime - 0.05) next++;
  const ahead = () => {
    while (next < list.length && t0 + list[next][0] < c.currentTime + 1.4) {
      const [t, play] = list[next++];
      play(Math.max(c.currentTime, t0 + t));
    }
    if (next >= list.length) window.clearInterval(timer);
  };
  const timer = window.setInterval(ahead, 400);
  ahead();
  const long = t0 + plan.end - c.currentTime;
  if (long > 0) duck(real, long, 0.4);
  return () => {
    window.clearInterval(timer);
    for (const g of [dry, verb]) g.gain.setTargetAtTime(0, c.currentTime, 0.05);
    window.setTimeout(() => {
      dry.disconnect();
      verb.disconnect();
    }, 600);
    if (c.currentTime < t0 + plan.end) duck(real, 0.1, 0.8);
  };
}

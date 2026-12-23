/** The record player's own noises, made here like every sound on the site: the needle coming down, the
 *  crackle before the song, and wax under a finger. */
import { burst, bus, tone, voice } from "../../lib/audio/engine";

let noise: AudioBuffer | null = null;
function hiss(c: BaseAudioContext) {
  if (noise && noise.sampleRate === c.sampleRate) return noise;
  const n = c.sampleRate * 2;
  noise = c.createBuffer(1, n, c.sampleRate);
  const d = noise.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  return noise;
}

/** The needle meets the record: a soft thump, then a second or so of crackle under the song. */
export function needleDrop() {
  const b = bus();
  if (!b) return;
  tone(b, { f: 92, f2: 48, glide: 0.06, peak: 0.2, attack: 0.002, decay: 0.11, wet: 0.05 });
  burst(b, { dur: 0.012, decay: 0.03, type: "bandpass", f: 2600, q: 0.8, peak: 0.09, wet: 0.05 });
  for (let i = 0; i < 16; i++) burst(b, { at: 0.08 + Math.random() * 1.3, dur: 0.001, decay: 0.004 + Math.random() * 0.006, type: "highpass", f: 1800 + Math.random() * 3800, q: 0.7, peak: 0.018 + Math.random() * 0.045, wet: 0.02 });
}

/** A record sliding out of (or into) its sleeve. */
export function sleeveSlide() {
  const b = bus();
  if (!b) return;
  burst(b, { dur: 0.26, attack: 0.05, type: "bandpass", f: 1500, f2: 3400, q: 0.6, hp: 700, peak: 0.075, wet: 0.08 });
}

/** Wax under a finger: `turn` with how fast it goes (degrees a second), as it goes. */
export function scratchVoice() {
  const b = bus();
  if (!b) return { turn: (_: number) => {}, stop: () => {} };
  const { c } = b;
  const src = c.createBufferSource();
  src.buffer = hiss(c);
  src.loop = true;
  const f = c.createBiquadFilter();
  f.type = "bandpass";
  f.Q.value = 2.6;
  f.frequency.value = 700;
  const g = c.createGain();
  g.gain.value = 0;
  src.connect(f).connect(g).connect(voice(b, 0.06));
  src.start();
  let over = false;
  return {
    turn(speed: number) {
      if (over) return;
      const v = Math.min(1, Math.abs(speed) / 900);
      g.gain.setTargetAtTime(v < 0.03 ? 0 : 0.05 + v * 0.2, c.currentTime, 0.012);
      // forward and back sound different, as they do
      f.frequency.setTargetAtTime((speed > 0 ? 620 : 460) + v * 2300, c.currentTime, 0.012);
    },
    stop() {
      if (over) return;
      over = true;
      g.gain.setTargetAtTime(0, c.currentTime, 0.03);
      src.stop(c.currentTime + 0.3);
    },
  };
}

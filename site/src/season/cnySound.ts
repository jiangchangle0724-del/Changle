import { bus, burst, midiHz, strike, tone, type Bus } from "../lib/audio/engine";

/** the lion dance's drum, and the cymbals over it */
const drum = (b: Bus, at: number, k = 1) => {
  tone(b, { at, f: 148, f2: 62, glide: 0.09, decay: 0.34, peak: 0.3 * k, wet: 0.22 });
  burst(b, { at, type: "lowpass", f: 900, f2: 200, dur: 0.05, decay: 0.07, peak: 0.09 * k, wet: 0.1 });
};
const rim = (b: Bus, at: number) => burst(b, { at, type: "bandpass", f: 1900, q: 3, dur: 0.02, decay: 0.04, peak: 0.13, wet: 0.15 });
const cymbals = (b: Bus, at: number, k = 1) => {
  strike(b, 1180, [1, 1.48, 2.09, 2.83, 3.71], [1, 0.8, 0.7, 0.5, 0.35], [0.34, 0.3, 0.26, 0.2, 0.16], { at, peak: 0.05 * k, wet: 0.35 });
  burst(b, { at, type: "highpass", f: 5200, dur: 0.05, decay: 0.24, peak: 0.075 * k, wet: 0.3 });
};

/** 咚咚锵: as an envelope opens. */
export function open() {
  const b = bus();
  if (!b) return;
  drum(b, 0, 0.6);
  drum(b, 0.14, 0.6);
  cymbals(b, 0.28, 0.9);
}

/** Midnight: a gong, and the lion comes down the street. */
export function lion() {
  const b = bus();
  if (!b) return;
  strike(b, midiHz(43), [1, 1.51, 2.02, 2.76, 3.4, 4.3], [1, 0.7, 0.55, 0.45, 0.3, 0.2], [5, 3.6, 2.8, 2, 1.4, 1], { peak: 0.2, wet: 0.5 });
  const eighth = 0.178;
  // 咚咚锵 咚咚锵 咚锵咚锵 咚咚锵: d the drum, c with the cymbals, r the rim
  const bar = "d d c - d d c - d c d c d d c - r r c r r c d d d d d d c - c -".split(" ");
  for (let round = 0; round < 2; round++)
    bar.forEach((x, i) => {
      const at = 1.1 + (round * bar.length + i) * eighth;
      if (x === "d" || x === "c") drum(b, at, i % 4 ? 0.8 : 1);
      if (x === "c") cymbals(b, at);
      if (x === "r") rim(b, at);
    });
}

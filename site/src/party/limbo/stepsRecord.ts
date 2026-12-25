import type { Push, V3 } from "./steps";

/**
 * What a phone on a chest felt, as a line of text that can be copied out of the page (StepsLab.tsx) and read back
 * by whoever tunes the step counter: how many steps were counted and how many were really taken, and thirty readings
 * a second, each the time since the last one (a byte, ms) and six numbers of two bytes, the push and the pull
 * (hundredths of a m/s²).
 */
export type Record = { counted: number; real: number; pushes: Push[] };

const HEAD = "LIMBO-STEPS-1";
const APART_MS = 30;
const SIZE = 13;

export function pack({ counted, real, pushes }: Record): string {
  const kept: Push[] = [];
  for (const p of pushes) if (!kept.length || p.t - kept[kept.length - 1].t >= APART_MS) kept.push(p);
  const bytes = new DataView(new ArrayBuffer(kept.length * SIZE));
  kept.forEach((p, i) => {
    const own = p.own ?? [0, 0, 0];
    bytes.setUint8(i * SIZE, i ? Math.min(255, Math.round(p.t - kept[i - 1].t)) : 0);
    [...own, ...p.all.map((v, k) => v - own[k])].forEach((v, k) => bytes.setInt16(i * SIZE + 1 + k * 2, Math.max(-32767, Math.min(32767, Math.round(v * 100)))));
  });
  let raw = "";
  for (let i = 0; i < bytes.byteLength; i++) raw += String.fromCharCode(bytes.getUint8(i));
  return [HEAD, counted, real, kept.some((p) => p.own) ? "own" : "all", btoa(raw)].join("|");
}

export function unpack(text: string): Record | null {
  const [head, counted, real, how, body] = text.trim().split("|");
  if (head !== HEAD || !body) return null;
  const raw = atob(body);
  const bytes = new DataView(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) bytes.setUint8(i, raw.charCodeAt(i));
  let t = 0;
  const pushes: Push[] = [];
  for (let i = 0; i + SIZE <= raw.length; i += SIZE) {
    t += bytes.getUint8(i);
    const v = Array.from({ length: 6 }, (_, k) => bytes.getInt16(i + 1 + k * 2) / 100);
    const own: V3 = [v[0], v[1], v[2]];
    pushes.push({ t, all: [v[0] + v[3], v[1] + v[4], v[2] + v[5]], own: how === "own" ? own : null });
  }
  return { counted: Number(counted), real: Number(real), pushes };
}

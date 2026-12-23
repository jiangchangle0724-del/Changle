/** Runs 流氓十三张's camera eye over the pretend freezes rogue_eye_sim.py made (it calls this itself). */
import { readFileSync, writeFileSync } from "node:fs";
import { EYE, makeEye } from "../src/games/rogueEye";

const base = process.argv[2];
const truth = JSON.parse(readFileSync(`${base}.json`, "utf8")) as { looks: number }[];
const raw = readFileSync(`${base}.bin`);
const all = new Float32Array(raw.buffer, raw.byteOffset, raw.byteLength / 4);
const one = EYE * EYE;
let at = 0;
const from = performance.now();
const said = truth.map(({ looks }) => {
  const eye = makeEye();
  for (let k = 0; k < looks; k++, at += one) eye.see(all.slice(at, at + one));
  return eye.verdict();
});
console.log(`${at / one} looks, ${(((performance.now() - from) * one) / at).toFixed(1)} ms each`);
writeFileSync(`${base}.said.json`, JSON.stringify(said));

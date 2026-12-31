/*
 * People on stands (src/party/stand) and in poses (src/party/shot/bones.ts). Run with `npx tsx tests/stand.test.ts`
 *  1. However many there are, everybody has a place on the drum, and nobody stands in front of somebody else's face.
 *  2. Each of 追着镜头跑's sixty poses can be drawn: joints that are numbers, inside the picture, no hand over the face.
 */
import { places } from "../src/party/stand/places";
import { bones, HEAD, VIEW } from "../src/party/shot/bones";
import { SHOT_POSES } from "../src/shared/shot/poses";

let failed = 0;
const ok = (cond: unknown, msg: string) => {
  if (!cond) failed++;
  console.log(cond ? "ok  " : "FAIL", msg);
};

/** a body's width, in the drum's units: 0.55 of a picture that is 47.56 of the 22.22 a unit is (stand.css) */
const BODY = (0.55 * 47.56) / 22.22;
for (let n = 0; n <= 20; n++) {
  const at = places(n);
  const front = at.filter((p) => !p.back);
  const back = at.filter((p) => p.back);
  const near = (row: typeof at) => row.slice(1).map((p, i) => (p.x - row[i].x) / (BODY * p.s));
  const wrong = [
    at.length !== n && "not one place each",
    at.some((p) => ![p.x, p.y, p.s, p.w].every(Number.isFinite)) && "a place that is no number",
    at.some((p) => Math.hypot(p.x, p.y) > 1.95) && "off the drum",
    [...near(front), ...near(back)].some((d) => d < 0.68) && "a third of somebody hidden by the one beside them",
    back.some((b) => front.some((f) => Math.abs(b.x - f.x) < 0.3 * BODY * b.s)) && "right behind somebody",
    back.length > front.length && "more behind than in front",
    n < 5 && back.length > 0 && "two rows for a few",
  ].filter(Boolean);
  ok(!wrong.length, `${n} on a stand${wrong.length ? `: ${wrong.join(", ")}` : ""}`);
}

const bad: string[] = [];
SHOT_POSES.forEach((p, i) => {
  const b = bones(i);
  const all = [b.head, ...b.torso, ...b.arms.flat(), ...b.legs.flat()];
  if (!all.flat().every(Number.isFinite)) bad.push(`${p.zh}: no number`);
  else if (all.some(([x, y]) => x < VIEW.x + 3 || x > VIEW.x + VIEW.w - 3 || y < VIEW.y || y > VIEW.y + VIEW.h)) bad.push(`${p.zh}: out of the picture`);
  // (the eyes and the mouth are the middle of the head)
  if (b.arms.some((a) => Math.hypot(a[2][0] - b.head[0], a[2][1] - b.head[1]) < HEAD * 0.42)) bad.push(`${p.zh}: a hand over the face`);
});
ok(!bad.length, `sixty poses can be drawn${bad.length ? `: ${bad.join("; ")}` : ""}`);

if (failed) {
  console.log(`\n${failed} failed`);
  process.exit(1);
}
console.log("\nall passed");

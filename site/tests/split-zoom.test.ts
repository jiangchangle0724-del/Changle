/** Photo arithmetic, without a page or network. Run with npx tsx tests/split-zoom.test.ts. */
import { bounds, DOUBLE, doubleTap, FIT, fitted, MAX, pinch, settled, shown, zoomAt, type Box, type View } from "../src/split/zoom";
import { rng } from "./split/ledgers";

let failed = 0;
function ok(cond: unknown, msg: string) {
  if (cond) console.log("ok  ", msg);
  else { failed++; console.log("FAIL", msg); }
}
const near = (a: number, b: number, by = 1e-8) => Math.abs(a - b) < by;
const same = (a: View, b: View) => near(a.scale, b.scale) && near(a.x, b.x) && near(a.y, b.y);
const box: Box = { fw: 400, fh: 600, pw: 400, ph: 500 };

ok(same(pinch(FIT, { x: 0, y: 0, d: 100 }, { x: 0, y: 0, d: 200 }), { scale: 2, x: 0, y: 0 }), "pinch twice as far at centre doubles scale without moving");
ok(same(pinch({ scale: 2, x: 30, y: -20 }, { x: 10, y: 20, d: 100 }, { x: 40, y: 5, d: 100 }), { scale: 2, x: 60, y: -35 }), "moving both fingers equally translates the photo only");
{
  const random = rng(0x701);
  let correct = true;
  for (let i = 0; i < 1000; i++) {
    const v = { scale: 0.2 + random() * 6, x: random() * 1000 - 500, y: random() * 1000 - 500 };
    const from = { x: random() * 800 - 400, y: random() * 800 - 400, d: 1 + random() * 500 };
    const to = { x: random() * 800 - 400, y: random() * 800 - 400, d: 1 + random() * 500 };
    const next = pinch(v, from, to);
    correct &&= near(((from.x - v.x) / v.scale) * next.scale + next.x, to.x) && near(((from.y - v.y) / v.scale) * next.scale + next.y, to.y);
  }
  ok(correct, "1,000 random pinches keep the photo point under the moving midpoint");
}
ok(same(pinch(FIT, { x: 0, y: 0, d: 0 }, { x: 20, y: 30, d: 0 }), { scale: 1, x: 20, y: 30 }), "coincident pointers translate without dividing by zero");
ok(bounds(1, { fw: 400, fh: 600, pw: 300, ph: 600 }).x === 0, "a narrow fitted photo stays centred sideways");
ok(bounds(2, { fw: 400, fh: 600, pw: 300, ph: 600 }).x === 100, "at twice the size the sideways bound is half the overflow");
ok(bounds(0.1, box).x === 0 && bounds(0.1, box).y === 0, "bounds never become negative");
ok(same(shown({ scale: 2, x: 100, y: -150 }, box), { scale: 2, x: 100, y: -150 }), "a held view inside its limits is unchanged");
{
  const over = shown({ scale: 6, x: 2000, y: -2000 }, box);
  const b = bounds(over.scale, box);
  ok(over.scale > MAX && over.scale < 6 && over.x > b.x && over.x < 2000 && over.y < -b.y && over.y > -2000, "scale and both positions rubber-band beyond their limits");
  const under = shown({ scale: 0.5, x: 0, y: 0 }, box);
  ok(under.scale > 0.5 && under.scale < 1, "scale also rubber-bands below fitted");
  let continuous = true;
  for (const limit of [1, MAX]) {
    let previous = shown({ scale: limit - 0.1, x: 0, y: 0 }, box);
    for (let step = -9; step <= 10; step++) {
      const next = shown({ scale: limit + step * 0.01, x: 0, y: 0 }, box);
      continuous &&= Math.abs(next.scale - previous.scale) <= 0.01000001;
      previous = next;
    }
  }
  const b2 = bounds(2, box);
  for (const key of ["x", "y"] as const) for (const sign of [-1, 1]) {
    let previous = shown({ scale: 2, x: 0, y: 0, [key]: sign * (b2[key] - 0.1) }, box);
    for (let step = -9; step <= 10; step++) {
      const next = shown({ scale: 2, x: 0, y: 0, [key]: sign * (b2[key] + step * 0.01) }, box);
      continuous &&= Math.abs(next[key] - previous[key]) <= 0.01000001;
      previous = next;
    }
  }
  ok(continuous, "steps of 0.01 across every scale and position limit never jump");
}
{
  const random = rng(0x702);
  let valid = true;
  let unchanged = true;
  for (let i = 0; i < 1000; i++) {
    const b: Box = { fw: 100 + random() * 900, fh: 100 + random() * 900, pw: 10 + random() * 90, ph: 10 + random() * 90 };
    const v = { scale: 0.01 + random() * 8, x: random() * 2000 - 1000, y: random() * 2000 - 1000 };
    const s = settled(v, b, { x: random() * 500, y: random() * 500 });
    const edge = bounds(s.scale, b);
    valid &&= s.scale >= 1 && s.scale <= MAX && Math.abs(s.x) <= edge.x && Math.abs(s.y) <= edge.y;
    unchanged &&= same(settled(s, b), s);
  }
  ok(valid, "1,000 let-go views land within scale and position bounds");
  ok(unchanged, "all already settled views remain unchanged");
}
ok(same(settled({ scale: 0.6, x: 90, y: -100 }, box, { x: 50, y: -50 }), FIT), "anything below fitted returns exactly to FIT");
{
  const large = { fw: 100, fh: 100, pw: 100, ph: 100 };
  const v = { scale: 5, x: 10, y: 20 };
  const at = { x: 20, y: -10 };
  const next = settled(v, large, at);
  ok(near(((at.x - v.x) / v.scale) * next.scale + next.x, at.x) && near(((at.y - v.y) / v.scale) * next.scale + next.y, at.y), "settling excess scale preserves the supplied anchor when bounds allow it");
}
ok(same(doubleTap(FIT, { x: 0, y: 0 }, box), { scale: DOUBLE, x: 0, y: 0 }), "double tap at centre gives DOUBLE with no translation");
{
  const at = { x: 150, y: 100 };
  const v = doubleTap(FIT, at, box);
  ok(near(at.x * v.scale + v.x, at.x) && near(at.y * v.scale + v.y, at.y), "double tap keeps an off-centre photo point under the tap");
  const edge = doubleTap(FIT, { x: 200, y: 300 }, box);
  const b = bounds(edge.scale, box);
  ok(Math.abs(edge.x) <= b.x && Math.abs(edge.y) <= b.y && edge.y === -b.y, "a corner tap is limited where the photo would leave the frame");
  ok(same(doubleTap(v, at, box), FIT), "double tap from zoomed returns to FIT");
}
ok(same(zoomAt({ scale: 2, x: 20, y: -40 }, 3, { x: 100, y: 50 }), { scale: 3, x: -20, y: -85 }), "wheel and keyboard zoom use the same point-preserving scale change");
{
  const tall = fitted(200, 800, 600, 400);
  const wide = fitted(800, 200, 600, 400);
  ok(tall.ph === 400 && tall.pw === 100 && near(tall.pw / tall.ph, 200 / 800), "a tall photo touches top and bottom and keeps its shape");
  ok(wide.pw === 600 && wide.ph === 150 && near(wide.pw / wide.ph, 800 / 200), "a wide photo touches both sides and keeps its shape");
  ok(fitted(0, 0, 400, 600).pw === 0 && fitted(400, 600, 0, 0).ph === 0, "unloaded photos and zero-sized frames have no fitted area");
}
console.log(failed ? `${failed} failed` : "All photo zoom tests passed");
if (failed) process.exit(1);

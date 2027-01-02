/*
 * The zoom of the camera that reads QR codes (src/online/lens.ts). Run with `npx tsx tests/lens.test.ts`
 *  1. Its own zoom does all it can, whatever it counts from; the rest is cut out of its picture; without one, all of it is.
 *  2. A code too small to read is looked for again where it was found, never outside the picture.
 *  3. What is read of a picture: the whole square on the screen and its middle by turns; a found code once more, larger.
 * The camera on a page, with two fingers on it: tests/visual/scan.spec.ts.
 */
import { closer, litStep, look, nearest, ownZoom, PAD, share, times } from "../src/online/lens";

let failed = 0;
const ok = (cond: boolean, name: string) => {
  if (cond) console.log("ok  ", name);
  else {
    console.log("FAIL", name);
    failed++;
  }
};
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const camera = (zoom?: { min: number; max: number }, at?: number) => ({ getCapabilities: () => ({ zoom }), getSettings: () => ({ zoom: at }) }) as unknown as MediaStreamTrack;

// 1. how near
const phone = ownZoom(camera({ min: 1, max: 10 }, 1));
ok(same(phone, { at: 1, max: 10 }) && nearest(phone) === 8, "an iPhone's own zoom, and no nearer than a hand can hold still");
ok(same(share(2.6, phone), { lens: 2.6, cut: 1 }), "all of it is the camera's own");
ok(same(ownZoom(camera({ min: 0.5, max: 15 }, 1)), { at: 1, max: 15 }), "a wide lens that starts at a half still stands at 1");
const short = ownZoom(camera({ min: 1, max: 2 }, 1));
ok(nearest(short) === 4 && same(share(4, short), { lens: 2, cut: 2 }), "a short one goes to its end, and the rest is cut out of its picture");
const usb = ownZoom(camera({ min: 100, max: 500 }, 100));
ok(nearest(usb) === 5 && same(share(3, usb), { lens: 300, cut: 1 }), "one that counts from 100");
ok(ownZoom(camera()) === null && ownZoom(camera({ min: 1, max: 1 }, 1)) === null && ownZoom({ getSettings: () => ({}) } as unknown as MediaStreamTrack) === null, "one without any, or that doesn't say");
ok(nearest(null) === 4 && same(share(3, null), { lens: null, cut: 3 }), "then all of it is cut out of its picture");
ok(litStep(1) === 1 && litStep(1.9) === 1 && litStep(2.6) === 2 && litStep(3.97) === 4 && litStep(8) === 4, "the step that is lit");
ok(times(2) === "2×" && times(2.64) === "2.6×" && times(3.97) === "4×", "and what it says");

// 2. closer
const whole = { x: 0, y: 420, side: 1080 };
const size = { w: 1080, h: 1920 };
const at = closer({ x: 500, y: 500, width: 60, height: 56 }, whole, size);
ok(at.side === 106 && at.x === 530 - 53 && at.y === 420 + 528 - 53, "round the code, with the white about it");
const corner = closer({ x: 1060, y: 0, width: 20, height: 20 }, { x: 0, y: 0, side: 1080 }, size);
ok(corner.x + corner.side <= 1080 && corner.y >= 0, "never outside the picture");
ok(closer({ x: 0, y: 0, width: PAD, height: PAD }, whole, size).side === 1080, "and never larger than it");

// 3. looking
const reads = (says: (n: number) => string | { x: number; y: number; width: number; height: number }) => {
  const drawn: number[][] = [];
  const pad = { drawImage: (_: unknown, ...at: number[]) => void drawn.push(at), getImageData: (_x: number, _y: number, width: number, height: number) => ({ width, height, data: new Uint8ClampedArray(0) }) } as unknown as CanvasRenderingContext2D;
  const decode = (_: unknown, { pointsOnDetect }: { pointsOnDetect?: (points: never, said: string | Error) => void } = {}) => {
    const said = says(drawn.length);
    if (typeof said === "string") return said;
    if (said.width) pointsOnDetect?.({ boundingBox: said } as never, new Error("too small"));
    throw new Error("no");
  };
  return { drawn, see: (cut: number, turn: number) => look({ videoWidth: 1080, videoHeight: 1920 } as HTMLVideoElement, cut, turn, pad, decode as never) };
};
const nothing = reads(() => ({ x: 0, y: 0, width: 0, height: 0 }));
const sides = [0, 1, 2, 3, 4].map((turn) => (nothing.see(1, turn), nothing.drawn.at(-1)!));
ok(nothing.see(1, 0) === null && same(sides[0], [0, 420, 1080, 1080, 0, 0, PAD, PAD]) && same(sides[1], [180, 600, 720, 720, 0, 0, PAD, PAD]) && same(sides[2], sides[0]) && sides[3][2] < 720 && same(sides[4], sides[0]), "the whole square every other time, and its middle between, at two sizes");
const cut = reads(() => "a code");
ok(cut.see(4, 0) === "a code" && same(cut.drawn, [[405, 825, 270, 270, 0, 0, PAD, PAD]]), "cut four times: only what is on the screen");
const far = reads((n) => (n === 1 ? { x: 500, y: 500, width: 60, height: 60 } : "a code"));
ok(far.see(1, 0) === "a code" && same(far.drawn[1], [477, 897, 106, 106, 0, 0, 742, 742]), "found but too small: once more by itself, seven times as large");

console.log(failed ? `\n${failed} failed` : "\nall good");
process.exit(failed ? 1 : 0);

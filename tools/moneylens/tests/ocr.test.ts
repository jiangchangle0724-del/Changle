/**
 * Reading what is written on a picture (src/ocr/reader.ts) around the two networks, which are stand-ins here: where the
 * lines are, what they say, a doubtful digit looked at again, a long picture in parts. And the page's side of the worker
 * that does it (src/web/ocrload.ts). The networks themselves run on drawn pictures in the browser check (scripts/check-app.ts).
 */
import assert from "node:assert/strict";
import { mock, test } from "node:test";
import { drawPart } from "../src/web/part";
import { linesOn, partsOf, readPicture, slicesOf, squared, wordsOf, type Picture, type Run } from "../src/ocr/reader";

const blank = (width: number, height: number): Picture => ({ data: new Uint8ClampedArray(width * height * 4).fill(255), width, height });
/** A bar of ink on a picture. */
const ink = ({ data, width }: Picture, x: number, y: number, x1: number, y1: number): void => { for (let j = y; j < y1; j++) for (let i = x; i < x1; i++) data.set([0, 0, 0, 255], (j * width + i) * 4); };
/** The first network's answer with a line of text at each of these. */
const mapOf = (w: number, h: number, lines: readonly (readonly [number, number, number, number])[]): Float32Array => {
  const map = new Float32Array(w * h);
  for (const [x, y, x1, y1] of lines) for (let j = y; j < y1; j++) for (let i = x; i < x1; i++) map[j * w + i] = 0.9;
  return map;
};
const KNOWN = ["", ..."0123456789.-+:云朵咖啡 ab#"];
/** The second network's answer for a text: each character on three columns, with nothing between them. `by`: how sure of each. */
const saying = (text: string, by: number | readonly number[] = 0.99): { data: Float32Array; dims: readonly number[] } => {
  const chars = [...text], steps = chars.length * 4, data = new Float32Array(steps * KNOWN.length);
  chars.forEach((c, i) => { for (let s = 0; s < 4; s++) data[(i * 4 + s) * KNOWN.length + (s < 3 ? KNOWN.indexOf(c) : 0)] = s < 3 ? (typeof by === "number" ? by : by[i]!) : 0.99; });
  return { data, dims: [1, steps, KNOWN.length] };
};

test("lines are found where the first network sees them, a little larger than it says, and specks are none", () => {
  const found = linesOn(mapOf(200, 100, [[20, 30, 120, 38], [150, 30, 190, 38], [5, 5, 7, 6]]), 200, 100).sort((a, b) => a.x - b.x);
  assert.equal(found.length, 2);
  const [name, amount] = found as [typeof found[0], typeof found[0]];
  assert.ok(name!.x < 20 && name!.x > 10 && name!.x1 > 120 && name!.x1 < 130 && name!.y < 30 && name!.y1 > 38, JSON.stringify(name));
  assert.ok(amount!.x < 150 && amount!.x1 > 190);
  assert.deepEqual(linesOn(new Float32Array(200 * 100), 200, 100), []);
});

test("in a list, a line that seems to begin later than all the others begins where they do: its first character was passed over", () => {
  const begun = [100, 100, 101, 130, 100, 400], boxes = () => begun.map((x, i) => ({ x, y: i * 50, x1: 500, y1: i * 50 + 40 })), at = (some: { x: number }[]) => some.map((b) => b.x);
  const list = boxes(), asked: [number, number][] = [];
  squared(list, 1000, (box, from) => { asked.push([box.x, from]); return true; });
  assert.deepEqual([at(list), asked], [[100, 100, 101, 100, 100, 400], [[130, 100]]]);
  // (nothing stands there, or a line of its own does: these are the amounts of a table, and the column before them)
  const table = boxes();
  squared(table, 1000, () => false);
  assert.deepEqual(at(table), begun);
  const row = [...boxes(), { x: 96, y: 152, x1: 124, y1: 188 }];
  squared(row, 1000, () => true);
  assert.deepEqual(at(row), [...begun, 96]);
});

test("what a line says: each character once, a space where there is room for one between letters, and how sure of its digits", () => {
  const read = (text: string, by?: number | readonly number[], columns = new Uint8Array(400).fill(1)) => { const { data, dims } = saying(text, by); return wordsOf(data, dims[1]!, dims[2]!, KNOWN, 400, columns); };
  assert.equal(read("-25.50").text, "-25.50");
  assert.equal(read("云朵咖啡").text, "云朵咖啡");
  const doubted = read("-25.50", [0.4, 0.99, 0.6, 0.99, 0.99, 0.99]);
  assert.ok(Math.abs(doubted.low - 0.6) < 1e-6 && doubted.sure > 0.8, JSON.stringify(doubted)); // (a minus is no digit)
  assert.deepEqual([read("云朵").low, read("").text], [1, ""]);
  // (between the two letters nothing is drawn for a good stretch: two words)
  const apart = new Uint8Array(400).fill(1);
  apart.fill(0, 170, 200);
  assert.deepEqual([read("ab", 0.99, apart).text, read("ab").text, read("云a", 0.99, apart).text], ["a b", "ab", "云a"]);
  // a stroke or a "#" between words has room about it, one within a word, a day or before an amount has none that counts
  const gaps = (text: string, ...at: number[]): string => {
    const columns = new Uint8Array(400).fill(1), one = 400 / text.length;
    for (const n of at) columns.fill(0, Math.round((n - 0.6) * one), Math.round(n * one));
    return read(text, 0.99, columns).text;
  };
  assert.deepEqual([gaps("ab-ab", 2, 3), gaps("ab#12", 2), gaps("ab-ab"), gaps("a-ba", 2), gaps("-25.50", 1), gaps("2026-03-01", 4, 5, 7, 8)], ["ab - ab", "ab #12", "ab-ab", "a-ba", "-25.50", "2026-03-01"]);
  assert.deepEqual(partsOf(Uint8Array.from({ length: 240 }, (_, x) => Number((x >= 10 && x < 90) || (x >= 100 && x < 120) || (x >= 160 && x < 190) || x === 230))), [[10, 119], [160, 189]]);
});

test("a typewriter's letters stand as far from each other as a thin one has room about it: a word's room is a whole letter's", () => {
  const letters = "abilmt", known = ["", ...letters, " "];
  // each letter in its place, as wide as it is: `at`, where its middle is
  const line = (word: string, place: (i: number) => number, sees: readonly number[] = []): string => {
    const columns = new Uint8Array(800), steps = 200, map = new Float32Array(steps * known.length), wide: Record<string, number> = { a: 16, b: 16, i: 4, l: 4, m: 21, t: 11 };
    for (let s = 0; s < steps; s++) map[s * known.length] = 0.9;
    const say = (x: number, k: number): void => { const s = Math.floor((x / 800) * steps) * known.length; map[s] = 0; map[s + k] = 0.99; };
    [...word].forEach((c, i) => { if (c === " ") return; const x = place(i), half = wide[c]! / 2; columns.fill(1, Math.round(x - half), Math.round(x + half)); say(x, known.indexOf(c)); });
    for (const x of sees) say(x, known.length - 1);
    return wordsOf(map, steps, known.length, known, 800, columns).text;
  };
  const typed = (i: number): number => 30 + i * 26;
  assert.equal(line("balital", typed), "balital");
  assert.equal(line("lit tail bill", typed), "lit tail bill");
  // (a space it thought it saw beside a thin letter is none; one it saw where there is one is one)
  assert.equal(line("bamlibat", typed, [typed(3.5)]), "bamlibat");
  assert.equal(line("bam libat", typed, [typed(3)]), "bam libat");
  // in another type each letter takes what it needs, and a word's room is what it was
  const set = (word: string, room: number, space: number): ((i: number) => number) => { const need: Record<string, number> = { a: 16, b: 16, i: 4, l: 4, m: 21, t: 11, " ": space - room }, at: number[] = []; let x = 20; for (const c of word) { at.push(x + need[c]! / 2); x += need[c]! + room; } return (i) => at[i]!; };
  for (const word of ["bamlibat", "tail mit", "bat bit mat"]) assert.equal(line(word, set(word, 3, 14)), word);
});

test("the line a table is ruled with is no ink: its words still have room between them, and letters near it lose nothing", async () => {
  const said = async (ruled: readonly (readonly [number, number])[], falls = 0): Promise<string> => {
    const picture = blank(1300, 640);
    // two words of two letters, with a stem and an arm each, in a line 48 dots high
    for (const [x, x1] of [[84, 198], [202, 270], [306, 412], [416, 530]] as const) ink(picture, x, 112, x1, 118), ink(picture, x + 36, 112, x + 48, 136);
    for (const [y, tall] of ruled) for (let x = 60; x < 560; x++) ink(picture, x, y + Math.round((x - 60) * falls), x + 1, y + Math.round((x - 60) * falls) + tall);
    const run: Run = async (which, _input, [, , h, w]) => (which === "find" ? { data: mapOf(w, h, [[100, 112, 515, 136]].map((box) => box.map((n) => Math.round((n * w) / 1300)) as [number, number, number, number])), dims: [1, 1, h, w] } : saying("abab"));
    const [piece] = await readPicture(picture, run, KNOWN);
    return piece!.text;
  };
  assert.equal(await said([]), "ab ab");
  assert.deepEqual([await said([[142, 2]]), await said([[107, 1]]), await said([[106, 1], [142, 2]]), await said([[141, 1]], 0.004)], ["ab ab", "ab ab", "ab ab", "ab ab"]);
});

test("a picture: its lines read from the top down, each told as it is read, and only those asked for", async () => {
  const picture = blank(640, 640), told: string[] = [], texts = ["云朵咖啡", "-25.50", "12:30"], asked: number[][] = [];
  ink(picture, 100, 100, 300, 130), ink(picture, 520, 100, 620, 130), ink(picture, 100, 400, 200, 420);
  let next = 0;
  const run: Run = async (which, _input, dims) => {
    asked.push([...dims]);
    return which === "find" ? { data: mapOf(640, 640, [[100, 104, 300, 126], [520, 104, 620, 126], [100, 402, 200, 418]]), dims: [1, 1, 640, 640] } : saying(texts[next++]!);
  };
  const pieces = await readPicture(picture, run, KNOWN, { went: (_, piece) => { if (piece) told.push(piece.text); } });
  assert.deepEqual(pieces.map((p) => p.text), texts);
  assert.deepEqual(told, texts);
  assert.ok(pieces[1]!.x > 0.75 && pieces[1]!.x1 > 0.95 && pieces[1]!.y > 0.13 && pieces[1]!.y1 < 0.23, JSON.stringify(pieces[1]));
  assert.deepEqual([asked[0], asked[1]!.slice(0, 3)], [[1, 3, 640, 640], [1, 3, 48]]);
  next = 2;
  assert.deepEqual((await readPicture(picture, run, KNOWN, { keep: [300, 640] })).map((p) => p.text), ["12:30"]);
});

test("a line with a digit it is not sure of is looked at twice more: two that agree are right, and with none it stays in doubt", async () => {
  const picture = blank(640, 320), of = async (looks: readonly (readonly [string, number])[]) => {
    let next = 0;
    ink(picture, 500, 104, 620, 126);
    const run: Run = async (which) => (which === "find" ? { data: mapOf(640, 320, [[500, 104, 620, 126]]), dims: [1, 1, 320, 640] } : saying(...(looks[next++] ?? ["", 1])));
    const [piece] = await readPicture(picture, run, KNOWN);
    return [piece!.text, piece!.sure < 0.8, next];
  };
  assert.deepEqual(await of([["-16.21", 0.99]]), ["-16.21", false, 1]);
  assert.deepEqual(await of([["-16.27", 0.85], ["-16.21", 0.9], ["-16.21", 0.9]]), ["-16.21", false, 3]);
  assert.deepEqual(await of([["-16.27", 0.85], ["-16.21", 0.9], ["-16.27", 0.9]]), ["-16.27", false, 3]);
  assert.deepEqual(await of([["-16.27", 0.6], ["-16.21", 0.9], ["-16.24", 0.9]]), ["-16.27", true, 3]);
});

test("a sheet that lies on its side, or stands on its head, is told so before any of it is read; one that is only hard to read is read", async () => {
  /** What is said of a picture with these lines on it. `heads`: which end of a line its mark is at, where it is read well. */
  const told = async (lines: readonly (readonly [number, number, number, number])[], well: "left" | "right" | null, part = false) => {
    const picture = blank(640, 640), turns: (number | undefined)[] = [];
    for (const [x, y, x1, y1] of lines) ink(picture, x, y + 4, x1, y1 - 4), ink(picture, x, y - 2, x + 12, y1 + 2);
    const run: Run = async (which, input, [, , high, wide]) => {
      if (which === "find") return { data: mapOf(wide, high, lines.map((line) => line.map((n) => Math.round((n * wide) / 640)) as [number, number, number, number])), dims: [1, 1, high, wide] };
      // (the mark is higher than the line: is there anything on the top rows at the left end?)
      let left = 0, right = 0;
      for (let y = 8; y < 14; y++) for (let x = 0; x < wide / 2; x++) (left += Number(input[(high + y) * wide + x]! < 0)), (right += Number(input[(high + y) * wide + wide - 1 - x]! < 0));
      return saying("abab", well === null ? 0.5 : (left > right) === (well === "left") ? 0.97 : 0.45);
    };
    const pieces = await readPicture(picture, run, KNOWN, { leans: ({ turn }) => turns.push(turn), ...(part ? { keep: [0, 600] } : {}) });
    return [turns, pieces.length];
  };
  const across = [60, 140, 220, 300, 380, 460].map((y) => [60, y, 560, y + 24] as const), down = across.map(([x, y, x1, y1]) => [y, x, y1, x1] as const);
  assert.deepEqual(await told(across, "left"), [[undefined], 6]);
  assert.deepEqual(await told(across, "right"), [[180], 0]);
  assert.deepEqual(await told(across, null), [[undefined], 6]);
  assert.deepEqual(await told(down, "left"), [[90], 0]);
  // (a part of a long picture is a phone's own screen: that lies nowhere)
  assert.deepEqual((await told(down, "left", true))[0], [undefined]);
});

test("a part of a picture is never asked for past the picture's edge: Safari would draw nothing of it", () => {
  const picture = { width: 1978, height: 2560 } as ImageBitmap, asked = (part: readonly [number, number, number, number], onto: readonly [number, number, number, number]): number[][] => {
    const drawn: number[][] = [];
    drawPart({ drawImage: (_, ...how) => drawn.push(how) }, picture, part, onto);
    return drawn.map((how) => how.map((n) => Math.round(n * 1000) / 1000));
  };
  // a photograph made smaller, whose height does not come out even: 2560.42 of its 2560 rows
  assert.deepEqual(asked([0, 0, 1978, 1864 / (1440 / 1978)], [0, 0, 1440, 1864]), [[0, 0, 1978, 2560, 0, 0, 1440, 1863.701]]);
  assert.deepEqual(asked([100, 200, 300, 50], [10, 0, 150, 25]), [[100, 200, 300, 50, 10, 0, 150, 25]]);
  // a line at the very top, or the foot, and the end of one at the right
  assert.deepEqual(asked([1900, -20, 100, 60], [0, 0, 200, 120]), [[1900, 0, 78, 40, 0, 40, 156, 80]]);
  assert.deepEqual(asked([0, 2540, 100, 40], [0, 0, 100, 40]), [[0, 2540, 100, 20, 0, 0, 100, 20]]);
  assert.deepEqual(asked([0, 2600, 100, 40], [0, 0, 100, 40]), []);
});

test("a long picture goes in parts that cover it, each row's line read in one of them", () => {
  assert.deepEqual(slicesOf(1080, 2340), [{ from: 0, to: 2340, keep: [0, 2340] }]);
  const parts = slicesOf(1080, 20000);
  assert.ok(parts.length > 6);
  assert.deepEqual([parts[0]!.from, parts[0]!.keep[0], parts.at(-1)!.to, parts.at(-1)!.keep[1]], [0, 0, 20000, 20000]);
  for (const [i, part] of parts.entries()) {
    assert.ok(part.keep[0] >= part.from && part.keep[1] <= part.to && part.to - part.from <= 1080 * 2.4 + 1);
    if (i) assert.equal(part.keep[0], parts[i - 1]!.keep[1]);
  }
});

// ---- the page's side of the worker, with a stand-in for the browser's Worker

class FakeWorker {
  static made: FakeWorker[] = [];
  onmessage: ((event: { data: unknown }) => void) | null = null;
  onerror: (() => void) | null = null;
  terminated = false;
  sent: unknown[] = [];
  constructor(readonly url: string) { FakeWorker.made.push(this); }
  postMessage(message: unknown): void { this.sent.push(message); }
  terminate(): void { this.terminated = true; }
  say(data: unknown): void { if (!this.terminated) this.onmessage?.({ data }); }
}
const g = globalThis as Record<string, unknown>;
g.Worker = FakeWorker;
g.OCR = { worker: "/assets/ocr-A.js", wasm: "/assets/ort-B.wasm", find: "/assets/find-C.onnx", read: "/assets/read-D.onnx", sizes: [3, 2, 1] };
const { NoReading, QUIET_MS, startOcr } = await import("../src/web/ocrload");
const settle = (): Promise<void> => new Promise((resolve) => setImmediate(resolve));

test("the worker is told what to fetch, then given a picture at a time once it is up; its words come back as they are read", async () => {
  const fetching: number[] = [], ocr = startOcr((part) => fetching.push(part)), worker = FakeWorker.made.at(-1)!;
  assert.deepEqual([worker.url, worker.sent], ["/assets/ocr-A.js", [{ files: { wasm: "/assets/ort-B.wasm", find: "/assets/find-C.onnx", read: "/assets/read-D.onnx" }, sizes: [3, 2, 1] }]]);
  const went: unknown[] = [], picture = blank(8, 8), piece = { x: 0, y: 0, x1: 1, y1: 1, text: "-1.00", sure: 1 }, reading = ocr.read(picture, [0, 8], (part, one) => went.push([part, one?.text]));
  await settle();
  assert.equal(worker.sent.length, 1); // (nothing before it is up)
  worker.say({ is: "fetching", part: 0.5 });
  worker.say({ is: "up" });
  await settle();
  assert.deepEqual(worker.sent[1], { id: 1, picture, keep: [0, 8] });
  worker.say({ is: "reading", id: 1, part: 0.4 }), worker.say({ is: "reading", id: 1, part: 1, piece }), worker.say({ is: "read", id: 1, pieces: [piece] });
  assert.deepEqual([await reading, went, fetching], [[piece], [[0.4, undefined], [1, "-1.00"]], [0.5]]);
  ocr.end();
  assert.equal(worker.terminated, true);
  await assert.rejects(ocr.read(picture, [0, 8], () => undefined), NoReading);
});

test("a worker that fails, breaks, or is put away refuses what waits for it; so does one nothing is heard from", async () => {
  for (const break_ of [(w: FakeWorker) => w.say({ is: "failed" }), (w: FakeWorker) => w.onerror!(), null]) {
    const ocr = startOcr(() => undefined), worker = FakeWorker.made.at(-1)!, reading = ocr.read(blank(8, 8), [0, 8], () => undefined);
    if (break_) break_(worker);
    else ocr.end();
    await assert.rejects(reading, NoReading);
    assert.equal(worker.terminated, true);
  }
  mock.timers.enable({ apis: ["setTimeout"] });
  try {
    const ocr = startOcr(() => undefined), worker = FakeWorker.made.at(-1)!, reading = ocr.read(blank(8, 8), [0, 8], () => undefined);
    mock.timers.tick(QUIET_MS - 1);
    worker.say({ is: "fetching", part: 0.1 }); // (heard from: it may go on)
    mock.timers.tick(QUIET_MS - 1);
    assert.equal(worker.terminated, false);
    mock.timers.tick(1);
    assert.equal(worker.terminated, true);
    await assert.rejects(reading, NoReading);
  } finally {
    mock.timers.reset();
  }
});

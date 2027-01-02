/** Her film in a browser as the page reads it, once as WebP pictures and once as a video track: are they the same picture, and what does each hold the page up with? (her.mjs opens it.) */
import { fetchFilm, Reel } from "../../../src/party/dj/film/reel";
import { Tape, tapes } from "../../../src/party/dj/film/tape";
import { gels, makeScreen } from "../../../src/party/dj/film/draw";

const say = (o: object) => fetch("/__said", { method: "POST", body: JSON.stringify(o) }).catch(() => {});
addEventListener("error", (e) => void say({ error: String(e.message) }));
addEventListener("unhandledrejection", (e) => void say({ error: String(e.reason) }));
const nap = (ms: number) => new Promise((ok) => setTimeout(ok, ms));
const W = 720, H = 1000;
const screen = () => {
  const canvas = Object.assign(document.createElement("canvas"), { width: W, height: H });
  document.body.append(canvas);
  return { canvas, s: makeScreen(canvas) };
};
const light = { foot: 0.93, spotAt: 0, lift: 0, beam: 0.9, flash: 0, shows: 1, seconds: 0, ...gels("#b072ff") };
/** her at frame `i`, half way to the next: her picture as it's on the screen */
async function still(r: Reel, i: number): Promise<Uint8Array> {
  const { canvas, s } = screen();
  for (let k = 0; k < 400 && !(r.at(i)?.late === 0 && r.get(i + 1)); k++) await nap(10);
  const a = r.at(i), b = r.get(i + 1);
  if (!a || a.late || !b) throw new Error(`picture ${i} never came`);
  s.put(0, a.picture);
  s.put(1, b);
  s.draw({ ...light, frame: [0, 0, W, 940], tall: r.film.head.h, far: r.film.head.far, tween: 0.5, apart: 1 });
  const px = new Uint8Array(W * H * 4);
  const gl = canvas.getContext("webgl2")!;
  gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, px);
  canvas.remove();
  s.dispose();
  return px;
}
/** what the browser makes of one picture of the video: its own word on it, and its colours on the graphics chip at a few places (the WebP's beside them) */
async function raw(film: Reel, tape: Tape, i: number) {
  for (let k = 0; k < 400 && !(film.at(i)?.late === 0 && tape.at(i)?.late === 0); k++) await nap(10);
  const gl = document.createElement("canvas").getContext("webgl2")!;
  const f = tape.at(i)!.picture as VideoFrame;
  const px = (p: TexImageSource | VideoFrame, h: number) => {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, p);
    gl.bindFramebuffer(gl.FRAMEBUFFER, gl.createFramebuffer());
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    const all = new Uint8Array(720 * h * 4);
    gl.readPixels(0, 0, 720, h, gl.RGBA, gl.UNSIGNED_BYTE, all);
    return all;
  };
  const b = px(f, f.displayHeight), a = px(film.at(i)!.picture as ImageBitmap, 1645);
  const at = (all: Uint8Array, x: number, y: number) => [...all.slice((y * 720 + x) * 4, (y * 720 + x) * 4 + 3)];
  await say({ frame: { format: f.format, display: [f.displayWidth, f.displayHeight], coded: [f.codedWidth, f.codedHeight], seen: f.visibleRect && [f.visibleRect.x, f.visibleRect.y, f.visibleRect.width, f.visibleRect.height], colours: f.colorSpace?.toJSON?.() }, glError: gl.getError(), places: [[10, 10], [360, 200], [360, 400], [360, 700], [540, 1200], [10, 1420], [90, 1500], [10, 1640]].map(([x, y]) => ({ x, y, webp: at(a, x, y), video: at(b, x, y) })) });
}
/** what's on the screen, as the mean colour of each 8 by 8 pixels (a Mac in the cloud can't make a picture file, nor put a WebP on its chip: her.mjs keeps the numbers) */
const grid = (px: Uint8Array) => {
  const out: number[] = [];
  for (let y = H - 8; y >= 0; y -= 8)
    for (let x = 0; x < W; x += 8)
      for (let c = 0; c < 3; c++) {
        let n = 0;
        for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) n += px[((y + j) * W + x + i) * 4 + c];
        out.push(Math.round(n / 64));
      }
  return out;
};
const unlike = (a: Uint8Array, b: Uint8Array) => {
  let sum = 0, worst = 0, n = 0, up = 0;
  for (let y = 0; y < H; y += 8)
    for (let x = 0; x < W; x += 8) {
      const d = [0, 0, 0], l = [0, 0, 0];
      for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) for (let c = 0; c < 3; c++) (d[c] += a[((y + j) * W + x + i) * 4 + c]), (l[c] += b[((y + j) * W + x + i) * 4 + c]);
      const m = Math.max(...d.map((v, c) => Math.abs(v - l[c]) / 64));
      if (Math.max(...d) > 64 * 6) (sum += m), (up += (d[0] + d[1] + d[2] - l[0] - l[1] - l[2]) / 192), n++;
      worst = Math.max(worst, m);
    }
  return { mean: +(sum / n).toFixed(2), lighter: +(up / n).toFixed(2), worst: +worst.toFixed(1) };
};
/** `secs` of it at 120 beats a minute: what it asks of the page's own thread, and how often she's late */
async function plays(r: Reel, secs: number) {
  const { canvas, s } = screen();
  const end = performance.now() + secs * 1000, from = performance.now();
  const ch = new MessageChannel();
  // (how long the page's thread is held at a time, whoever by)
  let last = performance.now(), beating = true;
  const held: number[] = [];
  ch.port1.onmessage = () => {
    const t = performance.now();
    if (t - last > 4) held.push(t - last);
    last = t;
    if (beating) ch.port2.postMessage(0);
  };
  ch.port2.postMessage(0);
  let frames = 0, late = 0, mine = 0, cur = -1, then = -1;
  await new Promise<void>((ok) => {
    const go = () => {
      const t = performance.now();
      if (t > end) return ok();
      requestAnimationFrame(go);
      const x = r.place(((t - from) / 60_000) * 120);
      const p = r.at(x.frame);
      if (t - from > 1000) frames++, (late += p && p.late < 2 ? 0 : 1);
      if (p && p.frame !== cur) p.frame === then ? s.swap() : s.put(0, p.picture), (cur = p.frame), (then = -1);
      const b = then === x.then ? null : r.get(x.then);
      if (b) s.put(1, b), (then = x.then);
      s.draw({ ...light, frame: [0, 0, W, 940], tall: r.film.head.h, far: r.film.head.far, tween: then === x.then ? x.on : 0, apart: x.apart });
      mine += performance.now() - t;
    };
    requestAnimationFrame(go);
  });
  beating = false;
  canvas.remove();
  s.dispose();
  held.sort((a, b) => a - b);
  const per = (ms: number) => +(ms / secs).toFixed(1);
  return { frames: per(frames * (secs / (secs - 1))), late: +(late / frames).toFixed(3), drawnFor: per(mine), heldFor: per(held.reduce((a, b) => a + b, 0)), over8: per(held.filter((h) => h > 8).length), over16: per(held.filter((h) => h > 16).length), worst: Math.round(held[held.length - 1] ?? 0) };
}
(async () => {
  const q = new URLSearchParams(location.search);
  await say({ ua: navigator.userAgent, can: await tapes() });
  const [film, tape] = await Promise.all([fetchFilm("/her.film"), fetchFilm("/her.tape")]);
  await say({ film: film.bytes.length, tape: tape.bytes.length, codec: tape.head.video?.codec });
  const a = new Reel(film), b = new Tape(tape);
  for (const i of [3, 40, 61]) {
    const x = await still(a, i), y = await still(b, i);
    await say({ picture: i, ...unlike(x, y) });
    await say({ grid: `webp-${i}`, px: grid(x) });
    await say({ grid: `video-${i}`, px: grid(y) });
  }
  await raw(a, b, 40);
  a.rest();
  b.rest();
  const secs = Number(q.get("s") ?? 15);
  for (const [name, r] of [["webp", a], ["video", b], ["webp", a], ["video", b]] as const) {
    await say({ plays: name, ...(await plays(r, secs)), broken: r.broken });
    r.rest();
    await nap(500);
  }
  await say({ done: 1 });
})();

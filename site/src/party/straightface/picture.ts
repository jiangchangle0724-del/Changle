/**
 * Tonight's dictionary, drawn on a canvas: a page of it in its cover, everyone at the table an entry, the
 * words the table learned under them, and a code to come and play. 1080 wide, as tall as it needs and never
 * shorter than 3:4 (the shape Xiaohongshu shows whole). Drawn in the phone; nothing is sent anywhere until
 * the player shares it. Loaded only when asked for (it brings the QR code maker with it).
 */
import QRCode from "qrcode";
import { art } from "../../lib/art";
import { songReady } from "./song";
import { THING } from "./things";

export type NightPage = {
  lang: "zh" | "en";
  game: string;
  title: string;
  date: string;
  people: { name: string; kind: string; means: string; use: string; score: string; color: string; first: boolean }[];
  words: { main: string; sub: string; means: string }[];
  wordsHeading: string;
  scan: string;
  /** the game in one line, for whoever sees the picture and wasn't there */
  about: string;
  url: string;
  site: string;
  gel: string;
};

type Ctx = CanvasRenderingContext2D;
const W = 1080;
const EDGE = 44; // the cover's border round the page
const PAD = 84; // the page's margin, to its red line's right
const RIGHT = 60;
const INK = "#2b2140";
const INK2 = "#6d6183";
const RED = "#c8302f";
const RULE = "#d8c59b";
const PAPER = "#fdf3dc";
const GOLD = "#ffd479";

function load(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`picture: ${src}`));
    img.src = src;
  });
}

/** Chinese punctuation that may not start a line: it stays at the end of the one before. */
const NO_START = /^[，。、；：！？）」』”’》〉…,.;:!?)\]]/;

/**
 * The letters, each face from one size of it: measured at 100 and drawn at a scale. A phone looks for the Chinese
 * characters of every size of a font all over again (every size, every weight), and this picture tried its sizes one
 * by one for each name: the page stood still for 7.8 seconds in an iPhone's simulator (2026-12-23).
 */
const EM = 100;
type Face = "serif" | "slant" | "note" | "strong" | "text" | "display";
/** What stands small beside a headword leans; Chinese characters never do. */
const beside = (text: string, zh: Face): Face => (/\p{Script=Han}/u.test(text) ? zh : "slant");

function letters(faces: Record<Face, string>) {
  const known = new Map<string, number>();
  let ctx: Ctx;
  let now: Face | "" = "";
  const use = (face: Face) => {
    if (now === face) return;
    ctx.font = faces[face];
    now = face;
  };
  return {
    /** (a canvas that has been given its size has forgotten its font) */
    on(c: Ctx) {
      ctx = c;
      now = "";
    },
    width(face: Face, px: number, text: string) {
      const key = `${face} ${text}`;
      let w = known.get(key);
      if (w === undefined) {
        use(face);
        w = ctx.measureText(text).width;
        known.set(key, w);
      }
      return (w * px) / EM;
    },
    put(face: Face, px: number, text: string, x: number, y: number) {
      use(face);
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(px / EM, px / EM);
      ctx.fillText(text, 0, 0);
      ctx.restore();
    },
    /** the largest size, from `start` down to `min`, at which it is no wider than `max` */
    fit(face: Face, text: string, max: number, start: number, min: number) {
      return Math.max(min, Math.min(start, Math.floor((start * max) / Math.max(1, this.width(face, start, text)))));
    },
  };
}

/** Lines of text no wider than `max`: Chinese breaks between characters, English between words. */
function wrap(width: (text: string) => number, text: string, max: number): string[] {
  const tokens = text.match(/[⺀-鿿豈-﫿　-〿＀-￯]|[^\s⺀-鿿豈-﫿　-〿＀-￯]+|\s+/g) ?? [];
  const lines: string[] = [];
  let line = "";
  for (const tk of tokens) {
    const next = line + tk;
    if (!line.trim() || width(next) <= max || NO_START.test(tk)) {
      line = next;
      continue;
    }
    lines.push(line.trimEnd());
    line = tk.trimStart();
  }
  if (line.trim()) lines.push(line.trimEnd());
  // a single word wider than the line (a long English word): cut it by letters
  return lines.flatMap((l) => {
    if (width(l) <= max) return [l];
    const out: string[] = [];
    let part = "";
    for (const ch of l) {
      if (part && width(part + ch) > max) {
        out.push(part);
        part = "";
      }
      part += ch;
    }
    return part ? [...out, part] : out;
  });
}

/** Its turn for the page, whenever this has had it for a while: someone is looking at the last screen meanwhile. */
function breather() {
  let since = performance.now();
  return async () => {
    if (performance.now() - since < 12) return;
    await new Promise((go) => setTimeout(go));
    since = performance.now();
  };
}

export async function drawNight(p: NightPage): Promise<HTMLCanvasElement> {
  const css = getComputedStyle(document.documentElement);
  const body = css.getPropertyValue("--font-text").trim() || "sans-serif";
  const display = css.getPropertyValue("--font-display").trim() || "sans-serif";
  const serif = css.getPropertyValue("--sf-serif").trim() || "serif";
  const printed = [p.title, ...p.people.map((x) => `${x.name}〔${x.kind}〕`), ...p.words.map((w) => w.main)].join("");
  const [paper, cap, toy] = await Promise.all([load(THING.page), load(THING.mortar), load(art("hero", "straightface")), songReady(printed)]);

  const X = EDGE + PAD;
  const inner = W - EDGE - RIGHT - X;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = 10;
  let ctx = canvas.getContext("2d")!;
  const type = letters({
    serif: `900 ${EM}px ${serif}`,
    slant: `italic 500 ${EM}px ${serif}`,
    note: `500 ${EM}px ${css.getPropertyValue("--sf-note").trim() || "serif"}`,
    strong: `600 ${EM}px ${body}`,
    text: `400 ${EM}px ${body}`,
    display: `800 ${EM}px ${display}`,
  });
  type.on(ctx);
  const breathe = breather();

  // measured and drawn by the same steps: once without ink to learn how tall it is, then for real
  const page = async (ink: boolean): Promise<number> => {
    const put = (face: Face, px: number, s: string, x: number, y: number) => ink && type.put(face, px, s, x, y);
    const lines = (face: Face, px: number, s: string, max: number) => wrap((t) => type.width(face, px, t), s, max);
    const line = (y: number, w = 2, color = RULE) => {
      if (!ink) return;
      ctx.fillStyle = color;
      ctx.fillRect(X, y, inner, w);
    };
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
    let y = EDGE + 118;
    ctx.fillStyle = INK;
    // (a curly apostrophe out of a Chinese font is as wide as a character)
    const title = p.title.replace("’", "'");
    put("serif", type.fit("serif", title, inner - 250, 92, 54), title, X, y);
    // 骰子团子 with its book, sitting on the line under the title
    if (ink) ctx.drawImage(toy, X + inner - 232, y - 142, 250, 250);
    y += 54;
    ctx.fillStyle = INK2;
    put("strong", 30, `${p.game} · ${p.date}`, X, y);
    y += 34;
    line(y, 4);
    line(y + 9, 2);
    y += 26;

    for (const [i, x] of p.people.entries()) {
      await breathe();
      y += 78;
      // their colour, as a bookmark at the page's edge
      if (ink) {
        ctx.fillStyle = x.color;
        ctx.beginPath();
        ctx.moveTo(W - EDGE + 6, y - 44);
        ctx.lineTo(W - EDGE - 40, y - 44);
        ctx.lineTo(W - EDGE - 26, y - 22);
        ctx.lineTo(W - EDGE - 40, y);
        ctx.lineTo(W - EDGE + 6, y);
        ctx.closePath();
        ctx.fill();
      }
      const sw = type.width("strong", 30, x.score);
      ctx.fillStyle = INK;
      const px = type.fit("serif", x.name, inner - sw - 180, 58, 30);
      put("serif", px, x.name, X, y);
      const nw = type.width("serif", px, x.name);
      if (x.first && ink) ctx.drawImage(cap, X - 34, y - 104, 84, 84 * (cap.naturalHeight / cap.naturalWidth));
      ctx.fillStyle = INK2;
      put(beside(x.kind, "note"), 30, p.lang === "zh" ? `〔${x.kind}〕` : x.kind, X + nw + 16, y);
      ctx.fillStyle = RED;
      put("strong", 30, x.score, X + inner - sw - 24, y);
      y += 54;
      ctx.fillStyle = INK;
      for (const l of lines("strong", 34, x.means, inner - 10)) {
        put("strong", 34, l, X, y);
        y += 48;
      }
      ctx.fillStyle = INK2;
      for (const l of lines("text", 30, x.use, inner - 10)) {
        put("text", 30, l, X, y);
        y += 44;
      }
      y += 6;
      if (i < p.people.length - 1) line(y);
    }

    // the words
    y += 40;
    if (ink) {
      ctx.fillStyle = INK;
      ctx.fillRect(X, y, inner, 58);
      ctx.fillStyle = PAPER;
      put("strong", 30, p.wordsHeading, X + 22, y + 40);
    }
    y += 58 + 14;
    for (const w of p.words) {
      await breathe();
      y += 50;
      ctx.fillStyle = INK;
      const px = type.fit("serif", w.main, inner, 40, 24);
      put("serif", px, w.main, X, y);
      const mw = type.width("serif", px, w.main);
      const small = Math.min(28, px);
      ctx.fillStyle = INK2;
      const side = beside(w.sub, "text");
      if (w.sub && mw + 18 + type.width(side, small, w.sub) <= inner) put(side, small, w.sub, X + mw + 18, y);
      y += 44;
      for (const l of lines("text", 28, w.means, inner)) {
        put("text", 28, l, X, y);
        y += 41;
      }
      y += 4;
    }
    return y;
  };

  const FOOT = 300;
  const need = (await page(false)) + 30 + FOOT;
  const H = Math.max(1440, Math.ceil(need));
  canvas.height = H;
  ctx = canvas.getContext("2d")!;
  type.on(ctx);

  // the cover, and the page in it
  ctx.fillStyle = p.gel;
  ctx.fillRect(0, 0, W, H);
  const sheen = ctx.createLinearGradient(0, 0, W, H);
  sheen.addColorStop(0, "rgba(255,255,255,0.28)");
  sheen.addColorStop(0.35, "rgba(255,255,255,0)");
  sheen.addColorStop(1, "rgba(20,8,60,0.5)");
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 4;
  ctx.strokeRect(16, 16, W - 32, H - 32);
  ctx.save();
  ctx.shadowColor = "rgba(12,6,34,0.55)";
  ctx.shadowBlur = 30;
  ctx.shadowOffsetY = 10;
  ctx.fillStyle = PAPER;
  ctx.fillRect(EDGE, EDGE, W - EDGE * 2, H - EDGE * 2);
  ctx.restore();
  ctx.globalCompositeOperation = "multiply";
  ctx.drawImage(paper, EDGE, EDGE, W - EDGE * 2, H - EDGE * 2);
  ctx.globalCompositeOperation = "source-over";
  ctx.fillStyle = "rgba(200,48,47,0.4)";
  ctx.fillRect(X - 34, EDGE, 3, H - EDGE * 2);

  await breathe();
  await page(true);

  // the way in: a code to scan, and the address
  const fy = H - EDGE - 236;
  ctx.fillStyle = RULE;
  ctx.fillRect(X, fy - 34, inner, 4);
  ctx.fillRect(X, fy - 25, inner, 2);
  const qr = QRCode.create(p.url, { errorCorrectionLevel: "M" });
  const n = qr.modules.size;
  const cell = Math.floor(196 / n);
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(X, fy, cell * n + 24, cell * n + 24);
  ctx.fillStyle = INK;
  for (let row = 0; row < n; row++) for (let col = 0; col < n; col++) if (qr.modules.get(row, col)) ctx.fillRect(X + 12 + col * cell, fy + 12 + row * cell, cell, cell);
  const fx = X + cell * n + 24 + 40;
  ctx.fillStyle = INK;
  const room = X + inner - fx;
  // (Chinese has no display face of its own: no need to look for one)
  const loud: Face = p.lang === "zh" ? "strong" : "display";
  type.put(loud, type.fit(loud, p.scan, room, 46, 28), p.scan, fx, fy + 50);
  ctx.fillStyle = INK2;
  let ly = fy + 98;
  for (const l of wrap((t) => type.width("text", 28, t), p.about, room).slice(0, 2)) {
    type.put("text", 28, l, fx, ly);
    ly += 40;
  }
  ctx.fillStyle = INK;
  type.put("strong", 32, p.site, fx, Math.max(ly + 10, fy + 170));
  return canvas;
}
